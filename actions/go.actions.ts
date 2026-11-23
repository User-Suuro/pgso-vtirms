"use server";

import { revalidatePath } from "next/cache";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { evaluateUnitAndDriverReadiness } from "@/lib/fleet-readiness";
import {
  getTripRequestActivityLogs,
  logTripRequestActivity,
} from "@/lib/trip-request-activity";
import {
  approveGoExecutiveSchema,
  returnGoExecutiveSchema,
  type ApproveGoExecutiveInput,
  type ReturnGoExecutiveInput,
} from "@/schemas/go.schema";
import type {
  GoApprovalsPageData,
  GoDashboardData,
  GoQueueRecord,
  GoRequestCategory,
  GoRequestReviewData,
} from "@/types/go.types";

function toIsoDateOnly(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const match = str.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : str;
}

function resolveSignerTitle(user: {
  fullName: string;
  position: string | null;
  capitolOffice: string;
}): string {
  if (user.position && user.position.trim().length > 0) {
    return `${user.fullName} (${user.position})`;
  }
  const officeLower = (user.capitolOffice || "").toLowerCase();
  if (officeLower.includes("administrator")) {
    return `${user.fullName} (Provincial Administrator / By Authority)`;
  }
  return `${user.fullName} (Office of the Governor)`;
}

function classifyGoCategory(req: schema.TripRequest): GoRequestCategory {
  if (req.isCivilianLending) return "civilian";
  if (req.approvalMode === "paper") return "paper";
  const dest = `${req.destination} ${req.purpose}`.toLowerCase();
  if (
    dest.includes("legazpi") ||
    dest.includes("naga") ||
    dest.includes("manila") ||
    dest.includes("quezon") ||
    dest.includes("sorsogon") ||
    dest.includes("albay") ||
    dest.includes("region v") ||
    dest.includes("out of province")
  ) {
    return "out_of_province";
  }
  return "ris";
}

function buildGoQueueRecords(
  reqRows: {
    req: schema.TripRequest;
    veh: schema.Vehicle | null;
    drv: schema.User | null;
  }[],
  ttMap: Map<
    number,
    {
      tt: schema.TripTicket;
      veh: schema.Vehicle | null;
      drv: schema.User | null;
      ris: schema.RisIssuance | null;
    }
  >,
  userById: Map<number, schema.User>,
  dieselRate: number
): GoQueueRecord[] {
  const results: GoQueueRecord[] = [];

  for (const { req, veh, drv } of reqRows) {
    if (req.status === "draft" || req.status === "cancelled") {
      continue;
    }

    const isPending = req.status === "pending_executive";
    const isSigned = Boolean(req.executiveApprovedAt);
    const isReturnedByGo =
      req.status === "deficiency_flagged" &&
      (req.deficiencyReason || "").toLowerCase().includes("go");

    if (!isPending && !isSigned && !isReturnedByGo) {
      continue;
    }

    const bucket: GoQueueRecord["bucket"] = isPending
      ? "pending"
      : isReturnedByGo
        ? "returned"
        : "signed";

    const linked = ttMap.get(req.id);
    const activeVeh = linked?.veh || veh;
    const activeDrv = linked?.drv || drv;
    const officeHeadUser = req.officeHeadApprovedById
      ? userById.get(req.officeHeadApprovedById)
      : null;

    const category = classifyGoCategory(req);
    const litersNum =
      parseFloat(linked?.ris?.netIssuedLiters || req.estimatedFuelLiters || "0") || 0;
    const fuelType = linked?.ris?.fuelType || req.fuelType || "Diesel";

    let statusLabel = "Pending RIS Sign-Off";
    let statusTone: GoQueueRecord["statusTone"] = "amber";
    if (bucket === "returned") {
      statusLabel = "Disapproved / Returned";
      statusTone = "destructive";
    } else if (bucket === "signed") {
      statusLabel = req.isCivilianLending ? "Memo Verified" : "Signed RIS • To PGSO";
      statusTone = "emerald";
    } else if (req.isCivilianLending) {
      statusLabel = "Verify GO Memo";
      statusTone = "destructive";
    } else if (category === "out_of_province") {
      statusLabel = "Out-of-Province RIS";
      statusTone = "amber";
    } else if (req.approvalMode === "paper") {
      statusLabel = "Paper • Log Receipt";
      statusTone = "amber";
    }

    results.push({
      id: req.id,
      requestId: req.id,
      identifier: linked?.tt.tripTicketNumber || req.requestNumber,
      requestNumber: req.requestNumber,
      tripTicketNumber: linked?.tt.tripTicketNumber || null,
      travelOrderNo:
        req.travelOrderNo || (req.isEmergency ? "FOLLOW-UP TO DUE" : "Pending TO"),
      requestingOffice: req.requestingOffice,
      officeShort: getOfficeShortcut(req.requestingOffice),
      requesterName: req.requesterName,
      officeHeadName: officeHeadUser?.fullName || null,
      destination: req.destination,
      purpose: req.purpose,
      departureDateIso: toIsoDateOnly(req.departureDate),
      departureDateLabel: formatDate(req.departureDate),
      departureTimeLabel: `${req.departureTime || "07:30"} - ${req.returnTime || "17:00"}`,
      vehicleLabel: activeVeh
        ? `${activeVeh.plateNo} • ${activeVeh.brand} ${activeVeh.model}`
        : req.borrowedPlateNo
          ? `${req.borrowedPlateNo} • ${req.borrowedModel || "Borrowed Unit"}`
          : "PGSO Central Pool",
      driverLabel: activeDrv
        ? activeDrv.fullName
        : req.borrowedDriverName || "PGSO Pool Chauffeur",
      fuelLabel: `${litersNum.toFixed(1)} L ${fuelType}`,
      fuelLiters: litersNum,
      estimatedCostPeso: litersNum * dieselRate,
      approvalMode: req.approvalMode,
      isCivilianLending: Boolean(req.isCivilianLending),
      isEmergency: Boolean(req.isEmergency),
      category,
      bucket,
      statusLabel,
      statusTone,
      requestStatus: req.status,
      ticketStatus: linked?.tt.status || null,
      executiveApprovedAtLabel: req.executiveApprovedAt
        ? formatDate(req.executiveApprovedAt)
        : null,
      executiveApprovedByTitle: req.executiveApprovedByTitle || null,
      deficiencyRemarks: req.deficiencyRemarks || null,
      hasMemoAttachment: Boolean(req.goEndorsementMemoFileId),
      hasToAttachment: Boolean(req.travelOrderFileId),
    });
  }

  return results;
}

