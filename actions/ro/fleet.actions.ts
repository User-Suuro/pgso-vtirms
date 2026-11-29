"use server";

import { and, desc, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { getEncryptedFileUrl } from "@/lib/file-security";
import type {
  RoFleetBookingRecord,
  RoFleetDriverRecord,
  RoFleetVehicleRecord,
  RoMyFleetPageData,
} from "@/types/ro.types";
import {
  mapQueueStatus,
  parseHourNumber,
  resolveRoOfficeContext,
  toIsoDateOnly,
} from "./ro.helpers";

/**
 * Loads isolated Requesting Office fleet vehicles, office drivers,
 * and scheduled/active trip bookings for the My Fleet screen.
 */
export async function getRoFleetPageDataAction(): Promise<RoMyFleetPageData> {
  const { officeId, officeName, officeShort, officeWhere } =
    await resolveRoOfficeContext();

  const [allVehicles, allRegs, allInsurances, allDrivers, reqRows] = await Promise.all([
    db.select().from(schema.vehicles),
    db.select().from(schema.registrations),
    db.select().from(schema.insurances),
    db
      .select()
      .from(schema.users)
      .where(
        or(
          eq(schema.users.role, "driver"),
          and(
            eq(schema.users.isDriver, true),
            isNotNull(schema.users.licenseNo),
            ne(schema.users.licenseNo, "")
          )
        )
      ),
    db
      .select({
        req: schema.tripRequests,
        veh: schema.vehicles,
        drv: schema.users,
      })
      .from(schema.tripRequests)
      .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
      .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
      .where(and(officeWhere))
      .orderBy(desc(schema.tripRequests.departureDate)),
  ]);

  const officeVehiclesRaw = allVehicles.filter(
    (v) =>
      (officeId && v.officeId === officeId) ||
      v.assignedOffice.toLowerCase() === officeName.toLowerCase() ||
      getOfficeShortcut(v.assignedOffice).toLowerCase() === officeShort.toLowerCase()
  );

  const officeDriversRaw = allDrivers.filter(
    (d) =>
      d.isActive &&
      ((officeId && d.officeId === officeId) ||
        d.capitolOffice.toLowerCase() === officeName.toLowerCase() ||
        getOfficeShortcut(d.capitolOffice).toLowerCase() === officeShort.toLowerCase())
  );

  const nonDraftReqs = reqRows.filter(
    (r) => r.req.status !== "draft" && r.req.status !== "cancelled"
  );
  const reqIds = nonDraftReqs.map((r) => r.req.id);

  const [ttRows, activeFleetTickets] = await Promise.all([
    reqIds.length > 0
      ? db
          .select({
            tt: schema.tripTickets,
            veh: schema.vehicles,
            drv: schema.users,
            liq: schema.tripLiquidations,
          })
          .from(schema.tripTickets)
          .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
          .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
          .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
          .where(inArray(schema.tripTickets.tripRequestId, reqIds))
      : Promise.resolve([]),
    db
      .select({
        tt: schema.tripTickets,
      })
      .from(schema.tripTickets)
      .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"])),
  ]);

  const ttByReqId = new Map<number, (typeof ttRows)[number]>();
  for (const row of ttRows) {
    ttByReqId.set(row.tt.tripRequestId, row);
  }

  const latestRegByVeh = new Map<number, schema.Registration>();
  for (const reg of [...allRegs].sort((a, b) => b.id - a.id)) {
    const curr = latestRegByVeh.get(reg.vehicleId);
    if (!curr || (curr.documentStatus === "pending_documents" && reg.documentStatus === "complete")) {
      latestRegByVeh.set(reg.vehicleId, reg);
    }
  }

  const latestInsByVeh = new Map<number, schema.Insurance>();
  for (const ins of [...allInsurances].sort((a, b) => b.id - a.id)) {
    const curr = latestInsByVeh.get(ins.vehicleId);
    if (!curr || (curr.documentStatus === "pending_documents" && ins.documentStatus === "complete")) {
      latestInsByVeh.set(ins.vehicleId, ins);
    }
  }

  const vehicles: RoFleetVehicleRecord[] = officeVehiclesRaw.map((v) => {
    const activeMission = activeFleetTickets.find((r) => r.tt.vehicleId === v.id);
    const totalTripsCount = ttRows.filter((r) => r.tt.vehicleId === v.id).length;
    const reg = latestRegByVeh.get(v.id);
    const ins = latestInsByVeh.get(v.id);

    const isHold =
      v.status === "unserviceable" || v.status === "condemned" || v.status === "inactive";
    const isRepair = v.status === "under_repair";
    const isOnTrip = activeMission?.tt.status === "in_transit";
    const isReserved = activeMission?.tt.status === "scheduled";

    const operationalStatus = isOnTrip
      ? "On Trip"
      : isReserved
        ? "Scheduled"
        : isRepair
          ? "Under Repair"
          : isHold
            ? "Compliance Hold"
            : "Standby";

    const operationalTone: RoFleetVehicleRecord["operationalTone"] = isHold
      ? "destructive"
      : isRepair
        ? "amber"
        : isOnTrip || isReserved
          ? "primary"
          : "emerald";

    const ltoStatusLabel =
      v.status === "exempt_active"
        ? "LTO Exempt"
        : v.status === "compliant_active"
          ? "LTO Valid"
          : v.status === "expiring_soon"
            ? "Expiring Soon"
            : "Compliance Hold";

    const gsisStatusLabel = !ins
      ? "No Policy"
      : ins.status === "expired"
        ? "GSIS Expired"
        : ins.status === "expiring_soon"
          ? "Expiring Soon"
          : ins.status === "one_time_initial"
            ? "Initial Cover"
            : "GSIS Valid";

    const gsisExpiryLabel = !ins
      ? "Not Recorded"
      : ins.expiryDate
        ? formatDate(ins.expiryDate)
        : gsisStatusLabel;

    return {
      id: v.id,
      plateNo: v.plateNo,
      brand: v.brand,
      model: v.model,
      vehicleType: v.vehicleType,
      fuelType: v.fuelType,
      operationalStatus,
      operationalTone,
      ltoStatusLabel,
      ltoExpiryLabel: reg?.expiryDate ? formatDate(reg.expiryDate) : ltoStatusLabel,
      gsisStatusLabel,
      gsisExpiryLabel,
      odometerKm: v.odometerKm || 0,
      fuelBalanceLiters: v.fuelBalanceLiters || "0.0",
      chassisNo: v.chassisNo,
      engineNo: v.engineNo,
      yearModel: v.yearModel || null,
      currentMissionLabel: activeMission
        ? `${activeMission.tt.tripTicketNumber} • ${activeMission.tt.destination}`
        : null,
      totalTripsCount,
    };
  });

  const vehicleById = new Map(allVehicles.map((v) => [v.id, v]));

  const drivers: RoFleetDriverRecord[] = officeDriversRaw.map((d) => {
    const activeMission = activeFleetTickets.find(
      (r) => r.tt.driverId === d.id || r.tt.relayDriverId === d.id
    );
    const driverTrips = ttRows.filter(
      (r) => r.tt.driverId === d.id || r.tt.relayDriverId === d.id
    );
    const ratings = driverTrips
      .map((r) => r.liq?.driverRatingOverall)
      .filter((val): val is number => typeof val === "number" && val > 0);
    const avgRating =
      ratings.length > 0
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
        : null;

    const assignedVeh = d.assignedVehicleId ? vehicleById.get(d.assignedVehicleId) : null;

    const dutyLabel = activeMission?.tt.status === "in_transit"
      ? "On Trip"
      : d.dutyStatus === "on_leave"
        ? "On Leave"
        : d.dutyStatus === "on_duty"
          ? "On Duty"
          : "Standby";

    const dutyTone: RoFleetDriverRecord["dutyTone"] =
      d.dutyStatus === "on_leave"
        ? "amber"
        : activeMission?.tt.status === "in_transit" || d.dutyStatus === "on_duty"
          ? "primary"
          : "emerald";

    return {
      id: d.id,
      fullName: d.fullName,
      employeeId: d.employeeId,
      avatarUrl: getEncryptedFileUrl(d.avatarImageId, { scope: "user_avatar" }),
      employmentType: d.employmentType || "Regular / Plantilla",
      dutyStatus: d.dutyStatus,
      dutyLabel,
      dutyTone,
      licenseNo: d.licenseNo || "On File",
      licenseType: d.licenseType || "Professional",
      licenseExpiryLabel: d.licenseExpiry ? formatDate(d.licenseExpiry) : "Valid",
      contactNumber: d.contactNumber || "PGSO Dispatch Line",
      assignedVehiclePlate: assignedVeh?.plateNo || null,
      currentMissionLabel: activeMission
        ? `${activeMission.tt.tripTicketNumber} • ${activeMission.tt.destination}`
        : null,
      avgRating,
      ratedTripsCount: ratings.length,
      totalTripsCount: driverTrips.length,
    };
  });

  const bookings: RoFleetBookingRecord[] = nonDraftReqs
    .map(({ req, veh, drv }) => {
      const linked = ttByReqId.get(req.id);
      if (
        linked?.tt.status === "cancelled_pre_issuance" ||
        linked?.tt.status === "voided_post_issuance"
      ) {
        return null;
      }

      const activeVeh = linked?.veh || veh;
      const activeDrv = linked?.drv || drv;
      const startIso = toIsoDateOnly(req.departureDate);
      const endIso = toIsoDateOnly(req.returnDate) || startIso;
      const startHour = parseHourNumber(req.departureTime, 8);
      const endHour = Math.max(startHour + 1, parseHourNumber(req.returnTime, 17));
      const statusMeta = mapQueueStatus(
        req.status,
        linked?.tt.status || null,
        Boolean(req.isEmergency),
        Boolean(linked?.liq)
      );

      return {
        id: req.id,
        identifier: linked?.tt.tripTicketNumber || req.requestNumber,
        requestNumber: req.requestNumber,
        tripTicketNumber: linked?.tt.tripTicketNumber || null,
        destination: req.destination,
        purpose: req.purpose,
        requesterName: req.requesterName,
        vehicleId: activeVeh?.id || null,
        vehicleLabel: activeVeh
          ? `${activeVeh.plateNo} • ${activeVeh.brand} ${activeVeh.model}`
          : req.borrowedPlateNo
            ? `${req.borrowedPlateNo} • ${req.borrowedModel || "Borrowed Unit"}`
            : "PGSO Pool Request",
        driverId: activeDrv?.id || null,
        driverLabel: activeDrv
          ? activeDrv.fullName
          : req.borrowedDriverName || "PGSO Pool Chauffeur",
        startDateIso: startIso,
        endDateIso: endIso,
        startHour,
        endHour,
        timeRangeLabel: `${req.departureTime || "07:30"} - ${req.returnTime || "17:00"}`,
        statusLabel: statusMeta.statusLabel,
        statusTone:
          statusMeta.statusTone === "destructive" ? "amber" : statusMeta.statusTone,
      };
    })
    .filter((b): b is RoFleetBookingRecord => Boolean(b));

  return {
    officeName,
    officeShort,
    kpis: {
      assignedUnitsCount: vehicles.length,
      standbyCount: vehicles.filter((v) => v.operationalStatus === "Standby").length,
      onTripCount: vehicles.filter(
        (v) => v.operationalStatus === "On Trip" || v.operationalStatus === "Scheduled"
      ).length,
      driversCount: drivers.length,
    },
    vehicles,
    drivers,
    bookings,
  };
}
