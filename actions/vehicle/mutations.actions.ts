"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkDatabaseConnection } from "@/lib/db-health";
import { vehicleSchema, type VehicleFormData } from "@/schemas/vehicle.schema";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";
import type { VehicleStatus } from "@/types/vehicle.types";
import type { CreateVehicleResult } from "./vehicle.helpers";

const updateVehicleStatusInputSchema = z.object({
  vehicleId: z.number().int().positive({ message: "Invalid vehicle ID" }),
  status: z.enum([
    "compliant_active",
    "expiring_soon",
    "under_repair",
    "exempt_active",
    "inactive",
  ]),
});

export async function updateVehicleStatusAction(
  vehicleId: number,
  status: VehicleStatus
): Promise<{ success: boolean; message?: string; error?: string }> {
  const parseResult = updateVehicleStatusInputSchema.safeParse({ vehicleId, status });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid vehicle status parameters",
    };
  }

  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }

    await db
      .update(schema.vehicles)
      .set({ status })
      .where(eq(schema.vehicles.id, vehicleId));

    revalidatePath("/vehicles");

    return {
      success: true,
      message: "Vehicle status updated successfully.",
    };
  } catch (err: unknown) {
    if (
      err &&
      typeof err === "object" &&
      "digest" in err &&
      typeof (err as { digest: string }).digest === "string" &&
      (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw err;
    }
    return {
      success: false,
      error: "Failed to update vehicle status.",
    };
  }
}

