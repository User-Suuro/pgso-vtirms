"use server";

import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getGroupableTravelOrderKey } from "@/lib/convoy-grouping";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  approveGoExecutiveSchema,
  returnGoExecutiveSchema,
  type ApproveGoExecutiveInput,
  type ReturnGoExecutiveInput,
} from "@/schemas/go.schema";
import { resolveSignerTitle } from "./go.helpers";

export async function approveGoExecutiveAction(input: ApproveGoExecutiveInput) {
  const session = await getSession();
  if (!session || (session.role !== "go" && session.role !== "admin")) {
    return { success: false as const, error: "Unauthorized executive session." };
  }

  const parsed = approveGoExecutiveSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid request parameters.",
    };
  }

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.id));

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, parsed.data.requestId));

  if (!req) {
    return { success: false as const, error: "Travel request not found." };
  }

  if (req.status !== "pending_executive") {
    return {
      success: false as const,
      error: "Only requests currently pending Governor's Office sign-off can be approved.",
    };
  }

  if (req.isCivilianLending && !req.goEndorsementMemoFileId) {
    return {
      success: false as const,
      error:
        "This Civilian Lending request has no uploaded Governor's Office Endorsement Memo scan yet.",
    };
  }

  const signerTitle =
    parsed.data.signerTitle ||
    resolveSignerTitle({
      fullName: dbUser?.fullName || session.fullName,
      position: dbUser?.position || null,
      capitolOffice: dbUser?.capitolOffice || session.capitolOffice,
    });

  const signedAt = new Date();

  await db
    .update(schema.tripRequests)
    .set({
      executiveApprovedById: session.id,
      executiveApprovedByTitle: signerTitle,
      executiveApprovedAt: signedAt,
      status: "pending_dispatch",
      deficiencyReason: null,
      deficiencyRemarks: null,
    })
    .where(eq(schema.tripRequests.id, req.id));

  await logTripRequestActivity({
    tripRequestId: req.id,
    actionType: "executive_approved",
    actorName: dbUser?.fullName || session.fullName,
    actorRole: "GO / PA Executive",
    summary: "Executive Approval Signed",
    note: `Signed by ${signerTitle} • Released to PGSO TTP`,
  });

  const toKey = getGroupableTravelOrderKey(req.travelOrderNo);
  let remainingConvoyUnits: {
    requestId: number;
    identifier: string;
    vehicleLabel: string;
    href: string;
  }[] = [];

  if (toKey) {
    const siblingRows = await db
      .select({
        req: schema.tripRequests,
        veh: schema.vehicles,
      })
      .from(schema.tripRequests)
      .leftJoin(
        schema.vehicles,
        eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id)
      )
      .where(
        and(
          eq(schema.tripRequests.travelOrderNo, req.travelOrderNo || ""),
          eq(schema.tripRequests.status, "pending_executive"),
          ne(schema.tripRequests.id, req.id)
        )
      );

    remainingConvoyUnits = siblingRows
      .filter((r) =>
        req.officeId
          ? r.req.officeId === req.officeId
          : r.req.requestingOffice.toLowerCase() === req.requestingOffice.toLowerCase()
      )
      .map((r) => ({
        requestId: r.req.id,
        identifier: r.req.requestNumber,
        vehicleLabel: r.veh
          ? `${r.veh.plateNo} • ${r.veh.brand} ${r.veh.model}`
          : r.req.borrowedPlateNo
            ? `${r.req.borrowedPlateNo} • ${r.req.borrowedModel || "Borrowed Unit"}`
            : "PGSO Central Pool",
        href: `/go/approvals/${encodeURIComponent(r.req.requestNumber)}`,
      }));
  }

  revalidatePath("/dashboard");
  revalidatePath("/go/approvals");
  revalidatePath(`/go/approvals/${encodeURIComponent(req.requestNumber)}`);
  revalidatePath("/trip-tickets");
  revalidatePath("/ro/requests");

  return {
    success: true as const,
    message: req.isCivilianLending
      ? `Civilian GO Endorsement verified for ${req.requestNumber}. Released to PGSO TTP.`
      : `RIS executive approval signed for ${req.requestNumber}. Released to PGSO TTP for RIS numbering.`,
    pendingConvoyNotice:
      remainingConvoyUnits.length > 0
        ? {
            travelOrderNo: req.travelOrderNo || toKey,
            remainingUnits: remainingConvoyUnits,
          }
        : null,
  };
}

export async function returnGoExecutiveAction(input: ReturnGoExecutiveInput) {
  const session = await getSession();
  if (!session || (session.role !== "go" && session.role !== "admin")) {
    return { success: false as const, error: "Unauthorized executive session." };
  }

  const parsed = returnGoExecutiveSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Enter disapproval reason.",
    };
  }

  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, parsed.data.requestId));

  if (!req) {
    return { success: false as const, error: "Travel request not found." };
  }

  if (req.status !== "pending_executive") {
    return {
      success: false as const,
      error: "Only requests currently pending Governor's Office sign-off can be returned.",
    };
  }

  const flaggedItems = (parsed.data.reasonCategory || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const deficiencyReasonValue =
    flaggedItems.length > 0
      ? `Returned by GO / PA: ${flaggedItems.join(" | ")}`
      : "Disapproved / Returned by GO / PA";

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
    actorRole: "GO / PA Executive",
    summary: "Disapproved / Returned by GO / PA",
    note: parsed.data.reason,
    flaggedItems,
  });

  revalidatePath("/dashboard");
  revalidatePath("/go/approvals");
  revalidatePath(`/go/approvals/${encodeURIComponent(req.requestNumber)}`);
  revalidatePath("/trip-tickets");
  revalidatePath("/ro/requests");

  return {
    success: true as const,
    message: `${req.requestNumber} disapproved/returned with zero RIS counter consumed.`,
  };
}
