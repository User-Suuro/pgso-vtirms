"use server";

import { revalidatePath } from "next/cache";
import { and, eq, gte, inArray, isNotNull, lte, ne, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  roNewRequestSchema,
  type RoNewRequestInput,
} from "@/schemas/ro-request.schema";
import {
  DEFAULT_MAX_CONVOY_VEHICLES,
  MAX_CONVOY_VEHICLES_LIMIT,
  MIN_CONVOY_VEHICLES_LIMIT,
} from "@/types/settings.types";
import type {
  RoDriverOption,
  RoNewRequestOptions,
  RoSubmittedBatchSummary,
  RoVehicleOption,
} from "@/types/ro.types";
import {
  buildManilaDateTimeMs,
  resolveRoRequestUnitFields,
  toIsoDateOnly,
  validateRoRequestGuards,
} from "./ro.helpers";

/**
 * Loads Requesting Office identity, dedicated fleet, office drivers, fuel rates,
 * and next office control number sequence for the New Request wizard.
 */
export async function getRoNewRequestOptionsAction(): Promise<RoNewRequestOptions> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized session");
  }

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.id));

  const officeName =
    dbUser?.capitolOffice || session.capitolOffice || "Provincial General Services Office (PGSO)";
  const officeShort = getOfficeShortcut(officeName);

  let officeId = dbUser?.officeId || null;
  if (!officeId) {
    const allOffices = await db.select().from(schema.offices);
    const matched = allOffices.find(
      (o) =>
        o.officeName.toLowerCase() === officeName.toLowerCase() ||
        (o.shortCode && o.shortCode.toLowerCase() === officeShort.toLowerCase())
    );
    officeId = matched?.id || null;
  }

  const todayStr = toIsoDateOnly(new Date());
  const activeOic = await db
    .select()
    .from(schema.officeHeadDelegations)
    .where(
      and(
        eq(schema.officeHeadDelegations.oicUserId, session.id),
        inArray(schema.officeHeadDelegations.status, ["active", "scheduled"]),
        lte(schema.officeHeadDelegations.startDate, new Date(todayStr)),
        gte(schema.officeHeadDelegations.endDate, new Date(todayStr))
      )
    );
  const isOfficeHead = Boolean(
    dbUser?.isOfficeHead || session.isOfficeHead || activeOic.length > 0
  );

  // Find office head name for COA signatory preview
  const officeUsers = await db
    .select()
    .from(schema.users)
    .where(
      officeId
        ? or(eq(schema.users.officeId, officeId), eq(schema.users.capitolOffice, officeName))
        : eq(schema.users.capitolOffice, officeName)
    );

  const officeHeadUser = officeUsers.find((u) => u.isOfficeHead && u.isActive);
  const officeHeadName = officeHeadUser?.fullName || dbUser?.fullName || session.fullName;

  // Dedicated vehicles scoped strictly to this office
  const allVehicles = await db.select().from(schema.vehicles);
  const matchedVehicles = allVehicles.filter(
    (v) =>
      (officeId && v.officeId === officeId) ||
      v.assignedOffice.toLowerCase() === officeName.toLowerCase() ||
      getOfficeShortcut(v.assignedOffice).toLowerCase() === officeShort.toLowerCase()
  );

  const officeVehicles: RoVehicleOption[] = matchedVehicles.map((v) => ({
    id: v.id,
    plateNo: v.plateNo,
    brand: v.brand,
    model: v.model,
    vehicleType: v.vehicleType,
    fuelType: v.fuelType,
    status: v.status,
    odometerKm: v.odometerKm || 0,
    seatingCapacity: v.seatingCapacity || 5,
    fuelBalanceLiters: v.fuelBalanceLiters || "0.0",
    tankCapacityLiters: v.tankCapacityLiters || "60.0",
    ltoExpiryLabel:
      v.status === "exempt_active"
        ? "LTO Exempt"
        : v.status === "compliant_active"
          ? "LTO Valid"
          : v.status === "expiring_soon"
            ? "Expiring Soon"
            : "Compliance Hold",
  }));

  // Active certified drivers strictly scoped to this office (never auto-fall back to non-driver staff or other offices)
  const allDrivers = await db
    .select()
    .from(schema.users)
    .where(
      and(
        or(
          eq(schema.users.role, "driver"),
          and(
            eq(schema.users.isDriver, true),
            isNotNull(schema.users.licenseNo),
            ne(schema.users.licenseNo, "")
          )
        ),
        eq(schema.users.isActive, true)
      )
    );

  const availableDrivers = allDrivers.filter((d) => d.dutyStatus !== "on_leave");

  const scopedDrivers = availableDrivers.filter(
    (d) =>
      (officeId && d.officeId === officeId) ||
      d.capitolOffice.toLowerCase() === officeName.toLowerCase() ||
      getOfficeShortcut(d.capitolOffice).toLowerCase() === officeShort.toLowerCase()
  );

  const driversToUse = scopedDrivers;

  const officeDrivers: RoDriverOption[] = driversToUse.map((d) => {
    const expiryIso = d.licenseExpiry ? toIsoDateOnly(d.licenseExpiry) : "";
    const isLicenseExpired = Boolean(expiryIso && expiryIso < todayStr);
    return {
      id: d.id,
      fullName: d.fullName,
      employeeId: d.employeeId,
      dutyStatus: d.dutyStatus,
      licenseNo: d.licenseNo || null,
      licenseType: d.licenseType || null,
      licenseExpiryLabel: d.licenseExpiry ? formatDate(d.licenseExpiry) : "Valid on File",
      isLicenseExpired,
      employmentType: d.employmentType || null,
    };
  });

  // Determine next office sequence number preview
  const existingReqs = await db
    .select({ id: schema.tripRequests.id })
    .from(schema.tripRequests)
    .where(
      officeId
        ? or(
            eq(schema.tripRequests.officeId, officeId),
            eq(schema.tripRequests.requestingOffice, officeName)
          )
        : eq(schema.tripRequests.requestingOffice, officeName)
    );

  const settingsRows = await db.select().from(schema.systemSettings);
  const dieselRate =
    parseFloat(settingsRows.find((s) => s.settingKey === "fuel_price_diesel")?.value || "68.50") ||
    68.5;
  const gasolineRate =
    parseFloat(
      settingsRows.find((s) => s.settingKey === "fuel_price_gasoline")?.value || "66.20"
    ) || 66.2;
  const rawMaxConvoy = parseInt(
    settingsRows.find((s) => s.settingKey === "max_convoy_vehicles")?.value || "",
    10
  );
  const maxConvoyUnitsCap = Number.isFinite(rawMaxConvoy)
    ? Math.min(
        MAX_CONVOY_VEHICLES_LIMIT,
        Math.max(MIN_CONVOY_VEHICLES_LIMIT, rawMaxConvoy)
      )
    : DEFAULT_MAX_CONVOY_VEHICLES;

  // Live PGSO Central Pool vehicle & standby driver availability (capped at 5 units per TO)
  const activeTickets = await db
    .select({
      vehicleId: schema.tripTickets.vehicleId,
      driverId: schema.tripTickets.driverId,
      relayDriverId: schema.tripTickets.relayDriverId,
      departureDateTime: schema.tripTickets.departureDateTime,
      returnDateTime: schema.tripTickets.returnDateTime,
    })
    .from(schema.tripTickets)
    .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"]));

  const busyTodayVehicleIds = new Set<number>();
  const busyTodayDriverIds = new Set<number>();
  for (const t of activeTickets) {
    const depIso = t.departureDateTime ? toIsoDateOnly(t.departureDateTime) : todayStr;
    const retIso = t.returnDateTime ? toIsoDateOnly(t.returnDateTime) : depIso;
    if (depIso <= todayStr && retIso >= todayStr) {
      if (t.vehicleId) busyTodayVehicleIds.add(t.vehicleId);
      if (t.driverId) busyTodayDriverIds.add(t.driverId);
      if (t.relayDriverId) busyTodayDriverIds.add(t.relayDriverId);
    }
  }

  const isPgsoAssigned = (officeStr: string) => {
    const lower = (officeStr || "").toLowerCase();
    return (
      lower.includes("pgso") ||
      lower.includes("general services") ||
      lower.includes("motorpool")
    );
  };

  const compliantPoolVehicles = allVehicles.filter(
    (v) =>
      isPgsoAssigned(v.assignedOffice) &&
      (v.status === "compliant_active" ||
        v.status === "exempt_active" ||
        v.status === "expiring_soon") &&
      !busyTodayVehicleIds.has(v.id)
  );
  const compliantFleetFallback = allVehicles.filter(
    (v) =>
      (v.status === "compliant_active" ||
        v.status === "exempt_active" ||
        v.status === "expiring_soon") &&
      !busyTodayVehicleIds.has(v.id)
  );

  const poolDrivers = availableDrivers.filter((d) => {
    const expIso = d.licenseExpiry ? toIsoDateOnly(d.licenseExpiry) : "";
    const expired = Boolean(expIso && expIso < todayStr);
    return !expired && isPgsoAssigned(d.capitolOffice) && !busyTodayDriverIds.has(d.id);
  });
  const allEligibleDriversFallback = availableDrivers.filter((d) => {
    const expIso = d.licenseExpiry ? toIsoDateOnly(d.licenseExpiry) : "";
    return !(expIso && expIso < todayStr) && !busyTodayDriverIds.has(d.id);
  });

  const availablePoolVehiclesCount =
    compliantPoolVehicles.length > 0
      ? compliantPoolVehicles.length
      : compliantFleetFallback.length;
  const availablePoolDriversCount =
    poolDrivers.length > 0 ? poolDrivers.length : allEligibleDriversFallback.length;

  const pgsoVehiclesAll = allVehicles.filter((v) => isPgsoAssigned(v.assignedOffice));
  const poolVehicles: RoVehicleOption[] = (
    pgsoVehiclesAll.length > 0 ? pgsoVehiclesAll : allVehicles
  ).map((v) => ({
    id: v.id,
    plateNo: v.plateNo,
    brand: v.brand,
    model: v.model,
    vehicleType: v.vehicleType,
    fuelType: v.fuelType,
    status: v.status,
    odometerKm: v.odometerKm || 0,
    seatingCapacity: v.seatingCapacity || 5,
    fuelBalanceLiters: v.fuelBalanceLiters || "0.0",
    tankCapacityLiters: v.tankCapacityLiters || "60.0",
    ltoExpiryLabel:
      v.status === "exempt_active"
        ? "LTO Exempt"
        : v.status === "compliant_active"
          ? "LTO Valid"
          : v.status === "expiring_soon"
            ? "Expiring Soon"
            : "Compliance Hold",
  }));

  const pgsoDriversAll = availableDrivers.filter((d) => isPgsoAssigned(d.capitolOffice));
  const poolDriversList: RoDriverOption[] = (
    pgsoDriversAll.length > 0 ? pgsoDriversAll : availableDrivers
  ).map((d) => {
    const expiryIso = d.licenseExpiry ? toIsoDateOnly(d.licenseExpiry) : "";
    const isLicenseExpired = Boolean(expiryIso && expiryIso < todayStr);
    return {
      id: d.id,
      fullName: d.fullName,
      employeeId: d.employeeId,
      dutyStatus: d.dutyStatus,
      licenseNo: d.licenseNo || null,
      licenseType: d.licenseType || null,
      licenseExpiryLabel: d.licenseExpiry ? formatDate(d.licenseExpiry) : "Valid on File",
      isLicenseExpired,
      employmentType: d.employmentType || null,
    };
  });

  return {
    officeId,
    officeName,
    officeShort,
    userName: dbUser?.fullName || session.fullName,
    userPosition: dbUser?.position || "Department Staff",
    isOfficeHead,
    officeHeadName,
    nextSequenceNumber: existingReqs.length + 1,
    yearShort: todayStr.slice(2, 4),
    todayIso: todayStr,
    dieselRate,
    gasolineRate,
    officeVehicles,
    officeDrivers,
    poolVehicles,
    poolDrivers: poolDriversList,
    availablePoolVehiclesCount,
    availablePoolDriversCount,
    maxConvoyUnitsCap,
  };
}

