"use server";

import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { formatDate } from "@/lib/format-date";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { getGroupableTravelOrderKey } from "@/lib/convoy-grouping";
import { evaluateUnitAndDriverReadiness } from "@/lib/fleet-readiness";
import { getTripRequestActivityLogs } from "@/lib/trip-request-activity";
import type {
  GoApprovalsPageData,
  GoDashboardData,
  GoRequestReviewData,
} from "@/types/go.types";
import { resolveGoContext } from "./go.helpers";

export async function getGoDashboardDataAction(): Promise<GoDashboardData> {
  const ctx = await resolveGoContext();

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const monthLabel = now.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const pendingItems = ctx.items.filter((i) => i.bucket === "pending");
  const signedItems = ctx.items.filter((i) => i.bucket === "signed");

  const signedThisMonthCount = ctx.reqRows.filter(({ req }) => {
    if (!req.executiveApprovedAt) return false;
    const d = new Date(req.executiveApprovedAt);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  }).length;

  const pendingCivilianNotices = pendingItems.filter((i) => i.isCivilianLending);

  return {
    userName: ctx.userName,
    userPosition: ctx.userPosition,
    signerTitleLabel: ctx.signerTitleLabel,
    signatureImageId: ctx.signatureImageId,
    signatureImageUrl: ctx.signatureImageUrl,
    kpis: {
      pendingSignOffCount: pendingItems.length,
      digitalRisPendingCount: pendingItems.filter((i) => !i.isCivilianLending).length,
      civilianGateCount: pendingCivilianNotices.length,
      signedThisMonthCount,
      monthLabel,
    },
    pendingCivilianNotices,
    pendingItems,
    signedItems,
  };
}

export async function getGoApprovalsDataAction(): Promise<GoApprovalsPageData> {
  const ctx = await resolveGoContext();

  const pending = ctx.items.filter((i) => i.bucket === "pending");
  const signed = ctx.items.filter((i) => i.bucket === "signed");
  const returned = ctx.items.filter((i) => i.bucket === "returned");

  return {
    userName: ctx.userName,
    userPosition: ctx.userPosition,
    signerTitleLabel: ctx.signerTitleLabel,
    signatureImageId: ctx.signatureImageId,
    signatureImageUrl: ctx.signatureImageUrl,
    items: ctx.items,
    counts: {
      pending: pending.length,
      signed: signed.length,
      returned: returned.length,
    },
  };
}

