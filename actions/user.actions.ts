"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { checkDatabaseConnection } from "@/lib/db-health";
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

  const { employeeId, fullName, email, contactNumber, capitolOffice, roleId } =
    parseResult.data;

  try {
    const existingEmployee = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.employeeId, employeeId.trim()),
    });

    if (existingEmployee) {
      return {
        success: false,
        error: `Employee ID "${employeeId}" is already registered in the system.`,
        fieldError: {
          field: "employeeId",
          message: "An account with this Employee ID already exists.",
        },
      };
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

    const validRole = (
      ["admin", "ro", "ttp", "irp", "driver"].includes(roleId) ? roleId : "ro"
    ) as "admin" | "ro" | "ttp" | "irp" | "driver";

    const isPgso =
      capitolOffice.includes("PGSO") ||
      capitolOffice.toLowerCase().includes("general services");

    if (isPgso && validRole === "ro") {
      return {
        success: false,
        error: "PGSO personnel cannot be assigned the Requesting Office (RO) role. Please select an internal operational role (TTP, IRP, Driver, or Admin).",
        fieldError: {
          field: "roleId",
          message: "Requesting Office role is not applicable for PGSO personnel.",
        },
      };
    }

    if (!isPgso && validRole !== "ro") {
      return {
        success: false,
        error: "Personnel under provincial departments outside PGSO must be assigned the Requesting Office (RO) role.",
        fieldError: {
          field: "roleId",
          message: "Requesting departments only support the Requesting Office (RO) role.",
        },
      };
    }

    let officeId: number | null = null;
    // Only Requesting Office (RO) personnel belong to Requester Offices
    if (validRole === "ro") {
      const office = await db.query.offices.findFirst({
        where: (offices, { eq }) => eq(offices.officeName, capitolOffice.trim()),
      });

      if (office) {
        officeId = office.id;
      } else {
        const acronym = capitolOffice.match(/\(([^)]+)\)/)?.[1] || "RO";
        const [newOffice] = await db.insert(schema.offices).values({
          officeName: capitolOffice.trim(),
          shortCode: acronym,
          contactPerson: "Department Head",
          contactNumber: "054-721-0000",
          description: `Provincial Requesting Department: ${capitolOffice.trim()}`,
        });
        officeId = (newOffice as unknown as { insertId: number }).insertId || null;
      }
    }

    const defaultPasswordHash = await bcrypt.hash("password123", 10);

    const [insertResult] = await db.insert(schema.users).values({
      employeeId: employeeId.trim(),
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: defaultPasswordHash,
      contactNumber: contactNumber.trim(),
      officeId,
      capitolOffice: capitolOffice.trim(),
      role: validRole,
      isActive: true,
    });

    revalidatePath("/users");
    revalidatePath("/offices");
    revalidatePath("/dashboard");

    return {
      success: true,
      user: {
        id: (insertResult as unknown as { insertId: number }).insertId || 0,
        employeeId,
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
