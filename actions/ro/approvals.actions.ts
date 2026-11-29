"use server";

import { revalidatePath } from "next/cache";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { formatDate } from "@/lib/format-date";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { parseDeficiencyIssues } from "@/lib/deficiency-issues";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  returnRoRequestSchema,
  type ReturnRoRequestInput,
} from "@/schemas/ro-request.schema";
import type {
  RoApprovalQueueItem,
  RoApprovalsPageData,
} from "@/types/ro.types";
import {
  endorseRequestSchema,
  resolveRoOfficeContext,
} from "./ro.helpers";
import { getRoRequestsPageDataAction } from "./requests.actions";

/**
 * Endorses a staff-submitted request belonging to the same office when acting as Office Head / OIC.
 */
export async function endorseRoOfficeHeadAction(input: { requestId: number }) {
  const { session, officeId, officeName, canActAsHead } =
    await resolveRoOfficeContext();
  if (session.role !== "ro" && session.role !== "admin") {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = endorseRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid request ID",
    };
  }

  if (!canActAsHead && session.role !== "admin") {
    return {
      success: false,
      error: "Only the Department Head or active OIC can endorse requests.",
    };
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, parsed.data.requestId));

  if (!req) {
    return { success: false, error: "Trip request not found." };
  }

  const sameOffice =
    (officeId && req.officeId === officeId) ||
    req.requestingOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice && session.role !== "admin") {
    return {
      success: false,
      error: "You cannot endorse requests belonging to another office.",
    };
  }

  const nextStatus =
    req.approvalMode === "paper" ? "pending_dispatch" : "pending_executive";
  const approvedAt = new Date();
  const cleanTo = (req.travelOrderNo || "").trim();

  const siblingsToEndorse = cleanTo
    ? await db
        .select({ id: schema.tripRequests.id })
        .from(schema.tripRequests)
        .where(
          and(
            eq(schema.tripRequests.travelOrderNo, cleanTo),
            eq(schema.tripRequests.requestingOffice, req.requestingOffice),
            eq(schema.tripRequests.status, "pending_office_head")
          )
        )
    : [{ id: req.id }];

  const endorsedIds = siblingsToEndorse.length > 0 ? siblingsToEndorse.map((s) => s.id) : [req.id];

  await db
    .update(schema.tripRequests)
    .set({
      officeHeadApprovedById: session.id,
      officeHeadApprovedAt: approvedAt,
      status: nextStatus,
      deficiencyReason: null,
      deficiencyRemarks: null,
    })
    .where(
      cleanTo
        ? and(
            eq(schema.tripRequests.travelOrderNo, cleanTo),
            eq(schema.tripRequests.requestingOffice, req.requestingOffice),
            eq(schema.tripRequests.status, "pending_office_head")
          )
        : eq(schema.tripRequests.id, req.id)
    );

  revalidatePath("/dashboard");
  revalidatePath("/ro/approvals");
  revalidatePath("/ro/requests");
  revalidatePath("/go/approvals");
  revalidatePath("/trip-tickets");
  revalidatePath(`/ro/requests/${encodeURIComponent(req.requestNumber)}`);

  for (const endorsedId of endorsedIds) {
    await logTripRequestActivity({
      tripRequestId: endorsedId,
      actionType: "endorsed",
      actorName: session.fullName,
      actorRole: "Office Head",
      summary: "Endorsed by Office Head",
      note:
        nextStatus === "pending_dispatch"
          ? "Forwarded to PGSO TTP Queue (Paper Routing)"
          : "Forwarded to Governor / PA Executive Queue",
    });
  }

  return {
    success: true,
    message: `${req.requestNumber} endorsed by Office Head.`,
  };
}

