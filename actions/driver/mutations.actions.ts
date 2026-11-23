"use server";

import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { saveFile } from "@/lib/file-storage";
import {
  driverSchema,
  updateDutyStatusSchema,
  type DriverFormData,
  type UpdateDutyStatusData,
} from "@/schemas/driver.schema";
import type { DriverDutyStatus } from "@/types/driver.types";

export async function createDriverAction(input: FormData | DriverFormData): Promise<{
  success: boolean;
  error?: string;
  fieldError?: { field: keyof DriverFormData; message: string };
  driverId?: number;
  employeeId?: string;
}> {
  await connection();

  try {
    let licenseFrontImageId: number | null = null;
    let licenseBackImageId: number | null = null;
    let rawData: Record<string, unknown>;

    if (input instanceof FormData) {
      const frontImageFile = input.get("licenseFrontImage") as File | null;
      if (frontImageFile && frontImageFile.size > 0 && frontImageFile.name) {
        const buffer = Buffer.from(await frontImageFile.arrayBuffer());
        const record = await saveFile({
          buffer,
          originalFilename: frontImageFile.name,
          mimeType: frontImageFile.type || "image/jpeg",
          type: "images",
        });
        licenseFrontImageId = record.id;
      }

      const backImageFile = input.get("licenseBackImage") as File | null;
      if (backImageFile && backImageFile.size > 0 && backImageFile.name) {
        const buffer = Buffer.from(await backImageFile.arrayBuffer());
        const record = await saveFile({
          buffer,
          originalFilename: backImageFile.name,
          mimeType: backImageFile.type || "image/jpeg",
          type: "images",
        });
        licenseBackImageId = record.id;
      }

      const assignedVehicleVal = input.get("assignedVehicleId");
      rawData = {
        employeeId: String(input.get("employeeId") || "").trim(),
        fullName: String(input.get("fullName") || "").trim(),
        email: String(input.get("email") || "").trim().toLowerCase(),
        contactNumber: String(input.get("contactNumber") || "").trim(),
        capitolOffice: String(input.get("capitolOffice") || "Provincial General Services Office (PGSO)").trim(),
        position: String(input.get("position") || "Chauffeur / Driver").trim(),
        employmentType: String(input.get("employmentType") || "Regular / Plantilla").trim(),
        yearsOfService: String(input.get("yearsOfService") || "").trim(),
        assignedVehicleId: assignedVehicleVal ? Number(assignedVehicleVal) : null,
        medicalStatus: String(input.get("medicalStatus") || "Annual Physical Passed").trim(),
        licenseNo: String(input.get("licenseNo") || "").trim(),
        licenseType: String(input.get("licenseType") || "Codes 1, 2, 3").trim(),
        licenseExpiry: String(input.get("licenseExpiry") || "").trim(),
        dutyStatus: (input.get("dutyStatus") as "on_duty" | "standby" | "on_leave") || "standby",
        leavePurpose: String(input.get("leavePurpose") || "").trim() || undefined,
        leaveStartDate: String(input.get("leaveStartDate") || "").trim() || undefined,
        leaveReturnDate: String(input.get("leaveReturnDate") || "").trim() || undefined,
        licenseFrontImageId,
        licenseBackImageId,
      };
    } else {
      rawData = {
        ...input,
        employmentType: input.employmentType || "Regular / Plantilla",
        medicalStatus: input.medicalStatus || "Annual Physical Passed",
        dutyStatus: input.dutyStatus || "standby",
      };
    }

    const parseResult = driverSchema.safeParse(rawData);
    if (!parseResult.success) {
      const issue = parseResult.error.issues[0];
      return {
        success: false,
        error: issue?.message || "Validation failed for driver credentials",
        fieldError: issue?.path?.[0]
          ? { field: issue.path[0] as keyof DriverFormData, message: issue.message }
          : undefined,
      };
    }

    const val = parseResult.data;

    const officeCode =
      (val.capitolOffice.match(/\(([^)]+)\)/)?.[1] || val.capitolOffice.slice(0, 6))
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase() || "PGSO";

    let finalEmployeeId = (val.employeeId || "").trim().toUpperCase();
    if (!finalEmployeeId) {
      const existingDriversInOffice = await db.query.users.findMany({
        where: (u, { and, eq }) =>
          and(eq(u.role, "driver"), eq(u.capitolOffice, val.capitolOffice)),
        columns: { id: true },
      });
      let seq = existingDriversInOffice.length + 1;
      finalEmployeeId = `${officeCode}-DRV-${String(seq).padStart(4, "0")}`;

      while (
        await db.query.users.findFirst({
          where: (u, { eq }) => eq(u.employeeId, finalEmployeeId),
          columns: { id: true },
        })
      ) {
        seq += 1;
        finalEmployeeId = `${officeCode}-DRV-${String(seq).padStart(4, "0")}`;
      }
    } else {
      const existingEmp = await db.query.users.findFirst({
        where: (u, { eq }) => eq(u.employeeId, finalEmployeeId),
      });
      if (existingEmp) {
        return {
          success: false,
          error: `Employee ID "${finalEmployeeId}" is already registered.`,
        };
      }
    }

    const existingEmail = await db.query.users.findFirst({
      where: (u, { eq }) => eq(u.email, val.email),
    });
    if (existingEmail) {
      return {
        success: false,
        error: `Official email address "${val.email}" is already registered.`,
        fieldError: {
          field: "email",
          message: "An account with this official email already exists.",
        },
      };
    }

    const passwordHash = await bcrypt.hash("password123", 10);

    const matchedOffice = await db.query.offices.findFirst({
      where: (o, { eq }) => eq(o.officeName, val.capitolOffice),
      columns: { id: true },
    });

    const [insertResult] = await db.insert(schema.users).values({
      employeeId: finalEmployeeId,
      fullName: val.fullName,
      email: val.email,
      contactNumber: val.contactNumber,
      officeId: matchedOffice?.id ?? null,
      capitolOffice: val.capitolOffice,
      position: val.position,
      employmentType: val.employmentType,
      yearsOfService: val.yearsOfService || null,
      assignedVehicleId: val.assignedVehicleId || null,
      medicalStatus: val.medicalStatus,
      licenseNo: val.licenseNo,
      licenseType: val.licenseType,
      licenseExpiry: new Date(val.licenseExpiry),
      dutyStatus: val.dutyStatus,
      leavePurpose: val.dutyStatus === "on_leave" ? val.leavePurpose || null : null,
      leaveStartDate: val.dutyStatus === "on_leave" && val.leaveStartDate ? new Date(val.leaveStartDate) : null,
      leaveReturnDate: val.dutyStatus === "on_leave" && val.leaveReturnDate ? new Date(val.leaveReturnDate) : null,
      licenseFrontImageId: val.licenseFrontImageId || null,
      licenseBackImageId: val.licenseBackImageId || null,
      passwordHash,
      role: "driver",
      isDriver: true,
      isActive: val.dutyStatus !== "on_leave",
    });

    const newId = (insertResult as unknown as { insertId: number }).insertId;

    revalidatePath("/drivers");
    revalidatePath("/offices");
    revalidatePath("/users");
    revalidatePath("/dashboard");
    return { success: true, driverId: newId, employeeId: finalEmployeeId };
  } catch (error) {
    console.error("Failed to create driver:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Database error while registering driver.",
    };
  }
}

