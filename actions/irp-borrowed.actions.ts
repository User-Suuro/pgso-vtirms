"use server";

import { revalidatePath } from "next/cache";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  irpBorrowedDecisionSchema,
  type IrpBorrowedDecisionInput,
} from "@/schemas/irp-borrowed.schema";

export interface IrpBorrowedVerificationItem {
  requestId: number;
  requestNumber: string;
  tripTicketNumber: string | null;
  requestingOffice: string;
  officeShort: string;
  requesterName: string;
  destination: string;
  purpose: string;
  departureDateLabel: string;
  returnDateLabel: string;
  isEmergency: boolean;
  requestStatus: string;
  lendingOffice: string;
  plateNo: string;
  vehicleModel: string;
  driverName: string;
  orcrUrl: string | null;
  orcrFileName: string | null;
  agreementUrl: string | null;
  agreementFileName: string | null;
  driverLicenseUrl: string | null;
  driverLicenseFileName: string | null;
  irpVerificationStatus: "pending" | "cleared" | "rejected";
  irpVerifiedByName: string | null;
  irpVerifiedAtLabel: string | null;
  irpVerificationRemarks: string | null;
}

export async function getIrpBorrowedVerificationQueueAction(): Promise<
  IrpBorrowedVerificationItem[]
> {
  const session = await getSession();
  if (!session || (session.role !== "irp" && session.role !== "admin")) {
    return [];
  }

  const rows = await db
    .select({
      req: schema.tripRequests,
      tt: schema.tripTickets,
      verifier: schema.users,
    })
    .from(schema.tripRequests)
    .leftJoin(
      schema.tripTickets,
      eq(schema.tripTickets.tripRequestId, schema.tripRequests.id)
    )
    .leftJoin(
      schema.users,
      eq(schema.users.id, schema.tripRequests.irpVerifiedById)
    )
    .where(eq(schema.tripRequests.requestType, "borrowed_unit"))
    .orderBy(desc(schema.tripRequests.updatedAt))
    .limit(40);

  const visibleRows = rows.filter((r) => r.req.status !== "draft");
  const fileIds = Array.from(
    new Set(
      visibleRows
        .flatMap((r) => [
          r.req.borrowedOrcrFileId,
          r.req.borrowedAgreementFileId,
          r.req.borrowedDriverLicenseFileId,
        ])
        .filter((id): id is number => typeof id === "number" && id > 0)
    )
  );

  const fileMap = new Map<number, string>();
  if (fileIds.length > 0) {
    const fileRows = await db
      .select({ id: schema.files.id, filename: schema.files.originalFilename })
      .from(schema.files)
      .where(inArray(schema.files.id, fileIds));
    for (const f of fileRows) {
      fileMap.set(f.id, f.filename);
    }
  }

  return visibleRows
    .map(({ req, tt, verifier }) => {
      const effectiveStatus: "pending" | "cleared" | "rejected" =
        req.irpVerificationStatus === "cleared"
          ? "cleared"
          : req.irpVerificationStatus === "rejected"
            ? "rejected"
            : "pending";

      return {
        requestId: req.id,
        requestNumber: req.requestNumber,
        tripTicketNumber: tt?.tripTicketNumber || null,
        requestingOffice: req.requestingOffice,
        officeShort: getOfficeShortcut(req.requestingOffice),
        requesterName: req.requesterName,
        destination: req.destination,
        purpose: req.purpose,
        departureDateLabel: formatDate(req.departureDate),
        returnDateLabel: formatDate(req.returnDate),
        isEmergency: Boolean(req.isEmergency),
        requestStatus: req.status,
        lendingOffice: req.borrowedLendingOffice || "External Agency / Office",
        plateNo: req.borrowedPlateNo || "TBD",
        vehicleModel: req.borrowedModel || "Borrowed Vehicle",
        driverName: req.borrowedDriverName || "Assigned Driver",
        orcrUrl: req.borrowedOrcrFileId
          ? getEncryptedFileUrl(req.borrowedOrcrFileId, { scope: "trip_ticket_doc" })
          : null,
        orcrFileName: req.borrowedOrcrFileId
          ? fileMap.get(req.borrowedOrcrFileId) || "Borrowed_Vehicle_ORCR"
          : null,
        agreementUrl: req.borrowedAgreementFileId
          ? getEncryptedFileUrl(req.borrowedAgreementFileId, { scope: "trip_ticket_doc" })
          : null,
        agreementFileName: req.borrowedAgreementFileId
          ? fileMap.get(req.borrowedAgreementFileId) || "Lending_Agreement"
          : null,
        driverLicenseUrl: req.borrowedDriverLicenseFileId
          ? getEncryptedFileUrl(req.borrowedDriverLicenseFileId, { scope: "trip_ticket_doc" })
          : null,
        driverLicenseFileName: req.borrowedDriverLicenseFileId
          ? fileMap.get(req.borrowedDriverLicenseFileId) || "Driver_License"
          : null,
        irpVerificationStatus: effectiveStatus,
        irpVerifiedByName: verifier?.fullName || null,
        irpVerifiedAtLabel: req.irpVerifiedAt
          ? `${formatDate(req.irpVerifiedAt)} • ${new Date(req.irpVerifiedAt).toLocaleTimeString(
              "en-US",
              {
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
                timeZone: "Asia/Manila",
              }
            )}`
          : null,
        irpVerificationRemarks: req.irpVerificationRemarks || null,
      };
    })
    .filter((item) => {
      // Hide pre-IRP cancelled requests that were cancelled by RO before IRP ever touched them
      if (item.requestStatus === "cancelled" && item.irpVerificationStatus === "pending") {
        return false;
      }
      return true;
    });
}

