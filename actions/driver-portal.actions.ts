"use server";

import { revalidatePath } from "next/cache";
import { asc, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  startDriverTripSchema,
  submitDriverFieldLogSchema,
  type SubmitDriverFieldLogInput,
} from "@/schemas/driver-portal.schema";
import type {
  DriverPassengerSignoff,
  DriverPortalData,
  DriverPortalProfile,
  DriverPortalTrip,
  DriverStopRecord,
} from "@/types/driver-portal.types";

function toIsoDateOnly(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const match = str.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : str;
}

function parsePassengerList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,\n;|]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseSignoffsJson(
  raw: string | null | undefined,
  basePassengers: string[]
): DriverPassengerSignoff[] {
  const existingMap = new Map<string, DriverPassengerSignoff>();
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.name === "string" && item.name.trim()) {
            existingMap.set(item.name.trim().toLowerCase(), {
              name: item.name.trim(),
              role: typeof item.role === "string" ? item.role : undefined,
              isExtra: Boolean(item.isExtra),
              signedAt: typeof item.signedAt === "string" ? item.signedAt : null,
              signatureDataUrl:
                typeof item.signatureDataUrl === "string" ? item.signatureDataUrl : null,
            });
          }
        }
      }
    } catch {
      // Fallback safely
    }
  }

  for (const name of basePassengers) {
    const key = name.toLowerCase();
    if (!existingMap.has(key)) {
      existingMap.set(key, {
        name,
        isExtra: false,
        signedAt: null,
        signatureDataUrl: null,
      });
    }
  }

  return Array.from(existingMap.values());
}

function mapTicketStatusBadge(status: DriverPortalTrip["status"]): {
  label: string;
  tone: DriverPortalTrip["statusTone"];
} {
  if (status === "in_transit") return { label: "In Transit", tone: "primary" };
  if (status === "scheduled") return { label: "Active / Scheduled", tone: "primary" };
  if (status === "completed_awaiting_liquidation") {
    return { label: "Pending Liquidation", tone: "amber" };
  }
  if (status === "liquidated_closed") return { label: "Liquidated", tone: "emerald" };
  return { label: "Cancelled", tone: "destructive" };
}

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
  const fileIds = Array.from(
    new Set(
      ttRows
        .flatMap((r) => [r.flog?.odometerPhotoId, r.flog?.fuelReceiptFileId, r.liq?.odometerPhotoId])
        .filter((id): id is number => typeof id === "number" && id > 0)
    )
  );

  const [allStops, linkedFiles] = await Promise.all([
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
  ]);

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
    const allocatedLiters =
      parseFloat(ris?.netIssuedLiters || req.estimatedFuelLiters || "0") || 0;
    const fuelType = ris?.fuelType || req.fuelType || veh?.fuelType || "Diesel";

    const stops = stopsByTicketId.get(tt.id) || [];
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
      departureDateIso: toIsoDateOnly(req.departureDate),
      departureDateLabel: formatDate(req.departureDate),
      departureTimeLabel: `${req.departureTime || "07:30"} - ${req.returnTime || "17:00"}`,
      returnDateLabel: formatDate(req.returnDate),
      status,
      statusLabel: badge.label,
      statusTone: badge.tone,
      isEmergency: Boolean(tt.isEmergency || req.isEmergency),
      isRelayDriver: tt.relayDriverId === session.id && tt.driverId !== session.id,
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

  const activeCandidates = allTrips.filter(
    (t) => t.status === "in_transit" || t.status === "scheduled"
  );
  const activeTrip =
    activeCandidates.find((t) => t.status === "in_transit") || activeCandidates[0] || null;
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

