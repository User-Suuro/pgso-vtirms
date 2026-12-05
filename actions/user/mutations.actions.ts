"use server";

import { connection } from "next/server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { getSession } from "@/lib/auth";
import { logUserActivity } from "@/lib/user-activity";
import * as schema from "@/db/schema";
import {
  userProvisioningSchema,
  type UserProvisioningFormData,
} from "@/schemas/user-provisioning.schema";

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
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges are required to provision user accounts.",
    };
  }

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

    if (validRole === "ro") {
      const existingHead = await db.query.users.findFirst({
        where: (users, { and, eq }) =>
          and(
            eq(users.capitolOffice, capitolOffice.trim()),
            eq(users.isOfficeHead, true),
            eq(users.isActive, true)
          ),
      });

      if (isOfficeHead && existingHead) {
        return {
          success: false,
          error: `${capitolOffice} already has an active Department Office Head (${existingHead.fullName}). Only one active Head is permitted per office.`,
        };
      }

      if (!isOfficeHead && !existingHead) {
        return {
          success: false,
          error: `${capitolOffice} does not have an active Department Office Head yet. Create the Office Head account first before adding regular Requesting Office (RO) staff.`,
          fieldError: {
            field: "roleId",
            message: "Create the Department Office Head account first before adding regular RO staff.",
          },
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

    await logUserActivity({
      userId,
      module: "security",
      action: isActive ? "ACCOUNT_REACTIVATED" : "ACCOUNT_DEACTIVATED",
      performedBy: `${session.fullName} (${session.employeeId})`,
      targetEntity: `${existing.fullName} (${existing.employeeId})`,
      details: isActive
        ? `Administrator reactivated account access for ${existing.fullName}.`
        : `Administrator deactivated account access and terminated active sessions for ${existing.fullName}.`,
      severity: isActive ? "success" : "warning",
    });

    revalidatePath("/", "layout");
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
