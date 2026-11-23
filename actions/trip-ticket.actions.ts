"use server";

import { revalidatePath } from "next/cache";
import { eq, desc, and, or, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { formatDate } from "@/lib/format-date";
import { parseDeficiencyIssues } from "@/lib/deficiency-issues";
import {
  getTripRequestActivityLogs,
  logTripRequestActivity,
} from "@/lib/trip-request-activity";
import {
  walkInRequestSchema,
  dispatchTripTicketSchema,
  deficiencyNoticeSchema,
  rejectRequestSchema,
  liquidateTripTicketSchema,
  updateTripRequestSchema,
  updateNecessaryDocumentsSchema,
  updateItinerarySchema,
  followUpTravelOrderSchema,
  type WalkInRequestInput,
  type DispatchTripTicketInput,
  type DeficiencyNoticeInput,
  type RejectRequestInput,
  type LiquidateTripTicketInput,
  type UpdateTripRequestInput,
  type UpdateNecessaryDocumentsInput,
  type UpdateItineraryInput,
  type FollowUpTravelOrderInput,
} from "@/schemas/trip-ticket.schema";
import type {
  TripTicketsPageData,
  TripRequestWithDetails,
  ActiveDispatchRecord,
  LiquidationDueRecord,
  MasterArchiveRecord,
  AvailableVehicleOption,
  AvailableDriverOption,
  TripTicketDetailRecord,
  ConvoyUnitSummary,
  CreateTripTicketOptions,
  ItineraryStopRecord,
} from "@/types/trip-ticket.types";

function toISODateOnly(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const dateMatch = str.match(/^\d{4}-\d{2}-\d{2}/);
  if (dateMatch) return dateMatch[0];
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return str;
}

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
    })
    .from(schema.tripTickets)
    .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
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
    ({ tt, req, veh, drv, ris }) => {
      const stops = stopsForDues
        .filter((s) => s.tripTicketId === tt.id || (s.tripRequestId && s.tripRequestId === tt.tripRequestId))
        .map((s) => ({
          id: s.id,
          tripTicketId: s.tripTicketId || tt.id,
          tripRequestId: s.tripRequestId || tt.tripRequestId || undefined,
          orderIndex: s.orderIndex,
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
        requestingOffice: req.requestingOffice,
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

  const masterArchives: MasterArchiveRecord[] = masterArchivesRaw.map(
    ({ tt, req, veh, drv, ris, liq }) => ({
      id: tt.id,
      tripTicketNumber: tt.tripTicketNumber,
      travelOrderNo: tt.travelOrderNo || req.travelOrderNo,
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
  );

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
 * Releases all draft requests under the same Travel Order once the RO returns to My Requests,
 * ensuring shared-TO convoy requests become visible to PGSO at the same time.
 */
export async function finalizeRoBatchRequestsAction(
  travelOrderNo: string,
  requestNumbers?: string[]
) {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Unauthorized session." };
  }

  const cleanTo = travelOrderNo.trim();
  const cleanReqNums = (requestNumbers || []).map((r) => r.trim()).filter(Boolean);
  if (!cleanTo && cleanReqNums.length === 0) {
    return { success: false, error: "Travel Order or request reference is required." };
  }

  const filterCond =
    cleanReqNums.length > 0 && cleanTo && cleanTo !== "FOLLOW-UP TO DUE"
      ? or(
        eq(schema.tripRequests.travelOrderNo, cleanTo),
        inArray(schema.tripRequests.requestNumber, cleanReqNums)
      )
      : cleanReqNums.length > 0
        ? inArray(schema.tripRequests.requestNumber, cleanReqNums)
        : eq(schema.tripRequests.travelOrderNo, cleanTo);

  const drafts = await db
    .select()
    .from(schema.tripRequests)
    .where(and(filterCond, eq(schema.tripRequests.status, "draft")));

  if (drafts.length === 0) {
    return { success: true, releasedCount: 0 };
  }

  for (const draft of drafts) {
    const nextStatus =
      draft.approvalMode === "paper" || draft.isEmergency
        ? "pending_dispatch"
        : !draft.officeHeadApprovedAt
          ? "pending_office_head"
          : !draft.executiveApprovedAt
            ? "pending_executive"
            : "pending_dispatch";
    await db
      .update(schema.tripRequests)
      .set({ status: nextStatus })
      .where(eq(schema.tripRequests.id, draft.id));
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  return { success: true, releasedCount: drafts.length };
}

/**
 * Uploads a supporting compliance scan (Travel Order, GO Memo, Lending Consent, OR/CR,
 * or External Driver License) before creating a walk-in or travel request.
 */
export async function uploadTripTicketSupportingFileAction(formData: FormData): Promise<{
  success: boolean;
  fileId?: number;
  filename?: string;
  url?: string;
  error?: string;
}> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Unauthorized session." };
  }

  const fileItem = formData.get("file");
  if (!(fileItem instanceof File) || fileItem.size === 0) {
    return { success: false, error: "Select a valid PDF or image file." };
  }

  const ext = (fileItem.name.split(".").pop() || "").toLowerCase();
  if (!["pdf", "jpg", "jpeg", "png", "webp"].includes(ext)) {
    return {
      success: false,
      error: "Only PDF, JPG, PNG, or WEBP files are accepted.",
    };
  }

  try {
    const buffer = Buffer.from(await fileItem.arrayBuffer());
    const mimeType =
      fileItem.type ||
      (ext === "pdf" ? "application/pdf" : `image/${ext === "jpg" ? "jpeg" : ext}`);
    const saved = await saveFile({
      buffer,
      originalFilename: fileItem.name,
      mimeType,
      type: ext === "pdf" ? "documents" : "images",
    });

    return {
      success: true,
      fileId: saved.id,
      filename: saved.originalFilename,
      url: getEncryptedFileUrl(saved.id, { scope: "trip_ticket_doc" }) || `/api/files/${saved.id}`,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save uploaded file.",
    };
  }
}

/**
 * Creates a walk-in or counter request encoded directly by the Trip Ticket Officer.
 * Supports single requests and multi-vehicle convoy batches sharing one Travel Order.
 */
export async function createWalkInRequestAction(input: WalkInRequestInput) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return {
      success: false as const,
      error: "Unauthorized. Must be Trip Ticket Officer or Admin.",
    };
  }

  const parsed = walkInRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  const [office] = await db
    .select()
    .from(schema.offices)
    .where(eq(schema.offices.id, data.officeId));

  const requestingOfficeName = data.civilianOrgName?.trim()
    ? `${data.civilianOrgName.trim()} (${office ? office.officeName : "Public Lending"})`
    : office
      ? office.officeName
      : "Government Office";

  const officeCode =
    office?.shortCode?.trim() ||
    requestingOfficeName.match(/\(([^)]+)\)/)?.[1]?.trim() ||
    requestingOfficeName.slice(0, 6).replace(/[^A-Za-z0-9]/g, "").toUpperCase() ||
    "PGSO";
  const prefix =
    data.isCivilianLending || requestingOfficeName.toLowerCase().includes("civilian")
      ? "CIV"
      : officeCode;
  const yearShort = String(new Date().getFullYear()).slice(-2);
  const baseSeq = parseInt(Date.now().toString().slice(-4), 10) || 1000;

  const unitList =
    data.convoyUnits && data.convoyUnits.length > 0
      ? data.convoyUnits
      : [
        {
          sourceType:
            data.requestType === "own_vehicle"
              ? ("own_vehicle" as const)
              : data.requestType === "borrowed_unit"
                ? ("borrowed_external" as const)
                : ("pgso_pool_both" as const),
          assignedVehicleId: data.assignedVehicleId,
          assignedDriverId: data.assignedDriverId,
          relayDriverId: data.relayDriverId,
          borrowedLendingOffice: data.borrowedLendingOffice,
          borrowedPlateNo: data.borrowedPlateNo,
          borrowedModel: data.borrowedModel,
          borrowedDriverName: data.borrowedDriverName,
          allocatedFuelLiters: data.allocatedFuelLiters || data.estimatedFuelLiters,
          fuelType: data.fuelType,
          noFuelNeeded: false,
        },
      ];

  const requestNumbers: string[] = [];
  const tripTicketNumbers: string[] = [];
  const risNumbers: string[] = [];

  for (let idx = 0; idx < unitList.length; idx++) {
    const unit = unitList[idx];
    const seqSuffix = String((baseSeq + idx) % 10000).padStart(4, "0");
    const requestNumber = `${prefix}-${yearShort}-${seqSuffix}`;
    requestNumbers.push(requestNumber);

    const mappedRequestType: WalkInRequestInput["requestType"] =
      unit.sourceType === "borrowed_external" || unit.sourceType === "capitol_borrowed"
        ? "borrowed_unit"
        : unit.sourceType === "own_vehicle" || unit.sourceType === "ro_vehicle_pgso_driver"
          ? "own_vehicle"
          : unitList.length > 1
            ? "convoy"
            : data.requestType;

    const isExternalUnit =
      unit.sourceType === "borrowed_external" && Boolean(unit.borrowedPlateNo);
    const canImmediateDispatch = data.immediateDispatch && !isExternalUnit;
    const fuelLiters = unit.noFuelNeeded
      ? "0.0"
      : unit.allocatedFuelLiters || data.allocatedFuelLiters || data.estimatedFuelLiters || "0.0";
    const unitFuelType = unit.fuelType || data.fuelType || "Diesel";

    const [insertResult] = await db.insert(schema.tripRequests).values({
      requestNumber,
      requestType: mappedRequestType,
      officeId: data.officeId,
      requestingOffice: requestingOfficeName,
      requesterName: data.civilianRepContact?.trim()
        ? `${data.requesterName} (${data.civilianRepContact.trim()})`
        : data.requesterName,
      purpose: data.urgentReason?.trim()
        ? `${data.purpose} — [Urgent: ${data.urgentReason.trim()}]`
        : data.purpose,
      destination: data.destination,
      departureDate: new Date(data.departureDate),
      departureTime: data.departureTime,
      returnDate: new Date(data.returnDate),
      returnTime: data.returnTime,
      passengerCount: data.passengerCount || 1,
      passengerNames: data.passengerNames || null,
      requestedVehicleId: unit.assignedVehicleId || null,
      requestedDriverId: unit.assignedDriverId || null,
      borrowedLendingOffice: unit.borrowedLendingOffice || null,
      borrowedPlateNo: unit.borrowedPlateNo || null,
      borrowedModel: unit.borrowedModel || null,
      borrowedDriverName:
        unit.borrowedDriverName || unit.roDriverName || null,
      travelOrderNo: data.travelOrderNo?.trim() || null,
      trackingSlipNo: data.trackingSlipNo?.trim() || null,
      approvalMode: data.approvalMode || "paper",
      isCivilianLending: Boolean(data.isCivilianLending),
      travelOrderFileId: data.travelOrderFileId || null,
      goEndorsementMemoFileId: data.goEndorsementMemoFileId || null,
      borrowedAgreementFileId: unit.borrowedAgreementFileId || null,
      borrowedOrcrFileId: unit.borrowedOrcrFileId || null,
      borrowedDriverLicenseFileId: unit.borrowedDriverLicenseFileId || null,
      officeHeadApprovedAt:
        data.headSigned || canImmediateDispatch ? new Date() : null,
      executiveApprovedAt:
        data.execSigned || canImmediateDispatch ? new Date() : null,
      executiveApprovedByTitle: data.approvingAuthority || null,
      estimatedFuelLiters: fuelLiters,
      fuelType: unitFuelType,
      isWalkIn: data.isWalkIn ?? true,
      isEmergency: data.isEmergency,
      status: canImmediateDispatch ? "dispatched" : "pending_dispatch",
    });

    const requestId = (insertResult as unknown as { insertId: number }).insertId;

    if (canImmediateDispatch && requestId) {
      const ttNumber =
        idx === 0 && data.tripTicketNumber
          ? data.tripTicketNumber
          : requestNumber;

      const [ttResult] = await db.insert(schema.tripTickets).values({
        officeId: data.officeId,
        ticketYear: new Date().getFullYear(),
        tripTicketNumber: ttNumber,
        tripRequestId: requestId,
        isEmergency: data.isEmergency,
        vehicleId: unit.assignedVehicleId || null,
        driverId: unit.assignedDriverId || null,
        relayDriverId: unit.relayDriverId || null,
        travelOrderNo: data.travelOrderNo?.trim() || null,
        destination: data.destination,
        purpose: data.purpose,
        departureDateTime: new Date(`${data.departureDate} ${data.departureTime || "08:00"}`),
        returnDateTime: new Date(`${data.returnDate} ${data.returnTime || "17:00"}`),
        passengerCount: data.passengerCount || 1,
        passengerNames: data.passengerNames || null,
        status: "in_transit",
      });

      const ttId = (ttResult as unknown as { insertId: number }).insertId;
      tripTicketNumbers.push(ttNumber);

      if (ttId) {
        const [counterSetting] = await db
          .select()
          .from(schema.systemSettings)
          .where(eq(schema.systemSettings.settingKey, "next_ris_counter"));
        const nextSeq = counterSetting ? parseInt(counterSetting.value, 10) || 3206 : 3206;
        const risNumber = `RIS-${ttNumber.replace("TT-", "")}`;
        await db.insert(schema.risIssuances).values({
          risSequenceNo: nextSeq,
          risNumber,
          tripTicketId: ttId,
          issuedByUserId: session.id,
          fuelType: unitFuelType,
          allocatedLiters: fuelLiters,
          depotSource: "Motorpool Fuel Depot",
          netIssuedLiters: fuelLiters,
        });
        risNumbers.push(`#${nextSeq}`);
        if (counterSetting) {
          await db
            .update(schema.systemSettings)
            .set({ value: String(nextSeq + 1) })
            .where(eq(schema.systemSettings.settingKey, "next_ris_counter"));
        }
      }
    }
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  const primaryIdentifier = tripTicketNumbers[0] || requestNumbers[0];
  return {
    success: true as const,
    requestNumber: requestNumbers[0],
    requestNumbers,
    tripTicketNumbers,
    risNumbers,
    primaryIdentifier,
    message: data.immediateDispatch
      ? `Counter dispatch ${primaryIdentifier} issued with sequential RIS!`
      : `Counter request ${requestNumbers[0]} recorded to processing queue.`,
  };
}

/**
 * Issues official trip ticket and authorizes fuel release for an incoming request.
 */
export async function dispatchTripTicketAction(input: DispatchTripTicketInput) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized. Must be Trip Ticket Officer or Admin." };
  }

  const parsed = dispatchTripTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  // Retrieve request
  const [request] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, data.requestId));

  if (!request) {
    return { success: false, error: "Trip request not found." };
  }

  if (request.status === "draft") {
    return {
      success: false,
      error: "This request is still an unsubmitted RO draft batch.",
    };
  }

  if (request.status === "pending_executive") {
    return {
      success: false,
      error:
        "Early Preview only: Governor or Provincial Administrator digital approval is required before issuing RIS.",
    };
  }

  if (request.status === "deficiency_flagged") {
    return {
      success: false,
      error:
        "Returned to Requesting Office: wait for the office to fix and resubmit this request before generating RIS.",
    };
  }

  // Enforce Travel Order requirement (waived for emergency missions; PGSO reads RO TO)
  const travelOrderNo = (request.travelOrderNo || data.travelOrderNo || "").trim();
  if (!travelOrderNo && !request.isEmergency) {
    return {
      success: false,
      error: "Cannot dispatch vehicle: Official Travel Order (TO) number is required.",
    };
  }

  // Check unique trip ticket number
  const [existingTt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.tripTicketNumber, data.tripTicketNumber));

  if (existingTt) {
    return { success: false, error: `Trip Ticket number ${data.tripTicketNumber} already exists.` };
  }

  const isExternalBorrowed =
    request.requestType === "borrowed_unit" && Boolean(request.borrowedPlateNo);

  let selectedVehicleId: number | null =
    data.vehicleId && data.vehicleId > 0 ? data.vehicleId : null;
  let selectedDriverId: number | null =
    data.driverId && data.driverId > 0 ? data.driverId : null;

  const hasRoStaffDriver = Boolean(request.borrowedDriverName?.trim());

  if (!isExternalBorrowed) {
    if (!selectedVehicleId || selectedVehicleId <= 0) {
      return { success: false, error: "Select an active, compliant fleet vehicle." };
    }
    if (!hasRoStaffDriver && (!selectedDriverId || selectedDriverId <= 0)) {
      return { success: false, error: "Select an assigned driver for this mission." };
    }

    // Hard Compliance Lockout Check (LTO / GSIS / Vehicle status)
    const [selectedVehicle] = await db
      .select()
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, selectedVehicleId));

    if (!selectedVehicle) {
      return { success: false, error: "Selected vehicle not found." };
    }
    if (
      selectedVehicle.status !== "compliant_active" &&
      selectedVehicle.status !== "exempt_active" &&
      selectedVehicle.status !== "expiring_soon"
    ) {
      return {
        success: false,
        error: `Dispatch Lockout: Vehicle ${selectedVehicle.plateNo} is ${selectedVehicle.status.replace(/_/g, " ")} and grounded by IRP.`,
      };
    }
  } else {
    selectedVehicleId = null;
    if (!request.requestedDriverId && request.borrowedDriverName) {
      selectedDriverId = null;
    }
  }

  // Enforce Driver License validity before issuing dispatch
  if (selectedDriverId) {
    const [selectedDriver] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, selectedDriverId));
    if (!selectedDriver || !selectedDriver.isActive) {
      return { success: false, error: "Selected driver account is inactive or missing." };
    }
    const todayIso = toISODateOnly(new Date());
    const drvExpiryIso = selectedDriver.licenseExpiry
      ? toISODateOnly(selectedDriver.licenseExpiry)
      : "";
    if (drvExpiryIso && drvExpiryIso < todayIso) {
      return {
        success: false,
        error: `Driver Lockout: ${selectedDriver.fullName}'s license expired on ${formatDate(drvExpiryIso)} and cannot be dispatched.`,
      };
    }
  }

  // Calculate net fuel from RO's approved request estimate (read-only for PGSO)
  const allocatedStr = request.estimatedFuelLiters || data.allocatedLiters || "0.0";
  const deductionStr = data.tankDeductionLiters || "0.0";
  const allocated = parseFloat(allocatedStr) || 0;
  const deduction = parseFloat(deductionStr) || 0;
  const netLiters = Math.max(0, allocated - deduction).toFixed(1);

  // Insert trip ticket
  const [ttResult] = await db.insert(schema.tripTickets).values({
    officeId: request.officeId || null,
    ticketYear: new Date().getFullYear(),
    tripTicketNumber: data.tripTicketNumber,
    tripRequestId: data.requestId,
    isEmergency: Boolean(request.isEmergency),
    vehicleId: selectedVehicleId,
    driverId: selectedDriverId,
    relayDriverId: data.relayDriverId || null,
    travelOrderNo: travelOrderNo || (request.isEmergency ? "EMERGENCY-DISPATCH-PENDING" : null),
    destination: request.destination,
    purpose: request.purpose,
    departureDateTime: new Date(`${request.departureDate} ${request.departureTime || "08:00"}`),
    returnDateTime: new Date(`${request.returnDate} ${request.returnTime || "17:00"}`),
    passengerCount: request.passengerCount,
    passengerNames: request.passengerNames,
    status: "in_transit",
  });

  const ttId = (ttResult as unknown as { insertId: number }).insertId;

  // Sequential RIS sequence number from settings
  const [counterSetting] = await db
    .select()
    .from(schema.systemSettings)
    .where(eq(schema.systemSettings.settingKey, "next_ris_counter"));
  const nextSeq = counterSetting ? parseInt(counterSetting.value, 10) || 3206 : 3206;

  // Insert RIS issuance mapped directly from trip ticket number
  const risNumber = `RIS-${data.tripTicketNumber.replace("TT-", "")}`;
  await db.insert(schema.risIssuances).values({
    risSequenceNo: nextSeq,
    risNumber,
    tripTicketId: ttId,
    issuedByUserId: session.id,
    fuelType: request.fuelType || data.fuelType,
    allocatedLiters: allocatedStr,
    depotSource: data.depotSource,
    tankDeductionLiters: deductionStr,
    netIssuedLiters: netLiters,
    remarks: data.remarks || null,
  });

  if (counterSetting) {
    await db
      .update(schema.systemSettings)
      .set({ value: String(nextSeq + 1) })
      .where(eq(schema.systemSettings.settingKey, "next_ris_counter"));
  }

  // Link any initial itinerary stops for this request to the new trip ticket ID
  await db
    .update(schema.itineraryStops)
    .set({ tripTicketId: ttId })
    .where(eq(schema.itineraryStops.tripRequestId, data.requestId));

  // If no itinerary stops existed yet, create default initial stop
  const existingStops = await db
    .select()
    .from(schema.itineraryStops)
    .where(eq(schema.itineraryStops.tripTicketId, ttId));

  if (existingStops.length === 0 && request.destination) {
    await db.insert(schema.itineraryStops).values({
      tripTicketId: ttId,
      tripRequestId: data.requestId,
      orderIndex: 1,
      fromPlace: "Provincial Capitol Motorpool, Daet",
      toPlace: request.destination,
      departureTime: request.departureTime || "08:00 AM",
      arrivalTime: null,
      kmsTravelled: 0,
      purpose: request.purpose || "Official government mission",
    });
  }

  // Update driver duty status when dispatched
  if (selectedDriverId) {
    await db
      .update(schema.users)
      .set({ dutyStatus: "on_duty" })
      .where(
        and(
          eq(schema.users.id, selectedDriverId),
          eq(schema.users.dutyStatus, "standby")
        )
      );
  }

  // Update request status to dispatched
  await db
    .update(schema.tripRequests)
    .set({
      status: "dispatched",
      requestedVehicleId: data.vehicleId,
      requestedDriverId: data.driverId,
      travelOrderNo: travelOrderNo,
    })
    .where(eq(schema.tripRequests.id, data.requestId));

  await logTripRequestActivity({
    tripRequestId: data.requestId,
    actionType: "dispatched",
    actorName: session.fullName,
    actorRole: "PGSO TTP",
    summary: "Trip Ticket & RIS Issued",
    note: `${data.tripTicketNumber} • ${risNumber} (${netLiters} L ${data.fuelType})`,
  });

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/approvals");
  revalidatePath("/ro/fleet");
  revalidatePath("/drivers");
  return {
    success: true,
    tripTicketNumber: data.tripTicketNumber,
    risNumber,
    message: `Trip Ticket ${data.tripTicketNumber} issued with ${netLiters} L ${data.fuelType} (${risNumber}).`,
  };
}