export async function getGoRequestReviewAction(
  identifier: string
): Promise<GoRequestReviewData | null> {
  const ctx = await resolveGoContext();
  const decoded = decodeURIComponent(identifier).trim();
  const match = ctx.items.find(
    (item) =>
      item.identifier.toLowerCase() === decoded.toLowerCase() ||
      item.requestNumber.toLowerCase() === decoded.toLowerCase()
  );
  if (!match) return null;

  const reqEntry = ctx.reqRows.find((r) => r.req.id === match.requestId);
  if (!reqEntry) return null;
  const { req } = reqEntry;
  const linked = ctx.ttMap.get(req.id);
  const activeVeh = linked?.veh || reqEntry.veh || null;
  const activeDrv = linked?.drv || reqEntry.drv || null;

  const [regRows, insRows, activityLogs] = await Promise.all([
    activeVeh?.id
      ? db
          .select()
          .from(schema.registrations)
          .where(eq(schema.registrations.vehicleId, activeVeh.id))
          .orderBy(desc(schema.registrations.expiryDate), desc(schema.registrations.id))
      : Promise.resolve([]),
    activeVeh?.id
      ? db
          .select()
          .from(schema.insurances)
          .where(eq(schema.insurances.vehicleId, activeVeh.id))
          .orderBy(desc(schema.insurances.expiryDate), desc(schema.insurances.id))
      : Promise.resolve([]),
    getTripRequestActivityLogs(req.id),
  ]);

  const readiness = evaluateUnitAndDriverReadiness({
    vehicle: activeVeh,
    latestRegistration: regRows[0] || null,
    latestInsurance: insRows[0] || null,
    driver: activeDrv,
    borrowedPlateNo: req.borrowedPlateNo,
    borrowedDriverName: req.borrowedDriverName,
  });

  const attachments: { label: string; url: string }[] = [];
  const memoUrl = getEncryptedFileUrl(req.goEndorsementMemoFileId, {
    scope: "trip_ticket_doc",
  });
  if (memoUrl) {
    attachments.push({ label: "Governor's Office Endorsement Memo", url: memoUrl });
  }
  const toUrl = getEncryptedFileUrl(req.travelOrderFileId, {
    scope: "trip_ticket_doc",
  });
  if (toUrl) {
    attachments.push({ label: "Approved Travel Order Scan", url: toUrl });
  }
  const moaUrl = getEncryptedFileUrl(req.borrowedAgreementFileId, {
    scope: "trip_ticket_doc",
  });
  if (moaUrl) {
    attachments.push({ label: "Lending MOA / Agreement", url: moaUrl });
  }
  const orcrUrl = getEncryptedFileUrl(req.borrowedOrcrFileId, {
    scope: "trip_ticket_doc",
  });
  if (orcrUrl) {
    attachments.push({ label: "Borrowed Vehicle LTO OR/CR", url: orcrUrl });
  }
  const drvLicUrl = getEncryptedFileUrl(req.borrowedDriverLicenseFileId, {
    scope: "trip_ticket_doc",
  });
  if (drvLicUrl) {
    attachments.push({ label: "External Driver License Scan", url: drvLicUrl });
  }

  const timeline: GoRequestReviewData["timeline"] = [
    {
      label: "Request Submitted",
      detail: `${req.requesterName} (${match.officeShort}) on ${formatDate(req.createdAt)}`,
      tone: "done",
    },
    {
      label: "Office Head / Gate Cleared",
      detail: req.officeHeadApprovedAt
        ? `Endorsed${match.officeHeadName ? ` by ${match.officeHeadName}` : ""} on ${formatDate(req.officeHeadApprovedAt)}`
        : req.isCivilianLending
          ? memoUrl
            ? "Civilian application & GO Endorsement Memo attached"
            : "Civilian application awaiting GO Endorsement Memo upload"
          : "Counter / Office endorsed",
      tone: req.officeHeadApprovedAt || !req.isCivilianLending || memoUrl ? "done" : "pending",
    },
    {
      label: "GO / PA Executive Sign-Off",
      detail: req.executiveApprovedAt
        ? `Signed by ${req.executiveApprovedByTitle || ctx.signerTitleLabel} on ${formatDate(req.executiveApprovedAt)}`
        : match.bucket === "returned"
          ? `Disapproved / Returned: ${req.deficiencyRemarks || "Correction needed"}`
          : "Pending Governor / Provincial Administrator signature",
      tone: req.executiveApprovedAt
        ? "done"
        : match.bucket === "returned"
          ? "error"
          : match.bucket === "pending"
            ? "active"
            : "pending",
    },
    {
      label: "PGSO RIS # & Dispatch",
      detail: linked?.tt
        ? `Issued ${linked.tt.tripTicketNumber} (${linked.tt.status.replace(/_/g, " ")})`
        : req.executiveApprovedAt
          ? "Released to PGSO TTP for RIS numbering & dispatch"
          : "Awaiting executive approval",
      tone: linked?.tt ? "done" : req.executiveApprovedAt ? "active" : "pending",
    },
  ];

  const groupKey = getGroupableTravelOrderKey(
    match.travelOrderGroupId || match.travelOrderNo
  );
  const convoySiblings = groupKey
    ? ctx.items.filter(
        (item) =>
          getGroupableTravelOrderKey(item.travelOrderGroupId || item.travelOrderNo) ===
            groupKey && item.officeShort === match.officeShort
      )
    : [];
  const convoyUnits: GoRequestReviewData["convoyUnits"] =
    convoySiblings.length > 1
      ? convoySiblings.map((sib) => ({
          id: sib.id,
          identifier: sib.identifier,
          requestNumber: sib.requestNumber,
          vehicleLabel: sib.vehicleLabel,
          driverLabel: sib.driverLabel,
          statusLabel: sib.statusLabel,
          statusTone: sib.statusTone,
          isPending: sib.bucket === "pending",
          isCurrent: sib.id === match.id,
          href: `/go/approvals/${encodeURIComponent(sib.identifier)}`,
        }))
      : [];

  return {
    ...match,
    dieselRate: ctx.dieselRate,
    createdAtLabel: formatDate(req.createdAt),
    passengerCount: req.passengerCount || 1,
    passengerNames: req.passengerNames || null,
    officeHeadApprovedAtLabel: req.officeHeadApprovedAt
      ? formatDate(req.officeHeadApprovedAt)
      : null,
    signatureImageUrl: ctx.signatureImageUrl,
    vehicleValidityLabel: readiness.vehicleValidityLabel,
    vehicleValidityTone: readiness.vehicleValidityTone,
    driverValidityLabel: readiness.driverValidityLabel,
    driverValidityTone: readiness.driverValidityTone,
    vehicleLtoLabel: readiness.vehicleLtoLabel,
    travelOrderFileUrl: toUrl || null,
    goEndorsementMemoFileUrl: memoUrl || null,
    convoyUnits,
    timeline,
    activityLogs,
    attachments,
  };
}