export async function reviewBorrowedVehicleAction(
  input: IrpBorrowedDecisionInput
): Promise<{ success: boolean; message?: string; error?: string }> {
  const session = await getSession();
  if (!session || (session.role !== "irp" && session.role !== "admin")) {
    return {
      success: false,
      error: "Only IRP Compliance Officers or PGSO Administrators can verify borrowed vehicles.",
    };
  }

  const parsed = irpBorrowedDecisionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid compliance decision.",
    };
  }

  const { requestId, decision, remarks } = parsed.data;
  const [req] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, requestId));

  if (!req) {
    return { success: false, error: "Borrowed vehicle request not found." };
  }

  if (req.requestType !== "borrowed_unit") {
    return {
      success: false,
      error: "This request does not use a borrowed vehicle.",
    };
  }

  if (req.status === "cancelled" || req.status === "liquidated") {
    return {
      success: false,
      error: "This trip request is already closed or cancelled.",
    };
  }

  const now = new Date();
  const plateLabel = req.borrowedPlateNo || req.requestNumber;

  if (decision === "cleared") {
    await db
      .update(schema.tripRequests)
      .set({
        irpVerificationStatus: "cleared",
        irpVerifiedById: session.id,
        irpVerifiedAt: now,
        irpVerificationRemarks: remarks || null,
      })
      .where(eq(schema.tripRequests.id, req.id));

    await logTripRequestActivity({
      tripRequestId: req.id,
      actionType: "endorsed",
      actorName: session.fullName,
      actorRole: "IRP Compliance Officer",
      summary: `Borrowed Vehicle Cleared by IRP (${plateLabel})`,
      note: remarks || "Borrowed vehicle OR/CR, lending agreement, and driver's license verified.",
    });

    revalidatePath("/dashboard");
    revalidatePath("/trip-tickets");
    revalidatePath("/ro/requests");
    return {
      success: true,
      message: `Borrowed vehicle ${plateLabel} cleared for PGSO dispatch.`,
    };
  }

  // decision === "rejected" — immediately reject & close the request with IRP reason
  await db
    .update(schema.tripRequests)
    .set({
      irpVerificationStatus: "rejected",
      irpVerifiedById: session.id,
      irpVerifiedAt: now,
      irpVerificationRemarks: remarks,
      status: "cancelled",
      deficiencyReason: "Rejected by IRP (Borrowed Vehicle Compliance)",
      deficiencyRemarks: remarks,
    })
    .where(eq(schema.tripRequests.id, req.id));

  await logTripRequestActivity({
    tripRequestId: req.id,
    actionType: "cancelled",
    actorName: session.fullName,
    actorRole: "IRP Compliance Officer",
    summary: `Borrowed Vehicle Rejected by IRP (${plateLabel})`,
    note: remarks,
  });

  revalidatePath("/dashboard");
  revalidatePath("/trip-tickets");
  revalidatePath("/ro/requests");
  return {
    success: true,
    message: `Borrowed vehicle ${plateLabel} rejected. Requesting Office and PGSO TTP have been notified.`,
  };
}