/**
 * Loads request information and asset options for the dedicated Dispatch & Number page.
 */
export async function getRequestForDispatchAction(identifier: string) {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const cleanId = decodeURIComponent(identifier).trim();
  if (!cleanId) return null;

  const [row] = await db
    .select({
      req: schema.tripRequests,
      office: schema.offices,
      veh: schema.vehicles,
      drv: schema.users,
      toFile: schema.files,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.offices, eq(schema.tripRequests.officeId, schema.offices.id))
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
    .leftJoin(schema.files, eq(schema.tripRequests.travelOrderFileId, schema.files.id))
    .where(
      or(
        eq(schema.tripRequests.requestNumber, cleanId),
        sql`CAST(${schema.tripRequests.id} AS CHAR) = ${cleanId}`
      )
    );

  if (!row) return null;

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
    .where(inArray(schema.vehicles.status, ["compliant_active", "exempt_active"]))
    .orderBy(schema.vehicles.plateNo);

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

  return {
    request: {
      id: row.req.id,
      requestNumber: row.req.requestNumber,
      requestType: row.req.requestType,
      officeId: row.req.officeId,
      requestingOffice: row.office?.officeName || row.req.requestingOffice,
      requesterName: row.req.requesterName,
      purpose: row.req.purpose,
      destination: row.req.destination,
      departureDate: toISODateOnly(row.req.departureDate),
      departureTime: row.req.departureTime || "08:00",
      returnDate: toISODateOnly(row.req.returnDate),
      returnTime: row.req.returnTime || "17:00",
      passengerCount: row.req.passengerCount,
      passengerNames: row.req.passengerNames || "",
      requestedVehicleId: row.req.requestedVehicleId,
      requestedDriverId: row.req.requestedDriverId,
      assignedPlateNo: row.veh?.plateNo || null,
      assignedVehicleModel: row.veh ? `${row.veh.brand} ${row.veh.model}` : null,
      assignedDriverName: row.drv?.fullName || null,
      travelOrderNo: row.req.travelOrderNo || "",
      travelOrderFileId: row.req.travelOrderFileId,
      travelOrderFileName: row.toFile?.originalFilename || null,
      estimatedFuelLiters: row.req.estimatedFuelLiters || "35.0",
      fuelType: row.req.fuelType || "Diesel",
      isWalkIn: Boolean(row.req.isWalkIn),
      isEmergency: Boolean(row.req.isEmergency),
      status: row.req.status,
    },
    availableVehicles: availableVehiclesRaw,
    availableDrivers: availableDriversRaw.map((d) => ({
      id: d.id,
      fullName: d.fullName,
      employeeId: d.employeeId,
      dutyStatus: d.dutyStatus,
      licenseNo: d.licenseNo,
      licenseExpiry: d.licenseExpiry ? String(d.licenseExpiry) : null,
      employmentType: d.employmentType,
    })),
  };
}

/**
 * Returns a request to the requesting office with a deficiency notice.
 */
export async function returnRequestDeficiencyAction(input: DeficiencyNoticeInput) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = deficiencyNoticeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  await db
    .update(schema.tripRequests)
    .set({
      status: "deficiency_flagged",
      deficiencyReason: data.reasonCategory,
      deficiencyRemarks: data.feedbackRemarks,
    })
    .where(eq(schema.tripRequests.id, data.requestId));

  await logTripRequestActivity({
    tripRequestId: data.requestId,
    actionType: "returned",
    actorName: session.fullName,
    actorRole: "PGSO TTP",
    summary: "Returned for Revision by PGSO TTP",
    flaggedItems: parseDeficiencyIssues(data.reasonCategory).items.map((i) => i.label),
    note: data.feedbackRemarks,
  });

  revalidatePath("/trip-tickets");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/approvals");
  revalidatePath("/dashboard");
  return {
    success: true,
    message: "Deficiency notice filed and transmitted to requesting office.",
  };
}

