"use server";

import { desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { globalSearchInputSchema } from "@/schemas/search.schema";
import type {
  GlobalSearchGroup,
  GlobalSearchItem,
  GlobalSearchResponse,
} from "@/types/search.types";

function formatRequestStatusPill(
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

function formatVehicleStatusPill(status: string): {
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

function formatComplianceStatusPill(status: string): {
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

/**
 * Role-scoped global search across trips, RIS, Travel Orders, vehicles, drivers, LTO/GSIS compliance,
 * users, and offices with automatic cross-linking.
 */
export async function globalSearchAction(rawQuery: string): Promise<GlobalSearchResponse> {
  const session = await getSession();
  const parsed = globalSearchInputSchema.safeParse({ query: rawQuery });
  if (!session || !parsed.success) {
    return { query: rawQuery.trim(), groups: [], totalCount: 0 };
  }

  const query = parsed.data.query;
  const pattern = `%${query.toLowerCase()}%`;
  const role = session.role;

  const [dbUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, session.id));

  const tripItems = new Map<string, GlobalSearchItem>();
  const vehicleItems = new Map<string, GlobalSearchItem>();
  const driverItems = new Map<string, GlobalSearchItem>();
  const complianceItems = new Map<string, GlobalSearchItem>();
  const userItems = new Map<string, GlobalSearchItem>();
  const officeItems = new Map<string, GlobalSearchItem>();

  const matchedVehicleIds = new Set<number>();
  const matchedVehiclePlates = new Set<string>();
  const matchedDriverIds = new Set<number>();
  const tripVehRelNote = new Map<number, string>();
  const tripDrvRelNote = new Map<number, string>();
  const firstTripHrefByVehicleId = new Map<number, string>();
  const firstTripHrefByDriverId = new Map<number, string>();

  // 1. Vehicles search (all roles except driver; IRP/Admin also search LTO/GSIS numbers)
  let directVehicleRows: schema.Vehicle[] = [];
  if (role !== "driver") {
    const regMatchedVehIds = new Set<number>();
    if (role === "irp" || role === "admin") {
      const [regMatches, insMatches] = await Promise.all([
        db
          .select({ vehicleId: schema.registrations.vehicleId })
          .from(schema.registrations)
          .where(
            or(
              sql`LOWER(COALESCE(${schema.registrations.registrationOrNo}, '')) LIKE ${pattern}`,
              sql`LOWER(COALESCE(${schema.registrations.crNo}, '')) LIKE ${pattern}`,
              sql`LOWER(COALESCE(${schema.registrations.mvFileNo}, '')) LIKE ${pattern}`,
              sql`LOWER(COALESCE(${schema.registrations.disbursementVoucherNo}, '')) LIKE ${pattern}`
            )
          )
          .limit(10),
        db
          .select({ vehicleId: schema.insurances.vehicleId })
          .from(schema.insurances)
          .where(
            or(
              sql`LOWER(COALESCE(${schema.insurances.policyNo}, '')) LIKE ${pattern}`,
              sql`LOWER(COALESCE(${schema.insurances.cocNo}, '')) LIKE ${pattern}`,
              sql`LOWER(COALESCE(${schema.insurances.gsisOrNo}, '')) LIKE ${pattern}`,
              sql`LOWER(COALESCE(${schema.insurances.disbursementVoucherNo}, '')) LIKE ${pattern}`
            )
          )
          .limit(10),
      ]);
      for (const r of regMatches) regMatchedVehIds.add(r.vehicleId);
      for (const i of insMatches) regMatchedVehIds.add(i.vehicleId);
    }

    const vehQueryConditions = or(
      sql`LOWER(${schema.vehicles.plateNo}) LIKE ${pattern}`,
      sql`LOWER(${schema.vehicles.brand}) LIKE ${pattern}`,
      sql`LOWER(${schema.vehicles.model}) LIKE ${pattern}`,
      sql`LOWER(${schema.vehicles.chassisNo}) LIKE ${pattern}`,
      sql`LOWER(${schema.vehicles.engineNo}) LIKE ${pattern}`,
      sql`LOWER(${schema.vehicles.assignedOffice}) LIKE ${pattern}`,
      sql`LOWER(${schema.vehicles.vehicleType}) LIKE ${pattern}`,
      regMatchedVehIds.size > 0
        ? inArray(schema.vehicles.id, Array.from(regMatchedVehIds))
        : undefined
    );

    directVehicleRows = await db
      .select()
      .from(schema.vehicles)
      .where(vehQueryConditions)
      .limit(8);

    if (role === "ro") {
      const userOfficeLower = (dbUser?.capitolOffice || session.capitolOffice).toLowerCase();
      const userOfficeId = dbUser?.officeId;
      directVehicleRows = directVehicleRows.filter(
        (v) =>
          (userOfficeId && v.officeId === userOfficeId) ||
          v.assignedOffice.toLowerCase() === userOfficeLower ||
          v.assignedOffice.toLowerCase().includes("pgso") ||
          v.assignedOffice.toLowerCase().includes("pool")
      );
    }

    for (const v of directVehicleRows) {
      matchedVehicleIds.add(v.id);
      matchedVehiclePlates.add(v.plateNo.toLowerCase());
      tripVehRelNote.set(v.id, `Vehicle: ${v.plateNo}`);
    }
  }

  // 2. Drivers search (direct text match + drivers assigned to matched vehicles)
  let directDriverRows: schema.User[] = [];
  if (role === "admin" || role === "ttp" || role === "ro" || role === "go") {
    directDriverRows = await db
      .select()
      .from(schema.users)
      .where(
        or(
          sql`LOWER(${schema.users.fullName}) LIKE ${pattern}`,
          sql`LOWER(${schema.users.employeeId}) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.users.licenseNo}, '')) LIKE ${pattern}`,
          matchedVehicleIds.size > 0
            ? inArray(schema.users.assignedVehicleId, Array.from(matchedVehicleIds))
            : undefined
        )
      )
      .limit(15);

    directDriverRows = directDriverRows
      .filter((u) => u.isDriver || u.role === "driver")
      .slice(0, 8);

    for (const d of directDriverRows) {
      matchedDriverIds.add(d.id);
      tripDrvRelNote.set(d.id, `Driver: ${d.fullName}`);
    }
  }

  // 3. Trips, Travel Orders & RIS (all roles except IRP; cross-links matched vehicles & drivers)
  if (role !== "irp") {
    const reqRows = await db
      .select({
        req: schema.tripRequests,
        tt: schema.tripTickets,
        ris: schema.risIssuances,
        reqVeh: schema.vehicles,
        reqDrv: schema.users,
      })
      .from(schema.tripRequests)
      .leftJoin(schema.tripTickets, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
      .leftJoin(schema.risIssuances, eq(schema.risIssuances.tripTicketId, schema.tripTickets.id))
      .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
      .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
      .where(
        or(
          sql`LOWER(${schema.tripRequests.requestNumber}) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.tripRequests.travelOrderNo}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.tripTickets.travelOrderNo}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.tripRequests.trackingSlipNo}, '')) LIKE ${pattern}`,
          sql`LOWER(${schema.tripRequests.destination}) LIKE ${pattern}`,
          sql`LOWER(${schema.tripRequests.purpose}) LIKE ${pattern}`,
          sql`LOWER(${schema.tripRequests.requesterName}) LIKE ${pattern}`,
          sql`LOWER(${schema.tripRequests.requestingOffice}) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.tripRequests.borrowedPlateNo}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.tripRequests.borrowedDriverName}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.tripTickets.tripTicketNumber}, '')) LIKE ${pattern}`,
          sql`LOWER(COALESCE(${schema.risIssuances.risNumber}, '')) LIKE ${pattern}`,
          matchedVehicleIds.size > 0
            ? inArray(schema.tripRequests.requestedVehicleId, Array.from(matchedVehicleIds))
            : undefined,
          matchedVehicleIds.size > 0
            ? inArray(schema.tripTickets.vehicleId, Array.from(matchedVehicleIds))
            : undefined,
          matchedDriverIds.size > 0
            ? inArray(schema.tripRequests.requestedDriverId, Array.from(matchedDriverIds))
            : undefined,
          matchedDriverIds.size > 0
            ? inArray(schema.tripTickets.driverId, Array.from(matchedDriverIds))
            : undefined
        )
      )
      .orderBy(desc(schema.tripRequests.createdAt))
      .limit(30);

    const ticketVehIds = new Set<number>();
    const ticketDrvIds = new Set<number>();
    for (const row of reqRows) {
      if (row.tt?.vehicleId) ticketVehIds.add(row.tt.vehicleId);
      if (row.req.requestedVehicleId) ticketVehIds.add(row.req.requestedVehicleId);
      if (row.tt?.driverId) ticketDrvIds.add(row.tt.driverId);
      if (row.req.requestedDriverId) ticketDrvIds.add(row.req.requestedDriverId);
    }

    const [linkedVehicles, linkedDrivers] = await Promise.all([
      ticketVehIds.size > 0
        ? db
            .select()
            .from(schema.vehicles)
            .where(inArray(schema.vehicles.id, Array.from(ticketVehIds)))
        : Promise.resolve([]),
      ticketDrvIds.size > 0
        ? db
            .select()
            .from(schema.users)
            .where(inArray(schema.users.id, Array.from(ticketDrvIds)))
        : Promise.resolve([]),
    ]);

    const vehById = new Map(linkedVehicles.map((v) => [v.id, v]));
    const drvById = new Map(linkedDrivers.map((d) => [d.id, d]));

    const roOfficeName = (dbUser?.capitolOffice || session.capitolOffice).toLowerCase();
    const roOfficeId = dbUser?.officeId;

    for (const { req, tt, ris, reqVeh, reqDrv } of reqRows) {
      if (role === "ro") {
        const sameOffice =
          (roOfficeId && req.officeId === roOfficeId) ||
          req.requestingOffice.toLowerCase() === roOfficeName;
        if (!sameOffice) continue;
      } else if (role === "go") {
        const isGoVisible =
          req.status === "pending_executive" ||
          Boolean(req.executiveApprovedAt) ||
          (req.status === "deficiency_flagged" &&
            (req.deficiencyReason || "").toLowerCase().includes("go"));
        if (!isGoVisible) continue;
      } else if (role === "driver") {
        const assignedToDriver =
          tt?.driverId === session.id ||
          tt?.relayDriverId === session.id ||
          req.requestedDriverId === session.id;
        if (!assignedToDriver) continue;
      }

      const identifier = tt?.tripTicketNumber || req.requestNumber;
      const effectiveVehId = tt?.vehicleId || req.requestedVehicleId || null;
      const effectiveDrvId = tt?.driverId || req.requestedDriverId || null;
      const effectiveVeh = (effectiveVehId && vehById.get(effectiveVehId)) || reqVeh;
      const effectiveDrv = (effectiveDrvId && drvById.get(effectiveDrvId)) || reqDrv;
      const travelOrderNo = tt?.travelOrderNo || req.travelOrderNo || null;

      const href =
        role === "ro"
          ? `/ro/requests/${encodeURIComponent(identifier)}`
          : role === "go"
            ? `/go/approvals/${encodeURIComponent(identifier)}`
            : role === "driver"
              ? "/dashboard"
              : req.status === "pending_dispatch" && !tt?.tripTicketNumber
                ? `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`
                : `/trip-tickets/${encodeURIComponent(identifier)}`;

      const pill = formatRequestStatusPill(req.status, tt?.status);
      const unitText = effectiveVeh
        ? effectiveVeh.plateNo
        : req.borrowedPlateNo || "Pool Vehicle";

      const lowerQ = query.toLowerCase();
      const directTextMatch =
        identifier.toLowerCase().includes(lowerQ) ||
        (travelOrderNo || "").toLowerCase().includes(lowerQ) ||
        (req.trackingSlipNo || "").toLowerCase().includes(lowerQ) ||
        (ris?.risNumber || "").toLowerCase().includes(lowerQ) ||
        req.destination.toLowerCase().includes(lowerQ) ||
        req.purpose.toLowerCase().includes(lowerQ) ||
        req.requesterName.toLowerCase().includes(lowerQ) ||
        req.requestingOffice.toLowerCase().includes(lowerQ);

      let relationNote: string | undefined;
      if (!directTextMatch) {
        if (effectiveVehId && tripVehRelNote.has(effectiveVehId)) {
          relationNote = tripVehRelNote.get(effectiveVehId);
        } else if (effectiveDrvId && tripDrvRelNote.has(effectiveDrvId)) {
          relationNote = tripDrvRelNote.get(effectiveDrvId);
        }
      }

      if (tripItems.size < 8) {
        tripItems.set(`trip-${req.id}`, {
          id: `trip-${req.id}`,
          category: "trips",
          title: `${identifier} • ${req.destination}`,
          subtitle: `${getOfficeShortcut(req.requestingOffice)} • ${formatDate(req.departureDate)} • ${unitText}${travelOrderNo ? ` • ${travelOrderNo}` : ""}${ris?.risNumber ? ` • ${ris.risNumber}` : ""}`,
          badge: ris?.risNumber || travelOrderNo || undefined,
          statusLabel: pill.label,
          statusTone: pill.tone,
          relationNote,
          href,
        });
      }

      if (effectiveVehId && !firstTripHrefByVehicleId.has(effectiveVehId)) {
        firstTripHrefByVehicleId.set(effectiveVehId, href);
      }
      if (effectiveDrvId && !firstTripHrefByDriverId.has(effectiveDrvId)) {
        firstTripHrefByDriverId.set(effectiveDrvId, href);
      }

      if (effectiveVeh && vehicleItems.size < 6 && role !== "driver") {
        const key = `veh-${effectiveVeh.id}`;
        if (!vehicleItems.has(key)) {
          const vPill = formatVehicleStatusPill(effectiveVeh.status);
          const isDirectVeh = matchedVehicleIds.has(effectiveVeh.id);
          vehicleItems.set(key, {
            id: key,
            category: "vehicles",
            title: `${effectiveVeh.plateNo} — ${effectiveVeh.brand} ${effectiveVeh.model}`,
            subtitle: `${effectiveVeh.vehicleType} • ${effectiveVeh.assignedOffice}`,
            badge: effectiveVeh.fuelType,
            statusLabel: vPill.label,
            statusTone: vPill.tone,
            relationNote: isDirectVeh ? undefined : `Assigned to ${identifier}`,
            href:
              role === "admin" || role === "ttp"
                ? `/vehicles/${encodeURIComponent(effectiveVeh.chassisNo)}`
                : role === "ro"
                  ? "/ro/fleet"
                  : href,
          });
        }
      }

      if (effectiveDrv && driverItems.size < 6 && role !== "driver") {
        const key = `drv-${effectiveDrv.id}`;
        if (!driverItems.has(key)) {
          const isDirectDrv = matchedDriverIds.has(effectiveDrv.id);
          driverItems.set(key, {
            id: key,
            category: "drivers",
            title: effectiveDrv.fullName,
            subtitle: `${effectiveDrv.employeeId}${effectiveDrv.licenseNo ? ` • Lic ${effectiveDrv.licenseNo}` : ""}`,
            statusLabel:
              effectiveDrv.dutyStatus === "on_duty"
                ? "On Duty"
                : effectiveDrv.dutyStatus === "on_leave"
                  ? "On Leave"
                  : "Standby",
            statusTone:
              effectiveDrv.dutyStatus === "on_leave"
                ? "destructive"
                : effectiveDrv.dutyStatus === "on_duty"
                  ? "amber"
                  : "emerald",
            relationNote: isDirectDrv ? undefined : `Driver on ${identifier}`,
            href:
              role === "admin" || role === "ttp"
                ? `/drivers/${encodeURIComponent(effectiveDrv.employeeId)}`
                : role === "ro"
                  ? "/ro/fleet"
                  : href,
          });
        }
      }
    }
  }

  for (const v of directVehicleRows) {
    if (vehicleItems.size >= 8) break;
    const key = `veh-${v.id}`;
    if (vehicleItems.has(key)) continue;
    if (role === "go" && !firstTripHrefByVehicleId.has(v.id)) continue;

    const vPill = formatVehicleStatusPill(v.status);
    vehicleItems.set(key, {
      id: key,
      category: "vehicles",
      title: `${v.plateNo} — ${v.brand} ${v.model}`,
      subtitle: `${v.vehicleType} • ${v.assignedOffice}`,
      badge: v.fuelType,
      statusLabel: vPill.label,
      statusTone: vPill.tone,
      href:
        role === "admin" || role === "irp" || role === "ttp"
          ? `/vehicles/${encodeURIComponent(v.chassisNo)}`
          : role === "ro"
            ? "/ro/fleet"
            : firstTripHrefByVehicleId.get(v.id) || "/go/approvals",
    });
  }

  const vehByIdDirect = new Map(directVehicleRows.map((v) => [v.id, v]));
  for (const d of directDriverRows) {
    if (driverItems.size >= 6) break;
    const key = `drv-${d.id}`;
    if (driverItems.has(key)) continue;
    if ((role === "go" || role === "ro") && !firstTripHrefByDriverId.has(d.id)) {
      continue;
    }

    const assignedVeh = d.assignedVehicleId ? vehByIdDirect.get(d.assignedVehicleId) : null;
    driverItems.set(key, {
      id: key,
      category: "drivers",
      title: d.fullName,
      subtitle: `${d.employeeId}${d.licenseNo ? ` • Lic ${d.licenseNo}` : ""}`,
      statusLabel:
        d.dutyStatus === "on_duty"
          ? "On Duty"
          : d.dutyStatus === "on_leave"
            ? "On Leave"
            : "Standby",
      statusTone:
        d.dutyStatus === "on_leave"
          ? "destructive"
          : d.dutyStatus === "on_duty"
            ? "amber"
            : "emerald",
      relationNote: assignedVeh ? `Assigned to ${assignedVeh.plateNo}` : undefined,
      href:
        role === "admin" || role === "ttp"
          ? `/drivers/${encodeURIComponent(d.employeeId)}`
          : firstTripHrefByDriverId.get(d.id) || "/ro/fleet",
    });
  }

  // 4. LTO Registration & GSIS Insurance records linked to matched vehicles (IRP & Admin)
  if ((role === "irp" || role === "admin") && matchedVehicleIds.size > 0) {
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

  // 5. Users & Offices (Admin only)
  if (role === "admin") {
    const [matchedUsers, matchedOffices] = await Promise.all([
      db
        .select()
        .from(schema.users)
        .where(
          or(
            sql`LOWER(${schema.users.fullName}) LIKE ${pattern}`,
            sql`LOWER(${schema.users.employeeId}) LIKE ${pattern}`,
            sql`LOWER(${schema.users.email}) LIKE ${pattern}`,
            sql`LOWER(${schema.users.capitolOffice}) LIKE ${pattern}`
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

  const groups: GlobalSearchGroup[] = [];
  if (tripItems.size > 0) {
    groups.push({
      category: "trips",
      label: "Trips, Travel Orders & RIS",
      items: Array.from(tripItems.values()),
    });
  }
  if (vehicleItems.size > 0) {
    groups.push({
      category: "vehicles",
      label: "Vehicles",
      items: Array.from(vehicleItems.values()),
    });
  }
  if (complianceItems.size > 0) {
    groups.push({
      category: "compliance",
      label: "LTO Registration & GSIS Insurance",
      items: Array.from(complianceItems.values()),
    });
  }
  if (driverItems.size > 0) {
    groups.push({
      category: "drivers",
      label: "Drivers",
      items: Array.from(driverItems.values()),
    });
  }
  if (userItems.size > 0) {
    groups.push({
      category: "users",
      label: "Users",
      items: Array.from(userItems.values()),
    });
  }
  if (officeItems.size > 0) {
    groups.push({
      category: "offices",
      label: "Capitol Offices",
      items: Array.from(officeItems.values()),
    });
  }

  const totalCount = groups.reduce((acc, g) => acc + g.items.length, 0);
  return { query, groups, totalCount };
}
