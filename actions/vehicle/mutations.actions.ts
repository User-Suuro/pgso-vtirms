"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { vehicleSchema, type VehicleFormData } from "@/schemas/vehicle.schema";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { logVehicleActivity } from "@/lib/vehicle-activity";
import type { VehicleActivityChange, VehicleStatus } from "@/types/vehicle.types";
import { toIsoDateString, type CreateVehicleResult } from "./vehicle.helpers";

const updateVehicleStatusInputSchema = z.object({
  vehicleId: z.number().int().positive({ message: "Invalid vehicle ID" }),
  status: z.enum([
    "compliant_active",
    "expiring_soon",
    "under_repair",
    "exempt_active",
    "inactive",
    "unserviceable",
    "condemned",
  ]),
});

const editVehicleIdSchema = z.number().int().positive({ message: "Invalid vehicle ID" });

const editableStatusOverrideSchema = z
  .enum(["auto", "under_repair", "unserviceable", "condemned", "inactive"])
  .default("auto");

type PhotoFieldName = "frontImage" | "angleImage" | "sideImage" | "rearImage" | "image";

function isNextRedirectError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === "object" &&
      "digest" in err &&
      typeof (err as { digest: string }).digest === "string" &&
      (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

function extractVehicleFormInput(formData: FormData) {
  const rawOdometer = formData.get("odometerKm");
  const odometerStr = rawOdometer === null ? "" : String(rawOdometer).trim();

  return {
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
    officeId: formData.get("officeId") ? Number(formData.get("officeId")) : null,
    ownershipType: String(formData.get("ownershipType") || "pgcn_owned").trim(),
    odometerKm: odometerStr,
    fuelBalanceLiters: String(formData.get("fuelBalanceLiters") || "0.0").trim(),
    tankCapacityLiters: String(formData.get("tankCapacityLiters") || "60.0").trim(),
    seatingCapacity: formData.get("seatingCapacity") ? Number(formData.get("seatingCapacity")) : 5,
    dateAcquired: String(formData.get("dateAcquired") || "").trim(),

    includeLtoRegistration: formData.get("includeLtoRegistration") === "true",
    ltoRegistrationOrNo: String(formData.get("ltoRegistrationOrNo") || "").trim().toUpperCase(),
    ltoCrNo: String(formData.get("ltoCrNo") || "").trim().toUpperCase(),
    ltoMvFileNo: String(formData.get("ltoMvFileNo") || "").trim().toUpperCase(),
    ltoEmissionOrNo: String(formData.get("ltoEmissionOrNo") || "").trim().toUpperCase(),
    ltoAmount: String(formData.get("ltoAmount") || "").trim(),
    ltoDateRegistered: String(formData.get("ltoDateRegistered") || "").trim(),
    ltoExpiryDate: String(formData.get("ltoExpiryDate") || "").trim(),

    includeGsisInsurance: formData.get("includeGsisInsurance") === "true",
    gsisPolicyNo: String(formData.get("gsisPolicyNo") || "").trim().toUpperCase(),
    gsisCocNo: String(formData.get("gsisCocNo") || "").trim().toUpperCase(),
    gsisOrNo: String(formData.get("gsisOrNo") || "").trim().toUpperCase(),
    gsisAmount: String(formData.get("gsisAmount") || "").trim(),
    gsisDateInsured: String(formData.get("gsisDateInsured") || "").trim(),
    gsisExpiryDate: String(formData.get("gsisExpiryDate") || "").trim(),
  };
}

async function processVehiclePhoto(
  fileItem: unknown,
  fieldName: PhotoFieldName,
  fieldLabel: string
): Promise<{ id: number; url: string } | null | { error: string; field: PhotoFieldName }> {
  if (!fileItem || !(fileItem instanceof File) || !fileItem.name || fileItem.name === "undefined") {
    return null;
  }
  if (fileItem.size === 0) {
    return {
      error: `File "${fileItem.name}" is empty (0 bytes). Empty files are rejected.`,
      field: fieldName,
    };
  }
  const maxMb = 10;
  if (fileItem.size > maxMb * 1024 * 1024) {
    const sizeFormatted = (fileItem.size / (1024 * 1024)).toFixed(2);
    return {
      error: `File "${fileItem.name}" (${sizeFormatted} MB) exceeds the limit of ${maxMb} MB.`,
      field: fieldName,
    };
  }
  if (!fileItem.type.startsWith("image/")) {
    return {
      error: `File "${fileItem.name}" must be a valid image (JPEG, PNG, WebP).`,
      field: fieldName,
    };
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
    return {
      error:
        fileErr instanceof Error
          ? fileErr.message
          : `Failed to store ${fieldLabel} photo.`,
      field: fieldName,
    };
  }
}

async function processComplianceDocument(
  fileItem: unknown,
  label: string
): Promise<number | null | { error: string }> {
  if (!fileItem || !(fileItem instanceof File) || !fileItem.name || fileItem.name === "undefined") {
    return null;
  }
  if (fileItem.size === 0) {
    return { error: `File "${fileItem.name}" (${label}) is empty (0 bytes). Empty files are rejected.` };
  }
  const maxMb = 25;
  if (fileItem.size > maxMb * 1024 * 1024) {
    return { error: `File "${fileItem.name}" (${label}) exceeds the ${maxMb} MB document limit.` };
  }
  const isAllowedType =
    fileItem.type === "application/pdf" || fileItem.type.startsWith("image/");
  if (!isAllowedType) {
    return { error: `File "${fileItem.name}" (${label}) must be a PDF or image file.` };
  }
  try {
    const buffer = Buffer.from(await fileItem.arrayBuffer());
    const storedFile = await saveFile({
      buffer,
      originalFilename: fileItem.name,
      mimeType: fileItem.type || "application/pdf",
      type: "documents",
    });
    return storedFile.id;
  } catch (fileErr) {
    return {
      error: fileErr instanceof Error ? fileErr.message : `Failed to store ${label}.`,
    };
  }
}

function computeComplianceStatus(expiryIso: string | undefined): "valid" | "expiring_soon" | "expired" {
  if (!expiryIso) return "valid";
  const expiryMs = new Date(expiryIso).getTime();
  if (Number.isNaN(expiryMs)) return "valid";
  const daysLeft = Math.ceil((expiryMs - Date.now()) / (1000 * 60 * 60 * 24));
  if (daysLeft <= 0) return "expired";
  if (daysLeft <= 30) return "expiring_soon";
  return "valid";
}

function mapVehiclePersistenceError(err: unknown, fallbackMessage: string): CreateVehicleResult {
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
          fieldError: { field: "plateNo", message: "Plate number already exists." },
        };
      }
      if (dbErr.message && dbErr.message.includes("chassis_no")) {
        return {
          success: false,
          error: "This chassis number is already registered to another vehicle in the fleet.",
          fieldError: { field: "chassisNo", message: "Chassis number already exists." },
        };
      }
      return {
        success: false,
        error: "A vehicle with matching plate or chassis details already exists.",
      };
    }
    if (dbErr.sqlMessage) return { success: false, error: dbErr.sqlMessage };
    if (dbErr.message) return { success: false, error: dbErr.message };
  }
  return { success: false, error: fallbackMessage };
}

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

    const session = await getSession();
    if (!session || (session.role !== "admin" && session.role !== "irp")) {
      return {
        success: false,
        error: "You do not have permission to update vehicle status.",
      };
    }

    const existing = await db.query.vehicles.findFirst({
      where: (v, { eq: eqOp }) => eqOp(v.id, vehicleId),
      columns: { id: true, status: true, chassisNo: true },
    });

    await db
      .update(schema.vehicles)
      .set({ status })
      .where(eq(schema.vehicles.id, vehicleId));

    if (existing && existing.status !== status) {
      await logVehicleActivity({
        vehicleId,
        actionType: "status_changed",
        actorId: session.id,
        actorName: session.fullName,
        actorRole: session.role === "admin" ? "PGSO Admin" : "IRP Personnel",
        summary: "Updated vehicle operational status",
        changes: [
          {
            field: "Operational Status",
            before: existing.status.replace(/_/g, " "),
            after: status.replace(/_/g, " "),
          },
        ],
      });
    }

    revalidatePath("/vehicles");
    if (existing?.chassisNo) {
      revalidatePath(`/vehicles/${encodeURIComponent(existing.chassisNo)}`);
    }

    return {
      success: true,
      message: "Vehicle status updated successfully.",
    };
  } catch (err: unknown) {
    if (isNextRedirectError(err)) {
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

    const session = await getSession();
    if (!session || (session.role !== "admin" && session.role !== "irp")) {
      return {
        success: false,
        error: "You do not have permission to register vehicles.",
      };
    }

    const parseResult = vehicleSchema.safeParse(extractVehicleFormInput(formData));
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

    const frontRes = await processVehiclePhoto(
      formData.get("frontImage") || formData.get("image"),
      "frontImage",
      "Front View"
    );
    if (frontRes && "error" in frontRes) {
      return { success: false, error: frontRes.error, fieldError: { field: frontRes.field, message: frontRes.error } };
    }
    const angleRes = await processVehiclePhoto(formData.get("angleImage"), "angleImage", "Front 3/4 Angle");
    if (angleRes && "error" in angleRes) {
      return { success: false, error: angleRes.error, fieldError: { field: angleRes.field, message: angleRes.error } };
    }
    const sideRes = await processVehiclePhoto(formData.get("sideImage"), "sideImage", "Side Profile");
    if (sideRes && "error" in sideRes) {
      return { success: false, error: sideRes.error, fieldError: { field: sideRes.field, message: sideRes.error } };
    }
    const rearRes = await processVehiclePhoto(formData.get("rearImage"), "rearImage", "Rear / Cargo Bed");
    if (rearRes && "error" in rearRes) {
      return { success: false, error: rearRes.error, fieldError: { field: rearRes.field, message: rearRes.error } };
    }

    let ltoReceiptFileId: number | null = null;
    let ltoCrFileId: number | null = null;
    let gsisPolicyFileId: number | null = null;
    let gsisReceiptFileId: number | null = null;

    if (validated.includeLtoRegistration) {
      const ltoOrRes = await processComplianceDocument(formData.get("ltoReceiptFile"), "LTO Official Receipt");
      if (ltoOrRes && typeof ltoOrRes === "object") return { success: false, error: ltoOrRes.error };
      ltoReceiptFileId = ltoOrRes;

      const ltoCrRes = await processComplianceDocument(formData.get("ltoCrFile"), "LTO Certificate of Registration");
      if (ltoCrRes && typeof ltoCrRes === "object") return { success: false, error: ltoCrRes.error };
      ltoCrFileId = ltoCrRes;
    }

    if (validated.includeGsisInsurance) {
      const gsisPolicyRes = await processComplianceDocument(formData.get("gsisPolicyFile"), "GSIS Policy Certificate");
      if (gsisPolicyRes && typeof gsisPolicyRes === "object") return { success: false, error: gsisPolicyRes.error };
      gsisPolicyFileId = gsisPolicyRes;

      const gsisReceiptRes = await processComplianceDocument(formData.get("gsisReceiptFile"), "GSIS Official Receipt");
      if (gsisReceiptRes && typeof gsisReceiptRes === "object") return { success: false, error: gsisReceiptRes.error };
      gsisReceiptFileId = gsisReceiptRes;
    }

    const regStatus = validated.includeLtoRegistration
      ? validated.ownershipType === "donated"
        ? "exempt_perpetual"
        : computeComplianceStatus(validated.ltoExpiryDate)
      : null;
    const insStatus = validated.includeGsisInsurance
      ? computeComplianceStatus(validated.gsisExpiryDate)
      : null;

    const initialVehicleStatus: VehicleStatus =
      validated.ownershipType === "donated"
        ? "exempt_active"
        : regStatus === "valid" && insStatus === "valid"
        ? "compliant_active"
        : "expiring_soon";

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
      status: initialVehicleStatus,
      odometerKm: Number(validated.odometerKm),
      fuelBalanceLiters: validated.fuelBalanceLiters,
      tankCapacityLiters: validated.tankCapacityLiters || "60.0",
      seatingCapacity: Number(validated.seatingCapacity) || 5,
      imageId: frontRes?.id ?? null,
      imageUrl: frontRes?.url ?? null,
      frontImageId: frontRes?.id ?? null,
      frontImageUrl: frontRes?.url ?? null,
      angleImageId: angleRes?.id ?? null,
      angleImageUrl: angleRes?.url ?? null,
      sideImageId: sideRes?.id ?? null,
      sideImageUrl: sideRes?.url ?? null,
      rearImageId: rearRes?.id ?? null,
      rearImageUrl: rearRes?.url ?? null,
      dateAcquired: validated.dateAcquired as unknown as Date,
    });

    const newVehicleId = (insertResult as unknown as { insertId: number }).insertId;

    if (validated.includeLtoRegistration && regStatus) {
      await db.insert(schema.registrations).values({
        vehicleId: newVehicleId,
        registrationOrNo: validated.ltoRegistrationOrNo || null,
        crNo: validated.ltoCrNo || null,
        mvFileNo: validated.ltoMvFileNo || null,
        emissionOrNo: validated.ltoEmissionOrNo || null,
        ltoAmount: validated.ltoAmount || null,
        dateRegistered: validated.ltoDateRegistered
          ? (validated.ltoDateRegistered as unknown as Date)
          : null,
        expiryDate: validated.ltoExpiryDate
          ? (validated.ltoExpiryDate as unknown as Date)
          : null,
        receiptFileId: ltoReceiptFileId,
        crFileId: ltoCrFileId,
        documentStatus: "complete",
        status: regStatus,
      });
    }

    if (validated.includeGsisInsurance && insStatus) {
      await db.insert(schema.insurances).values({
        vehicleId: newVehicleId,
        policyNo: validated.gsisPolicyNo || null,
        cocNo: validated.gsisCocNo || null,
        gsisOrNo: validated.gsisOrNo || null,
        gsisAmount: validated.gsisAmount || null,
        dateInsured: validated.gsisDateInsured
          ? (validated.gsisDateInsured as unknown as Date)
          : null,
        expiryDate: validated.gsisExpiryDate
          ? (validated.gsisExpiryDate as unknown as Date)
          : null,
        policyFileId: gsisPolicyFileId,
        receiptFileId: gsisReceiptFileId,
        documentStatus: "complete",
        status: insStatus,
      });
    }

    await logVehicleActivity({
      vehicleId: newVehicleId,
      actionType: "created",
      actorId: session.id,
      actorName: session.fullName,
      actorRole: session.role === "admin" ? "PGSO Admin" : "IRP Personnel",
      summary: `Registered vehicle ${validated.plateNo} (${validated.brand} ${validated.model})`,
      changes: [
        {
          field: "Assigned Office",
          before: "New",
          after: validated.assignedOffice,
        },
        {
          field: "Initial Status",
          before: "New",
          after: initialVehicleStatus.replace(/_/g, " "),
        },
      ],
    });

    revalidatePath("/vehicles");
    revalidatePath("/dashboard");
    revalidatePath("/insurance-dashboard");
    revalidatePath("/event-calendar");

    return {
      success: true,
      vehicleId: newVehicleId,
      chassisNo: validated.chassisNo,
    };
  } catch (err: unknown) {
    if (isNextRedirectError(err)) throw err;
    console.error("Failed to create vehicle:", err);
    return mapVehiclePersistenceError(
      err,
      "An unexpected database error occurred while creating the vehicle."
    );
  }
}

