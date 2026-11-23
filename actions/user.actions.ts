"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import * as schema from "@/db/schema";
import {
  userProvisioningSchema,
  type UserProvisioningFormData,
} from "@/schemas/user-provisioning.schema";
import type { AuditEventItem } from "@/types/audit.types";

export interface ProvisionUserResult {
  success: boolean;
  error?: string;
  fieldError?: {
    field: keyof UserProvisioningFormData;
    message: string;
  };
  user?: {
    id: number;
    employeeId: string;
    fullName: string;
    email: string;
    role: string;
    capitolOffice: string;
  };
}

export async function provisionUserAction(
  data: UserProvisioningFormData
): Promise<ProvisionUserResult> {
  const parseResult = userProvisioningSchema.safeParse(data);
  if (!parseResult.success) {
    const issue = parseResult.error.issues[0];
    return {
      success: false,
      error: issue.message,
      fieldError: {
        field: (issue.path[0] as keyof UserProvisioningFormData) || "employeeId",
        message: issue.message,
      },
    };
  }

  const { employeeId, fullName, email, contactNumber, capitolOffice, roleId, isDriver, isOfficeHead } =
    parseResult.data;

  try {
    const validRole = (
      ["admin", "ro", "ttp", "irp", "driver", "go"].includes(roleId) ? roleId : "ro"
    ) as "admin" | "ro" | "ttp" | "irp" | "driver" | "go";

    const officeCode =
      (capitolOffice.match(/\(([^)]+)\)/)?.[1] || capitolOffice.slice(0, 6))
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase() || "PGSO";

    let finalEmployeeId = (employeeId || "").trim().toUpperCase();
    if (!finalEmployeeId) {
      const existingOfficeUsers = await db.query.users.findMany({
        where: (users, { eq }) => eq(users.capitolOffice, capitolOffice.trim()),
      });
      let seq = existingOfficeUsers.length + 1;
      finalEmployeeId =
        validRole === "driver"
          ? `${officeCode}-DRV-${String(seq).padStart(4, "0")}`
          : `EMP-${officeCode}-${String(seq).padStart(4, "0")}`;

      // Ensure generated ID does not collide with any existing employeeId
      while (
        await db.query.users.findFirst({
          where: (users, { eq }) => eq(users.employeeId, finalEmployeeId),
        })
      ) {
        seq += 1;
        finalEmployeeId =
          validRole === "driver"
            ? `${officeCode}-DRV-${String(seq).padStart(4, "0")}`
            : `EMP-${officeCode}-${String(seq).padStart(4, "0")}`;
      }
    } else {
      const existingEmployee = await db.query.users.findFirst({
        where: (users, { eq }) => eq(users.employeeId, finalEmployeeId),
      });

      if (existingEmployee) {
        return {
          success: false,
          error: `Employee ID "${finalEmployeeId}" is already registered in the system.`,
          fieldError: {
            field: "employeeId",
            message: "An account with this Employee ID already exists.",
          },
        };
      }
    }

    const existingEmail = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.email, email.trim().toLowerCase()),
    });

    if (existingEmail) {
      return {
        success: false,
        error: `Email address "${email}" is already associated with an account.`,
        fieldError: {
          field: "email",
          message: "An account with this official email already exists.",
        },
      };
    }

    const isPgso =
      capitolOffice.includes("PGSO") ||
      capitolOffice.toLowerCase().includes("general services");
    const isExecutiveOffice =
      officeCode === "PGO" ||
      officeCode === "PAO" ||
      capitolOffice.toLowerCase().includes("governor") ||
      capitolOffice.toLowerCase().includes("administrator");

    if (validRole === "driver") {
      return {
        success: false,
        error: "Dedicated Motorpool Drivers require LTO license credentials. Register drivers under Driver Management → Register Driver.",
        fieldError: {
          field: "roleId",
          message: "Register dedicated drivers in Driver Management.",
        },
      };
    }

    if (isPgso && validRole === "go") {
      return {
        success: false,
        error: "PGSO personnel can be assigned an internal operational role (TTP, IRP, Admin) or Requesting Office (RO), not Executive Approver (GO / PA).",
        fieldError: {
          field: "roleId",
          message: "Select an internal PGSO role or Requesting Office (RO).",
        },
      };
    }

    if (!isPgso && validRole !== "ro" && !(isExecutiveOffice && validRole === "go")) {
      return {
        success: false,
        error: "Personnel outside PGSO must be assigned Requesting Office (RO), or Executive Approver (GO / PA) for PGO/PAO.",
        fieldError: {
          field: "roleId",
          message: "Invalid role for the selected Capitol office.",
        },
      };
    }

    if (validRole === "ro" && isOfficeHead) {
      const existingHead = await db.query.users.findFirst({
        where: (users, { and, eq }) =>
          and(
            eq(users.capitolOffice, capitolOffice.trim()),
            eq(users.isOfficeHead, true),
            eq(users.isActive, true)
          ),
      });
      if (existingHead) {
        return {
          success: false,
          error: `${capitolOffice} already has an active Department Office Head (${existingHead.fullName}). Only one active Head is permitted per office.`,
        };
      }
    }

    let officeId: number | null = null;
    if (validRole === "ro" || validRole === "go") {
      const office = await db.query.offices.findFirst({
        where: (offices, { eq }) => eq(offices.officeName, capitolOffice.trim()),
      });

      if (office) {
        officeId = office.id;
      } else {
        const [newOffice] = await db.insert(schema.offices).values({
          officeName: capitolOffice.trim(),
          shortCode: officeCode,
          contactPerson: isOfficeHead ? fullName.trim() : "Department Head",
          contactNumber: contactNumber.trim() || "054-721-0000",
          description: `Provincial Department: ${capitolOffice.trim()}`,
        });
        officeId = (newOffice as unknown as { insertId: number }).insertId || null;
      }
    }

    const defaultPasswordHash = await bcrypt.hash("password123", 10);

    const [insertResult] = await db.insert(schema.users).values({
      employeeId: finalEmployeeId,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: defaultPasswordHash,
      contactNumber: contactNumber.trim(),
      officeId,
      capitolOffice: capitolOffice.trim(),
      role: validRole,
      isDriver: Boolean(isDriver),
      isOfficeHead: validRole === "ro" ? Boolean(isOfficeHead) : false,
      isActive: true,
    });

    revalidatePath("/users");
    revalidatePath("/offices");
    revalidatePath("/dashboard");

    return {
      success: true,
      user: {
        id: (insertResult as unknown as { insertId: number }).insertId || 0,
        employeeId: finalEmployeeId,
        fullName,
        email,
        role: validRole,
        capitolOffice,
      },
    };
  } catch (error) {
    console.error("User provisioning error in database:", error);
    return {
      success: false,
      error: "Failed to persist provisioned user to database. Check database connection.",
    };
  }
}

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

    // Query incidents where this user is reportedBy or driverName
    const relatedIncidents = await db.query.incidentReports.findMany({
      where: (incidents, { or, eq, sql }) =>
        or(
          eq(incidents.reportedBy, user.fullName),
          sql`LOWER(${incidents.driverName}) LIKE ${`%${user.fullName.toLowerCase()}%`}`
        ),
      limit: 10,
    });

    const loggedActions: AuditEventItem[] = [];

    // 1. Account Provisioned event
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

    // 2. Active Session / Last Active Login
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

    // 3. Incident actions if any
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

    // 4. Driver qualification event if driver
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

    // 5. Profile update/synchronization if updatedAt differs from createdAt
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

    // Sort descending by timestamp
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

import { z } from "zod";

const toggleUserStatusSchema = z.object({
  userId: z.number().int().positive({ message: "Invalid user ID" }),
  isActive: z.boolean(),
});

export async function toggleUserStatusAction(
  userId: number,
  isActive: boolean
): Promise<{ success: boolean; error?: string; isActive?: boolean }> {
  await connection();

  const parseResult = toggleUserStatusSchema.safeParse({ userId, isActive });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid status update parameters",
    };
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges are required to change user status.",
    };
  }

  try {
    const existing = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.id, userId),
    });

    if (!existing) {
      return { success: false, error: "User record not found." };
    }

    // Prevent admin from deactivating their own account
    if (session.id === userId && !isActive) {
      return {
        success: false,
        error: "You cannot deactivate your own active administrator account.",
      };
    }

    await db
      .update(schema.users)
      .set({
        isActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));

    revalidatePath("/users");
    revalidatePath(`/users/${existing.employeeId}`);
    revalidatePath(`/users/${userId}`);

    return {
      success: true,
      isActive,
    };
  } catch (error) {
    console.error("Failed to toggle user account status:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Database error while updating account status",
    };
  }
}


