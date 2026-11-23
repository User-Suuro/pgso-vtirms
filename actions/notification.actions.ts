import { desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import type { AuthSessionUser } from "@/lib/auth";
import { getOfficeShortcut } from "@/lib/format-office";
import type { AppNotificationItem } from "@/types/notification.types";

function formatRelativeTime(input: Date | string | null | undefined): {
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

function toIsoDateOnly(input: Date | string | null | undefined): string {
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

/**
 * Loads live, role-scoped notifications from the database for the TopHeader notification drawer.
 */
export async function getNotificationsForSession(input: {
  session: AuthSessionUser;
  dbUser: schema.User | null;
  isOfficeHead: boolean;
}): Promise<AppNotificationItem[]> {
  const { session, dbUser, isOfficeHead } = input;
  const items: AppNotificationItem[] = [];
  const todayIso = toIsoDateOnly(new Date());
  const thirtyOut = new Date();
  thirtyOut.setDate(thirtyOut.getDate() + 30);
  const soonIso = toIsoDateOnly(thirtyOut);

  try {
    if (session.role === "ro") {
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
        })
        .from(schema.tripRequests)
        .leftJoin(schema.tripTickets, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
        .where(officeWhere)
        .orderBy(desc(schema.tripRequests.updatedAt))
        .limit(25);

      for (const { req, tt } of rows) {
        const ref = tt?.tripTicketNumber || req.requestNumber;
        const rel = formatRelativeTime(req.updatedAt || req.createdAt);

        if (isOfficeHead && req.status === "pending_office_head") {
          items.push({
            id: `ro-head-sign-${req.id}`,
            title: "Pending Office Head Sign-Off",
            message: `${ref} (${req.requesterName}) to ${req.destination} awaits your endorsement.`,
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
            title: "Request Returned for Revision",
            message: `${ref}: ${req.deficiencyRemarks || req.deficiencyReason || "Correction needed before re-endorsement."}`,
            timeLabel: rel.label,
            severity: "critical",
            requiresAction: true,
            actionLabel: "Review & Resubmit",
            href: `/ro/requests/${encodeURIComponent(ref)}`,
            sortOrderMs: rel.ms + 20_000_000,
          });
        } else if (req.isEmergency && !req.travelOrderFileId && req.status !== "cancelled") {
          items.push({
            id: `ro-emerg-to-${req.id}`,
            title: "Emergency Follow-Up TO Due",
            message: `${ref} was dispatched as emergency without a Travel Order scan attached yet.`,
            timeLabel: rel.label,
            severity: "warning",
            requiresAction: true,
            actionLabel: "Upload TO",
            href: `/ro/requests/${encodeURIComponent(ref)}`,
            sortOrderMs: rel.ms + 5_000_000,
          });
        } else if (tt?.status === "completed_awaiting_liquidation") {
          items.push({
            id: `ro-liq-due-${tt.id}`,
            title: "Post-Trip Liquidation Needed",
            message: `Trip ${tt.tripTicketNumber} (${req.destination}) is completed and awaits odometer & fuel liquidation.`,
            timeLabel: rel.label,
            severity: "warning",
            requiresAction: true,
            actionLabel: "Submit Liquidation",
            href: `/ro/liquidate/${encodeURIComponent(tt.tripTicketNumber)}`,
            sortOrderMs: rel.ms + 5_000_000,
          });
        } else if (tt && (tt.status === "scheduled" || tt.status === "in_transit")) {
          items.push({
            id: `ro-issued-${tt.id}`,
            title: tt.status === "in_transit" ? "Trip Currently In Transit" : "Trip Ticket Approved & Issued",
            message: `${tt.tripTicketNumber} to ${req.destination} is ${tt.status === "in_transit" ? "active on trip" : "ready for dispatch"}.`,
            timeLabel: rel.label,
            severity: "success",
            requiresAction: false,
            actionLabel: "View Ticket",
            href: `/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`,
            sortOrderMs: rel.ms,
          });
        }
      }
    } else if (session.role === "go") {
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
            title: req.isCivilianLending
              ? "Civilian Lending GO Memo Gate"
              : "Executive RIS Sign-Off Needed",
            message: `${ref} (${office}) • ${req.destination} awaits ${req.isCivilianLending ? "GO Endorsement Memo verification" : "your RIS Approved by signature"}.`,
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
            title: "Executive Sign-Off Released to PGSO",
            message: `${ref} (${office}) signed and forwarded to PGSO TTP.`,
            timeLabel: rel.label,
            severity: "success",
            requiresAction: false,
            actionLabel: "View Record",
            href: `/go/approvals/${encodeURIComponent(ref)}`,
            sortOrderMs: rel.ms,
          });
        }
      }
    } else if (session.role === "ttp") {
      const [reqRows, awaitingLiq] = await Promise.all([
        db
          .select({ req: schema.tripRequests, tt: schema.tripTickets })
          .from(schema.tripRequests)
          .leftJoin(schema.tripTickets, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
          .orderBy(desc(schema.tripRequests.updatedAt))
          .limit(30),
        db
          .select({ tt: schema.tripTickets, req: schema.tripRequests })
          .from(schema.tripTickets)
          .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
          .where(eq(schema.tripTickets.status, "completed_awaiting_liquidation"))
          .orderBy(desc(schema.tripTickets.updatedAt))
          .limit(8),
      ]);

      for (const { req, tt } of reqRows) {
        const ref = tt?.tripTicketNumber || req.requestNumber;
        const office = getOfficeShortcut(req.requestingOffice);
        const rel = formatRelativeTime(req.updatedAt || req.createdAt);

        if (req.status === "pending_dispatch") {
          items.push({
            id: `ttp-dispatch-${req.id}`,
            title: req.isEmergency
              ? "Urgent Emergency Dispatch"
              : "New Request Ready for Dispatch",
            message: `${req.requestNumber} (${office}) to ${req.destination} is cleared for Trip Ticket & RIS issuance.`,
            timeLabel: req.isEmergency ? "Urgent" : rel.label,
            severity: req.isEmergency ? "critical" : "warning",
            requiresAction: true,
            actionLabel: "Review & Dispatch",
            href: `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`,
            sortOrderMs: rel.ms + (req.isEmergency ? 30_000_000 : 15_000_000),
          });
        } else if (req.isEmergency && !req.travelOrderFileId && req.status !== "cancelled") {
          items.push({
            id: `ttp-emerg-to-${req.id}`,
            title: "Emergency Follow-Up TO Missing",
            message: `${ref} (${office}) is still missing its post-dispatch Travel Order scan.`,
            timeLabel: rel.label,
            severity: "warning",
            requiresAction: true,
            actionLabel: "Inspect Ticket",
            href: `/trip-tickets/${encodeURIComponent(ref)}`,
            sortOrderMs: rel.ms + 5_000_000,
          });
        }
      }

      for (const { tt, req } of awaitingLiq) {
        const rel = formatRelativeTime(tt.updatedAt);
        items.push({
          id: `ttp-liq-${tt.id}`,
          title: "Pending Post-Trip Liquidation",
          message: `${tt.tripTicketNumber} (${getOfficeShortcut(req.requestingOffice)}) returned and awaits odometer/fuel liquidation.`,
          timeLabel: rel.label,
          severity: "info",
          requiresAction: false,
          actionLabel: "View Ticket",
          href: `/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`,
          sortOrderMs: rel.ms,
        });
      }
    } else if (session.role === "irp") {
      const [vehicles, regs, ins] = await Promise.all([
        db.select().from(schema.vehicles),
        db.select().from(schema.registrations).orderBy(desc(schema.registrations.expiryDate), desc(schema.registrations.id)),
        db.select().from(schema.insurances).orderBy(desc(schema.insurances.expiryDate), desc(schema.insurances.id)),
      ]);

      const latestRegByVeh = new Map<number, schema.Registration>();
      for (const r of regs) if (!latestRegByVeh.has(r.vehicleId)) latestRegByVeh.set(r.vehicleId, r);
      const latestInsByVeh = new Map<number, schema.Insurance>();
      for (const i of ins) if (!latestInsByVeh.has(i.vehicleId)) latestInsByVeh.set(i.vehicleId, i);

      for (const v of vehicles) {
        if (v.status === "condemned" || v.status === "inactive") continue;
        const reg = latestRegByVeh.get(v.id);
        const insurance = latestInsByVeh.get(v.id);
        const regExp = reg?.expiryDate ? toIsoDateOnly(reg.expiryDate) : "";
        const insExp = insurance?.expiryDate ? toIsoDateOnly(insurance.expiryDate) : "";

        if (reg && (reg.status === "expired" || (regExp && regExp < todayIso))) {
          items.push({
            id: `irp-reg-exp-${v.id}`,
            title: "Vehicle LTO Registration Expired",
            message: `${v.plateNo} (${v.brand} ${v.model}) LTO registration expired on ${regExp || "record"}.`,
            timeLabel: "Critical",
            severity: "critical",
            requiresAction: true,
            actionLabel: "Renew LTO Docs",
            href: `/vehicles/${encodeURIComponent(v.chassisNo)}/renewal`,
            sortOrderMs: 30_000_000,
          });
        } else if (reg && (reg.status === "expiring_soon" || (regExp && regExp <= soonIso))) {
          items.push({
            id: `irp-reg-soon-${v.id}`,
            title: "LTO Registration Expiring Soon",
            message: `${v.plateNo} (${v.brand} ${v.model}) registration expires on ${regExp}.`,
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
            title: "GSIS Insurance Policy Expired",
            message: `${v.plateNo} (${v.brand} ${v.model}) GSIS policy expired on ${insExp || "record"}.`,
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
            title: "GSIS Insurance Expiring Soon",
            message: `${v.plateNo} (${v.brand} ${v.model}) GSIS policy ends ${insExp}.`,
            timeLabel: "Alert",
            severity: "warning",
            requiresAction: true,
            actionLabel: "View Vehicle",
            href: `/vehicles/${encodeURIComponent(v.chassisNo)}`,
            sortOrderMs: 14_000_000,
          });
        }
      }
    } else if (session.role === "admin") {
      const [recentUsers, pendingReqs, expiredRegs] = await Promise.all([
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
      ]);

      for (const u of recentUsers) {
        const rel = formatRelativeTime(u.updatedAt);
        items.push({
          id: `adm-inactive-${u.id}`,
          title: "Inactive Provincial Account",
          message: `${u.fullName} (${u.employeeId}) • ${getOfficeShortcut(u.capitolOffice)} is marked inactive.`,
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
          title: "Expired Vehicle LTO Registration",
          message: `${veh.plateNo} (${veh.brand} ${veh.model}) needs LTO renewal.`,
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
        items.push({
          id: `adm-req-${req.id}`,
          title:
            req.status === "deficiency_flagged"
              ? "Returned Request Activity"
              : req.status === "pending_executive"
                ? "Awaiting GO Sign-Off"
                : "Ready for PGSO Dispatch",
          message: `${req.requestNumber} (${getOfficeShortcut(req.requestingOffice)}) • ${req.destination}`,
          timeLabel: rel.label,
          severity: req.status === "deficiency_flagged" ? "warning" : "info",
          requiresAction: false,
          actionLabel: "Audit Trail",
          href: "/audit-reports",
          sortOrderMs: rel.ms,
        });
      }
    } else if (session.role === "driver") {
      const assigned = await db
        .select({ tt: schema.tripTickets, req: schema.tripRequests })
        .from(schema.tripTickets)
        .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
        .where(eq(schema.tripTickets.driverId, session.id))
        .orderBy(desc(schema.tripTickets.updatedAt))
        .limit(10);

      for (const { tt, req } of assigned) {
        const rel = formatRelativeTime(tt.updatedAt);
        if (tt.status === "scheduled" || tt.status === "in_transit") {
          items.push({
            id: `drv-trip-${tt.id}`,
            title: tt.status === "in_transit" ? "Active Trip In Transit" : "New Trip Dispatched",
            message: `${tt.tripTicketNumber} to ${req.destination} (${getOfficeShortcut(req.requestingOffice)}).`,
            timeLabel: rel.label,
            severity: "info",
            requiresAction: true,
            actionLabel: "Open Dashboard",
            href: "/dashboard",
            sortOrderMs: rel.ms + 10_000_000,
          });
        }
      }

      if (dbUser?.licenseExpiry) {
        const expIso = toIsoDateOnly(dbUser.licenseExpiry);
        if (expIso && expIso <= soonIso) {
          items.push({
            id: `drv-lic-${dbUser.id}`,
            title: expIso < todayIso ? "Driver License Expired" : "Driver License Expiring Soon",
            message: `Your LTO driver's license expires on ${expIso}. Update renewal records with PGSO.`,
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
  } catch {
    // Graceful empty fallback if transient query fails
  }

  return items
    .sort((a, b) => (b.sortOrderMs || 0) - (a.sortOrderMs || 0))
    .slice(0, 20);
}
