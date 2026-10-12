"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { checkDatabaseConnection } from "@/lib/db-health";
import * as schema from "@/db/schema";
import { officeSchema, type OfficeFormData } from "@/schemas/office.schema";

export interface OfficeEmployee {
  id: number;
  fullName: string;
  employeeId: string;
  email: string;
  role: string;
  position: string | null;
  contactNumber: string | null;
  isActive: boolean;
}

export interface OfficeWithEmployees {
  id: number;
  officeName: string;
  shortCode: string | null;
  contactPerson: string | null;
  contactNumber: string | null;
  description: string | null;
  createdAt: Date;
  employeeCount: number;
  users: OfficeEmployee[];
}

export interface OfficeActionResult {
  success: boolean;
  error?: string;
  fieldError?: {
    field: keyof OfficeFormData;
    message: string;
  };
  office?: schema.Office;
}

export async function getOfficesAction(): Promise<OfficeWithEmployees[]> {
  await connection();
  try {
    const officesList = await db.query.offices.findMany({
      orderBy: (offices, { asc }) => [asc(offices.officeName)],
    });

    const allUsers = await db.query.users.findMany({
      columns: {
        id: true,
        fullName: true,
        employeeId: true,
        email: true,
        role: true,
        position: true,
        contactNumber: true,
        isActive: true,
        officeId: true,
      },
    });

    const usersByOfficeId = new Map<number, OfficeEmployee[]>();
    for (const u of allUsers) {
      if (u.officeId) {
        const list = usersByOfficeId.get(u.officeId) || [];
        list.push({
          id: u.id,
          fullName: u.fullName,
          employeeId: u.employeeId,
          email: u.email,
          role: u.role,
          position: u.position,
          contactNumber: u.contactNumber,
          isActive: u.isActive,
        });
        usersByOfficeId.set(u.officeId, list);
      }
    }

    return officesList.map((office) => {
      const officeUsers = usersByOfficeId.get(office.id) || [];
      return {
        ...office,
        employeeCount: officeUsers.length,
        users: officeUsers,
      };
    });
  } catch (error) {
    console.error("Failed to fetch offices:", error);
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }
    return [];
  }
}

export async function getOfficeDetailsAction(
  officeId: number
): Promise<OfficeWithEmployees | null> {
  await connection();
  try {
    const office = await db.query.offices.findFirst({
      where: (offices, { eq }) => eq(offices.id, officeId),
    });

    if (!office) return null;

    const officeUsers = await db.query.users.findMany({
      where: (users, { eq }) => eq(users.officeId, officeId),
      columns: {
        id: true,
        fullName: true,
        employeeId: true,
        email: true,
        role: true,
        position: true,
        contactNumber: true,
        isActive: true,
      },
    });

    return {
      ...office,
      employeeCount: officeUsers.length,
      users: officeUsers,
    };
  } catch (error) {
    console.error(`Failed to fetch office ${officeId}:`, error);
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }
    return null;
  }
}

export async function createOfficeAction(
  data: OfficeFormData
): Promise<OfficeActionResult> {
  const parseResult = officeSchema.safeParse(data);
  if (!parseResult.success) {
    const issue = parseResult.error.issues[0];
    return {
      success: false,
      error: issue.message,
      fieldError: {
        field: (issue.path[0] as keyof OfficeFormData) || "officeName",
        message: issue.message,
      },
    };
  }

  const { officeName, shortCode, contactPerson, contactNumber, description } =
    parseResult.data;

  try {
    const existingOffice = await db.query.offices.findFirst({
      where: (offices, { eq }) => eq(offices.officeName, officeName.trim()),
    });

    if (existingOffice) {
      return {
        success: false,
        error: `Requester office "${officeName.trim()}" already exists in the system.`,
        fieldError: {
          field: "officeName",
          message: "A requester office with this name is already registered.",
        },
      };
    }

    const [insertResult] = await db.insert(schema.offices).values({
      officeName: officeName.trim(),
      shortCode: shortCode?.trim() || null,
      contactPerson: contactPerson?.trim() || null,
      contactNumber: contactNumber?.trim() || null,
      description: description?.trim() || null,
    });

    const newId = (insertResult as unknown as { insertId: number }).insertId;
    const newOffice = await db.query.offices.findFirst({
      where: (offices, { eq }) => eq(offices.id, newId),
    });

    revalidatePath("/offices");
    revalidatePath("/users");
    revalidatePath("/dashboard");

    return {
      success: true,
      office: newOffice,
    };
  } catch (error) {
    console.error("Failed to create office:", error);
    return {
      success: false,
      error: "Database error while registering requester office. Please try again.",
    };
  }
}

export async function deleteOfficeAction(
  officeId: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const userCount = await db.query.users.findMany({
      where: (users, { eq }) => eq(users.officeId, officeId),
    });

    if (userCount.length > 0) {
      return {
        success: false,
        error: `Cannot delete requester office with ${userCount.length} active registered requester(s). Please reassign them first.`,
      };
    }

    await db.delete(schema.offices).where(eq(schema.offices.id, officeId));

    revalidatePath("/offices");
    revalidatePath("/users");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (error) {
    console.error("Failed to delete office:", error);
    return {
      success: false,
      error: "Database error while deleting requester office.",
    };
  }
}