/**
 * Saves an RO trip request batch under status "draft" so multiple requests sharing the same
 * Travel Order ("Request with Same TO") are released to PGSO simultaneously when finalized.
 */
export async function submitRoRequestAction(input: RoNewRequestInput): Promise<{
  success: boolean;
  error?: string;
  summary?: RoSubmittedBatchSummary;
}> {
  const session = await getSession();
  if (!session || (session.role !== "ro" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized session." };
  }

  const parsed = roNewRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Please review highlighted fields.",
    };
  }

  const data = parsed.data;
  const options = await getRoNewRequestOptionsAction();

  const guardError = await validateRoRequestGuards(options, data);
  if (guardError) {
    return { success: false, error: guardError };
  }

  const prefix = (options.officeShort || "RO")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase() || "RO";
  const yearShort = options.yearShort;

  const existingCountRows = await db
    .select({ id: schema.tripRequests.id })
    .from(schema.tripRequests);
  const baseSeq = Math.max(options.nextSequenceNumber, existingCountRows.length + 1);

  const cleanOfficials = data.officials.filter((o) => o.name.trim().length > 0);
  const passengerNames = cleanOfficials
    .map((o) =>
      o.designation?.trim() ? `${o.name.trim()} (${o.designation.trim()})` : o.name.trim()
    )
    .join("; ");
  const passengerCount = Math.max(1, cleanOfficials.length);
  const travelOrderNo = data.travelOrderNo?.trim() || "";
  const travelOrderGroupId = `TOG-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  const docType = data.documentType || "travel_order";
  const resolvedDestination =
    data.destination.trim() ||
    (docType === "travel_order" ? "Official Travel" : "As Authorized (Confidential)");
  const resolvedReturnDate = data.returnDate?.trim() || data.departureDate;
  const resolvedReturnTime = data.returnTimeUponCompletion
    ? "Upon Completion"
    : data.returnTime?.trim() || "17:00";
  const resolvedApprovingAuthority =
    data.approvingAuthority === "Other"
      ? data.approvingAuthorityOther?.trim() || "Other"
      : data.approvingAuthority || null;

  const requestNumbers: string[] = [];
  const vehicleSummary: string[] = [];
  const driverSummary: string[] = [];
  let totalLiters = 0;
  let primaryFuelType = "Diesel";

  const activeUnits =
    data.vehicleSource === "own"
      ? data.ownUnits
      : data.vehicleSource === "pool"
        ? data.poolUnits
        : data.borrowedUnits;

  const unitLitersList: number[] = [];
  for (let idx = 0; idx < activeUnits.length; idx++) {
    const seqStr = String(baseSeq + idx).padStart(4, "0");
    const uniqueSuffix = Date.now().toString().slice(-3);
    const requestNumber = `${prefix}-${yearShort}-${seqStr}`;
    const candidateReqNo = existingCountRows.length > 0 ? requestNumber : `${prefix}-${yearShort}-${uniqueSuffix}${idx}`;

    // Guarantee unique request_number against existing rows
    const [collision] = await db
      .select({ id: schema.tripRequests.id })
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.requestNumber, candidateReqNo));
    const finalRequestNumber = collision
      ? `${prefix}-${yearShort}-${String((baseSeq + idx + parseInt(uniqueSuffix, 10)) % 99999).padStart(5, "0")}`
      : candidateReqNo;

    requestNumbers.push(finalRequestNumber);

    const unitResolved = resolveRoRequestUnitFields(
      options,
      data,
      idx,
      activeUnits.length
    );

    vehicleSummary.push(unitResolved.vehicleText);
    driverSummary.push(unitResolved.driverText);
    primaryFuelType = unitResolved.unitFuelType;
    const parsedUnitLiters = parseFloat(unitResolved.unitFuelLiters) || 0;
    unitLitersList.push(parsedUnitLiters);
    totalLiters += parsedUnitLiters;

    const [insertedReq] = await db
      .insert(schema.tripRequests)
      .values({
        requestNumber: finalRequestNumber,
        requestType: unitResolved.mappedType,
        officeId: options.officeId,
        requestingOffice: options.officeName,
        requesterName: options.userName,
        purpose: unitResolved.fullPurpose,
        destination: resolvedDestination,
        departureDate: new Date(`${data.departureDate}T12:00:00`),
        departureTime: data.departureTime,
        returnDate: new Date(`${resolvedReturnDate}T12:00:00`),
        returnTime: resolvedReturnTime,
        returnTimeUponCompletion: Boolean(data.returnTimeUponCompletion),
        passengerCount,
        passengerNames,
        requestedVehicleId: unitResolved.requestedVehicleId,
        requestedDriverId: unitResolved.requestedDriverId,
        borrowedLendingOffice: unitResolved.borrowedLendingOffice,
        borrowedPlateNo: unitResolved.borrowedPlateNo,
        borrowedModel: unitResolved.borrowedModel,
        borrowedDriverName: unitResolved.borrowedDriverName,
        documentType: docType,
        travelOrderGroupId,
        travelOrderNo: travelOrderNo || null,
        issuanceDate: data.travelOrderDateIssued?.trim()
          ? new Date(`${data.travelOrderDateIssued.trim()}T12:00:00`)
          : null,
        allowanceBasis:
          data.allowanceBasis === "per_diems" ? "per_diem" : "official_time_only",
        chargeTo: data.chargeTo?.trim() || options.officeName,
        remarks: data.remarks?.trim() || null,
        approvalMode: data.approvalMode,
        isCivilianLending: false,
        officeHeadApprovedById: options.isOfficeHead ? session.id : null,
        officeHeadApprovedAt: options.isOfficeHead ? new Date() : null,
        executiveApprovedByTitle: resolvedApprovingAuthority,
        travelOrderFileId: data.travelOrderFileId || null,
        borrowedAgreementFileId: unitResolved.agreementFileId,
        borrowedOrcrFileId: unitResolved.orcrFileId,
        borrowedDriverLicenseFileId: unitResolved.driverLicenseFileId,
        irpVerificationStatus:
          unitResolved.mappedType === "borrowed_unit" ? "pending" : null,
        estimatedFuelLiters: (parseFloat(unitResolved.unitFuelLiters) || 0).toFixed(1),
        fuelType: unitResolved.unitFuelType,
        isWalkIn: false,
        isEmergency: data.isEmergency,
        status: "draft",
      })
      .$returningId();

    if (insertedReq?.id) {
      const routingSummary = options.isOfficeHead
        ? data.approvalMode === "digital"
          ? "Auto-endorsed by Office Head → Forwarded to GO / PA"
          : "Auto-endorsed by Office Head → Forwarded to PGSO TTP"
        : data.approvalMode === "digital"
          ? "Digital Routing"
          : "Paper Routing";

      await logTripRequestActivity({
        tripRequestId: insertedReq.id,
        actionType: "submitted",
        actorName: options.userName,
        actorRole: options.isOfficeHead ? "Office Head" : "Requesting Office",
        summary: "Request Submitted",
        note: `${data.isEmergency ? "Urgent / Emergency • " : ""}${routingSummary} • ${data.destination.trim()}`,
      });
    }
  }

  // Do NOT revalidate /ro/requests/new here so RoNewRequestWizard stays mounted and displays RoSubmittedScreen cleanly.
  return {
    success: true,
    summary: {
      primaryIdentifier: requestNumbers[0],
      requestNumbers,
      travelOrderNo,
      approvalMode: data.approvalMode,
      vehicleSource: data.vehicleSource,
      poolProvision: data.poolProvision,
      isEmergency: data.isEmergency,
      destination: resolvedDestination,
      departureDate: formatDate(data.departureDate),
      vehicleSummary,
      driverSummary,
      totalLiters,
      fuelLabel:
        unitLitersList.length > 1
          ? `${unitLitersList.map((n) => `${Number(n.toFixed(1))} L`).join(" + ")} = ${Number(totalLiters.toFixed(1))} L ${primaryFuelType}`
          : `${Number(totalLiters.toFixed(1))} L ${primaryFuelType}`,
    },
  };
}

/**
 * Returns vehicle and driver IDs unavailable for a given departure/return date window
 * due to active/queued trips, in-transit dispatches, leave schedules, or expired licenses.
 */
export async function getRoScheduleAvailabilityAction(input: {
  departureDate: string;
  returnDate: string;
  departureTime?: string;
  returnTime?: string;
  excludeRequestId?: number;
}): Promise<{ busyVehicleIds: number[]; busyDriverIds: number[] }> {
  const session = await getSession();
  if (!session) {
    return { busyVehicleIds: [], busyDriverIds: [] };
  }

  const reqStart = (input.departureDate || "").slice(0, 10);
  const reqEnd =
    input.returnDate && input.returnDate >= reqStart
      ? input.returnDate.slice(0, 10)
      : reqStart;
  if (!reqStart) {
    return { busyVehicleIds: [], busyDriverIds: [] };
  }

  const reqStartMs = buildManilaDateTimeMs(reqStart, input.departureTime, "08:00");
  const reqEndMs = buildManilaDateTimeMs(reqEnd, input.returnTime, "17:00");
  const todayStr = toIsoDateOnly(new Date());

  const [activeReqs, allDrivers] = await Promise.all([
    db
      .select({
        req: schema.tripRequests,
        tt: schema.tripTickets,
      })
      .from(schema.tripRequests)
      .leftJoin(
        schema.tripTickets,
        eq(schema.tripTickets.tripRequestId, schema.tripRequests.id)
      )
      .where(
        inArray(schema.tripRequests.status, [
          "pending_office_head",
          "pending_executive",
          "pending_dispatch",
          "approved",
          "dispatched",
          "deficiency_flagged",
        ])
      ),
    db
      .select({
        id: schema.users.id,
        dutyStatus: schema.users.dutyStatus,
        leaveStartDate: schema.users.leaveStartDate,
        leaveReturnDate: schema.users.leaveReturnDate,
        licenseExpiry: schema.users.licenseExpiry,
      })
      .from(schema.users)
      .where(
        and(
          or(
            eq(schema.users.role, "driver"),
            eq(schema.users.isDriver, true)
          ),
          eq(schema.users.isActive, true)
        )
      ),
  ]);

  const busyVehicleSet = new Set<number>();
  const busyDriverSet = new Set<number>();

  for (const row of activeReqs) {
    if (input.excludeRequestId && row.req.id === input.excludeRequestId) {
      continue;
    }
    if (
      row.tt &&
      [
        "cancelled_pre_issuance",
        "voided_post_issuance",
        "completed_awaiting_liquidation",
        "liquidated_closed",
      ].includes(row.tt.status)
    ) {
      continue;
    }

    const existingStartMs = row.tt?.departureDateTime
      ? new Date(row.tt.departureDateTime).getTime()
      : buildManilaDateTimeMs(row.req.departureDate, row.req.departureTime, "08:00");
    const existingEndMs = row.tt?.returnDateTime
      ? new Date(row.tt.returnDateTime).getTime()
      : buildManilaDateTimeMs(
          row.req.returnDate || row.req.departureDate,
          row.req.returnTime,
          "17:00"
        );
    const isInTransit = row.tt?.status === "in_transit";
    const overlaps =
      !Number.isNaN(existingStartMs) &&
      !Number.isNaN(existingEndMs) &&
      !Number.isNaN(reqStartMs) &&
      !Number.isNaN(reqEndMs) &&
      reqStartMs <= existingEndMs &&
      reqEndMs >= existingStartMs;

    if (!isInTransit && !overlaps) continue;

    const vehId = row.tt?.vehicleId ?? row.req.requestedVehicleId;
    const drvId = row.tt?.driverId ?? row.req.requestedDriverId;
    const relayId = row.tt?.relayDriverId ?? null;

    if (vehId) busyVehicleSet.add(vehId);
    if (drvId) busyDriverSet.add(drvId);
    if (relayId) busyDriverSet.add(relayId);
  }

  for (const d of allDrivers) {
    if (d.dutyStatus === "on_duty") {
      busyDriverSet.add(d.id);
      continue;
    }

    const expIso = d.licenseExpiry ? toIsoDateOnly(d.licenseExpiry) : "";
    if (expIso && expIso < todayStr) {
      busyDriverSet.add(d.id);
      continue;
    }

    const leaveStart = d.leaveStartDate ? toIsoDateOnly(d.leaveStartDate) : "";
    const leaveEnd = d.leaveReturnDate ? toIsoDateOnly(d.leaveReturnDate) : "";
    const isLeaveBlocked =
      (d.dutyStatus === "on_leave" || Boolean(leaveStart && leaveEnd)) &&
      (!leaveStart && !leaveEnd
        ? true
        : (!leaveStart || leaveStart <= reqEnd) &&
          (!leaveEnd || leaveEnd >= reqStart));
    if (isLeaveBlocked) {
      busyDriverSet.add(d.id);
    }
  }

  return {
    busyVehicleIds: Array.from(busyVehicleSet),
    busyDriverIds: Array.from(busyDriverSet),
  };
}
