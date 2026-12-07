"use server";

import { eq, desc, and, or, inArray } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkDatabaseConnection } from "@/lib/db-health";
import { isPgsoRequestingOffice } from "@/lib/trip-liquidation-mode";
import type {
  TripTicketsPageData,
  TripRequestWithDetails,
  ActiveDispatchRecord,
  LiquidationDueRecord,
  MasterArchiveRecord,
  AvailableVehicleOption,
  AvailableDriverOption,
  CreateTripTicketOptions,
} from "@/types/trip-ticket.types";
import {
  buildManilaDateTimeMs,
  doManilaTimeWindowsOverlap,
  toISODateOnly,
} from "./trip-ticket.helpers";

export async function getTripTicketsAction(): Promise<TripTicketsPageData> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  // 1. Pending Requests (pending_dispatch, deficiency_flagged, approved)
  const pendingRequestsRaw = await db
    .select({
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
    .where(
      inArray(schema.tripRequests.status, [
        "pending_executive",
        "pending_dispatch",
        "deficiency_flagged",
        "approved",
      ])
    )
    .orderBy(desc(schema.tripRequests.createdAt));

  const pendingRequests: TripRequestWithDetails[] = pendingRequestsRaw.map(({ req, veh, drv }) => ({
    id: req.id,
    requestNumber: req.requestNumber,
    requestType: req.requestType,
    officeId: req.officeId,
    requestingOffice: req.requestingOffice,
    requesterName: req.requesterName,
    purpose: req.purpose,
    destination: req.destination,
    departureDate: toISODateOnly(req.departureDate),
    departureTime: req.departureTime,
    returnDate: toISODateOnly(req.returnDate),
    returnTime: req.returnTime,
    passengerCount: req.passengerCount,
    passengerNames: req.passengerNames,
    requestedVehicleId: req.requestedVehicleId,
    requestedDriverId: req.requestedDriverId,
    assignedPlateNo: veh?.plateNo || null,
    assignedVehicleModel: veh ? `${veh.brand} ${veh.model}` : null,
    assignedDriverName: drv?.fullName || null,
    borrowedLendingOffice: req.borrowedLendingOffice,
    borrowedPlateNo: req.borrowedPlateNo,
    borrowedModel: req.borrowedModel,
    borrowedDriverName: req.borrowedDriverName,
    travelOrderNo: req.travelOrderNo,
    travelOrderGroupId: req.travelOrderGroupId || null,
    trackingSlipNo: req.trackingSlipNo,
    estimatedFuelLiters: req.estimatedFuelLiters,
    fuelType: req.fuelType,
    approvalMode: req.approvalMode,
    isCivilianLending: Boolean(req.isCivilianLending),
    officeHeadApprovedAt: req.officeHeadApprovedAt ? new Date(req.officeHeadApprovedAt).toISOString() : null,
    executiveApprovedAt: req.executiveApprovedAt ? new Date(req.executiveApprovedAt).toISOString() : null,
    executiveApprovedByTitle: req.executiveApprovedByTitle || null,
    isWalkIn: Boolean(req.isWalkIn),
    isEmergency: Boolean(req.isEmergency),
    status: req.status,
    deficiencyReason: req.deficiencyReason,
    deficiencyRemarks: req.deficiencyRemarks,
    createdAt: req.createdAt ? new Date(req.createdAt).toISOString() : "",
    updatedAt: req.updatedAt ? new Date(req.updatedAt).toISOString() : "",
  }));

  // 2. Active Dispatches (in_transit, scheduled)
  const activeDispatchesRaw = await db
    .select({
      tt: schema.tripTickets,
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
      ris: schema.risIssuances,
    })
    .from(schema.tripTickets)
    .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
    .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"]))
    .orderBy(desc(schema.tripTickets.createdAt));

  const activeDispatches: ActiveDispatchRecord[] = activeDispatchesRaw.map(
    ({ tt, req, veh, drv, ris }) => ({
      id: tt.id,
      tripTicketNumber: tt.tripTicketNumber,
      tripRequestId: tt.tripRequestId,
      requestNumber: req.requestNumber,
      requestingOffice: req.requestingOffice,
      isCivilianLending: Boolean(req.isCivilianLending),
      purpose: tt.purpose,
      destination: tt.destination,
      vehicleId: tt.vehicleId,
      plateNo: veh?.plateNo || req.borrowedPlateNo || "Unassigned",
      vehicleModel: veh ? `${veh.brand} ${veh.model}` : req.borrowedModel || "Official Vehicle",
      vehicleType: veh?.vehicleType,
      fuelType: veh?.fuelType || ris?.fuelType || "Diesel",
      driverId: tt.driverId,
      driverName: drv?.fullName || req.borrowedDriverName || "Designated Driver",
      relayDriverId: tt.relayDriverId,
      travelOrderNo: tt.travelOrderNo || req.travelOrderNo,
      travelOrderGroupId: req.travelOrderGroupId || null,
      departureDateTime: tt.departureDateTime
        ? new Date(tt.departureDateTime).toISOString()
        : req.departureDate
          ? (() => {
            if (req.departureTime) {
              const d = new Date(`${toISODateOnly(req.departureDate)} ${req.departureTime}`);
              if (!isNaN(d.getTime())) return d.toISOString();
            }
            return new Date(req.departureDate).toISOString();
          })()
          : null,
      returnDateTime: tt.returnDateTime
        ? new Date(tt.returnDateTime).toISOString()
        : req.returnDate
          ? (() => {
            if (req.returnTime) {
              const d = new Date(`${toISODateOnly(req.returnDate)} ${req.returnTime}`);
              if (!isNaN(d.getTime())) return d.toISOString();
            }
            return new Date(req.returnDate).toISOString();
          })()
          : null,
      passengerCount: tt.passengerCount,
      passengerNames: tt.passengerNames || req.passengerNames,
      risNumber: ris?.risNumber || null,
      fuelReleasedLiters: ris?.netIssuedLiters || null,
      isPgsoPoolAsset: Boolean(
        req.requestType === "pgso_pool" ||
          isPgsoRequestingOffice(veh?.assignedOffice) ||
          isPgsoRequestingOffice(drv?.capitolOffice)
      ),
      status: tt.status,
      createdAt: tt.createdAt ? new Date(tt.createdAt).toISOString() : "",
    })
  );

  // 3. Liquidation Audits Due (completed_awaiting_liquidation)
  const liquidationDuesRaw = await db
    .select({
      tt: schema.tripTickets,
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
      ris: schema.risIssuances,
      liq: schema.tripLiquidations,
    })
    .from(schema.tripTickets)
    .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
    .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
    .where(eq(schema.tripTickets.status, "completed_awaiting_liquidation"))
    .orderBy(desc(schema.tripTickets.updatedAt));

  const dueTtIds = liquidationDuesRaw.map((r) => r.tt.id);
  const dueReqIds = liquidationDuesRaw.map((r) => r.tt.tripRequestId).filter(Boolean) as number[];

  const stopsForDues =
    dueTtIds.length > 0 || dueReqIds.length > 0
      ? await db
        .select()
        .from(schema.itineraryStops)
        .where(
          or(
            dueTtIds.length > 0 ? inArray(schema.itineraryStops.tripTicketId, dueTtIds) : undefined,
            dueReqIds.length > 0 ? inArray(schema.itineraryStops.tripRequestId, dueReqIds) : undefined
          )
        )
        .orderBy(schema.itineraryStops.orderIndex)
      : [];

  const liquidationDues: LiquidationDueRecord[] = liquidationDuesRaw.map(
    ({ tt, req, veh, drv, ris, liq }) => {
      const stops = stopsForDues
        .filter((s) => s.tripTicketId === tt.id || (s.tripRequestId && s.tripRequestId === tt.tripRequestId))
        .map((s) => ({
          id: s.id,
          tripTicketId: s.tripTicketId || tt.id,
          tripRequestId: s.tripRequestId || tt.tripRequestId || undefined,
          orderIndex: s.orderIndex,
          tripDate: s.tripDate || undefined,
          fromPlace: s.fromPlace,
          toPlace: s.toPlace,
          departureTime: s.departureTime || undefined,
          arrivalTime: s.arrivalTime || undefined,
          kmsTravelled: s.kmsTravelled,
          purpose: s.purpose || undefined,
        }));

      return {
        id: tt.id,
        tripTicketNumber: tt.tripTicketNumber,
        tripRequestId: tt.tripRequestId,
        requestNumber: req.requestNumber,
        travelOrderNo: tt.travelOrderNo || req.travelOrderNo || null,
        travelOrderGroupId: req.travelOrderGroupId || null,
        requestingOffice: req.requestingOffice,
        isCivilianLending: Boolean(req.isCivilianLending),
        destination: tt.destination,
        purpose: tt.purpose,
        plateNo: veh?.plateNo || req.borrowedPlateNo || "Official Vehicle",
        vehicleModel: veh ? `${veh.brand} ${veh.model}` : req.borrowedModel || "Pool Vehicle",
        driverName: drv?.fullName || req.borrowedDriverName || "Assigned Driver",
        travelDates: `${req.departureDate ? String(req.departureDate) : ""} – ${req.returnDate ? String(req.returnDate) : ""}`,
        risNumber: ris?.risNumber || null,
        allocatedFuelLiters: ris?.netIssuedLiters || "0.0",
        fuelType: ris?.fuelType || "Diesel",
        tankDeductionLiters: ris?.tankDeductionLiters || "0.0",
        status: tt.status,
        departureDateTime: tt.departureDateTime ? new Date(tt.departureDateTime).toISOString() : null,
        returnDateTime: tt.returnDateTime ? new Date(tt.returnDateTime).toISOString() : null,
        odometerKm: veh?.odometerKm || 0,
        hasRoSubmission: Boolean(liq),
        itineraryStops: stops,
      };
    }
  );

  // 4. Master Historical Archive (liquidated_closed, cancelled_pre_issuance, voided_post_issuance)
  const masterArchivesRaw = await db
    .select({
      tt: schema.tripTickets,
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
      ris: schema.risIssuances,
      liq: schema.tripLiquidations,
    })
    .from(schema.tripTickets)
    .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
    .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
    .where(
      inArray(schema.tripTickets.status, [
        "liquidated_closed",
        "cancelled_pre_issuance",
        "voided_post_issuance",
      ])
    )
    .orderBy(desc(schema.tripTickets.updatedAt));

  const archivedRequestIds = new Set(masterArchivesRaw.map(({ req }) => req.id));

  // Also include pre-dispatch cancelled/rejected/invalidated trip requests (no trip_tickets row yet)
  const cancelledReqsRaw = await db
    .select({
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
    .where(eq(schema.tripRequests.status, "cancelled"))
    .orderBy(desc(schema.tripRequests.updatedAt));

  const cancelledReqArchives: MasterArchiveRecord[] = cancelledReqsRaw
    .filter(({ req }) => !archivedRequestIds.has(req.id))
    .map(({ req, veh, drv }) => ({
      id: -req.id,
      tripTicketNumber: req.requestNumber,
      travelOrderNo: req.travelOrderNo,
      travelOrderGroupId: req.travelOrderGroupId || null,
      requestNumber: req.requestNumber,
      requestingOffice: req.requestingOffice,
      requestType: req.requestType,
      purpose: req.purpose,
      destination: req.destination,
      plateNo: veh?.plateNo || req.borrowedPlateNo || "N/A",
      vehicleModel: veh
        ? `${veh.brand} ${veh.model}`
        : req.borrowedModel || "Official Vehicle",
      driverName: drv?.fullName || req.borrowedDriverName || "Assigned Driver",
      travelDates: `${toISODateOnly(req.departureDate)} – ${toISODateOnly(req.returnDate)}`,
      fuelReleased: "0 L (Not Issued)",
      fuelCost: null,
      actualDistanceKm: null,
      excessFuelCredit: null,
      finalStatus: req.deficiencyReason || "Cancelled Pre-Issuance",
      status: "cancelled_pre_issuance",
      cancellationReason: req.deficiencyRemarks || req.deficiencyReason || null,
      liquidatedAt: null,
      liquidatedBy: null,
      createdAt: req.updatedAt
        ? new Date(req.updatedAt).toISOString()
        : req.createdAt
          ? new Date(req.createdAt).toISOString()
          : "",
    }));

  const masterArchives: MasterArchiveRecord[] = [
    ...masterArchivesRaw.map(
      ({ tt, req, veh, drv, ris, liq }): MasterArchiveRecord => ({
        id: tt.id,
        tripTicketNumber: tt.tripTicketNumber,
        travelOrderNo: tt.travelOrderNo || req.travelOrderNo,
        travelOrderGroupId: req.travelOrderGroupId || null,
        requestNumber: req.requestNumber,
        requestingOffice: req.requestingOffice,
        requestType: req.requestType,
        purpose: tt.purpose,
        destination: tt.destination,
        plateNo: veh?.plateNo || req.borrowedPlateNo || "N/A",
        vehicleModel: veh ? `${veh.brand} ${veh.model}` : req.borrowedModel || "Official Vehicle",
        driverName: drv?.fullName || req.borrowedDriverName || "Assigned Driver",
        travelDates: `${req.departureDate ? String(req.departureDate) : ""} – ${req.returnDate ? String(req.returnDate) : ""}`,
        fuelReleased: ris ? `${ris.netIssuedLiters} L (${ris.risNumber})` : "0 L (Not Issued)",
        fuelCost: liq?.fuelCost || null,
        actualDistanceKm: liq?.totalDistanceKm || null,
        excessFuelCredit: liq?.excessFuelCreditedLiters ? `+${liq.excessFuelCreditedLiters} L` : null,
        finalStatus:
          tt.status === "liquidated_closed"
            ? "COA Audited & Closed"
            : tt.status === "cancelled_pre_issuance"
              ? "Cancelled Pre-Issuance"
              : "Voided (RIS Surrendered)",
        status: tt.status,
        cancellationReason: tt.cancellationReason,
        liquidatedAt: liq?.liquidatedAt ? new Date(liq.liquidatedAt).toISOString() : null,
        liquidatedBy: liq?.liquidatedBy || null,
        createdAt: tt.createdAt ? new Date(tt.createdAt).toISOString() : "",
      })
    ),
    ...cancelledReqArchives,
  ].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

  // 5. Available Vehicles (compliant_active, exempt_active)
  const availableVehiclesRaw = await db
    .select({
      id: schema.vehicles.id,
      plateNo: schema.vehicles.plateNo,
      brand: schema.vehicles.brand,
      model: schema.vehicles.model,
      yearModel: schema.vehicles.yearModel,
      vehicleType: schema.vehicles.vehicleType,
      fuelType: schema.vehicles.fuelType,
      status: schema.vehicles.status,
      assignedOffice: schema.vehicles.assignedOffice,
      odometerKm: schema.vehicles.odometerKm,
      fuelBalanceLiters: schema.vehicles.fuelBalanceLiters,
    })
    .from(schema.vehicles)
    .where(
      inArray(schema.vehicles.status, [
        "compliant_active",
        "exempt_active",
        "expiring_soon",
      ])
    )
    .orderBy(schema.vehicles.plateNo);

  const availableVehicles: AvailableVehicleOption[] = availableVehiclesRaw.map((v) => ({
    ...v,
  }));

  // 6. Available Drivers
  const availableDriversRaw = await db
    .select({
      id: schema.users.id,
      fullName: schema.users.fullName,
      employeeId: schema.users.employeeId,
      dutyStatus: schema.users.dutyStatus,
      licenseNo: schema.users.licenseNo,
      licenseExpiry: schema.users.licenseExpiry,
      employmentType: schema.users.employmentType,
    })
    .from(schema.users)
    .where(eq(schema.users.role, "driver"))
    .orderBy(schema.users.fullName);

  const availableDrivers: AvailableDriverOption[] = availableDriversRaw.map((d) => ({
    id: d.id,
    fullName: d.fullName,
    employeeId: d.employeeId,
    dutyStatus: d.dutyStatus,
    licenseNo: d.licenseNo,
    licenseExpiry: d.licenseExpiry ? String(d.licenseExpiry) : null,
    employmentType: d.employmentType,
  }));

  // 7. Offices list
  const officesRaw = await db
    .select({
      id: schema.offices.id,
      name: schema.offices.officeName,
      shortCode: schema.offices.shortCode,
    })
    .from(schema.offices)
    .orderBy(schema.offices.officeName);

  const inSystemRequests = pendingRequests.filter((r) => !r.isWalkIn);
  const walkInRequests = pendingRequests.filter((r) => r.isWalkIn);

  return {
    pendingRequests: inSystemRequests,
    walkInRequests,
    activeDispatches,
    liquidationDues,
    masterArchives,
    availableVehicles,
    availableDrivers,
    offices: officesRaw,
    stats: {
      pendingCount: inSystemRequests.length,
      walkInCount: walkInRequests.length,
      activeCount: activeDispatches.length,
      liquidationCount: liquidationDues.length,
      archiveCount: masterArchives.length,
    },
  };
}

/**
 * Retrieves dropdown options (offices, pool vehicles, qualified drivers)
 * needed for Walk-In and TTP Request Review / Dispatch pages.
 * Automatically filters out vehicles and drivers already assigned to sibling
 * convoy units or overlapping scheduled / in-transit dispatches.
 */
function formatShortIsoLabel(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const parsed = new Date(y, m - 1, d, 12, 0, 0);
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export async function getCreateTripTicketOptionsAction(scheduleFilter?: {
  departureDate?: string;
  returnDate?: string;
  departureTime?: string;
  returnTime?: string;
  travelOrderNo?: string | null;
  excludeRequestId?: number;
  currentVehicleId?: number | null;
  currentDriverId?: number | null;
}): Promise<CreateTripTicketOptions> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const [officesRaw, vehiclesRaw, driversRaw, activeTickets, queuedRequests] =
    await Promise.all([
      db
        .select({
          id: schema.offices.id,
          name: schema.offices.officeName,
          shortCode: schema.offices.shortCode,
        })
        .from(schema.offices),

      db.select().from(schema.vehicles),

      db
        .select()
        .from(schema.users)
        .where(
          and(
            eq(schema.users.role, "driver"),
            eq(schema.users.isActive, true)
          )
        ),

      db
        .select({
          tt: schema.tripTickets,
          req: schema.tripRequests,
        })
        .from(schema.tripTickets)
        .innerJoin(
          schema.tripRequests,
          eq(schema.tripTickets.tripRequestId, schema.tripRequests.id)
        )
        .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"])),

      db
        .select({
          req: schema.tripRequests,
        })
        .from(schema.tripRequests)
        .where(
          inArray(schema.tripRequests.status, [
            "pending_office_head",
            "pending_executive",
            "pending_dispatch",
            "approved",
          ])
        ),
    ]);

  const todayIso = toISODateOnly(new Date());
  const targetStart = scheduleFilter?.departureDate || todayIso;
  const targetEnd =
    scheduleFilter?.returnDate && scheduleFilter.returnDate >= targetStart
      ? scheduleFilter.returnDate
      : targetStart;
  const targetStartMs = buildManilaDateTimeMs(
    targetStart,
    scheduleFilter?.departureTime,
    "07:30"
  );
  const targetEndMs = buildManilaDateTimeMs(
    targetEnd,
    scheduleFilter?.returnTime,
    "17:00"
  );
  const cleanTargetTo = (scheduleFilter?.travelOrderNo || "").trim().toLowerCase();

  const busyVehicleIds = new Set<number>();
  const busyDriverIds = new Set<number>();
  const ticketReqIds = new Set<number>();

  const upcomingVehicleEntries = new Map<number, { start: string; label: string }[]>();
  const upcomingDriverEntries = new Map<number, { start: string; label: string }[]>();

  const pushUpcoming = (
    map: Map<number, { start: string; label: string }[]>,
    id: number | null | undefined,
    startIso: string,
    endIso: string,
    refLabel: string
  ) => {
    if (!id || !startIso || endIso < todayIso) return;
    const rangeText =
      endIso > startIso
        ? `${formatShortIsoLabel(startIso)}–${formatShortIsoLabel(endIso)}`
        : formatShortIsoLabel(startIso);
    const list = map.get(id) ?? [];
    list.push({ start: startIso, label: `${rangeText} • ${refLabel}` });
    map.set(id, list);
  };

  for (const { tt, req } of activeTickets) {
    ticketReqIds.add(tt.tripRequestId);

    const otherStart = toISODateOnly(tt.departureDateTime || req.departureDate);
    const otherEnd = toISODateOnly(tt.returnDateTime || req.returnDate) || otherStart;

    pushUpcoming(upcomingVehicleEntries, tt.vehicleId, otherStart, otherEnd, tt.tripTicketNumber);
    pushUpcoming(upcomingDriverEntries, tt.driverId, otherStart, otherEnd, tt.tripTicketNumber);
    pushUpcoming(upcomingDriverEntries, tt.relayDriverId, otherStart, otherEnd, tt.tripTicketNumber);

    if (
      scheduleFilter?.excludeRequestId &&
      tt.tripRequestId === scheduleFilter.excludeRequestId
    ) {
      continue;
    }

    const otherTo = (tt.travelOrderNo || req.travelOrderNo || "")
      .trim()
      .toLowerCase();

    const isSameConvoyTo =
      Boolean(cleanTargetTo) &&
      cleanTargetTo !== "follow-up to due" &&
      cleanTargetTo !== "emergency-dispatch-pending" &&
      otherTo === cleanTargetTo;

    const existingStartMs = tt.departureDateTime
      ? new Date(tt.departureDateTime).getTime()
      : buildManilaDateTimeMs(req.departureDate, req.departureTime, "07:30");
    const existingEndMs = tt.returnDateTime
      ? new Date(tt.returnDateTime).getTime()
      : buildManilaDateTimeMs(req.returnDate || req.departureDate, req.returnTime, "17:00");

    const overlapsSchedule = otherStart
      ? doManilaTimeWindowsOverlap(targetStartMs, targetEndMs, existingStartMs, existingEndMs)
      : tt.status === "in_transit";

    if (isSameConvoyTo || overlapsSchedule) {
      if (tt.vehicleId) busyVehicleIds.add(tt.vehicleId);
      if (tt.driverId) busyDriverIds.add(tt.driverId);
      if (tt.relayDriverId) busyDriverIds.add(tt.relayDriverId);
    }
  }

  for (const { req } of queuedRequests) {
    if (ticketReqIds.has(req.id)) continue;

    const otherStart = toISODateOnly(req.departureDate);
    const otherEnd = toISODateOnly(req.returnDate) || otherStart;

    pushUpcoming(
      upcomingVehicleEntries,
      req.requestedVehicleId,
      otherStart,
      otherEnd,
      `${req.requestNumber} (Queued)`
    );
    pushUpcoming(
      upcomingDriverEntries,
      req.requestedDriverId,
      otherStart,
      otherEnd,
      `${req.requestNumber} (Queued)`
    );

    if (
      scheduleFilter?.excludeRequestId &&
      req.id === scheduleFilter.excludeRequestId
    ) {
      continue;
    }

    const otherTo = (req.travelOrderNo || "").trim().toLowerCase();
    const isSameConvoyTo =
      Boolean(cleanTargetTo) &&
      cleanTargetTo !== "follow-up to due" &&
      cleanTargetTo !== "emergency-dispatch-pending" &&
      otherTo === cleanTargetTo;

    const existingStartMs = buildManilaDateTimeMs(
      req.departureDate,
      req.departureTime,
      "07:30"
    );
    const existingEndMs = buildManilaDateTimeMs(
      req.returnDate || req.departureDate,
      req.returnTime,
      "17:00"
    );
    const overlapsSchedule = Boolean(
      otherStart &&
        doManilaTimeWindowsOverlap(targetStartMs, targetEndMs, existingStartMs, existingEndMs)
    );

    if (isSameConvoyTo || overlapsSchedule) {
      if (req.requestedVehicleId) busyVehicleIds.add(req.requestedVehicleId);
      if (req.requestedDriverId) busyDriverIds.add(req.requestedDriverId);
    }
  }

  const getNextLabel = (
    map: Map<number, { start: string; label: string }[]>,
    id: number
  ): string | null => {
    const list = map.get(id);
    if (!list || list.length === 0) return null;
    list.sort((a, b) => a.start.localeCompare(b.start));
    return list[0].label;
  };

  const compliantStatuses = new Set([
    "compliant_active",
    "exempt_active",
    "expiring_soon",
  ]);

  const vehicles: AvailableVehicleOption[] = vehiclesRaw
    .filter((v) => {
      if (scheduleFilter?.currentVehicleId && v.id === scheduleFilter.currentVehicleId) {
        return true;
      }
      return compliantStatuses.has(v.status) && !busyVehicleIds.has(v.id);
    })
    .map((v) => ({
      id: v.id,
      plateNo: v.plateNo,
      brand: v.brand,
      model: v.model,
      yearModel: v.yearModel,
      vehicleType: v.vehicleType,
      fuelType: v.fuelType,
      status: v.status,
      officeId: v.officeId ?? null,
      assignedOffice: v.assignedOffice,
      odometerKm: v.odometerKm,
      fuelBalanceLiters: v.fuelBalanceLiters,
      upcomingScheduleLabel: getNextLabel(upcomingVehicleEntries, v.id),
    }));

  const drivers: AvailableDriverOption[] = driversRaw
    .filter((d) => {
      if (scheduleFilter?.currentDriverId && d.id === scheduleFilter.currentDriverId) {
        return true;
      }
      const leaveStart = d.leaveStartDate ? toISODateOnly(d.leaveStartDate) : "";
      const leaveEnd = d.leaveReturnDate ? toISODateOnly(d.leaveReturnDate) : "";
      const isLeaveBlocked =
        (d.dutyStatus === "on_leave" || Boolean(leaveStart && leaveEnd)) &&
        (!leaveStart && !leaveEnd
          ? true
          : (!leaveStart || leaveStart <= targetEnd) &&
            (!leaveEnd || leaveEnd >= targetStart));
      if (isLeaveBlocked) return false;

      const expIso = d.licenseExpiry ? toISODateOnly(d.licenseExpiry) : "";
      if (expIso && expIso < todayIso) return false;
      if (d.dutyStatus === "on_duty") return false;
      return !busyDriverIds.has(d.id);
    })
    .map((d) => ({
      id: d.id,
      fullName: d.fullName,
      employeeId: d.employeeId,
      dutyStatus: d.dutyStatus,
      officeId: d.officeId ?? null,
      capitolOffice: d.capitolOffice,
      licenseNo: d.licenseNo,
      licenseExpiry: d.licenseExpiry ? String(d.licenseExpiry) : null,
      employmentType: d.employmentType,
      leaveStartDate: d.leaveStartDate ? toISODateOnly(d.leaveStartDate) : null,
      leaveReturnDate: d.leaveReturnDate ? toISODateOnly(d.leaveReturnDate) : null,
      upcomingScheduleLabel: getNextLabel(upcomingDriverEntries, d.id),
    }));

  return {
    offices: officesRaw,
    vehicles,
    drivers,
  };
}
