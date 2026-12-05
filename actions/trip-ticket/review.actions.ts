"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { parseDeficiencyIssues } from "@/lib/deficiency-issues";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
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

  await db
    .update(schema.tripRequests)
    .set({
      travelOrderNo: toLabel,
      ...(data.travelOrderFileId ? { travelOrderFileId: data.travelOrderFileId } : {}),
    })
    .where(eq(schema.tripRequests.id, data.tripRequestId));

  await db
    .update(schema.tripTickets)
    .set({ travelOrderNo: toLabel })
    .where(eq(schema.tripTickets.tripRequestId, data.tripRequestId));

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  return {
    success: true,
    message: "Signed Follow-Up Travel Order recorded cleanly.",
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