/**
 * Permanently rejects a PGSO pool vehicle/driver request when pool resources cannot accommodate it.
 */
export async function rejectTripRequestAction(input: RejectRequestInput) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = rejectRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  await db
    .update(schema.tripRequests)
    .set({
      status: "cancelled",
      deficiencyReason: data.reasonCategory,
      deficiencyRemarks: data.rejectionRemarks,
    })
    .where(eq(schema.tripRequests.id, data.requestId));

  await logTripRequestActivity({
    tripRequestId: data.requestId,
    actionType: "cancelled",
    actorName: session.fullName,
    actorRole: "PGSO TTP",
    summary: `Rejected by PGSO TTP (${data.reasonCategory})`,
    note: data.rejectionRemarks,
  });

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/approvals");
  return {
    success: true,
    message: "PGSO pool request rejected and archived.",
  };
}

/**
 * Updates details of an existing travel request (mission, destination, dates, passengers, etc.).
 */
export async function updateTripRequestAction(input: UpdateTripRequestInput) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = updateTripRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  await db
    .update(schema.tripRequests)
    .set({
      requesterName: data.requesterName,
      purpose: data.purpose,
      destination: data.destination,
      departureDate: new Date(data.departureDate),
      departureTime: data.departureTime || "08:00",
      returnDate: new Date(data.returnDate),
      returnTime: data.returnTime || "17:00",
      passengerNames: data.passengerNames || null,
      passengerCount: data.passengerCount || 1,
      travelOrderNo: data.travelOrderNo || null,
      estimatedFuelLiters: data.estimatedFuelLiters || "20.0",
      fuelType: data.fuelType || "Diesel",
    })
    .where(eq(schema.tripRequests.id, data.requestId));

  revalidatePath("/trip-tickets");
  revalidatePath(`/trip-tickets/dispatch`);
  return {
    success: true,
    message: "Trip request details updated successfully.",
  };
}

/**
 * Records the signed Follow-Up Travel Order for an urgent/emergency request
 * that was originally dispatched without a Travel Order.
 */
export async function submitFollowUpTravelOrderAction(
  input: FollowUpTravelOrderInput
) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin" && session.role !== "ro")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = followUpTravelOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid Travel Order details",
    };
  }

  const data = parsed.data;

  await db
    .update(schema.tripRequests)
    .set({
      travelOrderNo: data.travelOrderNo,
      ...(data.travelOrderFileId ? { travelOrderFileId: data.travelOrderFileId } : {}),
    })
    .where(eq(schema.tripRequests.id, data.tripRequestId));

  await db
    .update(schema.tripTickets)
    .set({ travelOrderNo: data.travelOrderNo })
    .where(eq(schema.tripTickets.tripRequestId, data.tripRequestId));

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  return {
    success: true,
    message: `Follow-Up Travel Order ${data.travelOrderNo} recorded cleanly.`,
  };
}

/**
 * Updates Necessary Documents (Travel Order & RIS slip) for an active trip ticket.
 * Enforces read-only protection for liquidated, archived, or closed tickets.
 */
