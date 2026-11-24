"use server";

import { revalidatePath } from "next/cache";
import { eq, and, or, inArray } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";
import {
  walkInRequestSchema,
  type WalkInRequestInput,
} from "@/schemas/trip-ticket.schema";
import {
  DEFAULT_MAX_CONVOY_VEHICLES,
  MAX_CONVOY_VEHICLES_LIMIT,
  MIN_CONVOY_VEHICLES_LIMIT,
} from "@/types/settings.types";
import {
  allocateNextRisSequence,
  parseTripDateTime,
} from "./trip-ticket.helpers";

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

  const [maxConvoySetting] = await db
    .select({ value: schema.systemSettings.value })
    .from(schema.systemSettings)
    .where(eq(schema.systemSettings.settingKey, "max_convoy_vehicles"));
  const parsedMaxConvoy = maxConvoySetting?.value
    ? parseInt(maxConvoySetting.value, 10)
    : NaN;
  const maxConvoyVehicles = Number.isFinite(parsedMaxConvoy)
    ? Math.min(
        MAX_CONVOY_VEHICLES_LIMIT,
        Math.max(MIN_CONVOY_VEHICLES_LIMIT, parsedMaxConvoy)
      )
    : DEFAULT_MAX_CONVOY_VEHICLES;

  if (unitList.length > maxConvoyVehicles) {
    return {
      success: false as const,
      error: `Convoy limit exceeded: PGSO settings permit up to ${maxConvoyVehicles} vehicle unit${maxConvoyVehicles === 1 ? "" : "s"} per Travel Order.`,
    };
  }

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
        departureDateTime: parseTripDateTime(data.departureDate, data.departureTime, "08:00"),
        returnDateTime: parseTripDateTime(data.returnDate, data.returnTime, "17:00"),
        passengerCount: data.passengerCount || 1,
        passengerNames: data.passengerNames || null,
        status: "in_transit",
      });

      const ttId = (ttResult as unknown as { insertId: number }).insertId;
      tripTicketNumbers.push(ttNumber);

      if (ttId) {
        const nextSeq = await allocateNextRisSequence();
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