export async function createVehicleAction(
  formData: FormData
): Promise<CreateVehicleResult> {
  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }

    const rawData = {
      plateNo: String(formData.get("plateNo") || "").trim().toUpperCase(),
      chassisNo: String(formData.get("chassisNo") || "").trim().toUpperCase(),
      engineNo: String(formData.get("engineNo") || "").trim().toUpperCase(),
      brand: String(formData.get("brand") || "").trim(),
      model: String(formData.get("model") || "").trim(),
      yearModel: String(formData.get("yearModel") || "").trim(),
      vehicleType: String(formData.get("vehicleType") || "").trim(),
      fuelType: String(formData.get("fuelType") || "Diesel").trim(),
      color: String(formData.get("color") || "").trim(),
      assignedOffice: String(formData.get("assignedOffice") || "").trim(),
      officeId: formData.get("officeId")
        ? Number(formData.get("officeId"))
        : null,
      ownershipType: String(formData.get("ownershipType") || "pgcn_owned").trim(),
      odometerKm: Number(formData.get("odometerKm") || 0),
      fuelBalanceLiters: String(formData.get("fuelBalanceLiters") || "0.0").trim(),
      dateAcquired: String(formData.get("dateAcquired") || "").trim(),
    };

    const parseResult = vehicleSchema.safeParse(rawData);
    if (!parseResult.success) {
      const issue = parseResult.error.issues[0];
      return {
        success: false,
        error: issue.message,
        fieldError: {
          field: (issue.path[0] as keyof VehicleFormData) || "plateNo",
          message: issue.message,
        },
      };
    }

    const validated = parseResult.data;

    // Check duplicate plate
    const existingPlate = await db.query.vehicles.findFirst({
      where: (vehicles, { eq }) => eq(vehicles.plateNo, validated.plateNo),
    });
    if (existingPlate) {
      return {
        success: false,
        error: `A vehicle with plate number "${validated.plateNo}" is already registered.`,
        fieldError: {
          field: "plateNo",
          message: "A vehicle with this plate number already exists.",
        },
      };
    }

    // Check duplicate chassis
    const existingChassis = await db.query.vehicles.findFirst({
      where: (vehicles, { eq }) => eq(vehicles.chassisNo, validated.chassisNo),
    });
    if (existingChassis) {
      return {
        success: false,
        error: `A vehicle with chassis number "${validated.chassisNo}" is already registered.`,
        fieldError: {
          field: "chassisNo",
          message: "A vehicle with this chassis number already exists.",
        },
      };
    }

    // Handle image file uploads per file-handling rule
    async function processVehiclePhoto(
      fileItem: unknown,
      fieldName: "frontImage" | "angleImage" | "sideImage" | "rearImage" | "image",
      fieldLabel: string
    ): Promise<{ id: number; url: string } | null | { error: string; field: typeof fieldName }> {
      if (!fileItem || !(fileItem instanceof File) || !fileItem.name || fileItem.name === "undefined") {
        return null;
      }
      if (fileItem.size === 0) {
        const errMsg = `File "${fileItem.name}" is empty (0 bytes). Empty files are rejected.`;
        return { error: errMsg, field: fieldName };
      }
      const maxMb = 10;
      if (fileItem.size > maxMb * 1024 * 1024) {
        const sizeFormatted = (fileItem.size / (1024 * 1024)).toFixed(2);
        const errMsg = `File "${fileItem.name}" (${sizeFormatted} MB) exceeds the limit of ${maxMb} MB.`;
        return { error: errMsg, field: fieldName };
      }
      if (!fileItem.type.startsWith("image/")) {
        const errMsg = `File "${fileItem.name}" must be a valid image (JPEG, PNG, WebP).`;
        return { error: errMsg, field: fieldName };
      }
      try {
        const buffer = Buffer.from(await fileItem.arrayBuffer());
        const storedFile = await saveFile({
          buffer,
          originalFilename: fileItem.name,
          mimeType: fileItem.type,
          type: "images",
        });
        return { id: storedFile.id, url: getEncryptedFileUrl(storedFile.id) || "" };
      } catch (fileErr) {
        const errMsg =
          fileErr instanceof Error
            ? fileErr.message
            : `Failed to store ${fieldLabel} photo.`;
        return { error: errMsg, field: fieldName };
      }
    }

    let frontImageId: number | null = null;
    let frontImageUrl: string | null = null;
    let angleImageId: number | null = null;
    let angleImageUrl: string | null = null;
    let sideImageId: number | null = null;
    let sideImageUrl: string | null = null;
    let rearImageId: number | null = null;
    let rearImageUrl: string | null = null;

    const frontFile = formData.get("frontImage") || formData.get("image");
    if (frontFile) {
      const res = await processVehiclePhoto(frontFile, "frontImage", "Front View");
      if (res && "error" in res) {
        return {
          success: false,
          error: res.error,
          fieldError: { field: res.field, message: res.error },
        };
      }
      if (res) {
        frontImageId = res.id;
        frontImageUrl = res.url;
      }
    }

    const angleFile = formData.get("angleImage");
    if (angleFile) {
      const res = await processVehiclePhoto(angleFile, "angleImage", "Front 3/4 Angle");
      if (res && "error" in res) {
        return {
          success: false,
          error: res.error,
          fieldError: { field: res.field, message: res.error },
        };
      }
      if (res) {
        angleImageId = res.id;
        angleImageUrl = res.url;
      }
    }

    const sideFile = formData.get("sideImage");
    if (sideFile) {
      const res = await processVehiclePhoto(sideFile, "sideImage", "Side Profile");
      if (res && "error" in res) {
        return {
          success: false,
          error: res.error,
          fieldError: { field: res.field, message: res.error },
        };
      }
      if (res) {
        sideImageId = res.id;
        sideImageUrl = res.url;
      }
    }

    const rearFile = formData.get("rearImage");
    if (rearFile) {
      const res = await processVehiclePhoto(rearFile, "rearImage", "Rear / Cargo Bed");
      if (res && "error" in res) {
        return {
          success: false,
          error: res.error,
          fieldError: { field: res.field, message: res.error },
        };
      }
      if (res) {
        rearImageId = res.id;
        rearImageUrl = res.url;
      }
    }

    const imageId = frontImageId;
    const imageUrl = frontImageUrl;

    const [insertResult] = await db.insert(schema.vehicles).values({
      plateNo: validated.plateNo,
      chassisNo: validated.chassisNo,
      engineNo: validated.engineNo,
      brand: validated.brand,
      model: validated.model,
      yearModel: validated.yearModel,
      vehicleType: validated.vehicleType,
      fuelType: validated.fuelType,
      color: validated.color,
      officeId: validated.officeId || null,
      assignedOffice: validated.assignedOffice,
      ownershipType: validated.ownershipType,
      status: validated.ownershipType === "donated" ? "exempt_active" : "expiring_soon",
      odometerKm: validated.odometerKm,
      fuelBalanceLiters: validated.fuelBalanceLiters,
      imageId,
      imageUrl,
      frontImageId,
      frontImageUrl,
      angleImageId,
      angleImageUrl,
      sideImageId,
      sideImageUrl,
      rearImageId,
      rearImageUrl,
      dateAcquired: validated.dateAcquired as unknown as Date,
    });

    const newVehicleId = (insertResult as unknown as { insertId: number }).insertId;

    revalidatePath("/vehicles");
    revalidatePath("/dashboard");

    return {
      success: true,
      vehicleId: newVehicleId,
    };
  } catch (err: unknown) {
    if (
      err &&
      typeof err === "object" &&
      "digest" in err &&
      typeof (err as { digest: string }).digest === "string" &&
      (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw err;
    }
    console.error("Failed to create vehicle:", err);

    let errorMessage = "An unexpected database error occurred while creating the vehicle.";
    if (err && typeof err === "object") {
      const dbErr = err as { code?: string; sqlMessage?: string; message?: string };
      if (
        dbErr.code === "ER_DUP_ENTRY" ||
        (dbErr.message && dbErr.message.includes("Duplicate entry"))
      ) {
        if (dbErr.message && dbErr.message.includes("plate_no")) {
          return {
            success: false,
            error: "This plate number is already registered to another vehicle in the fleet.",
            fieldError: {
              field: "plateNo",
              message: "Plate number already exists.",
            },
          };
        }
        if (dbErr.message && dbErr.message.includes("chassis_no")) {
          return {
            success: false,
            error: "This chassis number is already registered to another vehicle in the fleet.",
            fieldError: {
              field: "chassisNo",
              message: "Chassis number already exists.",
            },
          };
        }
        errorMessage = "A vehicle with matching plate or chassis details already exists.";
      } else if (dbErr.sqlMessage) {
        errorMessage = dbErr.sqlMessage;
      } else if (dbErr.message) {
        errorMessage = dbErr.message;
      }
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
}