async function resolveGoContext() {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const session = await getSession();
  if (!session || (session.role !== "go" && session.role !== "admin")) {
    throw new Error("Unauthorized executive session");
  }

  const [dbUser, settingsRows, allUsers, reqRows, ttRows] = await Promise.all([
    db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, session.id))
      .then((rows) => rows[0]),
    db.select().from(schema.systemSettings),
    db.select().from(schema.users),
    db
      .select({
        req: schema.tripRequests,
        veh: schema.vehicles,
        drv: schema.users,
      })
      .from(schema.tripRequests)
      .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
      .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
      .orderBy(desc(schema.tripRequests.createdAt)),
    db
      .select({
        tt: schema.tripTickets,
        veh: schema.vehicles,
        drv: schema.users,
        ris: schema.risIssuances,
      })
      .from(schema.tripTickets)
      .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
      .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
      .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id)),
  ]);

  const dieselRateStr =
    settingsRows.find((s) => s.settingKey === "fuel_price_diesel")?.value || "68.50";
  const dieselRate = parseFloat(dieselRateStr) || 68.5;

  const ttMap = new Map<
    number,
    {
      tt: schema.TripTicket;
      veh: schema.Vehicle | null;
      drv: schema.User | null;
      ris: schema.RisIssuance | null;
    }
  >();
  for (const row of ttRows) {
    ttMap.set(row.tt.tripRequestId, row);
  }

  const userById = new Map(allUsers.map((u) => [u.id, u]));
  const items = buildGoQueueRecords(reqRows, ttMap, userById, dieselRate);

  const userName = dbUser?.fullName || session.fullName;
  const userPosition = dbUser?.position || "Provincial Administrator • GO / PA";
  const signerTitleLabel = resolveSignerTitle({
    fullName: userName,
    position: dbUser?.position || null,
    capitolOffice: dbUser?.capitolOffice || session.capitolOffice,
  });

  return {
    session,
    dbUser,
    userName,
    userPosition,
    signerTitleLabel,
    signatureImageId: dbUser?.signatureImageId || null,
    signatureImageUrl: dbUser?.signatureImageId
      ? getEncryptedFileUrl(dbUser.signatureImageId, { scope: "trip_ticket_doc" })
      : null,
    dieselRate,
    items,
    reqRows,
    ttMap,
    userById,
  };
}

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
    timeline,
    activityLogs,
    attachments,
  };
}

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

  await db
    .update(schema.tripRequests)
    .set({
      executiveApprovedById: session.id,
      executiveApprovedByTitle: signerTitle,
      executiveApprovedAt: new Date(),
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