export async function updateNecessaryDocumentsAction(input: UpdateNecessaryDocumentsInput) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = updateNecessaryDocumentsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  // Retrieve trip ticket
  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  if (!tt) {
    return { success: false, error: "Trip ticket record not found." };
  }

  // Prevent editing if closed or liquidated
  if (
    tt.status === "liquidated_closed" ||
    tt.status === "cancelled_pre_issuance" ||
    tt.status === "voided_post_issuance"
  ) {
    return {
      success: false,
      error: "Cannot modify documents for a liquidated, archived, or closed trip ticket.",
    };
  }

  // 1. Update tripTickets travelOrderNo
  await db
    .update(schema.tripTickets)
    .set({
      travelOrderNo: data.travelOrderNo,
    })
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  // Also sync tripRequests travelOrderNo
  await db
    .update(schema.tripRequests)
    .set({
      travelOrderNo: data.travelOrderNo,
    })
    .where(eq(schema.tripRequests.id, tt.tripRequestId));

  // 2. Update or insert risIssuances
  const [existingRis] = await db
    .select()
    .from(schema.risIssuances)
    .where(eq(schema.risIssuances.tripTicketId, data.tripTicketId));

  const allocated = parseFloat(data.allocatedLiters) || 0;
  const tankDeduction = parseFloat(data.tankDeductionLiters || "0") || 0;
  const netIssued = Math.max(0, allocated - tankDeduction).toFixed(1);

  if (existingRis) {
    await db
      .update(schema.risIssuances)
      .set({
        risNumber: data.risNumber,
        fuelType: data.fuelType,
        allocatedLiters: data.allocatedLiters,
        depotSource: data.depotSource,
        tankDeductionLiters: data.tankDeductionLiters || "0.0",
        netIssuedLiters: netIssued,
        remarks: data.remarks || null,
      })
      .where(eq(schema.risIssuances.id, existingRis.id));
  } else {
    await db.insert(schema.risIssuances).values({
      risNumber: data.risNumber,
      tripTicketId: data.tripTicketId,
      fuelType: data.fuelType,
      allocatedLiters: data.allocatedLiters,
      depotSource: data.depotSource,
      tankDeductionLiters: data.tankDeductionLiters || "0.0",
      netIssuedLiters: netIssued,
      remarks: data.remarks || null,
    });
  }

  revalidatePath("/trip-tickets");
  revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
  return {
    success: true,
    message: "Necessary documents updated successfully.",
  };
}

/**
 * Completes post-trip liquidation audit for a trip ticket.
 * Incorporates fuel consumption and odometer tracking per panel feedback.
 */
export async function liquidateTripTicketAction(input: LiquidateTripTicketInput) {
  const session = await getSession();
  if (
    !session ||
    (session.role !== "ttp" && session.role !== "admin" && session.role !== "ro")
  ) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = liquidateTripTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  // Retrieve trip ticket
  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  if (!tt) {
    return { success: false, error: "Trip ticket not found." };
  }

  // Verify RO users only liquidate trips owned by their own office
  if (session.role === "ro" && tt.tripRequestId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    const [dbUser] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, session.id));
    const sameOffice =
      req &&
      ((dbUser?.officeId && req.officeId === dbUser.officeId) ||
        req.requestingOffice.toLowerCase() ===
        (dbUser?.capitolOffice || session.capitolOffice).toLowerCase());
    if (!sameOffice) {
      return {
        success: false,
        error: "You do not have permission to liquidate another office's trip ticket.",
      };
    }
  }

  // Enforce Follow-Up Travel Order lock for urgent/emergency dispatches skipped without TO
  if (tt.tripRequestId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    const effectiveTo = (tt.travelOrderNo || req?.travelOrderNo || "").trim();
    if (
      req?.isEmergency &&
      (!effectiveTo || effectiveTo === "EMERGENCY-DISPATCH-PENDING")
    ) {
      return {
        success: false,
        error:
          "Follow-Up Travel Order Required: Upload and record the signed Follow-Up Travel Order before closing liquidation for an urgent dispatch.",
      };
    }
  }

  const distance = Math.max(0, data.endingOdometer - data.startingOdometer);

  const discrepancyNote =
    data.hasOdometerOverride && data.odometerDiscrepancyRemarks?.trim()
      ? `[ODOMETER DISCREPANCY REASON: ${data.odometerDiscrepancyRemarks.trim()}]`
      : null;
  const combinedRemarks = [discrepancyNote, data.remarks?.trim()].filter(Boolean).join("\n\n");

  // Insert liquidation
  await db.insert(schema.tripLiquidations).values({
    tripTicketId: data.tripTicketId,
    startingOdometer: data.startingOdometer,
    endingOdometer: data.endingOdometer,
    totalDistanceKm: distance,
    actualFuelConsumedLiters: data.actualFuelConsumedLiters,
    fuelCost: data.fuelCost || null,
    excessFuelCreditedLiters: data.excessFuelCreditedLiters,
    actualReturnDate: data.actualReturnDate ? new Date(data.actualReturnDate) : null,
    remarks: combinedRemarks || null,
    hasOdometerOverride: Boolean(data.hasOdometerOverride),
    odometerDiscrepancyRemarks: data.odometerDiscrepancyRemarks?.trim() || null,
    fuelVariancePercent: data.fuelVariancePercent || null,
    driverRatingOverall: data.driverRatingOverall ?? null,
    driverRatingPunctuality: data.driverRatingPunctuality ?? null,
    driverRatingSafety: data.driverRatingSafety ?? null,
    driverRatingProfessionalism: data.driverRatingProfessionalism ?? null,
    driverRatingRemarks: data.driverRatingRemarks?.trim() || null,
    liquidatedBy: session.fullName,
  });

  // Save itinerary stops if provided
  if (data.stops && data.stops.length > 0) {
    await db
      .delete(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripTicketId, data.tripTicketId));

    for (let i = 0; i < data.stops.length; i++) {
      const s = data.stops[i];
      await db.insert(schema.itineraryStops).values({
        tripTicketId: data.tripTicketId,
        orderIndex: i + 1,
        fromPlace: s.fromPlace,
        toPlace: s.toPlace,
        departureTime: s.departureTime || null,
        arrivalTime: s.arrivalTime || null,
        kmsTravelled: s.kmsTravelled || 0,
        purpose: s.purpose || null,
      });
    }
  }

  // Update trip ticket status to liquidated_closed
  await db
    .update(schema.tripTickets)
    .set({
      status: "liquidated_closed",
      ...(data.signedCopyReceived ? { signedCopyReceivedAt: new Date() } : {}),
    })
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  // Update request status to liquidated
  await db
    .update(schema.tripRequests)
    .set({
      status: "liquidated",
    })
    .where(eq(schema.tripRequests.id, tt.tripRequestId));

  if (tt.tripRequestId) {
    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "liquidated",
      actorName: session.fullName,
      actorRole: session.role === "ro" ? "Requesting Office" : "PGSO TTP",
      summary: "Post-Trip Liquidation Closed",
      note: `${distance} km travelled • ${data.actualFuelConsumedLiters} L actual fuel`,
    });
  }

  // Update vehicle odometer and credit excess fuel if vehicle is assigned
  if (tt.vehicleId) {
    const [veh] = await db
      .select()
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, tt.vehicleId));

    if (veh) {
      const currentFuel = parseFloat(veh.fuelBalanceLiters) || 0;
      const credit = parseFloat(data.excessFuelCreditedLiters) || 0;
      const newBalance = (currentFuel + credit).toFixed(1);

      await db
        .update(schema.vehicles)
        .set({
          odometerKm: Math.max(veh.odometerKm, data.endingOdometer),
          fuelBalanceLiters: newBalance,
        })
        .where(eq(schema.vehicles.id, tt.vehicleId));
    }
  }

  revalidatePath("/trip-tickets");
  return {
    success: true,
    message: `Trip ticket ${tt.tripTicketNumber} liquidated successfully. Total distance: ${distance} km. Excess fuel credited to tank balance.`,
  };
}

const completeTripInputSchema = z.object({
  tripTicketId: z.number().int().positive({ message: "Invalid trip ticket ID." }),
});

const cancelTripTicketInputSchema = z.object({
  tripTicketId: z.number().int().positive({ message: "Invalid trip ticket ID." }),
  reason: z.string().trim().min(3, { message: "Cancellation reason must be at least 3 characters." }),
});

/**
 * Marks an active trip ticket completed and ready for post-trip liquidation audit.
 */