/**
 * Updates core vehicle specifications, photos, operational condition, and latest LTO/GSIS compliance records.
 */
export async function updateVehicleAction(
  vehicleId: number,
  formData: FormData
): Promise<CreateVehicleResult> {
  const idParse = editVehicleIdSchema.safeParse(vehicleId);
  if (!idParse.success) {
    return { success: false, error: "Invalid vehicle ID." };
  }

  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }

    const session = await getSession();
    if (!session || (session.role !== "admin" && session.role !== "irp")) {
      return {
        success: false,
        error: "You do not have permission to edit vehicle records.",
      };
    }

    const existingVehicle = await db.query.vehicles.findFirst({
      where: (v, { eq }) => eq(v.id, idParse.data),
    });
    if (!existingVehicle) {
      return { success: false, error: "Vehicle record could not be found." };
    }

    const parseResult = vehicleSchema.safeParse(extractVehicleFormInput(formData));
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
    const statusOverrideRaw = String(formData.get("statusOverride") || "auto").trim();
    const statusOverrideParse = editableStatusOverrideSchema.safeParse(statusOverrideRaw);
    const statusOverride = statusOverrideParse.success ? statusOverrideParse.data : "auto";

    const duplicatePlate = await db.query.vehicles.findFirst({
      where: (v, { and: andOp, eq: eqOp, ne: neOp }) =>
        andOp(eqOp(v.plateNo, validated.plateNo), neOp(v.id, existingVehicle.id)),
    });
    if (duplicatePlate) {
      return {
        success: false,
        error: `Plate number "${validated.plateNo}" is already assigned to another vehicle.`,
        fieldError: { field: "plateNo", message: "Plate number already exists." },
      };
    }

    const duplicateChassis = await db.query.vehicles.findFirst({
      where: (v, { and: andOp, eq: eqOp, ne: neOp }) =>
        andOp(eqOp(v.chassisNo, validated.chassisNo), neOp(v.id, existingVehicle.id)),
    });
    if (duplicateChassis) {
      return {
        success: false,
        error: `Chassis number "${validated.chassisNo}" is already assigned to another vehicle.`,
        fieldError: { field: "chassisNo", message: "Chassis number already exists." },
      };
    }

    const frontRes = await processVehiclePhoto(
      formData.get("frontImage") || formData.get("image"),
      "frontImage",
      "Front View"
    );
    if (frontRes && "error" in frontRes) {
      return { success: false, error: frontRes.error, fieldError: { field: frontRes.field, message: frontRes.error } };
    }
    const angleRes = await processVehiclePhoto(formData.get("angleImage"), "angleImage", "Front 3/4 Angle");
    if (angleRes && "error" in angleRes) {
      return { success: false, error: angleRes.error, fieldError: { field: angleRes.field, message: angleRes.error } };
    }
    const sideRes = await processVehiclePhoto(formData.get("sideImage"), "sideImage", "Side Profile");
    if (sideRes && "error" in sideRes) {
      return { success: false, error: sideRes.error, fieldError: { field: sideRes.field, message: sideRes.error } };
    }
    const rearRes = await processVehiclePhoto(formData.get("rearImage"), "rearImage", "Rear / Cargo Bed");
    if (rearRes && "error" in rearRes) {
      return { success: false, error: rearRes.error, fieldError: { field: rearRes.field, message: rearRes.error } };
    }

    const removeFront = formData.get("removeFrontImage") === "true";
    const removeAngle = formData.get("removeAngleImage") === "true";
    const removeSide = formData.get("removeSideImage") === "true";
    const removeRear = formData.get("removeRearImage") === "true";

    const nextFrontId = frontRes ? frontRes.id : removeFront ? null : existingVehicle.frontImageId ?? existingVehicle.imageId;
    const nextFrontUrl = frontRes ? frontRes.url : removeFront ? null : existingVehicle.frontImageUrl ?? existingVehicle.imageUrl;
    const nextAngleId = angleRes ? angleRes.id : removeAngle ? null : existingVehicle.angleImageId;
    const nextAngleUrl = angleRes ? angleRes.url : removeAngle ? null : existingVehicle.angleImageUrl;
    const nextSideId = sideRes ? sideRes.id : removeSide ? null : existingVehicle.sideImageId;
    const nextSideUrl = sideRes ? sideRes.url : removeSide ? null : existingVehicle.sideImageUrl;
    const nextRearId = rearRes ? rearRes.id : removeRear ? null : existingVehicle.rearImageId;
    const nextRearUrl = rearRes ? rearRes.url : removeRear ? null : existingVehicle.rearImageUrl;

    const allVehRegs = await db.query.registrations.findMany({
      where: (regs, { eq: eqOp }) => eqOp(regs.vehicleId, existingVehicle.id),
      orderBy: (regs) => [desc(regs.id)],
    });
    const latestReg =
      allVehRegs.find((r) => r.documentStatus === "complete" || !r.documentStatus) || null;

    const allVehIns = await db.query.insurances.findMany({
      where: (ins, { eq: eqOp }) => eqOp(ins.vehicleId, existingVehicle.id),
      orderBy: (ins) => [desc(ins.id)],
    });
    const latestIns =
      allVehIns.find((i) => i.documentStatus === "complete" || !i.documentStatus) || null;

    let nextLtoOrFileId = latestReg?.receiptFileId ?? null;
    let nextLtoCrFileId = latestReg?.crFileId ?? null;
    let nextGsisPolicyFileId = latestIns?.policyFileId ?? null;
    let nextGsisReceiptFileId = latestIns?.receiptFileId ?? null;

    if (validated.includeLtoRegistration) {
      const ltoOrRes = await processComplianceDocument(formData.get("ltoReceiptFile"), "LTO Official Receipt");
      if (ltoOrRes && typeof ltoOrRes === "object") return { success: false, error: ltoOrRes.error };
      if (ltoOrRes) nextLtoOrFileId = ltoOrRes;
      else if (formData.get("removeLtoReceiptFile") === "true") nextLtoOrFileId = null;

      const ltoCrRes = await processComplianceDocument(formData.get("ltoCrFile"), "LTO Certificate of Registration");
      if (ltoCrRes && typeof ltoCrRes === "object") return { success: false, error: ltoCrRes.error };
      if (ltoCrRes) nextLtoCrFileId = ltoCrRes;
      else if (formData.get("removeLtoCrFile") === "true") nextLtoCrFileId = null;
    }

    if (validated.includeGsisInsurance) {
      const gsisPolicyRes = await processComplianceDocument(formData.get("gsisPolicyFile"), "GSIS Policy Certificate");
      if (gsisPolicyRes && typeof gsisPolicyRes === "object") return { success: false, error: gsisPolicyRes.error };
      if (gsisPolicyRes) nextGsisPolicyFileId = gsisPolicyRes;
      else if (formData.get("removeGsisPolicyFile") === "true") nextGsisPolicyFileId = null;

      const gsisReceiptRes = await processComplianceDocument(formData.get("gsisReceiptFile"), "GSIS Official Receipt");
      if (gsisReceiptRes && typeof gsisReceiptRes === "object") return { success: false, error: gsisReceiptRes.error };
      if (gsisReceiptRes) nextGsisReceiptFileId = gsisReceiptRes;
      else if (formData.get("removeGsisReceiptFile") === "true") nextGsisReceiptFileId = null;
    }

    const regStatus = validated.includeLtoRegistration
      ? validated.ownershipType === "donated"
        ? "exempt_perpetual"
        : computeComplianceStatus(validated.ltoExpiryDate)
      : latestReg?.status ?? null;
    const insStatus = validated.includeGsisInsurance
      ? computeComplianceStatus(validated.gsisExpiryDate)
      : latestIns?.status ?? null;

    const nextVehicleStatus: VehicleStatus =
      statusOverride !== "auto"
        ? statusOverride
        : validated.ownershipType === "donated"
        ? "exempt_active"
        : regStatus === "valid" && insStatus === "valid"
        ? "compliant_active"
        : "expiring_soon";

    await db
      .update(schema.vehicles)
      .set({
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
        status: nextVehicleStatus,
        odometerKm: Number(validated.odometerKm),
        fuelBalanceLiters: validated.fuelBalanceLiters,
        tankCapacityLiters: validated.tankCapacityLiters || "60.0",
        imageId: nextFrontId,
        imageUrl: nextFrontUrl,
        frontImageId: nextFrontId,
        frontImageUrl: nextFrontUrl,
        angleImageId: nextAngleId,
        angleImageUrl: nextAngleUrl,
        sideImageId: nextSideId,
        sideImageUrl: nextSideUrl,
        rearImageId: nextRearId,
        rearImageUrl: nextRearUrl,
        dateAcquired: validated.dateAcquired as unknown as Date,
      })
      .where(eq(schema.vehicles.id, existingVehicle.id));

    if (validated.includeLtoRegistration && regStatus) {
      const regPayload = {
        registrationOrNo: validated.ltoRegistrationOrNo || null,
        crNo: validated.ltoCrNo || null,
        mvFileNo: validated.ltoMvFileNo || null,
        emissionOrNo: validated.ltoEmissionOrNo || null,
        ltoAmount: validated.ltoAmount || null,
        dateRegistered: validated.ltoDateRegistered
          ? (validated.ltoDateRegistered as unknown as Date)
          : null,
        expiryDate: validated.ltoExpiryDate
          ? (validated.ltoExpiryDate as unknown as Date)
          : null,
        receiptFileId: nextLtoOrFileId,
        crFileId: nextLtoCrFileId,
        documentStatus: "complete" as const,
        status: regStatus,
      };
      if (latestReg) {
        await db
          .update(schema.registrations)
          .set(regPayload)
          .where(eq(schema.registrations.id, latestReg.id));
      } else {
        await db.insert(schema.registrations).values({
          vehicleId: existingVehicle.id,
          ...regPayload,
        });
      }
    }

    if (validated.includeGsisInsurance && insStatus) {
      const insPayload = {
        policyNo: validated.gsisPolicyNo || null,
        cocNo: validated.gsisCocNo || null,
        gsisOrNo: validated.gsisOrNo || null,
        gsisAmount: validated.gsisAmount || null,
        dateInsured: validated.gsisDateInsured
          ? (validated.gsisDateInsured as unknown as Date)
          : null,
        expiryDate: validated.gsisExpiryDate
          ? (validated.gsisExpiryDate as unknown as Date)
          : null,
        policyFileId: nextGsisPolicyFileId,
        receiptFileId: nextGsisReceiptFileId,
        documentStatus: "complete" as const,
        status: insStatus,
      };
      if (latestIns) {
        await db
          .update(schema.insurances)
          .set(insPayload)
          .where(eq(schema.insurances.id, latestIns.id));
      } else {
        await db.insert(schema.insurances).values({
          vehicleId: existingVehicle.id,
          ...insPayload,
        });
      }
    }

    const activityChanges: VehicleActivityChange[] = [];
    const pushDiff = (field: string, beforeVal: string | null | undefined, afterVal: string | null | undefined) => {
      const b = (beforeVal ?? "").trim();
      const a = (afterVal ?? "").trim();
      if (b !== a) {
        activityChanges.push({
          field,
          before: b || "—",
          after: a || "—",
        });
      }
    };

    pushDiff("Plate No.", existingVehicle.plateNo, validated.plateNo);
    pushDiff("Chassis No.", existingVehicle.chassisNo, validated.chassisNo);
    pushDiff("Engine No.", existingVehicle.engineNo, validated.engineNo);
    pushDiff("Make / Model", `${existingVehicle.brand} ${existingVehicle.model}`, `${validated.brand} ${validated.model}`);
    pushDiff("Year Model", String(existingVehicle.yearModel), String(validated.yearModel));
    pushDiff("Vehicle Type", existingVehicle.vehicleType, validated.vehicleType);
    pushDiff("Fuel Type", existingVehicle.fuelType, validated.fuelType);
    pushDiff("Color", existingVehicle.color, validated.color);
    pushDiff("Assigned Office", existingVehicle.assignedOffice, validated.assignedOffice);
    pushDiff("Ownership Type", existingVehicle.ownershipType, validated.ownershipType);
    pushDiff("Status", existingVehicle.status.replace(/_/g, " "), nextVehicleStatus.replace(/_/g, " "));
    pushDiff("Odometer (km)", String(existingVehicle.odometerKm), String(Number(validated.odometerKm)));
    pushDiff("Fuel Balance (L)", String(existingVehicle.fuelBalanceLiters ?? "0"), String(validated.fuelBalanceLiters));
    pushDiff(
      "Date Acquired",
      toIsoDateString(existingVehicle.dateAcquired),
      toIsoDateString(validated.dateAcquired)
    );

    if (frontRes || removeFront) {
      activityChanges.push({
        field: "Front Photo",
        before: existingVehicle.frontImageId || existingVehicle.imageId ? "Attached" : "None",
        after: nextFrontId ? "Updated" : "Removed",
      });
    }
    if (angleRes || removeAngle) {
      activityChanges.push({
        field: "Angle Photo",
        before: existingVehicle.angleImageId ? "Attached" : "None",
        after: nextAngleId ? "Updated" : "Removed",
      });
    }
    if (sideRes || removeSide) {
      activityChanges.push({
        field: "Side Photo",
        before: existingVehicle.sideImageId ? "Attached" : "None",
        after: nextSideId ? "Updated" : "Removed",
      });
    }
    if (rearRes || removeRear) {
      activityChanges.push({
        field: "Rear Photo",
        before: existingVehicle.rearImageId ? "Attached" : "None",
        after: nextRearId ? "Updated" : "Removed",
      });
    }

    if (validated.includeLtoRegistration && regStatus) {
      pushDiff("LTO OR No.", latestReg?.registrationOrNo, validated.ltoRegistrationOrNo);
      pushDiff("LTO CR No.", latestReg?.crNo, validated.ltoCrNo);
      pushDiff("LTO Expiry", toIsoDateString(latestReg?.expiryDate), validated.ltoExpiryDate);
    }
    if (validated.includeGsisInsurance && insStatus) {
      pushDiff("GSIS Policy No.", latestIns?.policyNo, validated.gsisPolicyNo);
      pushDiff("GSIS OR No.", latestIns?.gsisOrNo, validated.gsisOrNo);
      pushDiff("GSIS Expiry", toIsoDateString(latestIns?.expiryDate), validated.gsisExpiryDate);
    }

    await logVehicleActivity({
      vehicleId: existingVehicle.id,
      actionType:
        activityChanges.length === 1 && activityChanges[0].field === "Status"
          ? "status_changed"
          : "edited",
      actorId: session.id,
      actorName: session.fullName,
      actorRole: session.role === "admin" ? "PGSO Admin" : "IRP Personnel",
      summary:
        activityChanges.length > 0
          ? `Updated ${activityChanges.slice(0, 3).map((c) => c.field).join(", ")}${activityChanges.length > 3 ? ` (+${activityChanges.length - 3} more)` : ""} on ${validated.plateNo}`
          : `Saved vehicle record for ${validated.plateNo}`,
      changes: activityChanges,
    });

    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${encodeURIComponent(existingVehicle.chassisNo)}`);
    revalidatePath(`/vehicles/${encodeURIComponent(validated.chassisNo)}`);
    revalidatePath("/dashboard");
    revalidatePath("/insurance-dashboard");
    revalidatePath("/event-calendar");
    revalidatePath("/dispatch");

    return {
      success: true,
      vehicleId: existingVehicle.id,
      chassisNo: validated.chassisNo,
    };
  } catch (err: unknown) {
    if (isNextRedirectError(err)) throw err;
    console.error("Failed to update vehicle:", err);
    return mapVehiclePersistenceError(
      err,
      "An unexpected database error occurred while updating the vehicle."
    );
  }
}