export async function startDriverTripAction(input: { tripTicketId: number }) {
  const session = await getSession();
  if (!session || (session.role !== "driver" && !session.isDriver && session.role !== "admin")) {
    return { success: false as const, error: "Unauthorized driver session." };
  }

  const parsed = startDriverTripSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Select a valid trip ticket." };
  }

  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, parsed.data.tripTicketId));

  if (!tt) {
    return { success: false as const, error: "Trip ticket not found." };
  }

  if (
    session.role !== "admin" &&
    tt.driverId !== session.id &&
    tt.relayDriverId !== session.id
  ) {
    return { success: false as const, error: "You are not assigned to this trip ticket." };
  }

  if (tt.status === "scheduled") {
    await db
      .update(schema.tripTickets)
      .set({ status: "in_transit" })
      .where(eq(schema.tripTickets.id, tt.id));

    await db
      .update(schema.tripRequests)
      .set({ status: "dispatched" })
      .where(eq(schema.tripRequests.id, tt.tripRequestId));

    await db
      .update(schema.users)
      .set({ dutyStatus: "on_duty" })
      .where(eq(schema.users.id, session.id));

    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "dispatched",
      actorName: session.fullName,
      actorRole: "Driver",
      summary: "Trip Started by Driver",
      note: `${tt.tripTicketNumber} departed from motorpool`,
    });
  }

  revalidatePath("/driver");
  revalidatePath(`/driver/trips/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/trip-tickets");
  revalidatePath("/ro/requests");

  return {
    success: true as const,
    message: `${tt.tripTicketNumber} marked as In Transit.`,
  };
}

export async function submitDriverFieldLogAction(input: SubmitDriverFieldLogInput) {
  const session = await getSession();
  if (!session || (session.role !== "driver" && !session.isDriver && session.role !== "admin")) {
    return { success: false as const, error: "Unauthorized driver session." };
  }

  const parsed = submitDriverFieldLogSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Please check your trip log entries.",
    };
  }

  const data = parsed.data;
  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  if (!tt) {
    return { success: false as const, error: "Trip ticket not found." };
  }

  if (
    session.role !== "admin" &&
    tt.driverId !== session.id &&
    tt.relayDriverId !== session.id
  ) {
    return { success: false as const, error: "You are not assigned to this trip ticket." };
  }

  if (tt.status === "liquidated_closed") {
    return {
      success: false as const,
      error: "This Trip Ticket is already liquidated and closed.",
    };
  }

  if (data.markCompleted && !data.odometerDamaged) {
    if (data.arrivalOdometer === null || data.arrivalOdometer < data.departureOdometer) {
      return {
        success: false as const,
        error: "Return odometer reading must be greater than or equal to departure odometer.",
      };
    }
  }

  const [existingLog] = await db
    .select()
    .from(schema.driverFieldLogs)
    .where(eq(schema.driverFieldLogs.tripTicketId, tt.id));

  const payloadValues = {
    driverId: session.id,
    departureOdometer: data.departureOdometer,
    arrivalOdometer: data.arrivalOdometer,
    odometerDamaged: data.odometerDamaged,
    estimatedDistanceKm: data.estimatedDistanceKm,
    odometerPhotoId: data.odometerPhotoFileId,
    fuelConsumedLiters: data.fuelConsumedLiters || null,
    fuelReceiptNo: data.fuelReceiptNo || null,
    fuelReceiptFileId: data.fuelReceiptFileId,
    passengerSignoffsJson: JSON.stringify(data.passengerSignoffs),
    notes: data.notes || null,
    ...(data.markCompleted ? { submittedAt: new Date() } : {}),
  };

  if (existingLog) {
    await db
      .update(schema.driverFieldLogs)
      .set(payloadValues)
      .where(eq(schema.driverFieldLogs.id, existingLog.id));
  } else {
    await db.insert(schema.driverFieldLogs).values({
      tripTicketId: tt.id,
      ...payloadValues,
    });
  }

  // Replace itinerary stops cleanly
  await db
    .delete(schema.itineraryStops)
    .where(eq(schema.itineraryStops.tripTicketId, tt.id));

  for (let i = 0; i < data.stops.length; i++) {
    const s = data.stops[i];
    await db.insert(schema.itineraryStops).values({
      tripTicketId: tt.id,
      tripRequestId: tt.tripRequestId,
      orderIndex: i + 1,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || null,
      arrivalTime: s.arrivalTime || null,
      kmsTravelled: s.kmsTravelled || 0,
      purpose: s.purpose || (s.stopCategory ? `[${s.stopCategory}]` : null),
    });
  }

  // Sync extra passengers added by driver into tripRequests & tripTickets
  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, tt.tripRequestId));

  if (req) {
    const existingNames = parsePassengerList(tt.passengerNames || req.passengerNames);
    const mergedNames = [...existingNames];
    for (const p of data.passengerSignoffs) {
      if (!mergedNames.some((n) => n.toLowerCase() === p.name.trim().toLowerCase())) {
        mergedNames.push(p.name.trim());
      }
    }
    const nextPassengerNames = mergedNames.join(", ");
    const nextCount = Math.max(tt.passengerCount || 1, mergedNames.length);

    await db
      .update(schema.tripTickets)
      .set({
        passengerNames: nextPassengerNames || tt.passengerNames,
        passengerCount: nextCount,
        ...(data.markCompleted ? { status: "completed_awaiting_liquidation" } : {}),
      })
      .where(eq(schema.tripTickets.id, tt.id));

    await db
      .update(schema.tripRequests)
      .set({
        passengerNames: nextPassengerNames || req.passengerNames,
        passengerCount: nextCount,
        ...(data.markCompleted ? { status: "completed" } : {}),
      })
      .where(eq(schema.tripRequests.id, req.id));
  }

  if (data.markCompleted) {
    await db
      .update(schema.users)
      .set({ dutyStatus: "standby" })
      .where(eq(schema.users.id, session.id));

    const netKm = data.odometerDamaged
      ? data.estimatedDistanceKm || 0
      : Math.max(0, (data.arrivalOdometer || 0) - data.departureOdometer);

    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "completed",
      actorName: session.fullName,
      actorRole: "Driver",
      summary: "Driver Field Log & Itinerary Submitted",
      note: `${netKm} km • ${data.stops.length} stop(s)${data.fuelConsumedLiters ? ` • ${data.fuelConsumedLiters} L fuel` : ""}`,
    });
  }

  revalidatePath("/driver");
  revalidatePath("/driver/history");
  revalidatePath(`/driver/trips/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/trip-tickets");
  revalidatePath("/ro/requests");
  revalidatePath("/dashboard");

  return {
    success: true as const,
    message: data.markCompleted
      ? `Field log for ${tt.tripTicketNumber} synced to PGSO & RO for liquidation.`
      : `Draft progress saved for ${tt.tripTicketNumber}.`,
  };
}