export async function completeTripAction(tripTicketId: number) {
  const parseResult = completeTripInputSchema.safeParse({ tripTicketId });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid trip ticket ID.",
    };
  }

  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const [tt] = await db
    .select({
      id: schema.tripTickets.id,
      ticketNumber: schema.tripTickets.tripTicketNumber,
      tripRequestId: schema.tripTickets.tripRequestId,
      driverId: schema.tripTickets.driverId,
    })
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, tripTicketId))
    .limit(1);

  if (!tt) {
    return { success: false, error: "Trip ticket record not found." };
  }

  await db
    .update(schema.tripTickets)
    .set({
      status: "completed_awaiting_liquidation",
    })
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (tt.tripRequestId) {
    await db
      .update(schema.tripRequests)
      .set({
        status: "completed",
      })
      .where(eq(schema.tripRequests.id, tt.tripRequestId));

    await logTripRequestActivity({
      tripRequestId: tt.tripRequestId,
      actionType: "completed",
      actorName: session.fullName,
      actorRole: "PGSO TTP",
      summary: "Trip Marked Completed",
      note: `Ticket ${tt.ticketNumber} ready for post-trip liquidation`,
    });
  }

  if (tt.driverId) {
    const remainingActive = await db
      .select({ id: schema.tripTickets.id })
      .from(schema.tripTickets)
      .where(
        and(
          eq(schema.tripTickets.driverId, tt.driverId),
          inArray(schema.tripTickets.status, ["in_transit", "scheduled"])
        )
      );
    if (remainingActive.length === 0) {
      await db
        .update(schema.users)
        .set({ dutyStatus: "standby" })
        .where(
          and(
            eq(schema.users.id, tt.driverId),
            eq(schema.users.dutyStatus, "on_duty")
          )
        );
    }
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/fleet");
  revalidatePath("/drivers");
  if (tt.ticketNumber) {
    revalidatePath(`/trip-tickets/${encodeURIComponent(tt.ticketNumber)}`);
    revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(tt.ticketNumber)}`);
  }

  return {
    success: true,
    message: "Mission concluded. Vehicle returned to pool depot. Ready for liquidation audit.",
    ticketNumber: tt.ticketNumber,
  };
}

/**
 * Cancels a trip ticket (pre-issuance or post-issuance voiding) preserving audit traceability.
 */
export async function cancelTripTicketAction(tripTicketId: number, reason: string) {
  const parseResult = cancelTripTicketInputSchema.safeParse({ tripTicketId, reason });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid cancellation parameters.",
    };
  }

  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (!tt) {
    return { success: false, error: "Trip ticket not found." };
  }

  // Enforce Follow-Up Travel Order lock for urgent/emergency dispatches skipped without TO
  if (tt.tripRequestId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    const effectiveTo = (tt.travelOrderNo || req?.travelOrderNo || "").trim();
    if (
      req?.isEmergency &&
      (!effectiveTo || effectiveTo === "EMERGENCY-DISPATCH-PENDING")
    ) {
      return {
        success: false,
        error:
          "Follow-Up Travel Order Required: Upload and record the signed Follow-Up Travel Order before closing liquidation for an urgent dispatch.",
      };
    }
  }

  await db
    .update(schema.tripTickets)
    .set({
      status: "cancelled_pre_issuance",
      cancellationReason: reason,
      cancelledAt: new Date(),
    })
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (tt.driverId) {
    const remainingActive = await db
      .select({ id: schema.tripTickets.id })
      .from(schema.tripTickets)
      .where(
        and(
          eq(schema.tripTickets.driverId, tt.driverId),
          inArray(schema.tripTickets.status, ["in_transit", "scheduled"])
        )
      );
    if (remainingActive.length === 0) {
      await db
        .update(schema.users)
        .set({ dutyStatus: "standby" })
        .where(
          and(
            eq(schema.users.id, tt.driverId),
            eq(schema.users.dutyStatus, "on_duty")
          )
        );
    }
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/fleet");
  revalidatePath("/drivers");
  return {
    success: true,
    message: `Trip ticket ${tt.tripTicketNumber} cancelled with control number retained for COA audit.`,
  };
}

/**
 * Retrieves dropdown options (offices, pool vehicles, qualified drivers)
 * needed for the dedicated New Trip Ticket creation page.
 */
export async function getCreateTripTicketOptionsAction(): Promise<CreateTripTicketOptions> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const [officesRaw, vehiclesRaw, driversRaw] = await Promise.all([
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
  ]);

  const vehicles: AvailableVehicleOption[] = vehiclesRaw.map((v) => ({
    id: v.id,
    plateNo: v.plateNo,
    brand: v.brand,
    model: v.model,
    yearModel: v.yearModel,
    vehicleType: v.vehicleType,
    fuelType: v.fuelType,
    status: v.status,
    assignedOffice: v.assignedOffice,
    odometerKm: v.odometerKm,
    fuelBalanceLiters: v.fuelBalanceLiters,
  }));

  const drivers: AvailableDriverOption[] = driversRaw.map((d) => ({
    id: d.id,
    fullName: d.fullName,
    employeeId: d.employeeId,
    dutyStatus: d.dutyStatus,
    licenseNo: d.licenseNo,
    licenseExpiry: d.licenseExpiry ? String(d.licenseExpiry) : null,
    employmentType: d.employmentType,
  }));

  return {
    offices: officesRaw,
    vehicles,
    drivers,
  };
}

/**
 * Retrieves full details for a Trip Ticket or Request by its official business identifier
 * (e.g. 'TT-2026-03-0129' or 'REQ-2026-0150'), avoiding flat numeric database IDs.
 */
async function getConvoyUnitsForTravelOrder(
  travelOrderNo: string | null | undefined,
  currentRequestId: number
): Promise<ConvoyUnitSummary[]> {
  const cleanTo = (travelOrderNo || "").trim();
  if (!cleanTo || cleanTo === "EMERGENCY-DISPATCH-PENDING") return [];

  const rawSiblings = await db
    .select({
      req: schema.tripRequests,
      veh: schema.vehicles,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .where(eq(schema.tripRequests.travelOrderNo, cleanTo))
    .orderBy(schema.tripRequests.id);

  const siblings = rawSiblings.filter((s) => s.req.status !== "draft");
  if (siblings.length <= 1) return [];

  const reqIds = siblings.map((s) => s.req.id);
  const linkedTts = await db
    .select({
      tt: schema.tripTickets,
      veh: schema.vehicles,
      ris: schema.risIssuances,
    })
    .from(schema.tripTickets)
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
    .where(inArray(schema.tripTickets.tripRequestId, reqIds));

  return siblings.map(({ req, veh }) => {
    const matched = linkedTts.find((item) => item.tt.tripRequestId === req.id);
    const activeVeh = matched?.veh || veh;
    const vehicleLabel = activeVeh
      ? `${activeVeh.plateNo} — ${activeVeh.brand} ${activeVeh.model}`
      : req.borrowedPlateNo
        ? `${req.borrowedPlateNo} — ${req.borrowedModel || "Borrowed Unit"}`
        : "Awaiting PGSO Pool Assignment";
    const identifier = matched?.tt.tripTicketNumber || req.requestNumber;

    return {
      id: req.id,
      identifier,
      requestNumber: req.requestNumber,
      tripTicketNumber: matched?.tt.tripTicketNumber || null,
      requestType: req.requestType,
      isWalkIn: Boolean(req.isWalkIn),
      vehicleLabel,
      risNumber: matched?.ris?.risNumber || null,
      href: matched?.tt.tripTicketNumber
        ? `/trip-tickets/${encodeURIComponent(matched.tt.tripTicketNumber)}`
        : `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`,
      isCurrent: req.id === currentRequestId,
    };
  });
}

export async function getTripTicketByNumberAction(
  identifier: string
): Promise<TripTicketDetailRecord | null> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const cleanId = decodeURIComponent(identifier).trim();
  if (!cleanId) return null;

  // 1. Try finding by tripTicketNumber first
    const ttRows = await db
    .select({
      tt: schema.tripTickets,
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
      ris: schema.risIssuances,
      liq: schema.tripLiquidations,
      flog: schema.driverFieldLogs,
    })
    .from(schema.tripTickets)
    .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
    .leftJoin(schema.risIssuances, eq(schema.tripTickets.id, schema.risIssuances.tripTicketId))
    .leftJoin(schema.tripLiquidations, eq(schema.tripTickets.id, schema.tripLiquidations.tripTicketId))
    .leftJoin(schema.driverFieldLogs, eq(schema.tripTickets.id, schema.driverFieldLogs.tripTicketId))
    .where(eq(schema.tripTickets.tripTicketNumber, cleanId));

  if (ttRows.length > 0) {
    const { tt, req, veh, drv, ris, liq, flog } = ttRows[0];

    // Fetch relay driver if assigned
    let relayDriver = null;
    if (tt.relayDriverId) {
      const [rDrv] = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, tt.relayDriverId));
      if (rDrv) {
        relayDriver = {
          id: rDrv.id,
          fullName: rDrv.fullName,
          employeeId: rDrv.employeeId,
        };
      }
    }

    // Fetch itinerary stops if any
    let stopsRaw = await db
      .select()
      .from(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripTicketId, tt.id))
      .orderBy(schema.itineraryStops.orderIndex);

    if (stopsRaw.length === 0 && tt.tripRequestId) {
      stopsRaw = await db
        .select()
        .from(schema.itineraryStops)
        .where(eq(schema.itineraryStops.tripRequestId, tt.tripRequestId))
        .orderBy(schema.itineraryStops.orderIndex);
    }

    const itineraryStops: ItineraryStopRecord[] = stopsRaw.map((s) => ({
      id: s.id,
      tripTicketId: s.tripTicketId || tt.id,
      tripRequestId: s.tripRequestId || tt.tripRequestId || undefined,
      orderIndex: s.orderIndex,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || undefined,
      arrivalTime: s.arrivalTime || undefined,
      kmsTravelled: s.kmsTravelled,
      purpose: s.purpose || undefined,
    }));

    if (itineraryStops.length === 0 && (tt.destination || req.destination)) {
      itineraryStops.push({
        orderIndex: 1,
        fromPlace: "Provincial Capitol Motorpool, Daet",
        toPlace: tt.destination || req.destination,
        departureTime: req.departureTime || "08:00 AM",
        arrivalTime: "",
        kmsTravelled: 0,
        purpose: tt.purpose || req.purpose || "Official government mission",
      });
    }

    // Helper for file metadata
    const getFileMeta = async (fileId: number | null | undefined) => {
      if (!fileId) return { id: null, filename: null, url: null };
      const [f] = await db.select().from(schema.files).where(eq(schema.files.id, fileId));
      if (!f) return { id: null, filename: null, url: null };
      return {
        id: f.id,
        filename: f.originalFilename,
        url: `/api/files/${f.id}`,
      };
    };

    const [
      toFile,
      goMemoFile,
      risFile,
      ttFile,
      dvFile,
      utilFile,
      agreementFile,
      orcrFile,
      driverLicenseFile,
      convoyUnits,
      activityLogs,
      headSigner,
    ] = await Promise.all([
      getFileMeta(req.travelOrderFileId),
      getFileMeta(req.goEndorsementMemoFileId),
      getFileMeta(tt.risFileId),
      getFileMeta(tt.tripTicketFileId),
      getFileMeta(tt.disbursementVoucherFileId || req.disbursementVoucherFileId),
      getFileMeta(tt.utilizationReportFileId),
      getFileMeta(req.borrowedAgreementFileId),
      getFileMeta(req.borrowedOrcrFileId),
      getFileMeta(req.borrowedDriverLicenseFileId),
      getConvoyUnitsForTravelOrder(tt.travelOrderNo || req.travelOrderNo, req.id),
      req?.id ? getTripRequestActivityLogs(req.id) : Promise.resolve([]),
      req?.officeHeadApprovedById
        ? db
            .select({ fullName: schema.users.fullName })
            .from(schema.users)
            .where(eq(schema.users.id, req.officeHeadApprovedById))
            .then((r) => r[0] || null)
        : Promise.resolve(null),
    ]);

    return {
      id: tt.id,
      businessIdentifier: tt.tripTicketNumber,
      isTripTicket: true,
      tripTicketNumber: tt.tripTicketNumber,
      tripRequestId: req.id,
      requestNumber: req.requestNumber,
      requestType: req.requestType,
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
      estimatedFuelLiters: req.estimatedFuelLiters,
      fuelType: req.fuelType,
      convoyUnits,
      approvalMode: req.approvalMode,
      isCivilianLending: Boolean(req.isCivilianLending),
      officeHeadApprovedAt: req.officeHeadApprovedAt ? new Date(req.officeHeadApprovedAt).toISOString() : null,
      officeHeadSignerName: headSigner?.fullName || null,
      executiveApprovedAt: req.executiveApprovedAt ? new Date(req.executiveApprovedAt).toISOString() : null,
      executiveApprovedByTitle: req.executiveApprovedByTitle || null,
      isWalkIn: Boolean(req.isWalkIn),
      isEmergency: Boolean(req.isEmergency),
      travelOrderNo: tt.travelOrderNo || req.travelOrderNo,
      trackingSlipNo: req.trackingSlipNo || null,
      signedCopyReceivedAt: tt.signedCopyReceivedAt ? new Date(tt.signedCopyReceivedAt).toISOString() : null,
      requestStatus: req.status,
      ticketStatus: tt.status,
      cancellationReason: tt.cancellationReason,
      deficiencyReason: req.deficiencyReason,
      deficiencyRemarks: req.deficiencyRemarks,
      vehicle: veh
        ? {
          id: veh.id,
          plateNo: veh.plateNo,
          brand: veh.brand,
          model: veh.model,
          vehicleType: veh.vehicleType,
          fuelType: veh.fuelType,
          odometerKm: veh.odometerKm,
          fuelBalanceLiters: veh.fuelBalanceLiters,
          assignedOffice: veh.assignedOffice,
          status: veh.status,
        }
        : null,
      borrowedDetails:
        req.requestType === "borrowed_unit" ||
          req.requestType === "own_vehicle" ||
          Boolean(req.borrowedDriverName || req.borrowedPlateNo || req.borrowedLendingOffice)
          ? {
            lendingOffice: req.borrowedLendingOffice,
            plateNo: req.borrowedPlateNo,
            model: req.borrowedModel,
            driverName: req.borrowedDriverName,
          }
          : null,
      driver: drv
        ? {
          id: drv.id,
          fullName: drv.fullName,
          employeeId: drv.employeeId,
          contactNumber: drv.contactNumber,
          licenseNo: drv.licenseNo,
          licenseType: drv.licenseType,
          dutyStatus: drv.dutyStatus,
        }
        : null,
      relayDriver,
      ris: ris
        ? {
          id: ris.id,
          risSequenceNo: ris.risSequenceNo,
          risNumber: ris.risNumber,
          fuelType: ris.fuelType,
          allocatedLiters: ris.allocatedLiters,
          depotSource: ris.depotSource,
          tankDeductionLiters: ris.tankDeductionLiters || "0.0",
          netIssuedLiters: ris.netIssuedLiters,
          issuedAt: ris.issuedAt ? new Date(ris.issuedAt).toISOString() : "",
          remarks: ris.remarks,
        }
        : null,
      liquidation: liq
        ? {
          id: liq.id,
          startingOdometer: liq.startingOdometer,
          endingOdometer: liq.endingOdometer,
          totalDistanceKm: liq.totalDistanceKm,
          actualFuelConsumedLiters: liq.actualFuelConsumedLiters,
          fuelCost: liq.fuelCost,
          excessFuelCreditedLiters: liq.excessFuelCreditedLiters,
          actualReturnDate: liq.actualReturnDate ? String(liq.actualReturnDate) : null,
          liquidatedBy: liq.liquidatedBy,
          liquidatedAt: liq.liquidatedAt ? new Date(liq.liquidatedAt).toISOString() : "",
          remarks: liq.remarks,
          hasOdometerOverride: Boolean(liq.hasOdometerOverride),
          odometerDiscrepancyRemarks: liq.odometerDiscrepancyRemarks || null,
          fuelVariancePercent: liq.fuelVariancePercent || null,
          driverRatingOverall: liq.driverRatingOverall ?? null,
          driverRatingPunctuality: liq.driverRatingPunctuality ?? null,
          driverRatingSafety: liq.driverRatingSafety ?? null,
          driverRatingProfessionalism: liq.driverRatingProfessionalism ?? null,
          driverRatingRemarks: liq.driverRatingRemarks || null,
        }
        : null,
      itineraryStops,
      driverFieldLog: flog
        ? {
            departureOdometer: flog.departureOdometer,
            arrivalOdometer: flog.arrivalOdometer ?? null,
            odometerDamaged: Boolean(flog.odometerDamaged),
            estimatedDistanceKm: flog.estimatedDistanceKm ?? null,
            fuelConsumedLiters: flog.fuelConsumedLiters || null,
            fuelReceiptNo: flog.fuelReceiptNo || null,
            odometerPhotoUrl: flog.odometerPhotoId ? `/api/files/${flog.odometerPhotoId}` : null,
            fuelReceiptUrl: flog.fuelReceiptFileId ? `/api/files/${flog.fuelReceiptFileId}` : null,
            notes: flog.notes || null,
            submittedAt: flog.submittedAt ? new Date(flog.submittedAt).toISOString() : null,
            passengerSignoffs: (() => {
              if (!flog.passengerSignoffsJson) return [];
              try {
                const parsed = JSON.parse(flog.passengerSignoffsJson);
                if (!Array.isArray(parsed)) return [];
                return parsed.filter(
                  (item) => item && typeof item.name === "string" && item.name.trim().length > 0
                );
              } catch {
                return [];
              }
            })(),
          }
        : null,
      documents: {
        travelOrderNo: tt.travelOrderNo || req.travelOrderNo,
        travelOrderFileId: toFile.id,
        travelOrderFileName: toFile.filename,
        travelOrderFileUrl: toFile.url,

        risNumber: ris?.risNumber || null,
        risFileId: risFile.id,
        risFileName: risFile.filename,
        risFileUrl: risFile.url,

        tripTicketNumber: tt.tripTicketNumber,
        tripTicketFileId: ttFile.id,
        tripTicketFileName: ttFile.filename,
        tripTicketFileUrl: ttFile.url,

        disbursementVoucherNo: tt.disbursementVoucherNo || req.disbursementVoucherNo || null,
        disbursementVoucherFileId: dvFile.id,
        disbursementVoucherFileName: dvFile.filename,
        disbursementVoucherFileUrl: dvFile.url,

        utilizationReportNo: tt.utilizationReportNo || null,
        utilizationReportFileId: utilFile.id,
        utilizationReportFileName: utilFile.filename,
        utilizationReportFileUrl: utilFile.url,

        borrowedAgreementFileId: agreementFile.id,
        borrowedAgreementFileName: agreementFile.filename,
        borrowedAgreementFileUrl: agreementFile.url,

        borrowedOrcrFileId: orcrFile.id,
        borrowedOrcrFileName: orcrFile.filename,
        borrowedOrcrFileUrl: orcrFile.url,

        borrowedDriverLicenseFileId: driverLicenseFile.id,
        borrowedDriverLicenseFileName: driverLicenseFile.filename,
        borrowedDriverLicenseFileUrl: driverLicenseFile.url,

        goEndorsementMemoFileId: goMemoFile.id,
        goEndorsementMemoFileName: goMemoFile.filename,
        goEndorsementMemoFileUrl: goMemoFile.url,
      },
      activityLogs,
      createdAt: tt.createdAt ? new Date(tt.createdAt).toISOString() : "",
      updatedAt: tt.updatedAt ? new Date(tt.updatedAt).toISOString() : "",
    };
  }

  // 2. Not found as trip ticket; try finding by requestNumber (e.g. pending requests)
  const reqRows = await db
    .select({
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
    .where(eq(schema.tripRequests.requestNumber, cleanId));

  if (reqRows.length > 0) {
    const { req, veh, drv } = reqRows[0];

    // Check if an issued trip ticket exists for this request
    const [associatedTt] = await db
      .select()
      .from(schema.tripTickets)
      .where(eq(schema.tripTickets.tripRequestId, req.id));

    let associatedRis = null;
    if (associatedTt) {
      const [r] = await db
        .select()
        .from(schema.risIssuances)
        .where(eq(schema.risIssuances.tripTicketId, associatedTt.id));
      associatedRis = r;
    }

    // Fetch initial or progressive itinerary stops for this request
    let reqStopsRaw: (typeof schema.itineraryStops.$inferSelect)[] = [];
    if (associatedTt) {
      reqStopsRaw = await db
        .select()
        .from(schema.itineraryStops)
        .where(eq(schema.itineraryStops.tripTicketId, associatedTt.id))
        .orderBy(schema.itineraryStops.orderIndex);
    }
    if (reqStopsRaw.length === 0) {
      reqStopsRaw = await db
        .select()
        .from(schema.itineraryStops)
        .where(eq(schema.itineraryStops.tripRequestId, req.id))
        .orderBy(schema.itineraryStops.orderIndex);
    }

    const reqItineraryStops: ItineraryStopRecord[] = reqStopsRaw.map((s) => ({
      id: s.id,
      tripTicketId: s.tripTicketId || associatedTt?.id || undefined,
      tripRequestId: s.tripRequestId || req.id,
      orderIndex: s.orderIndex,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || undefined,
      arrivalTime: s.arrivalTime || undefined,
      kmsTravelled: s.kmsTravelled,
      purpose: s.purpose || undefined,
    }));

    if (reqItineraryStops.length === 0 && req.destination) {
      reqItineraryStops.push({
        orderIndex: 1,
        fromPlace: "Provincial Capitol Motorpool, Daet",
        toPlace: req.destination,
        departureTime: req.departureTime || "08:00 AM",
        arrivalTime: "",
        kmsTravelled: 0,
        purpose: req.purpose || "Official government mission",
      });
    }

    // Helper for file metadata
    const getFileMeta = async (fileId: number | null | undefined) => {
      if (!fileId) return { id: null, filename: null, url: null };
      const [f] = await db.select().from(schema.files).where(eq(schema.files.id, fileId));
      if (!f) return { id: null, filename: null, url: null };
      return {
        id: f.id,
        filename: f.originalFilename,
        url: `/api/files/${f.id}`,
      };
    };

    const [
      toFile,
      goMemoFile,
      dvFile,
      agreementFile,
      orcrFile,
      driverLicenseFile,
      risFile,
      ttFile,
      utilFile,
      convoyUnits,
      activityLogs,
      headSigner,
    ] = await Promise.all([
      getFileMeta(req.travelOrderFileId),
      getFileMeta(req.goEndorsementMemoFileId),
      getFileMeta(req.disbursementVoucherFileId || associatedTt?.disbursementVoucherFileId),
      getFileMeta(req.borrowedAgreementFileId),
      getFileMeta(req.borrowedOrcrFileId),
      getFileMeta(req.borrowedDriverLicenseFileId),
      getFileMeta(associatedTt?.risFileId),
      getFileMeta(associatedTt?.tripTicketFileId),
      getFileMeta(associatedTt?.utilizationReportFileId),
      getConvoyUnitsForTravelOrder(req.travelOrderNo || associatedTt?.travelOrderNo, req.id),
      getTripRequestActivityLogs(req.id),
      req.officeHeadApprovedById
        ? db
            .select({ fullName: schema.users.fullName })
            .from(schema.users)
            .where(eq(schema.users.id, req.officeHeadApprovedById))
            .then((r) => r[0] || null)
        : Promise.resolve(null),
    ]);

    return {
      id: req.id,
      businessIdentifier: req.requestNumber,
      isTripTicket: Boolean(associatedTt),
      tripTicketNumber: associatedTt?.tripTicketNumber || null,
      tripRequestId: req.id,
      requestNumber: req.requestNumber,
      requestType: req.requestType,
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
      estimatedFuelLiters: req.estimatedFuelLiters,
      fuelType: req.fuelType,
      convoyUnits,
      approvalMode: req.approvalMode,
      isCivilianLending: Boolean(req.isCivilianLending),
      officeHeadApprovedAt: req.officeHeadApprovedAt ? new Date(req.officeHeadApprovedAt).toISOString() : null,
      officeHeadSignerName: headSigner?.fullName || null,
      executiveApprovedAt: req.executiveApprovedAt ? new Date(req.executiveApprovedAt).toISOString() : null,
      executiveApprovedByTitle: req.executiveApprovedByTitle || null,
      isWalkIn: Boolean(req.isWalkIn),
      isEmergency: Boolean(req.isEmergency),
      travelOrderNo: req.travelOrderNo || associatedTt?.travelOrderNo,
      requestStatus: req.status,
      ticketStatus: associatedTt?.status || null,
      cancellationReason: associatedTt?.cancellationReason,
      deficiencyReason: req.deficiencyReason,
      deficiencyRemarks: req.deficiencyRemarks,
      vehicle: veh
        ? {
          id: veh.id,
          plateNo: veh.plateNo,
          brand: veh.brand,
          model: veh.model,
          vehicleType: veh.vehicleType,
          fuelType: veh.fuelType,
          odometerKm: veh.odometerKm,
          fuelBalanceLiters: veh.fuelBalanceLiters,
          assignedOffice: veh.assignedOffice,
          status: veh.status,
        }
        : null,
      borrowedDetails:
        req.requestType === "borrowed_unit" ||
          req.requestType === "own_vehicle" ||
          Boolean(req.borrowedDriverName || req.borrowedPlateNo || req.borrowedLendingOffice)
          ? {
            lendingOffice: req.borrowedLendingOffice,
            plateNo: req.borrowedPlateNo,
            model: req.borrowedModel,
            driverName: req.borrowedDriverName,
          }
          : null,
      driver: drv
        ? {
          id: drv.id,
          fullName: drv.fullName,
          employeeId: drv.employeeId,
          contactNumber: drv.contactNumber,
          licenseNo: drv.licenseNo,
          licenseType: drv.licenseType,
          dutyStatus: drv.dutyStatus,
        }
        : null,
      relayDriver: null,
      ris: associatedRis
        ? {
          id: associatedRis.id,
          risNumber: associatedRis.risNumber,
          fuelType: associatedRis.fuelType,
          allocatedLiters: associatedRis.allocatedLiters,
          depotSource: associatedRis.depotSource,
          tankDeductionLiters: associatedRis.tankDeductionLiters || "0.0",
          netIssuedLiters: associatedRis.netIssuedLiters,
          issuedAt: associatedRis.issuedAt ? new Date(associatedRis.issuedAt).toISOString() : "",
          remarks: associatedRis.remarks,
        }
        : null,
      liquidation: null,
      itineraryStops: reqItineraryStops,
      documents: {
        travelOrderNo: req.travelOrderNo || associatedTt?.travelOrderNo,
        travelOrderFileId: toFile.id,
        travelOrderFileName: toFile.filename,
        travelOrderFileUrl: toFile.url,

        risNumber: associatedRis?.risNumber || null,
        risFileId: risFile.id,
        risFileName: risFile.filename,
        risFileUrl: risFile.url,

        tripTicketNumber: associatedTt?.tripTicketNumber || null,
        tripTicketFileId: ttFile.id,
        tripTicketFileName: ttFile.filename,
        tripTicketFileUrl: ttFile.url,

        disbursementVoucherNo: req.disbursementVoucherNo || associatedTt?.disbursementVoucherNo || null,
        disbursementVoucherFileId: dvFile.id,
        disbursementVoucherFileName: dvFile.filename,
        disbursementVoucherFileUrl: dvFile.url,

        utilizationReportNo: associatedTt?.utilizationReportNo || null,
        utilizationReportFileId: utilFile.id,
        utilizationReportFileName: utilFile.filename,
        utilizationReportFileUrl: utilFile.url,

        borrowedAgreementFileId: agreementFile.id,
        borrowedAgreementFileName: agreementFile.filename,
        borrowedAgreementFileUrl: agreementFile.url,

        borrowedOrcrFileId: orcrFile.id,
        borrowedOrcrFileName: orcrFile.filename,
        borrowedOrcrFileUrl: orcrFile.url,

        borrowedDriverLicenseFileId: driverLicenseFile.id,
        borrowedDriverLicenseFileName: driverLicenseFile.filename,
        borrowedDriverLicenseFileUrl: driverLicenseFile.url,

        goEndorsementMemoFileId: goMemoFile.id,
        goEndorsementMemoFileName: goMemoFile.filename,
        goEndorsementMemoFileUrl: goMemoFile.url,
      },
      activityLogs,
      createdAt: req.createdAt ? new Date(req.createdAt).toISOString() : "",
      updatedAt: req.updatedAt ? new Date(req.updatedAt).toISOString() : "",
    };
  }

  return null;
}

const saveTripTicketDocSchema = z.object({
  identifier: z.string().trim().min(1, { message: "Trip ticket identifier is required." }),
  stage: z.string().trim().min(1, { message: "Document stage is required." }),
  documentNo: z.string().trim().optional(),
  purpose: z.string().trim().optional(),
  vehicleId: z.number().int().positive().nullable().optional(),
  driverId: z.number().int().positive().nullable().optional(),
  allocatedLiters: z.string().trim().optional(),
  fuelType: z.string().trim().optional(),
  tankDeductionLiters: z.string().trim().optional(),
  remarks: z.string().trim().optional(),
});

/**
 * Saves a document and document number progressively (in any order)
 * for a trip ticket or request.
 */
export async function saveTripTicketDocumentAction(formData: FormData): Promise<{
  success: boolean;
  message?: string;
  error?: string;
}> {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const vehicleIdRaw = formData.get("vehicleId");
  const driverIdRaw = formData.get("driverId");

  const rawPayload = {
    identifier: String(formData.get("identifier") || "").trim(),
    stage: String(formData.get("stage") || "").trim(),
    documentNo: String(formData.get("documentNo") || "").trim(),
    purpose: String(formData.get("purpose") || "").trim(),
    vehicleId: vehicleIdRaw ? parseInt(String(vehicleIdRaw), 10) : null,
    driverId: driverIdRaw ? parseInt(String(driverIdRaw), 10) : null,
    allocatedLiters: String(formData.get("allocatedLiters") || "").trim(),
    fuelType: String(formData.get("fuelType") || "").trim(),
    tankDeductionLiters: String(formData.get("tankDeductionLiters") || "0.0").trim(),
    remarks: String(formData.get("remarks") || "").trim(),
  };

  const parseResult = saveTripTicketDocSchema.safeParse(rawPayload);
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid document payload",
    };
  }

  const {
    identifier,
    stage,
    documentNo,
    purpose,
    vehicleId,
    driverId,
    allocatedLiters,
    fuelType,
    tankDeductionLiters,
    remarks,
  } = parseResult.data;

  const fileItem = formData.get("documentFile");

  // Find ticket or request
  let [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.tripTicketNumber, identifier));

  let req = null;
  if (tt) {
    const [matchedReq] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    req = matchedReq;
  } else {
    const [matchedReq] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.requestNumber, identifier));
    req = matchedReq;
    if (req) {
      const [matchedTt] = await db
        .select()
        .from(schema.tripTickets)
        .where(eq(schema.tripTickets.tripRequestId, req.id));
      if (matchedTt) {
        tt = matchedTt;
      }
    }
  }

  if (!tt && !req) {
    return { success: false, error: "Trip ticket or travel request record not found." };
  }

  let uploadedFileId: number | null = null;
  if (fileItem && typeof fileItem === "object" && "size" in fileItem && (fileItem as File).size > 0) {
    const file = fileItem as File;
    const buffer = Buffer.from(await file.arrayBuffer());
    const storedFile = await saveFile({
      buffer,
      originalFilename: file.name,
      mimeType: file.type || "application/pdf",
      type: "documents",
    });
    uploadedFileId = storedFile.id;
  }

  if (stage === "travel_order") {
    const reqUpdates: Partial<typeof schema.tripRequests.$inferInsert> = {};
    const ttUpdates: Partial<typeof schema.tripTickets.$inferInsert> = {};

    if (documentNo) {
      reqUpdates.travelOrderNo = documentNo;
      ttUpdates.travelOrderNo = documentNo;
    }
    if (purpose) {
      reqUpdates.purpose = purpose;
      ttUpdates.purpose = purpose;
    }
    if (uploadedFileId) {
      reqUpdates.travelOrderFileId = uploadedFileId;
    }

    if (req && Object.keys(reqUpdates).length > 0) {
      await db.update(schema.tripRequests).set(reqUpdates).where(eq(schema.tripRequests.id, req.id));
    }
    if (tt && Object.keys(ttUpdates).length > 0) {
      await db.update(schema.tripTickets).set(ttUpdates).where(eq(schema.tripTickets.id, tt.id));
    }
  } else if (stage === "ris") {
    // 1. Assign Vehicle and Driver in RIS
    if (vehicleId) {
      if (req) await db.update(schema.tripRequests).set({ requestedVehicleId: vehicleId }).where(eq(schema.tripRequests.id, req.id));
      if (tt) await db.update(schema.tripTickets).set({ vehicleId }).where(eq(schema.tripTickets.id, tt.id));
    }
    if (driverId) {
      if (req) await db.update(schema.tripRequests).set({ requestedDriverId: driverId }).where(eq(schema.tripRequests.id, req.id));
      if (tt) await db.update(schema.tripTickets).set({ driverId }).where(eq(schema.tripTickets.id, tt.id));
    }
    if (allocatedLiters && req) {
      await db.update(schema.tripRequests).set({ estimatedFuelLiters: allocatedLiters }).where(eq(schema.tripRequests.id, req.id));
    }
    if (fuelType && req) {
      await db.update(schema.tripRequests).set({ fuelType }).where(eq(schema.tripRequests.id, req.id));
    }

    // 2. RIS document & issuance records
    if (tt) {
      if (uploadedFileId) {
        await db.update(schema.tripTickets).set({ risFileId: uploadedFileId }).where(eq(schema.tripTickets.id, tt.id));
      }
      if (documentNo || allocatedLiters) {
        const [existingRis] = await db
          .select()
          .from(schema.risIssuances)
          .where(eq(schema.risIssuances.tripTicketId, tt.id));
        const netLiters = (
          (parseFloat(allocatedLiters || "35.0") || 35) - (parseFloat(tankDeductionLiters || "0") || 0)
        ).toFixed(1);

        if (existingRis) {
          await db.update(schema.risIssuances).set({
            risNumber: documentNo || existingRis.risNumber,
            allocatedLiters: allocatedLiters || existingRis.allocatedLiters,
            netIssuedLiters: netLiters,
            fuelType: fuelType || existingRis.fuelType,
            tankDeductionLiters: tankDeductionLiters || existingRis.tankDeductionLiters,
            remarks: remarks || existingRis.remarks,
          }).where(eq(schema.risIssuances.id, existingRis.id));
        } else {
          await db.insert(schema.risIssuances).values({
            risNumber: documentNo || `RIS-${new Date().getFullYear()}-${String(tt.id).padStart(4, "0")}`,
            tripTicketId: tt.id,
            fuelType: fuelType || "Diesel",
            allocatedLiters: allocatedLiters || "35.0",
            tankDeductionLiters: tankDeductionLiters || "0.0",
            netIssuedLiters: netLiters,
            remarks: remarks || null,
          });
        }
      }
    }
  } else if (stage === "trip_ticket") {
    if (tt) {
      const updates: Partial<typeof schema.tripTickets.$inferInsert> = {};
      if (documentNo && documentNo !== tt.tripTicketNumber) {
        updates.tripTicketNumber = documentNo;
      }
      if (uploadedFileId) {
        updates.tripTicketFileId = uploadedFileId;
      }
      if (vehicleId) {
        updates.vehicleId = vehicleId;
      }
      if (driverId) {
        updates.driverId = driverId;
      }
      if (Object.keys(updates).length > 0) {
        await db.update(schema.tripTickets).set(updates).where(eq(schema.tripTickets.id, tt.id));
      }
    }
    if (req) {
      const reqUpdates: Partial<typeof schema.tripRequests.$inferInsert> = {};
      if (vehicleId) reqUpdates.requestedVehicleId = vehicleId;
      if (driverId) reqUpdates.requestedDriverId = driverId;
      if (Object.keys(reqUpdates).length > 0) {
        await db.update(schema.tripRequests).set(reqUpdates).where(eq(schema.tripRequests.id, req.id));
      }
    }
  } else if (stage === "disbursement_voucher") {
    if (documentNo) {
      if (req) await db.update(schema.tripRequests).set({ disbursementVoucherNo: documentNo }).where(eq(schema.tripRequests.id, req.id));
      if (tt) await db.update(schema.tripTickets).set({ disbursementVoucherNo: documentNo }).where(eq(schema.tripTickets.id, tt.id));
    }
    if (uploadedFileId) {
      if (req) await db.update(schema.tripRequests).set({ disbursementVoucherFileId: uploadedFileId }).where(eq(schema.tripRequests.id, req.id));
      if (tt) await db.update(schema.tripTickets).set({ disbursementVoucherFileId: uploadedFileId }).where(eq(schema.tripTickets.id, tt.id));
    }
  } else if (stage === "utilization_report") {
    if (tt) {
      const updates: Partial<typeof schema.tripTickets.$inferInsert> = {};
      if (documentNo) updates.utilizationReportNo = documentNo;
      if (uploadedFileId) updates.utilizationReportFileId = uploadedFileId;
      if (Object.keys(updates).length > 0) {
        await db.update(schema.tripTickets).set(updates).where(eq(schema.tripTickets.id, tt.id));
      }
    }
  } else if (stage === "borrowed_agreement") {
    if (uploadedFileId && req) {
      await db.update(schema.tripRequests).set({ borrowedAgreementFileId: uploadedFileId }).where(eq(schema.tripRequests.id, req.id));
    }
  } else if (stage === "borrowed_orcr") {
    if (uploadedFileId && req) {
      await db.update(schema.tripRequests).set({ borrowedOrcrFileId: uploadedFileId }).where(eq(schema.tripRequests.id, req.id));
    }
  }

  revalidatePath("/trip-tickets");
  revalidatePath(`/trip-tickets/${encodeURIComponent(identifier)}`);

  return {
    success: true,
    message: "Document updated and attached to trip ticket record successfully.",
  };
}

/**
 * Updates field itinerary stops and kilometers for an active or completed trip ticket.
 * Allows updating intermediate destinations, waypoints, and distance logged on the road.
 */
export async function updateTripItineraryAction(
  input: UpdateItineraryInput
): Promise<{ success: boolean; message?: string; error?: string }> {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin" && session.role !== "driver")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = updateItinerarySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const { tripTicketId, tripRequestId, identifier, stops } = parsed.data;

  // Resolve target ticket and/or request
  let targetTtId = tripTicketId || null;
  let targetReqId = tripRequestId || null;
  let revalidateTicketNo: string | null = null;
  let revalidateReqNo: string | null = null;

  if (targetTtId) {
    const [tt] = await db
      .select()
      .from(schema.tripTickets)
      .where(eq(schema.tripTickets.id, targetTtId));
    if (tt) {
      revalidateTicketNo = tt.tripTicketNumber;
      targetReqId = tt.tripRequestId;
    }
  }

  if (!targetTtId && identifier) {
    // Check if it's a trip ticket number
    const [tt] = await db
      .select()
      .from(schema.tripTickets)
      .where(eq(schema.tripTickets.tripTicketNumber, identifier));
    if (tt) {
      targetTtId = tt.id;
      targetReqId = tt.tripRequestId;
      revalidateTicketNo = tt.tripTicketNumber;
    } else {
      // Check if it's a request number
      const [req] = await db
        .select()
        .from(schema.tripRequests)
        .where(eq(schema.tripRequests.requestNumber, identifier));
      if (req) {
        targetReqId = req.id;
        revalidateReqNo = req.requestNumber;
        const [associatedTt] = await db
          .select()
          .from(schema.tripTickets)
          .where(eq(schema.tripTickets.tripRequestId, req.id));
        if (associatedTt) {
          targetTtId = associatedTt.id;
          revalidateTicketNo = associatedTt.tripTicketNumber;
        }
      }
    }
  }

  if (!targetTtId && targetReqId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, targetReqId));
    if (req) {
      revalidateReqNo = req.requestNumber;
      const [associatedTt] = await db
        .select()
        .from(schema.tripTickets)
        .where(eq(schema.tripTickets.tripRequestId, req.id));
      if (associatedTt) {
        targetTtId = associatedTt.id;
        revalidateTicketNo = associatedTt.tripTicketNumber;
      }
    }
  }

  if (!targetTtId && !targetReqId) {
    return { success: false, error: "Trip ticket or travel request record not found." };
  }

  // Delete existing itinerary stops for this ticket or request
  if (targetTtId) {
    await db
      .delete(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripTicketId, targetTtId));
  }
  if (targetReqId) {
    await db
      .delete(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripRequestId, targetReqId));
  }

  // Insert updated itinerary stops with sequential orderIndex
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    await db.insert(schema.itineraryStops).values({
      tripTicketId: targetTtId,
      tripRequestId: targetReqId,
      orderIndex: i + 1,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || null,
      arrivalTime: s.arrivalTime || null,
      kmsTravelled: s.kmsTravelled || 0,
      purpose: s.purpose || null,
    });
  }

  revalidatePath("/trip-tickets");
  if (revalidateTicketNo) {
    revalidatePath(`/trip-tickets/${encodeURIComponent(revalidateTicketNo)}`);
    revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(revalidateTicketNo)}`);
  }
  if (revalidateReqNo) {
    revalidatePath(`/trip-tickets/${encodeURIComponent(revalidateReqNo)}`);
  }

  return {
    success: true,
    message: "Initial itinerary travel and route legs saved successfully.",
  };
}



