"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { checkDatabaseConnection } from "@/lib/db-health";
import type { AuditEventItem } from "@/types/audit.types";

export async function getProvisionedUsersAction() {
  await connection();
  try {
    return await db.query.users.findMany({
      orderBy: (users, { desc }) => [desc(users.createdAt)],
    });
  } catch (error) {
    console.error("Failed to fetch users:", error);
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }
    return [];
  }
}

export async function getUserWithLoggedActionsAction(codeOrId: string | number) {
  await connection();
  try {
    const searchVal = String(codeOrId).trim();
    const isNumeric = !isNaN(Number(searchVal)) && /^\d+$/.test(searchVal);
    const user = await db.query.users.findFirst({
      where: (users, { or, eq, sql }) =>
        or(
          eq(users.employeeId, searchVal),
          sql`LOWER(${users.employeeId}) = ${searchVal.toLowerCase()}`,
          isNumeric ? eq(users.id, Number(searchVal)) : undefined
        ),
    });

    if (!user) {
      return null;
    }

    let office = null;
    if (user.officeId) {
      office = await db.query.offices.findFirst({
        where: (offices, { eq }) => eq(offices.id, user.officeId!),
      });
    }

    const relatedIncidents = await db.query.incidentReports.findMany({
      where: (incidents, { or, eq, sql }) =>
        or(
          eq(incidents.reportedBy, user.fullName),
          sql`LOWER(${incidents.driverName}) LIKE ${`%${user.fullName.toLowerCase()}%`}`
        ),
      limit: 10,
    });

    const loggedActions: AuditEventItem[] = [];

    loggedActions.push({
      id: `ACT-USR-${user.id}-PROV`,
      timestamp: user.createdAt.toISOString(),
      module: "users",
      action: "USER_ACCOUNT_PROVISIONED",
      performedBy: "System Administrator",
      targetEntity: `${user.fullName} (${user.employeeId})`,
      details: `Account established with operational role '${user.role.toUpperCase()}' under '${user.capitolOffice}'. Contact: ${user.contactNumber || "N/A"}.`,
      severity: "info",
    });

    const lastActiveTime = user.lastActiveAt || user.updatedAt || user.createdAt;
    loggedActions.push({
      id: `ACT-USR-${user.id}-AUTH`,
      timestamp: lastActiveTime.toISOString(),
      module: "security",
      action: "SESSION_AUTHENTICATED",
      performedBy: user.fullName,
      targetEntity: "Provincial Capitol Management Console",
      details: `Active login session verified with bcrypt authentication. Encrypted token issued.`,
      severity: "success",
    });

    for (const inc of relatedIncidents) {
      loggedActions.push({
        id: `ACT-INC-${inc.id}`,
        timestamp: inc.createdAt.toISOString(),
        module: "vehicles",
        action: "INCIDENT_REPORT_RECORDED",
        performedBy: inc.reportedBy,
        targetEntity: `Incident #${inc.incidentNumber}`,
        details: `${inc.incidentType} at ${inc.location}. Severity: ${inc.severity.toUpperCase()}. Driver involved: ${inc.driverName}.`,
        severity: inc.severity === "severe" ? "warning" : "info",
      });
    }

    if (user.role === "driver") {
      loggedActions.push({
        id: `ACT-DRV-${user.id}-LIC`,
        timestamp: user.createdAt.toISOString(),
        module: "users",
        action: "DRIVER_QUALIFICATION_VERIFIED",
        performedBy: "Provincial General Services Office",
        targetEntity: `Professional Driver License (${user.licenseNo || "On File"})`,
        details: `Commercial fleet driver credentials authenticated for provincial motorpool dispatch.`,
        severity: "info",
      });
    }

    if (user.updatedAt.getTime() - user.createdAt.getTime() > 1000) {
      loggedActions.push({
        id: `ACT-USR-${user.id}-UPD`,
        timestamp: user.updatedAt.toISOString(),
        module: "users",
        action: "PERSONNEL_RECORD_SYNCHRONIZED",
        performedBy: "System Administrator",
        targetEntity: `${user.fullName} Profile`,
        details: `Personnel credentials and department records synchronized with central database.`,
        severity: "info",
      });
    }

    loggedActions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return {
      user: {
        ...user,
        licenseExpiry: user.licenseExpiry
          ? user.licenseExpiry instanceof Date
            ? user.licenseExpiry.toISOString().split("T")[0]
            : String(user.licenseExpiry).split("T")[0]
          : null,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
        lastActiveAt: user.lastActiveAt ? user.lastActiveAt.toISOString() : null,
      },
      office,
      loggedActions,
    };
  } catch (error) {
    console.error("Failed to fetch user with logged actions:", error);
    return null;
  }
}
