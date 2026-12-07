"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { parseDeficiencyIssues } from "@/lib/deficiency-issues";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import { isRealTravelOrderNo } from "./trip-ticket.helpers";
import {
  deficiencyNoticeSchema,
  rejectRequestSchema,
  updateTripRequestSchema,
  updateNecessaryDocumentsSchema,
  followUpTravelOrderSchema,
  type DeficiencyNoticeInput,
  type RejectRequestInput,
  type UpdateTripRequestInput,
  type UpdateNecessaryDocumentsInput,
  type FollowUpTravelOrderInput,
} from "@/schemas/trip-ticket.schema";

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

const cancelInvalidatedRequestSchema = z.object({
  requestId: z.number().int().positive(),
});

/**
 * Moves an invalidated (past travel date, never dispatched) request — and any
 * sibling pending requests sharing the same Travel Order / convoy group —
 * directly to Cancelled with a permanent PGSO accountability audit log.
 */
export async function cancelInvalidatedRequestAction(requestId: number): Promise<{
  success: boolean;
  count?: number;
  message?: string;
  error?: string;
}> {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = cancelInvalidatedRequestSchema.safeParse({ requestId });
  if (!parsed.success) {
    return { success: false, error: "Invalid request ID." };
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, parsed.data.requestId));

  if (!req) {
    return { success: false, error: "Travel request not found." };
  }
  if (req.status === "cancelled") {
    return { success: false, error: "This request is already cancelled." };
  }

  const cancellableStatuses = [
    "pending_office_head",
    "pending_executive",
    "pending_dispatch",
    "deficiency_flagged",
    "approved",
  ] as const;

  const cleanGroup = (req.travelOrderGroupId || "").trim();
  const cleanTo = (req.travelOrderNo || "").trim();
  const hasRealTo = isRealTravelOrderNo(cleanTo);

  let targetIds = [req.id];
  if (cleanGroup || hasRealTo) {
    const siblings = await db
      .select({ id: schema.tripRequests.id })
      .from(schema.tripRequests)
      .where(
        and(
          cleanGroup
            ? eq(schema.tripRequests.travelOrderGroupId, cleanGroup)
            : eq(schema.tripRequests.travelOrderNo, cleanTo),
          inArray(schema.tripRequests.status, [...cancellableStatuses])
        )
      );
    if (siblings.length > 0) {
      targetIds = Array.from(new Set([req.id, ...siblings.map((s) => s.id)]));
    }
  }

  const actorLabel = session.fullName || "PGSO TTP";
  const reasonNote = `Travel date passed without PGSO dispatch / RIS issuance. Moved to Cancelled by ${actorLabel}.`;

  await db
    .update(schema.tripRequests)
    .set({
      status: "cancelled",
      deficiencyReason: "Invalidated — Past Travel Date",
      deficiencyRemarks: reasonNote,
    })
    .where(inArray(schema.tripRequests.id, targetIds));

  for (const id of targetIds) {
    await logTripRequestActivity({
      tripRequestId: id,
      actionType: "cancelled",
      actorName: actorLabel,
      actorRole: session.role.toUpperCase(),
      summary: "Invalidated (Past Travel Date) — Moved to Cancelled",
      note:
        targetIds.length > 1
          ? `${reasonNote} (${targetIds.length} units under same Travel Order moved together)`
          : reasonNote,
    });
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/approvals");

  return {
    success: true,
    count: targetIds.length,
    message:
      targetIds.length > 1
        ? `Moved all ${targetIds.length} invalidated units under this Travel Order to Cancelled.`
        : `Moved invalidated request ${req.requestNumber} to Cancelled.`,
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
  const toLabel = (data.travelOrderNo || "").trim() || "Signed TO Attached";
  const parsedIssuanceDate =
    data.issuanceDate && /^\d{4}-\d{2}-\d{2}$/.test(data.issuanceDate)
      ? new Date(`${data.issuanceDate}T00:00:00`)
      : undefined;

  const [targetReq] = await db
    .select({
      id: schema.tripRequests.id,
      travelOrderGroupId: schema.tripRequests.travelOrderGroupId,
    })
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, data.tripRequestId));

  let targetRequestIds = [data.tripRequestId];
  if (targetReq?.travelOrderGroupId) {
    const siblings = await db
      .select({ id: schema.tripRequests.id })
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.travelOrderGroupId, targetReq.travelOrderGroupId));
    if (siblings.length > 0) {
      targetRequestIds = siblings.map((s) => s.id);
    }
  }

  await db
    .update(schema.tripRequests)
    .set({
      travelOrderNo: toLabel,
      ...(data.travelOrderFileId ? { travelOrderFileId: data.travelOrderFileId } : {}),
      ...(data.executiveApprovedByTitle
        ? { executiveApprovedByTitle: data.executiveApprovedByTitle }
        : {}),
      ...(parsedIssuanceDate ? { issuanceDate: parsedIssuanceDate } : {}),
      ...(data.allowanceBasis ? { allowanceBasis: data.allowanceBasis } : {}),
    })
    .where(inArray(schema.tripRequests.id, targetRequestIds));

  await db
    .update(schema.tripTickets)
    .set({ travelOrderNo: toLabel })
    .where(inArray(schema.tripTickets.tripRequestId, targetRequestIds));

  for (const reqId of targetRequestIds) {
    await logTripRequestActivity({
      tripRequestId: reqId,
      actionType: "updated",
      actorName: session.fullName || "User",
      actorRole: session.role.toUpperCase(),
      summary: "Follow-Up Travel Order Recorded",
      note: `${toLabel}${data.executiveApprovedByTitle ? ` • ${data.executiveApprovedByTitle}` : ""}`,
    });
  }

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  return {
    success: true,
    message:
      targetRequestIds.length > 1
        ? `Signed Follow-Up Travel Order applied to all ${targetRequestIds.length} convoy units.`
        : "Signed Follow-Up Travel Order recorded cleanly.",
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
