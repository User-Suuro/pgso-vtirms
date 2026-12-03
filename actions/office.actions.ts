"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { getSession } from "@/lib/auth";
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
  createdAt?: Date;
}

export interface OfficeWithEmployees {
  id: number;
  officeName: string;
  shortCode: string | null;
  contactPerson: string | null;
  contactNumber: string | null;
  description: string | null;
  logoId?: number | null;
  logoUrl?: string | null;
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
        createdAt: true,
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
          createdAt: u.createdAt,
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

import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";

export async function createOfficeAction(
  input: OfficeFormData | FormData
): Promise<OfficeActionResult> {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges are required to register offices.",
    };
  }

  let rawData: OfficeFormData;
  let logoFile: File | null = null;

  if (input instanceof FormData) {
    rawData = {
      officeName: String(input.get("officeName") || ""),
      shortCode: String(input.get("shortCode") || ""),
      contactPerson: String(input.get("contactPerson") || ""),
      contactNumber: String(input.get("contactNumber") || ""),
      description: String(input.get("description") || ""),
    };
    const file = input.get("logo");
    if (file && file instanceof File && file.name && file.size > 0) {
      logoFile = file;
    }
  } else {
    rawData = input;
  }

  const parseResult = officeSchema.safeParse(rawData);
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

  const normalizedShortCode = shortCode.trim().toUpperCase();
  const escapedCode = normalizedShortCode.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Prevent duplicating the acronym inside the office name (e.g. "Provincial Health Office (PHO)" when shortCode is "PHO")
  const cleanedOfficeName = officeName
    .trim()
    .replace(new RegExp(`\\s*\\(\\s*${escapedCode}\\s*\\)\\s*$`, "i"), "")
    .trim();

  try {
    const allExistingOffices = await db.query.offices.findMany({
      columns: { id: true, officeName: true, shortCode: true },
    });

    const duplicateByName = allExistingOffices.find(
      (o) => o.officeName.trim().toLowerCase() === cleanedOfficeName.toLowerCase()
    );
    if (duplicateByName) {
      return {
        success: false,
        error: `Requester office "${cleanedOfficeName}" already exists in the system.`,
        fieldError: {
          field: "officeName",
          message: "A requester office with this name is already registered.",
        },
      };
    }

    const duplicateByCode = allExistingOffices.find(
      (o) => (o.shortCode || "").trim().toUpperCase() === normalizedShortCode
    );
    if (duplicateByCode) {
      return {
        success: false,
        error: `Short code "${normalizedShortCode}" is already assigned to ${duplicateByCode.officeName}.`,
        fieldError: {
          field: "shortCode",
          message: `Short code "${normalizedShortCode}" is already in use.`,
        },
      };
    }

    let logoId: number | null = null;
    let logoUrl: string | null = null;

    if (logoFile) {
      if (!logoFile.type.startsWith("image/")) {
        return {
          success: false,
          error: "Uploaded logo must be a valid image file (PNG, JPG, SVG, WebP).",
        };
      }

      try {
        const buffer = Buffer.from(await logoFile.arrayBuffer());
        const storedFile = await saveFile({
          buffer,
          originalFilename: logoFile.name,
          mimeType: logoFile.type,
          type: "images",
        });
        logoId = storedFile.id;
        logoUrl = getEncryptedFileUrl(storedFile.id, { scope: "public" });
      } catch (fileErr) {
        const errMsg =
          fileErr instanceof Error
            ? fileErr.message
            : "Failed to store uploaded office logo.";
        return {
          success: false,
          error: errMsg,
        };
      }
    }

    const [insertResult] = await db.insert(schema.offices).values({
      officeName: cleanedOfficeName,
      shortCode: normalizedShortCode || null,
      contactPerson: contactPerson?.trim() || null,
      contactNumber: contactNumber?.trim() || null,
      description: description?.trim() || null,
      logoId,
      logoUrl,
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

const deleteOfficeSchema = z.object({
  officeId: z.number().int().positive({ message: "Invalid requester office ID." }),
});

export async function deleteOfficeAction(
  officeId: number
): Promise<{ success: boolean; error?: string }> {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges are required to delete offices.",
    };
  }

  const parseResult = deleteOfficeSchema.safeParse({ officeId });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid office identifier.",
    };
  }

  try {
    const [userCount, vehicleCount, requestCount] = await Promise.all([
      db.query.users.findMany({
        where: (users, { eq }) => eq(users.officeId, officeId),
        columns: { id: true },
      }),
      db.query.vehicles.findMany({
        where: (vehicles, { eq }) => eq(vehicles.officeId, officeId),
        columns: { id: true },
      }),
      db.query.tripRequests.findMany({
        where: (reqs, { eq }) => eq(reqs.officeId, officeId),
        columns: { id: true },
      }),
    ]);

    if (userCount.length > 0) {
      return {
        success: false,
        error: `Cannot delete requester office with ${userCount.length} active registered user(s). Please reassign them first.`,
      };
    }
    if (vehicleCount.length > 0) {
      return {
        success: false,
        error: `Cannot delete requester office with ${vehicleCount.length} assigned vehicle(s). Please reassign them first.`,
      };
    }
    if (requestCount.length > 0) {
      return {
        success: false,
        error: `Cannot delete requester office with ${requestCount.length} linked trip request(s) in audit history.`,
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
