"use server";

import { connection } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import type { AuditEventItem } from "@/types/audit.types";

export async function getAuditReportsAction(): Promise<AuditEventItem[]> {
  await connection();

  try {
    const [
      allUsers,
      allOffices,
      allVehicles,
      allRegistrations,
      userLogs,
      vehicleLogs,
      tripLogs,
      allRequests,
    ] = await Promise.all([
      db.query.users.findMany({
        limit: 20,
        orderBy: (users, { desc: d }) => [d(users.createdAt)],
      }),
      db.query.offices.findMany({
        limit: 20,
        orderBy: (offices, { desc: d }) => [d(offices.createdAt)],
      }),
      db.query.vehicles.findMany({
        limit: 30,
        orderBy: (vehicles, { desc: d }) => [d(vehicles.createdAt)],
      }),
      db.query.registrations.findMany({
        limit: 20,
        orderBy: (registrations, { desc: d }) => [d(registrations.createdAt)],
      }),
      db
        .select()
        .from(schema.userActivityLogs)
        .orderBy(desc(schema.userActivityLogs.createdAt))
        .limit(40),
      db
        .select()
        .from(schema.vehicleActivityLogs)
        .orderBy(desc(schema.vehicleActivityLogs.createdAt))
        .limit(40),
      db
        .select()
        .from(schema.tripRequestActivityLogs)
        .orderBy(desc(schema.tripRequestActivityLogs.createdAt))
        .limit(40),
      db
        .select({
          id: schema.tripRequests.id,
          requestNumber: schema.tripRequests.requestNumber,
          requestingOffice: schema.tripRequests.requestingOffice,
          destination: schema.tripRequests.destination,
        })
        .from(schema.tripRequests),
    ]);

    const vehicleById = new Map(allVehicles.map((v) => [v.id, v]));
    const requestById = new Map(allRequests.map((r) => [r.id, r]));
    const events: AuditEventItem[] = [];

    for (const log of userLogs) {
      events.push({
        id: `AUD-ULOG-${log.id}`,
        timestamp: log.createdAt.toISOString(),
        module: log.module,
        action: log.action,
        performedBy: log.performedBy,
        targetEntity: log.targetEntity,
        details: log.details,
        severity: log.severity,
      });
    }

    for (const vlog of vehicleLogs) {
      const veh = vehicleById.get(vlog.vehicleId);
      const vehLabel = veh
        ? `${veh.plateNo} — ${veh.brand} ${veh.model}`
        : `Vehicle #${vlog.vehicleId}`;
      events.push({
        id: `AUD-VLOG-${vlog.id}`,
        timestamp: vlog.createdAt.toISOString(),
        module: vlog.actionType === "renewal_logged" ? "registration" : "vehicles",
        action: `VEHICLE_${vlog.actionType.toUpperCase()}`,
        performedBy: `${vlog.actorName} (${vlog.actorRole})`,
        targetEntity: vehLabel,
        details: vlog.summary,
        severity: vlog.actionType === "renewal_logged" ? "success" : "info",
      });
    }

    for (const tlog of tripLogs) {
      const req = requestById.get(tlog.tripRequestId);
      const reqLabel = req
        ? `${req.requestNumber} (${req.destination})`
        : `Trip Request #${tlog.tripRequestId}`;
      events.push({
        id: `AUD-TLOG-${tlog.id}`,
        timestamp: tlog.createdAt.toISOString(),
        module: "vehicles",
        action: `TRIP_${tlog.actionType.toUpperCase()}`,
        performedBy: `${tlog.actorName} (${tlog.actorRole})`,
        targetEntity: reqLabel,
        details: tlog.summary,
        severity:
          tlog.actionType === "returned" || tlog.actionType === "cancelled"
            ? "warning"
            : tlog.actionType === "liquidated" || tlog.actionType === "dispatched"
              ? "success"
              : "info",
      });
    }

    // Map user creations to audit events
    for (const u of allUsers) {
      events.push({
        id: `AUD-USR-${u.id}`,
        timestamp: u.createdAt.toISOString(),
        module: "users",
        action: "USER_ACCOUNT_PROVISIONED",
        performedBy: "System Administrator",
        targetEntity: `${u.fullName} (${u.employeeId})`,
        details: `Assigned role '${u.role.toUpperCase()}' under '${u.capitolOffice}'. Contact: ${u.contactNumber || "N/A"}`,
        severity: "info",
      });
    }

    // Map office creations to audit events
    for (const o of allOffices) {
      events.push({
        id: `AUD-OFC-${o.id}`,
        timestamp: o.createdAt.toISOString(),
        module: "offices",
        action: "REQUESTER_OFFICE_REGISTERED",
        performedBy: "System Administrator",
        targetEntity: o.officeName,
        details: `Short code [${o.shortCode || "N/A"}], Head: ${o.contactPerson || "N/A"}, Phone: ${o.contactNumber || "N/A"}`,
        severity: "success",
      });
    }

    // Map vehicle creations to audit events
    for (const v of allVehicles) {
      events.push({
        id: `AUD-VEH-${v.id}`,
        timestamp: v.createdAt.toISOString(),
        module: "vehicles",
        action: "FLEET_UNIT_COMMISSIONED",
        performedBy: "Administrator",
        targetEntity: `${v.plateNo} — ${v.brand} ${v.model}`,
        details: `VIN/Chassis: ${v.chassisNo}, Engine: ${v.engineNo}, Assigned Office: ${v.assignedOffice}, Ownership: ${v.ownershipType}`,
        severity: "success",
      });
    }

    // Map registration records to audit events
    for (const r of allRegistrations) {
      const veh = vehicleById.get(r.vehicleId);
      events.push({
        id: `AUD-REG-${r.id}`,
        timestamp: r.createdAt.toISOString(),
        module: "registration",
        action: "LTO_COMPLIANCE_RECORDED",
        performedBy: "Insurance & Registration Personnel",
        targetEntity: veh ? `${veh.plateNo} LTO Registration` : `Vehicle #${r.vehicleId} LTO Registration`,
        details: `OR# ${r.registrationOrNo || "Pending"}, CR# ${r.crNo || "Pending"}, Emission# ${r.emissionOrNo || "Pending"}, DV# ${r.disbursementVoucherNo || "Pending"}, Expiry: ${r.expiryDate ? String(r.expiryDate).split("T")[0] : "N/A"}`,
        severity: r.documentStatus === "complete" ? "success" : "warning",
      });
    }

    // Sort descending by timestamp
    return events.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  } catch (error) {
    console.error("Failed to compile audit logs:", error);
    return [];
  }
}