export async function updateDriverDutyStatusAction(
  data: UpdateDutyStatusData
): Promise<{ success: boolean; error?: string }> {
  await connection();

  const parseResult = updateDutyStatusSchema.safeParse(data);
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid duty status parameters",
    };
  }

  const { driverId, dutyStatus, leavePurpose, leaveStartDate, leaveReturnDate } =
    parseResult.data;

  try {
    await db
      .update(schema.users)
      .set({
        dutyStatus,
        isActive: dutyStatus !== "on_leave",
        leavePurpose: dutyStatus === "on_leave" ? leavePurpose || null : null,
        leaveStartDate: dutyStatus === "on_leave" && leaveStartDate ? new Date(leaveStartDate) : null,
        leaveReturnDate: dutyStatus === "on_leave" && leaveReturnDate ? new Date(leaveReturnDate) : null,
      })
      .where(eq(schema.users.id, driverId));

    const updatedUser = await db.query.users.findFirst({
      where: (u, { eq }) => eq(u.id, driverId),
      columns: { employeeId: true },
    });

    revalidatePath("/drivers");
    revalidatePath(`/drivers/${driverId}`);
    if (updatedUser?.employeeId) {
      revalidatePath(`/drivers/${encodeURIComponent(updatedUser.employeeId)}`);
    }
    return { success: true };
  } catch (error) {
    console.error("Failed to update driver duty status:", error);
    return {
      success: false,
      error: "Database error while updating driver duty status.",
    };
  }
}

const toggleDriverDutySchema = z.object({
  id: z.number().int().positive({ message: "Invalid driver ID" }),
  newActiveState: z.boolean(),
});

export async function toggleDriverDutyAction(
  id: number,
  newActiveState: boolean
): Promise<{ success: boolean; error?: string }> {
  await connection();

  const parseResult = toggleDriverDutySchema.safeParse({ id, newActiveState });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid driver duty parameters",
    };
  }

  try {
    const newStatus: DriverDutyStatus = newActiveState ? "on_duty" : "standby";
    await db
      .update(schema.users)
      .set({
        isActive: newActiveState,
        dutyStatus: newStatus,
        leavePurpose: null,
        leaveStartDate: null,
        leaveReturnDate: null,
      })
      .where(eq(schema.users.id, id));

    revalidatePath("/drivers");
    return { success: true };
  } catch (error) {
    console.error("Failed to toggle driver duty status:", error);
    return { success: false, error: "Could not update driver duty status." };
  }
}
