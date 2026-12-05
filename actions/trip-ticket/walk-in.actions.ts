"use server";

import { revalidatePath } from "next/cache";
import { eq, and, or, inArray } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { formatDate } from "@/lib/format-date";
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
  buildManilaDateTimeMs,
  doManilaTimeWindowsOverlap,
  parseTripDateTime,
  toISODateOnly,
} from "./trip-ticket.helpers";
import { resolveDraftNextStatus } from "@/actions/ro/ro.helpers";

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
    const nextStatus = resolveDraftNextStatus(draft);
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

  const officeCode = (
    office?.shortCode?.trim() ||
    requestingOfficeName.match(/\(([^)]+)\)/)?.[1]?.trim() ||
    requestingOfficeName.slice(0, 6).replace(/[^A-Za-z0-9]/g, "") ||
    "PGSO"
  )
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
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

  // Server-side availability, compliance, leave, and duplicate validation across convoy units
  const seenVehicleIds = new Set<number>();
  const seenDriverIds = new Set<number>();
  const requestedVehicleIds: number[] = [];
  const requestedDriverIds: number[] = [];

  for (let i = 0; i < unitList.length; i++) {
    const unit = unitList[i];
    const unitNum = i + 1;
    if (unit.assignedVehicleId) {
      if (seenVehicleIds.has(unit.assignedVehicleId)) {
        return {
          success: false as const,
          error: `Duplicate Vehicle: Unit #${unitNum} repeats a vehicle already assigned in this convoy.`,
        };
      }
      seenVehicleIds.add(unit.assignedVehicleId);
      requestedVehicleIds.push(unit.assignedVehicleId);
    }
    if (unit.assignedDriverId) {
      if (seenDriverIds.has(unit.assignedDriverId)) {
        return {
          success: false as const,
          error: `Duplicate Driver: Unit #${unitNum} repeats a driver already assigned in this convoy.`,
        };
      }
      seenDriverIds.add(unit.assignedDriverId);
      requestedDriverIds.push(unit.assignedDriverId);
    }
    if (unit.relayDriverId) {
      if (unit.assignedDriverId && unit.relayDriverId === unit.assignedDriverId) {
        return {
          success: false as const,
          error: `Unit #${unitNum}: Primary driver and relief co-driver cannot be the same person.`,
        };
      }
      if (seenDriverIds.has(unit.relayDriverId)) {
        return {
          success: false as const,
          error: `Duplicate Relief Driver: Unit #${unitNum} co-driver is already assigned to another unit in this convoy.`,
        };
      }
      seenDriverIds.add(unit.relayDriverId);
      requestedDriverIds.push(unit.relayDriverId);
    }
  }

  const todayIso = toISODateOnly(new Date());
  const reqStartIso = toISODateOnly(data.departureDate);
  const reqEndIso = toISODateOnly(data.returnDate) || reqStartIso;
  const reqStartMs = buildManilaDateTimeMs(reqStartIso, data.departureTime, "07:30");
  const reqEndMs = buildManilaDateTimeMs(reqEndIso, data.returnTime, "17:00");
  const cleanToLower = (data.travelOrderNo || "").trim().toLowerCase();

  if (requestedVehicleIds.length > 0) {
    const selectedVehicles = await db
      .select()
      .from(schema.vehicles)
      .where(inArray(schema.vehicles.id, requestedVehicleIds));
    const vehicleById = new Map(selectedVehicles.map((v) => [v.id, v]));
    const allowedStatuses = new Set(["compliant_active", "exempt_active", "expiring_soon"]);

    for (const vehId of requestedVehicleIds) {
      const veh = vehicleById.get(vehId);
      if (!veh) {
        return { success: false as const, error: "One of the selected vehicles no longer exists." };
      }
      if (!allowedStatuses.has(veh.status)) {
        return {
          success: false as const,
          error: `Vehicle Lockout: ${veh.plateNo} (${veh.brand} ${veh.model}) is ${veh.status.replace(/_/g, " ")} and cannot be dispatched.`,
        };
      }
    }
  }

  if (requestedDriverIds.length > 0) {
    const selectedDrivers = await db
      .select()
      .from(schema.users)
      .where(inArray(schema.users.id, requestedDriverIds));
    const driverById = new Map(selectedDrivers.map((d) => [d.id, d]));

    for (const drvId of requestedDriverIds) {
      const drv = driverById.get(drvId);
      if (!drv || !drv.isActive) {
        return { success: false as const, error: "One of the selected drivers is inactive or missing." };
      }
      const expIso = drv.licenseExpiry ? toISODateOnly(drv.licenseExpiry) : "";
      if (expIso && expIso < todayIso) {
        return {
          success: false as const,
          error: `Driver Lockout: ${drv.fullName}'s license expired on ${formatDate(expIso)}.`,
        };
      }
      const leaveStart = drv.leaveStartDate ? toISODateOnly(drv.leaveStartDate) : "";
      const leaveEnd = drv.leaveReturnDate ? toISODateOnly(drv.leaveReturnDate) : "";
      const isLeaveConflict =
        (drv.dutyStatus === "on_leave" || Boolean(leaveStart && leaveEnd)) &&
        (!leaveStart && !leaveEnd
          ? true
          : (!leaveStart || leaveStart <= reqEndIso) && (!leaveEnd || leaveEnd >= reqStartIso));
      if (isLeaveConflict) {
        const returnText = leaveEnd ? ` until ${formatDate(leaveEnd)}` : "";
        return {
          success: false as const,
          error: `Driver Leave Conflict: ${drv.fullName} is on leave${returnText} during this travel window.`,
        };
      }
    }
  }

  if (requestedVehicleIds.length > 0 || requestedDriverIds.length > 0) {
    const [activeTicketRows, queuedReqRows] = await Promise.all([
      db
        .select({
          tt: schema.tripTickets,
          req: schema.tripRequests,
          veh: schema.vehicles,
          drv: schema.users,
        })
        .from(schema.tripTickets)
        .innerJoin(
          schema.tripRequests,
          eq(schema.tripTickets.tripRequestId, schema.tripRequests.id)
        )
        .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
        .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
        .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"])),

      db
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
            "pending_office_head",
            "pending_executive",
            "pending_dispatch",
            "approved",
          ])
        ),
    ]);

    const ticketReqIds = new Set(activeTicketRows.map((r) => r.tt.tripRequestId));

    for (const other of activeTicketRows) {
      const otherStart = toISODateOnly(other.tt.departureDateTime || other.req.departureDate);
      const otherEnd = toISODateOnly(other.tt.returnDateTime || other.req.returnDate) || otherStart;
      const otherTo = (other.tt.travelOrderNo || other.req.travelOrderNo || "").trim().toLowerCase();

      const sameConvoyTo =
        Boolean(cleanToLower) &&
        cleanToLower !== "follow-up to due" &&
        cleanToLower !== "emergency-dispatch-pending" &&
        otherTo === cleanToLower;
      const existingStartMs = other.tt.departureDateTime
        ? new Date(other.tt.departureDateTime).getTime()
        : buildManilaDateTimeMs(other.req.departureDate, other.req.departureTime, "07:30");
      const existingEndMs = other.tt.returnDateTime
        ? new Date(other.tt.returnDateTime).getTime()
        : buildManilaDateTimeMs(
            other.req.returnDate || other.req.departureDate,
            other.req.returnTime,
            "17:00"
          );
      const overlapsDates = Boolean(
        reqStartIso &&
          otherStart &&
          doManilaTimeWindowsOverlap(reqStartMs, reqEndMs, existingStartMs, existingEndMs)
      );

      if (!sameConvoyTo && !overlapsDates) continue;

      if (other.tt.vehicleId && seenVehicleIds.has(other.tt.vehicleId)) {
        return {
          success: false as const,
          error: `Vehicle Availability Conflict: ${other.veh?.plateNo || "Selected vehicle"} is already assigned to ${other.tt.tripTicketNumber}.`,
        };
      }
      if (other.tt.driverId && seenDriverIds.has(other.tt.driverId)) {
        return {
          success: false as const,
          error: `Driver Availability Conflict: ${other.drv?.fullName || "Selected driver"} is already assigned to ${other.tt.tripTicketNumber}.`,
        };
      }
      if (other.tt.relayDriverId && seenDriverIds.has(other.tt.relayDriverId)) {
        return {
          success: false as const,
          error: `Driver Availability Conflict: Selected relief co-driver is already assigned to ${other.tt.tripTicketNumber}.`,
        };
      }
    }

    for (const otherReq of queuedReqRows) {
      if (ticketReqIds.has(otherReq.req.id)) continue;
      const otherStart = toISODateOnly(otherReq.req.departureDate);
      const otherEnd = toISODateOnly(otherReq.req.returnDate) || otherStart;
      const otherTo = (otherReq.req.travelOrderNo || "").trim().toLowerCase();

      const sameConvoyTo =
        Boolean(cleanToLower) &&
        cleanToLower !== "follow-up to due" &&
        cleanToLower !== "emergency-dispatch-pending" &&
        otherTo === cleanToLower;
      const existingStartMs = buildManilaDateTimeMs(
        otherReq.req.departureDate,
        otherReq.req.departureTime,
        "07:30"
      );
      const existingEndMs = buildManilaDateTimeMs(
        otherReq.req.returnDate || otherReq.req.departureDate,
        otherReq.req.returnTime,
        "17:00"
      );
      const overlapsDates = Boolean(
        reqStartIso &&
          otherStart &&
          doManilaTimeWindowsOverlap(reqStartMs, reqEndMs, existingStartMs, existingEndMs)
      );

      if (!sameConvoyTo && !overlapsDates) continue;

      if (otherReq.req.requestedVehicleId && seenVehicleIds.has(otherReq.req.requestedVehicleId)) {
        return {
          success: false as const,
          error: `Vehicle Availability Conflict: ${otherReq.veh?.plateNo || "Selected vehicle"} is already reserved in queued request ${otherReq.req.requestNumber}.`,
        };
      }
      if (otherReq.req.requestedDriverId && seenDriverIds.has(otherReq.req.requestedDriverId)) {
        return {
          success: false as const,
          error: `Driver Availability Conflict: ${otherReq.drv?.fullName || "Selected driver"} is already reserved in queued request ${otherReq.req.requestNumber}.`,
        };
      }
    }
  }

  const requestNumbers: string[] = [];
  const tripTicketNumbers: string[] = [];
  const risNumbers: string[] = [];
  const travelOrderGroupId = `TOG-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  for (let idx = 0; idx < unitList.length; idx++) {
    const unit = unitList[idx];
    const seqSuffix = String((baseSeq + idx) % 10000).padStart(4, "0");
    const candidateRequestNumber = `${prefix}-${yearShort}-${seqSuffix}`;
    const [reqCollision] = await db
      .select({ id: schema.tripRequests.id })
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.requestNumber, candidateRequestNumber));
    const requestNumber = reqCollision
      ? `${prefix}-${yearShort}-${String((baseSeq + idx + Math.floor(Math.random() * 900 + 100)) % 99999).padStart(5, "0")}`
      : candidateRequestNumber;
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
      departureDate: new Date(`${data.departureDate}T12:00:00`),
      departureTime: data.departureTime,
      returnDate: new Date(`${data.returnDate}T12:00:00`),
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
      travelOrderGroupId,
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
      const candidateTtNumber = (
        idx === 0 && data.tripTicketNumber
          ? data.tripTicketNumber
          : requestNumber
      )
        .trim()
        .toUpperCase();
      const [ttCollision] = await db
        .select({ id: schema.tripTickets.id })
        .from(schema.tripTickets)
        .where(eq(schema.tripTickets.tripTicketNumber, candidateTtNumber));
      const ttNumber = ttCollision
        ? `${candidateTtNumber}-${idx + 1}`
        : candidateTtNumber;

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
        const risYear = new Date().getFullYear();
        const risNumber = `RIS-${risYear}-${String(nextSeq).padStart(4, "0")}`;
        await db.insert(schema.risIssuances).values({
          risSequenceNo: nextSeq,
          risNumber,
          tripTicketId: ttId,
          issuedByUserId: session.id,
          fuelType: unitFuelType,
          allocatedLiters: fuelLiters,
          depotSource: "Partner Gas Station",
          netIssuedLiters: fuelLiters,
        });
        risNumbers.push(`#${nextSeq}`);

        if (data.destination) {
          await db.insert(schema.itineraryStops).values({
            tripTicketId: ttId,
            tripRequestId: requestId,
            orderIndex: 1,
            fromPlace: "Provincial Capitol Motorpool, Daet",
            toPlace: data.destination,
            departureTime: data.departureTime || "08:00 AM",
            arrivalTime: null,
            kmsTravelled: 0,
            purpose: data.purpose || "Official government mission",
          });
        }
      }

      const dispatchDriverIds = [unit.assignedDriverId, unit.relayDriverId].filter(
        (id): id is number => typeof id === "number" && id > 0
      );
      if (dispatchDriverIds.length > 0) {
        await db
          .update(schema.users)
          .set({ dutyStatus: "on_duty" })
          .where(
            and(
              inArray(schema.users.id, dispatchDriverIds),
              eq(schema.users.dutyStatus, "standby")
            )
          );
      }
    }
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/drivers");
  revalidatePath("/vehicles");
  revalidatePath("/dispatch");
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
