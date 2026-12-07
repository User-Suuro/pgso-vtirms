import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import type { AuthSessionUser } from "@/lib/auth";
import { getOfficeShortcut } from "@/lib/format-office";
import { isLiquidationRevisionReason } from "@/lib/deficiency-issues";
import type { AppNotificationItem } from "@/types/notification.types";

export function formatRelativeTime(input: Date | string | null | undefined): {
  label: string;
  ms: number;
} {
  if (!input) return { label: "Recent", ms: 0 };
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return { label: "Recent", ms: 0 };

  const diffMs = Math.max(0, Date.now() - date.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return { label: "Just now", ms: date.getTime() };
  if (mins < 60) return { label: `${mins}m ago`, ms: date.getTime() };
  const hours = Math.floor(mins / 60);
  if (hours < 24) return { label: `${hours}h ago`, ms: date.getTime() };
  const days = Math.floor(hours / 24);
  if (days === 1) return { label: "Yesterday", ms: date.getTime() };
  if (days < 7) return { label: `${days}d ago`, ms: date.getTime() };
  return {
    label: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    ms: date.getTime(),
  };
}

export function toIsoDateOnly(input: Date | string | null | undefined): string {
  if (!input) return "";
  if (input instanceof Date) {
    const y = input.getFullYear();
    const m = String(input.getMonth() + 1).padStart(2, "0");
    const d = String(input.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const match = String(input).trim().match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
}

async function getLatestLiquidationResubmissionMap(
  requestIds: number[]
): Promise<Map<number, { id: number; createdAt: Date | null }>> {
  const map = new Map<number, { id: number; createdAt: Date | null }>();
  if (requestIds.length === 0) return map;
  const rows = await db
    .select({
      id: schema.tripRequestActivityLogs.id,
      tripRequestId: schema.tripRequestActivityLogs.tripRequestId,
      createdAt: schema.tripRequestActivityLogs.createdAt,
    })
    .from(schema.tripRequestActivityLogs)
    .where(
      and(
        inArray(schema.tripRequestActivityLogs.tripRequestId, requestIds),
        eq(
          schema.tripRequestActivityLogs.summary,
          "RO Resubmitted Revised Liquidation to PGSO"
        )
      )
    )
    .orderBy(desc(schema.tripRequestActivityLogs.id));

  for (const row of rows) {
    if (!map.has(row.tripRequestId)) {
      map.set(row.tripRequestId, { id: row.id, createdAt: row.createdAt });
    }
  }
  return map;
}

export async function collectRoNotifications(
  session: AuthSessionUser,
  dbUser: schema.User | null,
  isOfficeHead: boolean,
  items: AppNotificationItem[]
) {
  const officeName = dbUser?.capitolOffice || session.capitolOffice;
  const officeWhere = dbUser?.officeId
    ? or(
        eq(schema.tripRequests.officeId, dbUser.officeId),
        eq(schema.tripRequests.requestingOffice, officeName)
      )
    : eq(schema.tripRequests.requestingOffice, officeName);

  const rows = await db
    .select({
      req: schema.tripRequests,
      tt: schema.tripTickets,
      ris: schema.risIssuances,
      liq: schema.tripLiquidations,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.tripTickets, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
    .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
    .where(officeWhere)
    .orderBy(desc(schema.tripRequests.updatedAt))
    .limit(25);

  for (const { req, tt, ris, liq } of rows) {
    const ref = tt?.tripTicketNumber || req.requestNumber;
    const risTag = ris?.risNumber ? ` (${ris.risNumber})` : "";
    const rel = formatRelativeTime(req.updatedAt || req.createdAt);

    if (req.isEmergency && !req.travelOrderFileId && req.status !== "cancelled") {
      items.push({
        id: `ro-emerg-to-${req.id}`,
        title: "Upload Travel Order",
        message: `Trip to ${req.destination}${risTag} — Missing Travel Order scan. Upload to complete.`,
        timeLabel: rel.label,
        severity: "warning",
        requiresAction: true,
        actionLabel: "Upload TO",
        href: `/ro/requests/${encodeURIComponent(ref)}`,
        sortOrderMs: rel.ms + 5_000_000,
      });
    }

    if (isOfficeHead && req.status === "pending_office_head") {
      items.push({
        id: `ro-head-sign-${req.id}`,
        title: "Sign-Off Needed",
        message: `${req.requesterName} • Trip to ${req.destination} — Review and endorse.`,
        timeLabel: rel.label,
        severity: "warning",
        requiresAction: true,
        actionLabel: "Sign Request",
        href: `/ro/requests/${encodeURIComponent(ref)}`,
        sortOrderMs: rel.ms + 10_000_000,
      });
    } else if (req.status === "deficiency_flagged") {
      items.push({
        id: `ro-returned-${req.id}`,
        title: "Request Returned",
        message: `Trip to ${req.destination} — ${req.deficiencyRemarks || req.deficiencyReason || "Needs revision."} Update and resubmit.`,
        timeLabel: rel.label,
        severity: "critical",
        requiresAction: true,
        actionLabel: "Review & Resubmit",
        href: `/ro/requests/${encodeURIComponent(ref)}`,
        sortOrderMs: rel.ms + 20_000_000,
      });
    } else if (
      tt &&
      tt.status === "completed_awaiting_liquidation" &&
      isLiquidationRevisionReason(req.deficiencyReason)
    ) {
      items.push({
        id: `ro-liq-returned-${tt.id}`,
        title: "Liquidation Returned",
        message: `Trip to ${req.destination}${risTag} — ${req.deficiencyRemarks || "PGSO requested corrections."} Revise and resubmit.`,
        timeLabel: rel.label,
        severity: "critical",
        requiresAction: true,
        actionLabel: "Revise Liquidation",
        href: `/ro/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms + 22_000_000,
      });
    } else if (
      tt &&
      !liq &&
      (tt.status === "completed_awaiting_liquidation" || tt.status === "in_transit")
    ) {
      items.push({
        id: `ro-liq-due-${tt.id}`,
        title: tt.status === "in_transit" ? "Return & Liquidate" : "Liquidation Needed",
        message: `Trip to ${req.destination}${risTag} — Confirm return and submit fuel/odometer log.`,
        timeLabel: rel.label,
        severity: "warning",
        requiresAction: true,
        actionLabel: "Submit Liquidation",
        href: `/ro/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms + 5_000_000,
      });
    } else if (tt && tt.status === "liquidated_closed") {
      items.push({
        id: `ro-closed-${tt.id}`,
        title: "Trip Closed",
        message: `Trip to ${req.destination}${risTag} — Audited and closed by PGSO.`,
        timeLabel: rel.label,
        severity: "success",
        requiresAction: false,
        actionLabel: "View Ticket",
        href: `/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms,
      });
    } else if (tt && (tt.status === "scheduled" || tt.status === "in_transit")) {
      items.push({
        id: `ro-issued-${tt.id}`,
        title: ris?.risNumber ? "Ticket & RIS Issued" : "Trip Ticket Issued",
        message: `Trip to ${req.destination}${risTag}${ris?.netIssuedLiters ? ` (${ris.netIssuedLiters} L)` : ""} — ${tt.status === "in_transit" ? "Active on trip." : "Ready for dispatch."}`,
        timeLabel: rel.label,
        severity: "success",
        requiresAction: false,
        actionLabel: "View Ticket",
        href: `/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms + 2_000_000,
      });
    } else if (
      !tt &&
      req.approvalMode === "digital" &&
      req.executiveApprovedAt &&
      req.status === "pending_dispatch"
    ) {
      const execRel = formatRelativeTime(req.executiveApprovedAt);
      items.push({
        id: `ro-go-signed-${req.id}`,
        title: "Approved by GO / PA",
        message: `Trip to ${req.destination} was digitally signed by ${req.executiveApprovedByTitle || "Governor / PA"} — awaiting PGSO RIS issuance.`,
        timeLabel: execRel.label,
        severity: "success",
        requiresAction: false,
        actionLabel: "View Request",
        href: `/ro/requests/${encodeURIComponent(ref)}`,
        sortOrderMs: execRel.ms + 3_000_000,
      });
    } else if (
      !tt &&
      req.approvalMode === "digital" &&
      req.officeHeadApprovedAt &&
      req.status === "pending_executive"
    ) {
      const headRel = formatRelativeTime(req.officeHeadApprovedAt);
      items.push({
        id: `ro-head-signed-${req.id}`,
        title: "Endorsed by Office Head",
        message: `Trip to ${req.destination} was endorsed by your Office Head — awaiting GO / PA digital signature.`,
        timeLabel: headRel.label,
        severity: "info",
        requiresAction: false,
        actionLabel: "View Request",
        href: `/ro/requests/${encodeURIComponent(ref)}`,
        sortOrderMs: headRel.ms + 1_500_000,
      });
    } else if (
      req.status === "cancelled" ||
      tt?.status === "cancelled_pre_issuance" ||
      tt?.status === "voided_post_issuance"
    ) {
      const cancelTime = tt?.cancelledAt || req.updatedAt || req.createdAt;
      const cancelRel = formatRelativeTime(cancelTime);
      const isRecent = Date.now() - cancelRel.ms < 7 * 24 * 60 * 60 * 1000;
      if (isRecent) {
        const isIrpRejected = req.irpVerificationStatus === "rejected";
        const isVoided = tt?.status === "voided_post_issuance";
        items.push({
          id: `ro-cancelled-${req.id}`,
          title: isIrpRejected
            ? "Borrowed Unit Rejected by IRP"
            : isVoided
              ? "Trip & RIS Voided"
              : "Trip Cancelled",
          message: isIrpRejected
            ? `${req.borrowedPlateNo || "Borrowed vehicle"} (${req.destination}) — ${req.irpVerificationRemarks || "Failed IRP OR/CR compliance check."}`
            : `Trip to ${req.destination}${risTag} — ${isVoided ? "Post-issuance RIS voided for COA audit." : "Trip request cancelled."}`,
          timeLabel: cancelRel.label,
          severity: isIrpRejected ? "critical" : isVoided ? "warning" : "info",
          requiresAction: false,
          actionLabel: "View Record",
          href: `/ro/requests/${encodeURIComponent(ref)}`,
          sortOrderMs: cancelRel.ms + (isIrpRejected ? 15_000_000 : 500_000),
        });
      }
    }
  }
}

export async function collectGoNotifications(items: AppNotificationItem[]) {
  const rows = await db
    .select({ req: schema.tripRequests, tt: schema.tripTickets })
    .from(schema.tripRequests)
    .leftJoin(schema.tripTickets, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .orderBy(desc(schema.tripRequests.updatedAt))
    .limit(25);

  for (const { req, tt } of rows) {
    const ref = tt?.tripTicketNumber || req.requestNumber;
    const office = getOfficeShortcut(req.requestingOffice);
    const rel = formatRelativeTime(req.updatedAt || req.createdAt);

    if (req.status === "pending_executive") {
      items.push({
        id: `go-pending-${req.id}`,
        title: req.isCivilianLending ? "Civilian Lending Memo" : "RIS Sign-Off Needed",
        message: `${office} • Trip to ${req.destination} — ${req.isCivilianLending ? "Verify GO memo." : "Review and sign RIS."}`,
        timeLabel: req.isCivilianLending ? "Urgent" : rel.label,
        severity: req.isCivilianLending ? "critical" : "warning",
        requiresAction: true,
        actionLabel: req.isCivilianLending ? "Verify Memo" : "Review & Sign",
        href: `/go/approvals/${encodeURIComponent(ref)}`,
        sortOrderMs: rel.ms + (req.isCivilianLending ? 20_000_000 : 10_000_000),
      });
    } else if (req.executiveApprovedAt && items.length < 10) {
      items.push({
        id: `go-signed-${req.id}`,
        title: "Released to PGSO",
        message: `${office} • Trip to ${req.destination} — Signed and forwarded to PGSO.`,
        timeLabel: rel.label,
        severity: "success",
        requiresAction: false,
        actionLabel: "View Record",
        href: `/go/approvals/${encodeURIComponent(ref)}`,
        sortOrderMs: rel.ms,
      });
    }
  }
}

export async function collectTtpNotifications(items: AppNotificationItem[]) {
  const todayIso = toIsoDateOnly(new Date());
  const [reqRows, awaitingLiq] = await Promise.all([
    db
      .select({ req: schema.tripRequests, tt: schema.tripTickets })
      .from(schema.tripRequests)
      .leftJoin(schema.tripTickets, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
      .orderBy(desc(schema.tripRequests.updatedAt))
      .limit(30),
    db
      .select({
        tt: schema.tripTickets,
        req: schema.tripRequests,
        ris: schema.risIssuances,
        liq: schema.tripLiquidations,
        flog: schema.driverFieldLogs,
      })
      .from(schema.tripTickets)
      .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
      .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
      .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
      .leftJoin(schema.driverFieldLogs, eq(schema.driverFieldLogs.tripTicketId, schema.tripTickets.id))
      .where(eq(schema.tripTickets.status, "completed_awaiting_liquidation"))
      .orderBy(desc(schema.tripTickets.updatedAt))
      .limit(12),
  ]);

  for (const { req, tt } of reqRows) {
    const ref = tt?.tripTicketNumber || req.requestNumber;
    const office = getOfficeShortcut(req.requestingOffice);
    const rel = formatRelativeTime(req.updatedAt || req.createdAt);

    if (req.status === "pending_dispatch") {
      const depIso = toIsoDateOnly(req.departureDate);
      const isOverdueIssuance = Boolean(depIso && depIso < todayIso);
      if (isOverdueIssuance) {
        items.push({
          id: `ttp-overdue-${req.id}`,
          title: "Overdue Issuance",
          message: `${office} • Trip to ${req.destination} (${depIso}) — Travel date passed; approve dispatch now.`,
          timeLabel: "Overdue",
          severity: "critical",
          requiresAction: true,
          actionLabel: "Review & Dispatch",
          href: `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`,
          sortOrderMs: rel.ms + 35_000_000,
        });
      } else {
        items.push({
          id: `ttp-dispatch-${req.id}`,
          title: req.isEmergency ? "Emergency Dispatch" : "Request Submitted",
          message: `Submitted by ${office} for ${req.destination} — ${
            req.approvalMode === "paper"
              ? "Awaiting physical documents & PGSO review."
              : "Ready for PGSO review & RIS issuance."
          }`,
          timeLabel: req.isEmergency ? "Urgent" : rel.label,
          severity: req.isEmergency ? "critical" : "warning",
          requiresAction: true,
          actionLabel: "Review & Issue",
          href: `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`,
          sortOrderMs: rel.ms + (req.isEmergency ? 30_000_000 : 15_000_000),
        });
      }
    } else if (req.isEmergency && !req.travelOrderFileId && req.status !== "cancelled") {
      items.push({
        id: `ttp-emerg-to-${req.id}`,
        title: "Missing Travel Order",
        message: `${office} • Trip to ${req.destination} — Still needs its post-dispatch Travel Order scan.`,
        timeLabel: rel.label,
        severity: "warning",
        requiresAction: true,
        actionLabel: "Inspect Ticket",
        href: `/trip-tickets/${encodeURIComponent(ref)}`,
        sortOrderMs: rel.ms + 5_000_000,
      });
    } else if (
      req.status === "cancelled" ||
      tt?.status === "cancelled_pre_issuance" ||
      tt?.status === "voided_post_issuance"
    ) {
      const cancelTime = tt?.cancelledAt || req.updatedAt || req.createdAt;
      const cancelRel = formatRelativeTime(cancelTime);
      const isRecent = Date.now() - cancelRel.ms < 7 * 24 * 60 * 60 * 1000;
      if (isRecent) {
        const isIrpRejected = req.irpVerificationStatus === "rejected";
        const isVoided = tt?.status === "voided_post_issuance";
        items.push({
          id: `ttp-cancelled-${req.id}`,
          title: isIrpRejected
            ? "Borrowed Unit Rejected by IRP"
            : isVoided
              ? "RIS Voided (Post-Issuance)"
              : "Trip Cancelled",
          message: isIrpRejected
            ? `${office} • ${req.borrowedPlateNo || "Borrowed unit"} — Rejected by IRP: ${req.irpVerificationRemarks || "Failed compliance check."}`
            : `${office} • Trip to ${req.destination} — ${isVoided ? "Post-issuance RIS voided with cancellation letter. Review for COA audit." : "Trip request cancelled."}`,
          timeLabel: cancelRel.label,
          severity: isVoided || isIrpRejected ? "critical" : "warning",
          requiresAction: isVoided,
          actionLabel: "View Record",
          href: `/trip-tickets/${encodeURIComponent(ref)}`,
          sortOrderMs: cancelRel.ms + (isVoided ? 18_000_000 : isIrpRejected ? 12_000_000 : 1_000_000),
        });
      }
    }
  }

  const ttpResubMap = await getLatestLiquidationResubmissionMap(
    awaitingLiq.map(({ req }) => req.id)
  );

  for (const { tt, req, ris, liq, flog } of awaitingLiq) {
    const office = getOfficeShortcut(req.requestingOffice);
    const risTag = ris?.risNumber ? ` (${ris.risNumber})` : "";
    const resubLog = ttpResubMap.get(req.id);
    const rel = formatRelativeTime(
      resubLog?.createdAt || liq?.liquidatedAt || flog?.submittedAt || tt.updatedAt
    );

    if (liq && !isLiquidationRevisionReason(req.deficiencyReason)) {
      items.push({
        id: resubLog
          ? `ttp-liq-resubmitted-${tt.id}-${resubLog.id}`
          : `ttp-liq-ro-${tt.id}`,
        title: resubLog ? "Liquidation Resubmitted" : "Liquidation Ready",
        message: resubLog
          ? `${office} • Trip to ${req.destination}${risTag} — Revised liquidation resubmitted by RO. Audit and close.`
          : `${office} • Trip to ${req.destination}${risTag} — RO submitted liquidation. Audit and close.`,
        timeLabel: rel.label,
        severity: "warning",
        requiresAction: true,
        actionLabel: "Audit & Close",
        href: `/trip-tickets/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms + (resubLog ? 14_000_000 : 12_000_000),
      });
    } else if (flog) {
      items.push({
        id: `ttp-driver-returned-${tt.id}`,
        title: "Driver Returned",
        message: `${office} • Trip to ${req.destination}${risTag} — Field log sent from phone${flog.estimatedDistanceKm ? ` (${flog.estimatedDistanceKm} km)` : ""}. Ready for liquidation.`,
        timeLabel: rel.label,
        severity: "warning",
        requiresAction: true,
        actionLabel: "View Ticket",
        href: `/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms + 10_000_000,
      });
    } else {
      items.push({
        id: `ttp-liq-${tt.id}`,
        title: "Pending Liquidation",
        message: `${office} • Trip to ${req.destination}${risTag} — Returned and awaiting odometer & fuel liquidation.`,
        timeLabel: rel.label,
        severity: "info",
        requiresAction: false,
        actionLabel: "View Ticket",
        href: `/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms,
      });
    }
  }
}

export async function collectIrpNotifications(
  todayIso: string,
  soonIso: string,
  items: AppNotificationItem[]
) {
  const [vehicles, regs, ins, borrowedReqs] = await Promise.all([
    db.select().from(schema.vehicles),
    db.select().from(schema.registrations).orderBy(desc(schema.registrations.expiryDate), desc(schema.registrations.id)),
    db.select().from(schema.insurances).orderBy(desc(schema.insurances.expiryDate), desc(schema.insurances.id)),
    db
      .select()
      .from(schema.tripRequests)
      .where(
        and(
          eq(schema.tripRequests.requestType, "borrowed_unit"),
          inArray(schema.tripRequests.status, [
            "pending_office_head",
            "pending_executive",
            "pending_dispatch",
          ])
        )
      )
      .orderBy(desc(schema.tripRequests.createdAt))
      .limit(10),
  ]);

  for (const bReq of borrowedReqs) {
    if (bReq.irpVerificationStatus === "cleared" || bReq.irpVerificationStatus === "rejected") {
      continue;
    }
    const rel = formatRelativeTime(bReq.createdAt);
    const office = getOfficeShortcut(bReq.requestingOffice);
    items.push({
      id: `irp-borrowed-${bReq.id}`,
      title: "Borrowed Vehicle Check",
      message: `${bReq.borrowedPlateNo || "Borrowed unit"} (${office}) — Verify OR/CR, loan agreement & driver's license.`,
      timeLabel: bReq.isEmergency ? "Urgent" : rel.label,
      severity: bReq.isEmergency ? "critical" : "warning",
      requiresAction: true,
      actionLabel: "Review Docs",
      href: "/dashboard#borrowed-verification",
      sortOrderMs: rel.ms + (bReq.isEmergency ? 36_000_000 : 32_000_000),
    });
  }

  const latestRegByVeh = new Map<number, schema.Registration>();
  for (const r of regs) {
    const curr = latestRegByVeh.get(r.vehicleId);
    if (!curr || (curr.documentStatus === "pending_documents" && r.documentStatus === "complete")) {
      latestRegByVeh.set(r.vehicleId, r);
    }
  }
  const latestInsByVeh = new Map<number, schema.Insurance>();
  for (const i of ins) {
    const curr = latestInsByVeh.get(i.vehicleId);
    if (!curr || (curr.documentStatus === "pending_documents" && i.documentStatus === "complete")) {
      latestInsByVeh.set(i.vehicleId, i);
    }
  }

  for (const v of vehicles) {
    if (v.status === "condemned" || v.status === "inactive") continue;
    const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";
    const reg = latestRegByVeh.get(v.id);
    const insurance = latestInsByVeh.get(v.id);
    const regExp = reg?.expiryDate ? toIsoDateOnly(reg.expiryDate) : "";
    const insExp = insurance?.expiryDate ? toIsoDateOnly(insurance.expiryDate) : "";

    if (!isExempt && reg && (reg.status === "expired" || (regExp && regExp < todayIso))) {
      items.push({
        id: `irp-reg-exp-${v.id}`,
        title: "LTO Expired",
        message: `${v.plateNo} (${v.brand} ${v.model}) expired ${regExp || "on record"} — Renew LTO docs.`,
        timeLabel: "Critical",
        severity: "critical",
        requiresAction: true,
        actionLabel: "Renew LTO Docs",
        href: `/vehicles/${encodeURIComponent(v.chassisNo)}/renewal`,
        sortOrderMs: 30_000_000,
      });
    } else if (!isExempt && reg && (reg.status === "expiring_soon" || (regExp && regExp <= soonIso))) {
      items.push({
        id: `irp-reg-soon-${v.id}`,
        title: "LTO Expiring Soon",
        message: `${v.plateNo} (${v.brand} ${v.model}) expires ${regExp} — Prepare renewal.`,
        timeLabel: "Alert",
        severity: "warning",
        requiresAction: true,
        actionLabel: "View Vehicle",
        href: `/vehicles/${encodeURIComponent(v.chassisNo)}`,
        sortOrderMs: 15_000_000,
      });
    }

    if (insurance && (insurance.status === "expired" || (insExp && insExp < todayIso))) {
      items.push({
        id: `irp-ins-exp-${v.id}`,
        title: "GSIS Expired",
        message: `${v.plateNo} (${v.brand} ${v.model}) policy expired ${insExp || "on record"} — Renew GSIS policy.`,
        timeLabel: "Critical",
        severity: "critical",
        requiresAction: true,
        actionLabel: "Renew GSIS Policy",
        href: `/vehicles/${encodeURIComponent(v.chassisNo)}/renewal`,
        sortOrderMs: 29_000_000,
      });
    } else if (insurance && (insurance.status === "expiring_soon" || (insExp && insExp <= soonIso))) {
      items.push({
        id: `irp-ins-soon-${v.id}`,
        title: "GSIS Expiring Soon",
        message: `${v.plateNo} (${v.brand} ${v.model}) policy ends ${insExp} — Prepare renewal.`,
        timeLabel: "Alert",
        severity: "warning",
        requiresAction: true,
        actionLabel: "View Vehicle",
        href: `/vehicles/${encodeURIComponent(v.chassisNo)}`,
        sortOrderMs: 14_000_000,
      });
    }
  }
}

export async function collectAdminNotifications(items: AppNotificationItem[]) {
  const todayIso = toIsoDateOnly(new Date());
  const [recentUsers, pendingReqs, expiredRegs, awaitingLiq, recentVoided] = await Promise.all([
    db.select().from(schema.users).where(eq(schema.users.isActive, false)).limit(6),
    db
      .select()
      .from(schema.tripRequests)
      .where(
        or(
          eq(schema.tripRequests.status, "pending_executive"),
          eq(schema.tripRequests.status, "pending_dispatch"),
          eq(schema.tripRequests.status, "deficiency_flagged")
        )
      )
      .orderBy(desc(schema.tripRequests.updatedAt))
      .limit(10),
    db
      .select({ reg: schema.registrations, veh: schema.vehicles })
      .from(schema.registrations)
      .innerJoin(schema.vehicles, eq(schema.registrations.vehicleId, schema.vehicles.id))
      .where(eq(schema.registrations.status, "expired"))
      .limit(5),
    db
      .select({
        tt: schema.tripTickets,
        req: schema.tripRequests,
        ris: schema.risIssuances,
        liq: schema.tripLiquidations,
        flog: schema.driverFieldLogs,
      })
      .from(schema.tripTickets)
      .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
      .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
      .leftJoin(schema.tripLiquidations, eq(schema.tripLiquidations.tripTicketId, schema.tripTickets.id))
      .leftJoin(schema.driverFieldLogs, eq(schema.driverFieldLogs.tripTicketId, schema.tripTickets.id))
      .where(eq(schema.tripTickets.status, "completed_awaiting_liquidation"))
      .orderBy(desc(schema.tripTickets.updatedAt))
      .limit(8),
    db
      .select({ tt: schema.tripTickets, req: schema.tripRequests })
      .from(schema.tripTickets)
      .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
      .where(eq(schema.tripTickets.status, "voided_post_issuance"))
      .orderBy(desc(schema.tripTickets.cancelledAt))
      .limit(5),
  ]);

  for (const { tt, req } of recentVoided) {
    const cancelRel = formatRelativeTime(tt.cancelledAt || tt.updatedAt);
    if (Date.now() - cancelRel.ms < 7 * 24 * 60 * 60 * 1000) {
      items.push({
        id: `adm-voided-${tt.id}`,
        title: "RIS Voided (Post-Issuance)",
        message: `${getOfficeShortcut(req.requestingOffice)} • Trip to ${req.destination} (${tt.tripTicketNumber}) — Review cancellation letter for COA audit.`,
        timeLabel: cancelRel.label,
        severity: "critical",
        requiresAction: true,
        actionLabel: "View Record",
        href: `/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: cancelRel.ms + 18_000_000,
      });
    }
  }

  for (const u of recentUsers) {
    const rel = formatRelativeTime(u.updatedAt);
    items.push({
      id: `adm-inactive-${u.id}`,
      title: "Inactive Account",
      message: `${getOfficeShortcut(u.capitolOffice)} • ${u.fullName} (${u.employeeId}) — Review account status.`,
      timeLabel: rel.label,
      severity: "warning",
      requiresAction: true,
      actionLabel: "Manage User",
      href: `/users/${encodeURIComponent(u.employeeId)}`,
      sortOrderMs: rel.ms + 10_000_000,
    });
  }

  for (const { reg, veh } of expiredRegs) {
    items.push({
      id: `adm-reg-exp-${reg.id}`,
      title: "LTO Expired",
      message: `${veh.plateNo} (${veh.brand} ${veh.model}) — Needs LTO renewal.`,
      timeLabel: "Alert",
      severity: "critical",
      requiresAction: true,
      actionLabel: "View Vehicle",
      href: `/vehicles/${encodeURIComponent(veh.chassisNo)}`,
      sortOrderMs: 20_000_000,
    });
  }

  for (const req of pendingReqs) {
    const rel = formatRelativeTime(req.updatedAt);
    const isPendingDispatch = req.status === "pending_dispatch";
    const depIso = toIsoDateOnly(req.departureDate);
    const isOverdueIssuance = isPendingDispatch && Boolean(depIso && depIso < todayIso);
    const office = getOfficeShortcut(req.requestingOffice);

    if (isOverdueIssuance) {
      items.push({
        id: `adm-overdue-${req.id}`,
        title: "Overdue Issuance",
        message: `${office} • Trip to ${req.destination} (${depIso}) — Travel date passed; approve dispatch now.`,
        timeLabel: "Overdue",
        severity: "critical",
        requiresAction: true,
        actionLabel: "Review & Dispatch",
        href: `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`,
        sortOrderMs: rel.ms + 35_000_000,
      });
    } else {
      items.push({
        id: `adm-req-${req.id}`,
        title:
          req.status === "deficiency_flagged"
            ? "Request Returned"
            : req.status === "pending_executive"
              ? "Awaiting GO Sign-Off"
              : "Request Submitted",
        message: isPendingDispatch
          ? `Submitted by ${office} for ${req.destination} — ${
              req.approvalMode === "paper"
                ? "Awaiting physical documents & PGSO review."
                : "Ready for PGSO review & RIS issuance."
            }`
          : `${office} • Trip to ${req.destination}`,
        timeLabel: rel.label,
        severity: req.status === "deficiency_flagged" ? "warning" : "info",
        requiresAction: isPendingDispatch,
        actionLabel: isPendingDispatch ? "Review & Issue" : "Audit Trail",
        href: isPendingDispatch
          ? `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`
          : "/audit-reports",
        sortOrderMs: rel.ms,
      });
    }
  }

  const admResubMap = await getLatestLiquidationResubmissionMap(
    awaitingLiq.map(({ req }) => req.id)
  );

  for (const { tt, req, ris, liq, flog } of awaitingLiq) {
    const office = getOfficeShortcut(req.requestingOffice);
    const risTag = ris?.risNumber ? ` (${ris.risNumber})` : "";
    const resubLog = admResubMap.get(req.id);
    const rel = formatRelativeTime(
      resubLog?.createdAt || liq?.liquidatedAt || flog?.submittedAt || tt.updatedAt
    );

    if (liq && !isLiquidationRevisionReason(req.deficiencyReason)) {
      items.push({
        id: resubLog
          ? `adm-liq-resubmitted-${tt.id}-${resubLog.id}`
          : `adm-liq-ro-${tt.id}`,
        title: resubLog ? "Liquidation Resubmitted" : "Liquidation Ready",
        message: resubLog
          ? `${office} • Trip to ${req.destination}${risTag} — Revised liquidation resubmitted by RO. Audit and close.`
          : `${office} • Trip to ${req.destination}${risTag} — RO submitted liquidation. Audit and close.`,
        timeLabel: rel.label,
        severity: "warning",
        requiresAction: true,
        actionLabel: "Audit & Close",
        href: `/trip-tickets/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms + (resubLog ? 14_000_000 : 12_000_000),
      });
    } else if (flog) {
      items.push({
        id: `adm-driver-returned-${tt.id}`,
        title: "Driver Returned",
        message: `${office} • Trip to ${req.destination}${risTag} — Field log sent from phone${flog.estimatedDistanceKm ? ` (${flog.estimatedDistanceKm} km)` : ""}. Ready for liquidation.`,
        timeLabel: rel.label,
        severity: "warning",
        requiresAction: true,
        actionLabel: "View Ticket",
        href: `/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`,
        sortOrderMs: rel.ms + 10_000_000,
      });
    }
  }
}

export async function collectDriverNotifications(
  session: AuthSessionUser,
  dbUser: schema.User | null,
  todayIso: string,
  soonIso: string,
  items: AppNotificationItem[]
) {
  const assigned = await db
    .select({ tt: schema.tripTickets, req: schema.tripRequests, ris: schema.risIssuances })
    .from(schema.tripTickets)
    .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
    .where(
      or(
        eq(schema.tripTickets.driverId, session.id),
        eq(schema.tripTickets.relayDriverId, session.id)
      )
    )
    .orderBy(desc(schema.tripTickets.updatedAt))
    .limit(10);

  for (const { tt, req, ris } of assigned) {
    const rel = formatRelativeTime(tt.updatedAt);
    const risTag = ris?.risNumber ? ` (${ris.risNumber})` : "";
    if (tt.status === "scheduled" || tt.status === "in_transit") {
      items.push({
        id: `drv-trip-${tt.id}`,
        title: tt.status === "in_transit" ? "Trip In Transit" : "New Trip Assigned",
        message: `${getOfficeShortcut(req.requestingOffice)} • Trip to ${req.destination}${risTag} — Open trip log.`,
        timeLabel: rel.label,
        severity: "info",
        requiresAction: true,
        actionLabel: "Open Dashboard",
        href: "/dashboard",
        sortOrderMs: rel.ms + 10_000_000,
      });
    } else if (
      tt.status === "cancelled_pre_issuance" ||
      tt.status === "voided_post_issuance"
    ) {
      const cancelRel = formatRelativeTime(tt.cancelledAt || tt.updatedAt);
      const isRecent = Date.now() - cancelRel.ms < 7 * 24 * 60 * 60 * 1000;
      if (isRecent) {
        items.push({
          id: `drv-cancelled-${tt.id}`,
          title: "Trip Cancelled",
          message: `${getOfficeShortcut(req.requestingOffice)} • Trip to ${req.destination} was cancelled — you are back on standby.`,
          timeLabel: cancelRel.label,
          severity: "warning",
          requiresAction: false,
          actionLabel: "View Dashboard",
          href: "/dashboard",
          sortOrderMs: cancelRel.ms + 2_000_000,
        });
      }
    }
  }

  if (dbUser?.licenseExpiry) {
    const expIso = toIsoDateOnly(dbUser.licenseExpiry);
    if (expIso && expIso <= soonIso) {
      items.push({
        id: `drv-lic-${dbUser.id}`,
        title: expIso < todayIso ? "License Expired" : "License Expiring",
        message: `LTO license expires ${expIso} — Submit renewal to PGSO.`,
        timeLabel: expIso < todayIso ? "Critical" : "Alert",
        severity: expIso < todayIso ? "critical" : "warning",
        requiresAction: true,
        actionLabel: "View Notice",
        href: "/dashboard",
        sortOrderMs: 25_000_000,
      });
    }
  }
}
