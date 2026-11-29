import { and, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import type { GlobalSearchItem } from "@/types/search.types";

export function formatRequestStatusPill(
  status: string,
  ticketStatus?: string | null
): { label: string; tone: GlobalSearchItem["statusTone"] } {
  if (ticketStatus === "in_transit") return { label: "In Transit", tone: "primary" };
  if (ticketStatus === "completed_awaiting_liquidation") {
    return { label: "Needs Liquidation", tone: "amber" };
  }
  if (ticketStatus === "liquidated_closed") return { label: "Liquidated", tone: "emerald" };
  if (status === "pending_office_head") return { label: "Pending Head", tone: "amber" };
  if (status === "pending_executive") return { label: "Pending GO Sign-Off", tone: "amber" };
  if (status === "pending_dispatch") return { label: "Ready for PGSO", tone: "primary" };
  if (status === "deficiency_flagged") return { label: "Returned", tone: "destructive" };
  if (status === "cancelled") return { label: "Cancelled", tone: "muted" };
  if (status === "approved" || status === "dispatched") {
    return { label: "Issued / Active", tone: "emerald" };
  }
  return { label: status.replace(/_/g, " "), tone: "muted" };
}

export function formatVehicleStatusPill(status: string): {
  label: string;
  tone: GlobalSearchItem["statusTone"];
} {
  if (status === "compliant_active" || status === "exempt_active") {
    return { label: status === "exempt_active" ? "LTO Exempt" : "Compliant", tone: "emerald" };
  }
  if (status === "expiring_soon") return { label: "Expiring Soon", tone: "amber" };
  if (status === "under_repair") return { label: "Under Repair", tone: "destructive" };
  if (status === "unserviceable" || status === "condemned" || status === "inactive") {
    return { label: "Grounded", tone: "destructive" };
  }
  return { label: status.replace(/_/g, " "), tone: "muted" };
}

export function formatComplianceStatusPill(status: string): {
  label: string;
  tone: GlobalSearchItem["statusTone"];
} {
  if (status === "valid" || status === "exempt_perpetual" || status === "one_time_initial") {
    return {
      label:
        status === "exempt_perpetual"
          ? "LTO Exempt"
          : status === "one_time_initial"
            ? "One-Time"
            : "Valid",
      tone: "emerald",
    };
  }
  if (status === "expiring_soon") return { label: "Expiring Soon", tone: "amber" };
  if (status === "expired") return { label: "Expired", tone: "destructive" };
  return { label: status.replace(/_/g, " "), tone: "muted" };
}

export async function collectComplianceSearchItems(
  matchedVehicleIds: Set<number>,
  matchedVehiclePlates: Set<string>,
  complianceItems: Map<string, GlobalSearchItem>
) {
  if (matchedVehicleIds.size === 0) return;
  const vehIds = Array.from(matchedVehicleIds);
  const [regs, ins] = await Promise.all([
    db
      .select({ reg: schema.registrations, veh: schema.vehicles })
      .from(schema.registrations)
      .innerJoin(schema.vehicles, eq(schema.registrations.vehicleId, schema.vehicles.id))
      .where(inArray(schema.registrations.vehicleId, vehIds))
      .orderBy(desc(schema.registrations.expiryDate), desc(schema.registrations.id))
      .limit(8),
    db
      .select({ ins: schema.insurances, veh: schema.vehicles })
      .from(schema.insurances)
      .innerJoin(schema.vehicles, eq(schema.insurances.vehicleId, schema.vehicles.id))
      .where(inArray(schema.insurances.vehicleId, vehIds))
      .orderBy(desc(schema.insurances.expiryDate), desc(schema.insurances.id))
      .limit(8),
  ]);

  const seenRegVeh = new Set<number>();
  for (const { reg, veh } of regs) {
    if (seenRegVeh.has(veh.id)) continue;
    seenRegVeh.add(veh.id);
    const pill = formatComplianceStatusPill(reg.status);
    complianceItems.set(`reg-${reg.id}`, {
      id: `reg-${reg.id}`,
      category: "compliance",
      title: `${veh.plateNo} • LTO Registration`,
      subtitle: `OR: ${reg.registrationOrNo || "—"} • CR: ${reg.crNo || "—"}${reg.expiryDate ? ` • Exp ${formatDate(reg.expiryDate)}` : ""}`,
      statusLabel: pill.label,
      statusTone: pill.tone,
      relationNote: matchedVehiclePlates.has(veh.plateNo.toLowerCase())
        ? undefined
        : `Vehicle: ${veh.plateNo}`,
      href: `/vehicles/${encodeURIComponent(veh.chassisNo)}`,
    });
  }

  const seenInsVeh = new Set<number>();
  for (const { ins: policy, veh } of ins) {
    if (seenInsVeh.has(veh.id)) continue;
    seenInsVeh.add(veh.id);
    const pill = formatComplianceStatusPill(policy.status);
    complianceItems.set(`ins-${policy.id}`, {
      id: `ins-${policy.id}`,
      category: "compliance",
      title: `${veh.plateNo} • GSIS Insurance`,
      subtitle: `Policy: ${policy.policyNo || "—"} • GSIS OR: ${policy.gsisOrNo || "—"}${policy.expiryDate ? ` • Exp ${formatDate(policy.expiryDate)}` : ""}`,
      statusLabel: pill.label,
      statusTone: pill.tone,
      href: `/vehicles/${encodeURIComponent(veh.chassisNo)}`,
    });
  }
}

export async function collectAdminDirectorySearchItems(
  pattern: string,
  userItems: Map<string, GlobalSearchItem>,
  officeItems: Map<string, GlobalSearchItem>
) {
  const [matchedUsers, matchedOffices] = await Promise.all([
    db
      .select()
      .from(schema.users)
      .where(
        and(
          ne(schema.users.role, "driver"),
          or(
            sql`LOWER(${schema.users.fullName}) LIKE ${pattern}`,
            sql`LOWER(${schema.users.employeeId}) LIKE ${pattern}`,
            sql`LOWER(${schema.users.email}) LIKE ${pattern}`,
            sql`LOWER(${schema.users.capitolOffice}) LIKE ${pattern}`
          )
        )
      )
      .limit(5),
    db
      .select()
      .from(schema.offices)
      .where(
        or(
          sql`LOWER(${schema.offices.officeName}) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.offices.shortCode}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.offices.contactPerson}, '')) LIKE ${pattern}`
        )
      )
      .limit(5),
  ]);

  for (const u of matchedUsers) {
    userItems.set(`usr-${u.id}`, {
      id: `usr-${u.id}`,
      category: "users",
      title: u.fullName,
      subtitle: `${u.employeeId} • ${getOfficeShortcut(u.capitolOffice)} • ${u.role.toUpperCase()}`,
      statusLabel: u.isActive ? "Active" : "Inactive",
      statusTone: u.isActive ? "emerald" : "destructive",
      href: `/users/${encodeURIComponent(u.employeeId)}`,
    });
  }

  for (const o of matchedOffices) {
    officeItems.set(`off-${o.id}`, {
      id: `off-${o.id}`,
      category: "offices",
      title: o.officeName,
      subtitle: `${o.shortCode || "Capitol Office"}${o.contactPerson ? ` • ${o.contactPerson}` : ""}`,
      href: "/offices",
    });
  }
}
