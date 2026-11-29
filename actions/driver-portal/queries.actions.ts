"use server";

import { asc, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { getGroupableTravelOrderKey } from "@/lib/convoy-grouping";
import type {
  DriverConvoyCompanion,
  DriverPortalData,
  DriverPortalProfile,
  DriverPortalTrip,
  DriverStopRecord,
} from "@/types/driver-portal.types";
import {
  evaluateDriverScheduleWindow,
  mapTicketStatusBadge,
  parsePassengerList,
  parseSignoffsJson,
  toIsoDateOnly,
} from "./driver-portal.helpers";

/**
 * Loads assigned trips, itinerary stops, driver field logs, and profile stats for the Driver Portal.
 */
export async function getDriverPortalDataAction(): Promise<DriverPortalData | null> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const session = await getSession();
  if (!session) return null;
  if (session.role !== "driver" && !session.isDriver && session.role !== "admin") {
    return null;
  }

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.id));
  if (!dbUser) return null;

  const [assignedVeh, ttRows] = await Promise.all([
    dbUser.assignedVehicleId
      ? db
          .select()
          .from(schema.vehicles)
          .where(eq(schema.vehicles.id, dbUser.assignedVehicleId))
          .then((r) => r[0] || null)
      : Promise.resolve(null),
    db
      .select({
        tt: schema.tripTickets,
        req: schema.tripRequests,
        veh: schema.vehicles,
        ris: schema.risIssuances,
        liq: schema.tripLiquidations,
        flog: schema.driverFieldLogs,
      })
      .from(schema.tripTickets)
      .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
      .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
      .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
      .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
      .leftJoin(schema.driverFieldLogs, eq(schema.driverFieldLogs.tripTicketId, schema.tripTickets.id))
      .where(
        or(
          eq(schema.tripTickets.driverId, session.id),
          eq(schema.tripTickets.relayDriverId, session.id)
        )
      )
      .orderBy(desc(schema.tripRequests.departureDate), desc(schema.tripTickets.createdAt)),
  ]);

  const ttIds = ttRows.map((row) => row.tt.id);
  const reqIds = ttRows.map((row) => row.req.id);
  const driverUserIds = Array.from(
    new Set(
      ttRows
        .flatMap((r) => [r.tt.driverId, r.tt.relayDriverId])
        .filter((id): id is number => typeof id === "number" && id > 0)
    )
  );
  const travelOrderNumbers = Array.from(
    new Set(
      ttRows
        .map((r) => (r.tt.travelOrderNo || r.req.travelOrderNo || "").trim())
        .filter((to) => Boolean(getGroupableTravelOrderKey(to)))
    )
  );
  const fileIds = Array.from(
    new Set(
      ttRows
        .flatMap((r) => [r.flog?.odometerPhotoId, r.flog?.fuelReceiptFileId, r.liq?.odometerPhotoId])
        .filter((id): id is number => typeof id === "number" && id > 0)
    )
  );

  const [allStops, linkedFiles, driverUsers, convoyRows, startActivityRows] = await Promise.all([
    ttIds.length > 0
      ? db
          .select()
          .from(schema.itineraryStops)
          .where(inArray(schema.itineraryStops.tripTicketId, ttIds))
          .orderBy(asc(schema.itineraryStops.orderIndex), asc(schema.itineraryStops.id))
      : Promise.resolve([]),
    fileIds.length > 0
      ? db.select().from(schema.files).where(inArray(schema.files.id, fileIds))
      : Promise.resolve([]),
    driverUserIds.length > 0
      ? db
          .select({ id: schema.users.id, fullName: schema.users.fullName })
          .from(schema.users)
          .where(inArray(schema.users.id, driverUserIds))
      : Promise.resolve([]),
    travelOrderNumbers.length > 0
      ? db
          .select({
            ttId: schema.tripTickets.id,
            tripTicketNumber: schema.tripTickets.tripTicketNumber,
            travelOrderNo: schema.tripTickets.travelOrderNo,
            reqTravelOrderNo: schema.tripRequests.travelOrderNo,
            officeId: schema.tripTickets.officeId,
            plateNo: schema.vehicles.plateNo,
            brand: schema.vehicles.brand,
            model: schema.vehicles.model,
            borrowedPlateNo: schema.tripRequests.borrowedPlateNo,
            borrowedModel: schema.tripRequests.borrowedModel,
            driverName: schema.users.fullName,
            borrowedDriverName: schema.tripRequests.borrowedDriverName,
          })
          .from(schema.tripTickets)
          .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
          .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
          .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
          .where(
            or(
              inArray(schema.tripTickets.travelOrderNo, travelOrderNumbers),
              inArray(schema.tripRequests.travelOrderNo, travelOrderNumbers)
            )
          )
      : Promise.resolve([]),
    reqIds.length > 0
      ? db
          .select({
            tripRequestId: schema.tripRequestActivityLogs.tripRequestId,
            actionType: schema.tripRequestActivityLogs.actionType,
            summary: schema.tripRequestActivityLogs.summary,
            createdAt: schema.tripRequestActivityLogs.createdAt,
          })
          .from(schema.tripRequestActivityLogs)
          .where(inArray(schema.tripRequestActivityLogs.tripRequestId, reqIds))
          .orderBy(asc(schema.tripRequestActivityLogs.createdAt))
      : Promise.resolve([]),
  ]);

  const driverNameById = new Map(driverUsers.map((u) => [u.id, u.fullName]));
  const startedAtByReqId = new Map<number, Date>();
  for (const log of startActivityRows) {
    if (
      log.actionType === "dispatched" &&
      (log.summary || "").toLowerCase().includes("trip started by driver")
    ) {
      startedAtByReqId.set(log.tripRequestId, new Date(log.createdAt));
    }
  }

  const formatManilaDateTime = (d: Date | null | undefined): string | null => {
    if (!d || Number.isNaN(d.getTime())) return null;
    return d.toLocaleString("en-US", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const fileNameById = new Map(linkedFiles.map((f) => [f.id, f.originalFilename]));
  const stopsByTicketId = new Map<number, DriverStopRecord[]>();
  for (const s of allStops) {
    if (!s.tripTicketId) continue;
    const list = stopsByTicketId.get(s.tripTicketId) || [];
    list.push({
      id: s.id,
      orderIndex: s.orderIndex,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || "",
      arrivalTime: s.arrivalTime || "",
      kmsTravelled: s.kmsTravelled || 0,
      purpose: s.purpose || "",
    });
    stopsByTicketId.set(s.tripTicketId, list);
  }

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  let tripsCompleted = 0;
  let monthlyDistanceKm = 0;
  let totalDistanceKm = 0;
  let ratingSum = 0;
  let ratingCount = 0;

  const allTrips: DriverPortalTrip[] = ttRows.map(({ tt, req, veh, ris, liq, flog }) => {
    const status = tt.status as DriverPortalTrip["status"];
    const badge = mapTicketStatusBadge(status);
    const passengersList = parsePassengerList(tt.passengerNames || req.passengerNames);
    const startingOdometer =
      flog?.departureOdometer ?? liq?.startingOdometer ?? veh?.odometerKm ?? 0;

    const odometerPhotoId = flog?.odometerPhotoId ?? liq?.odometerPhotoId ?? null;
    const fuelReceiptFileId = flog?.fuelReceiptFileId ?? null;
    const requestedLiters =
      parseFloat(req.estimatedFuelLiters || ris?.allocatedLiters || "0") || 0;
    const netIssuedLiters = ris ? parseFloat(ris.netIssuedLiters || "0") || 0 : null;
    const allocatedLiters = requestedLiters > 0 ? requestedLiters : netIssuedLiters || 0;
    const fuelType = ris?.fuelType || req.fuelType || veh?.fuelType || "Diesel";
    const risNetIssuedNote =
      ris && netIssuedLiters !== null && Math.abs(netIssuedLiters - allocatedLiters) >= 0.05
        ? `RIS Net Issue: ${netIssuedLiters.toFixed(1)} L (tank deduction)`
        : null;

    const toKey = getGroupableTravelOrderKey(tt.travelOrderNo || req.travelOrderNo);
    const convoyCompanions: DriverConvoyCompanion[] = toKey
      ? convoyRows
          .filter(
            (c) =>
              c.ttId !== tt.id &&
              c.officeId === tt.officeId &&
              getGroupableTravelOrderKey(c.travelOrderNo || c.reqTravelOrderNo) === toKey
          )
          .map((c) => ({
            tripTicketNumber: c.tripTicketNumber,
            vehicleLabel: c.plateNo
              ? `${c.plateNo} (${c.brand || ""} ${c.model || ""})`.trim()
              : c.borrowedPlateNo
                ? `${c.borrowedPlateNo} (${c.borrowedModel || "Borrowed"})`
                : "Motorpool Unit",
            driverName: c.driverName || c.borrowedDriverName || "Assigned Driver",
          }))
      : [];

    const primaryDriverName =
      (tt.driverId ? driverNameById.get(tt.driverId) : null) ||
      req.borrowedDriverName ||
      null;
    const relayDriverName = tt.relayDriverId ? driverNameById.get(tt.relayDriverId) || null : null;
    const stops = stopsByTicketId.get(tt.id) || [];
    const actualDepartureLabel =
      formatManilaDateTime(startedAtByReqId.get(req.id)) ||
      (stops[0]?.departureTime ? `${formatDate(req.departureDate)} • ${stops[0].departureTime}` : null);
    const actualArrivalLabel =
      formatManilaDateTime(flog?.submittedAt ? new Date(flog.submittedAt) : null) ||
      (stops.length > 0 && stops[stops.length - 1]?.arrivalTime
        ? `${formatDate(req.returnDate)} • ${stops[stops.length - 1].arrivalTime}`
        : null);

    const loggedKm =
      liq?.totalDistanceKm ??
      (flog?.odometerDamaged
        ? flog.estimatedDistanceKm || 0
        : flog?.arrivalOdometer !== null && flog?.arrivalOdometer !== undefined
          ? Math.max(0, flog.arrivalOdometer - startingOdometer)
          : 0);

    if (status === "completed_awaiting_liquidation" || status === "liquidated_closed") {
      tripsCompleted += 1;
      totalDistanceKm += loggedKm;
      const depDate = new Date(req.departureDate);
      if (depDate.getMonth() === currentMonth && depDate.getFullYear() === currentYear) {
        monthlyDistanceKm += loggedKm;
      }
    }

    if (liq?.driverRatingOverall && liq.driverRatingOverall > 0) {
      ratingSum += liq.driverRatingOverall;
      ratingCount += 1;
    }

    const depIso = toIsoDateOnly(req.departureDate);
    const retIso = toIsoDateOnly(req.returnDate) || depIso;
    const depDateLabel = formatDate(req.departureDate);
    const retDateLabel = formatDate(req.returnDate);
    const isEmergencyFlag = Boolean(tt.isEmergency || req.isEmergency);

    const scheduleEval = evaluateDriverScheduleWindow({
      status,
      isEmergency: isEmergencyFlag,
      departureDateIso: depIso,
      returnDateIso: retIso,
      departureDateLabel: depDateLabel,
      returnDateLabel: retDateLabel,
      departureTimeRaw: req.departureTime,
      returnTimeRaw: req.returnTime,
    });

    return {
      tripTicketId: tt.id,
      tripRequestId: req.id,
      tripTicketNumber: tt.tripTicketNumber,
      requestNumber: req.requestNumber,
      travelOrderNo: tt.travelOrderNo || req.travelOrderNo || "Pending TO",
      requestingOffice: req.requestingOffice,
      officeShort: getOfficeShortcut(req.requestingOffice),
      destination: tt.destination || req.destination,
      purpose: tt.purpose || req.purpose,
      departureDateIso: depIso,
      returnDateIso: retIso,
      departureDateLabel: depDateLabel,
      departureTimeLabel: scheduleEval.departureTimeLabel,
      startTimeLabel: scheduleEval.startTimeLabel,
      returnTimeLabel: scheduleEval.returnTimeLabel,
      returnDateLabel: retDateLabel,
      actualDepartureLabel,
      actualArrivalLabel,
      isStartLocked: scheduleEval.isStartLocked,
      scheduleFlag: scheduleEval.scheduleFlag,
      scheduleFlagLabel: scheduleEval.scheduleFlagLabel,
      scheduleFlagReason: scheduleEval.scheduleFlagReason,
      status,
      statusLabel:
        scheduleEval.scheduleFlag === "lapsed_locked"
          ? "Schedule Lapsed"
          : badge.label,
      statusTone:
        scheduleEval.scheduleFlag === "lapsed_locked"
          ? "amber"
          : badge.tone,
      isEmergency: isEmergencyFlag,
      isRelayDriver: tt.relayDriverId === session.id && tt.driverId !== session.id,
      primaryDriverName,
      relayDriverName,
      convoyCompanions,
      vehicleId: veh?.id || null,
      vehicleLabel: veh
        ? `${veh.plateNo} (${veh.brand} ${veh.model})`
        : req.borrowedPlateNo
          ? `${req.borrowedPlateNo} (${req.borrowedModel || "Borrowed"})`
          : "Assigned Motorpool Unit",
      vehiclePlate: veh?.plateNo || req.borrowedPlateNo || "PGSO Pool",
      startingOdometer,
      risNumber: ris?.risNumber || null,
      allocatedFuelLabel: `${allocatedLiters.toFixed(1)} L ${fuelType}`,
      allocatedFuelLiters: allocatedLiters,
      risNetIssuedNote,
      passengerCount: Math.max(tt.passengerCount || req.passengerCount || 1, passengersList.length || 1),
      passengersList,
      stops,
      fieldLog: {
        departureOdometer: startingOdometer,
        arrivalOdometer: flog?.arrivalOdometer ?? liq?.endingOdometer ?? null,
        odometerDamaged: Boolean(flog?.odometerDamaged ?? liq?.hasOdometerOverride),
        estimatedDistanceKm: flog?.estimatedDistanceKm ?? null,
        odometerPhotoFileId: odometerPhotoId,
        odometerPhotoUrl: getEncryptedFileUrl(odometerPhotoId, { scope: "trip_ticket_doc" }),
        odometerPhotoName: odometerPhotoId ? fileNameById.get(odometerPhotoId) || "odometer.jpg" : null,
        fuelConsumedLiters:
          flog?.fuelConsumedLiters || liq?.actualFuelConsumedLiters || "",
        fuelReceiptNo: flog?.fuelReceiptNo || "",
        fuelReceiptFileId,
        fuelReceiptUrl: getEncryptedFileUrl(fuelReceiptFileId, { scope: "trip_ticket_doc" }),
        fuelReceiptName: fuelReceiptFileId ? fileNameById.get(fuelReceiptFileId) || "receipt.jpg" : null,
        passengerSignoffs: parseSignoffsJson(flog?.passengerSignoffsJson, passengersList),
        notes: flog?.notes || "",
        submittedAt: flog?.submittedAt ? new Date(flog.submittedAt).toISOString() : null,
      },
      liquidationSummary: liq
        ? {
            totalDistanceKm: liq.totalDistanceKm,
            actualFuelConsumedLiters: liq.actualFuelConsumedLiters,
            driverRatingOverall: liq.driverRatingOverall ?? null,
            liquidatedAtLabel: formatDate(liq.liquidatedAt),
          }
        : null,
    };
  });

  const activeCandidates = allTrips
    .filter((t) => t.status === "in_transit" || t.status === "scheduled")
    .sort((a, b) => a.departureDateIso.localeCompare(b.departureDateIso));
  const activeTrip =
    activeCandidates.find((t) => t.status === "in_transit") ||
    activeCandidates.find(
      (t) => t.status === "scheduled" && t.scheduleFlag !== "upcoming_future"
    ) ||
    null;
  const upcomingTrips = activeCandidates.filter(
    (t) => !activeTrip || t.tripTicketId !== activeTrip.tripTicketId
  );
  const historyTrips = allTrips.filter(
    (t) =>
      t.status === "completed_awaiting_liquidation" ||
      t.status === "liquidated_closed" ||
      t.status === "cancelled_pre_issuance" ||
      t.status === "voided_post_issuance"
  );

  let licenseStatus: DriverPortalProfile["licenseStatus"] = "missing";
  let licenseExpiryLabel: string | null = null;
  if (dbUser.licenseExpiry) {
    const exp = new Date(dbUser.licenseExpiry);
    const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    licenseExpiryLabel = formatDate(dbUser.licenseExpiry);
    if (diffDays < 0) licenseStatus = "expired";
    else if (diffDays <= 30) licenseStatus = "expiring_soon";
    else licenseStatus = "valid";
  }

  const profile: DriverPortalProfile = {
    id: dbUser.id,
    employeeId: dbUser.employeeId,
    fullName: dbUser.fullName,
    avatarText: dbUser.fullName.slice(0, 2).toUpperCase(),
    avatarUrl: getEncryptedFileUrl(dbUser.avatarImageId, { scope: "user_avatar" }),
    capitolOffice: dbUser.capitolOffice,
    position: dbUser.position || "Motorpool Driver",
    employmentType: dbUser.employmentType || "Regular / Plantilla",
    contactNumber: dbUser.contactNumber || null,
    email: dbUser.email,
    dutyStatus: dbUser.dutyStatus,
    licenseNo: dbUser.licenseNo || null,
    licenseType: dbUser.licenseType || null,
    licenseExpiryLabel,
    licenseStatus,
    licenseFrontUrl: getEncryptedFileUrl(dbUser.licenseFrontImageId, { scope: "driver_license" }),
    licenseBackUrl: getEncryptedFileUrl(dbUser.licenseBackImageId, { scope: "driver_license" }),
    medicalStatus: dbUser.medicalStatus || "Annual Physical Passed",
    assignedVehicleLabel: assignedVeh
      ? `${assignedVeh.plateNo} • ${assignedVeh.brand} ${assignedVeh.model}`
      : null,
    stats: {
      tripsCompleted,
      monthlyDistanceKm,
      totalDistanceKm,
      averageRating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(1)) : null,
      ratingCount,
    },
  };

  return {
    profile,
    activeTrip,
    upcomingTrips,
    historyTrips,
    allTrips,
  };
}