export async function returnRoOfficeHeadAction(input: ReturnRoRequestInput) {
  const { session, officeId, officeName, canActAsHead } =
    await resolveRoOfficeContext();
  if (!canActAsHead && session.role !== "admin") {
    return {
      success: false as const,
      error: "Only the Office Head or active OIC can return staff requests.",
    };
  }

  const parsed = returnRoRequestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Enter a correction reason.",
    };
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, parsed.data.requestId));

  if (!req) {
    return { success: false as const, error: "Trip request not found." };
  }

  const sameOffice =
    (officeId && req.officeId === officeId) ||
    req.requestingOffice.toLowerCase() === officeName.toLowerCase();
  if (!sameOffice && session.role !== "admin") {
    return {
      success: false as const,
      error: "You cannot modify requests from another office.",
    };
  }

  const deficiencyReasonValue = parsed.data.reasonCategory?.trim()
    ? `Returned by Office Head: ${parsed.data.reasonCategory.trim()}`
    : "Returned by Office Head";

  await db
    .update(schema.tripRequests)
    .set({
      status: "deficiency_flagged",
      deficiencyReason: deficiencyReasonValue,
      deficiencyRemarks: parsed.data.reason,
    })
    .where(eq(schema.tripRequests.id, req.id));

  await logTripRequestActivity({
    tripRequestId: req.id,
    actionType: "returned",
    actorName: session.fullName,
    actorRole: "Office Head",
    summary: "Returned for Revision by Office Head",
    flaggedItems: parseDeficiencyIssues(deficiencyReasonValue).items.map((i) => i.label),
    note: parsed.data.reason,
  });

  revalidatePath("/dashboard");
  revalidatePath("/ro/approvals");
  revalidatePath("/ro/requests");
  revalidatePath(`/ro/requests/${encodeURIComponent(req.requestNumber)}`);
  return {
    success: true as const,
    message: `${req.requestNumber} returned to ${req.requesterName} with correction notes.`,
  };
}

export async function getRoApprovalsPageDataAction(): Promise<RoApprovalsPageData> {
  const { session, dbUser, officeName, officeShort, canActAsHead, actingAsOic } =
    await resolveRoOfficeContext();

  const requestsData = await getRoRequestsPageDataAction();
  const rawReqs = await db
    .select({
      id: schema.tripRequests.id,
      officeHeadApprovedAt: schema.tripRequests.officeHeadApprovedAt,
      deficiencyReason: schema.tripRequests.deficiencyReason,
    })
    .from(schema.tripRequests)
    .where(
      dbUser?.officeId
        ? or(
            eq(schema.tripRequests.officeId, dbUser.officeId),
            eq(schema.tripRequests.requestingOffice, officeName)
          )
        : eq(schema.tripRequests.requestingOffice, officeName)
    );

  const metaMap = new Map(rawReqs.map((r) => [r.id, r]));

  const items: RoApprovalQueueItem[] = [];
  for (const r of requestsData.requests) {
    const meta = metaMap.get(r.requestId);
    let headBucket: RoApprovalQueueItem["headBucket"] | null = null;
    if (r.requestStatus === "pending_office_head") {
      headBucket = "pending";
    } else if (
      r.requestStatus === "deficiency_flagged" &&
      (r.deficiencyReason || "").toLowerCase().includes("head")
    ) {
      headBucket = "returned";
    } else if (meta?.officeHeadApprovedAt) {
      headBucket = "endorsed";
    }

    if (!headBucket) continue;
    items.push({
      ...r,
      headBucket,
      endorsedAtLabel: meta?.officeHeadApprovedAt
        ? formatDate(meta.officeHeadApprovedAt)
        : null,
    });
  }

  return {
    officeName,
    officeShort,
    userName: dbUser?.fullName || session.fullName,
    userPosition: dbUser?.position || "Office Head",
    isOfficeHead: canActAsHead || session.role === "admin",
    actingAsOic,
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    items,
    counts: {
      pending: items.filter((i) => i.headBucket === "pending").length,
      endorsed: items.filter((i) => i.headBucket === "endorsed").length,
      returned: items.filter((i) => i.headBucket === "returned").length,
    },
  };
}
