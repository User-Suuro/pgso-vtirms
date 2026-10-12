"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq, desc } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkDatabaseConnection } from "@/lib/db-health";
import { renewalSchema, type RenewalFormData } from "@/schemas/renewal.schema";
import { vehicleSchema, type VehicleFormData } from "@/schemas/vehicle.schema";
import { saveFile } from "@/lib/file-storage";
import type {
  VehicleWithDetails,
  VehicleStatus,
  RegistrationStatus,
  InsuranceStatus,
} from "@/types/vehicle.types";

function calculateDaysRemaining(dateString: string | null): number | undefined {
  if (!dateString) return undefined;
  const expiry = new Date(dateString);
  const today = new Date();
  const diffTime = expiry.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

export async function getVehiclesAction(): Promise<VehicleWithDetails[]> {
  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }

    const allVehicles = await db
      .select()
      .from(schema.vehicles)
      .orderBy(desc(schema.vehicles.id));

    if (allVehicles.length === 0) {
      return [];
    }

    const allOffices = await db.select().from(schema.offices);
    const officeMap = new Map(allOffices.map((o) => [o.id, o]));

    const allRegistrations = await db
      .select()
      .from(schema.registrations)
      .orderBy(desc(schema.registrations.id));

    const allInsurances = await db
      .select()
      .from(schema.insurances)
      .orderBy(desc(schema.insurances.id));

    const latestRegMap = new Map<number, typeof schema.registrations.$inferSelect>();
    for (const reg of allRegistrations) {
      if (!latestRegMap.has(reg.vehicleId)) {
        latestRegMap.set(reg.vehicleId, reg);
      }
    }

    const latestInsMap = new Map<number, typeof schema.insurances.$inferSelect>();
    for (const ins of allInsurances) {
      if (!latestInsMap.has(ins.vehicleId)) {
        latestInsMap.set(ins.vehicleId, ins);
      }
    }

    return allVehicles.map((v) => {
      const latestReg = latestRegMap.get(v.id) || null;
      const latestIns = latestInsMap.get(v.id) || null;
      const office = v.officeId ? officeMap.get(v.officeId) || null : null;

      const regExpiryStr = latestReg?.expiryDate ? String(latestReg.expiryDate) : null;
      const insExpiryStr = latestIns?.expiryDate ? String(latestIns.expiryDate) : null;

      const regDaysRemaining = calculateDaysRemaining(regExpiryStr);
      const insDaysRemaining = calculateDaysRemaining(insExpiryStr);

      return {
        id: v.id,
        plateNo: v.plateNo,
        chassisNo: v.chassisNo,
        engineNo: v.engineNo,
        brand: v.brand,
        model: v.model,
        yearModel: v.yearModel,
        vehicleType: v.vehicleType,
        fuelType: v.fuelType,
        color: v.color,
        officeId: v.officeId,
        assignedOffice: v.assignedOffice,
        officeName: office?.officeName,
        ownershipType: v.ownershipType,
        status: v.status as VehicleStatus,
        odometerKm: v.odometerKm,
        fuelBalanceLiters: v.fuelBalanceLiters,
        imageUrl: v.imageUrl,
        imageId: v.imageId,
        dateAcquired: v.dateAcquired ? String(v.dateAcquired) : null,
        createdAt: v.createdAt.toISOString(),
        updatedAt: v.updatedAt.toISOString(),
        latestRegistration: latestReg
          ? {
              id: latestReg.id,
              registrationOrNo: latestReg.registrationOrNo,
              crNo: latestReg.crNo,
              mvFileNo: latestReg.mvFileNo,
              emissionOrNo: latestReg.emissionOrNo,
              checkNo: latestReg.checkNo,
              ltoAmount: latestReg.ltoAmount,
              dateRegistered: latestReg.dateRegistered ? String(latestReg.dateRegistered) : null,
              expiryDate: regExpiryStr,
              status: latestReg.status as RegistrationStatus,
              remarks: latestReg.remarks,
              daysRemaining: regDaysRemaining,
            }
          : null,
        latestInsurance: latestIns
          ? {
              id: latestIns.id,
              policyNo: latestIns.policyNo,
              cocNo: latestIns.cocNo,
              gsisOrNo: latestIns.gsisOrNo,
              checkNo: latestIns.checkNo,
              gsisAmount: latestIns.gsisAmount,
              dateInsured: latestIns.dateInsured ? String(latestIns.dateInsured) : null,
              expiryDate: insExpiryStr,
              status: latestIns.status as InsuranceStatus,
              remarks: latestIns.remarks,
              daysRemaining: insDaysRemaining,
            }
          : null,
      };
    });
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
    console.error("Failed to fetch vehicles:", err);
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }
    return [];
  }
}

export async function logRenewalAction(
  data: RenewalFormData
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }

    const validated = renewalSchema.safeParse(data);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues[0]?.message || "Invalid renewal details.",
      };
    }

    const {
      vehicleId,
      renewalType,
      referenceNumber,
      amount,
      effectiveDate,
      expiryDate,
      checkNo,
      remarks,
    } = validated.data;

    const existingVehicle = await db.query.vehicles.findFirst({
      where: (vehicles, { eq }) => eq(vehicles.id, vehicleId),
    });

    if (!existingVehicle) {
      return {
        success: false,
        error: "Selected vehicle could not be found in fleet inventory.",
      };
    }

    if (renewalType === "lto" || renewalType === "both") {
      await db.insert(schema.registrations).values({
        vehicleId,
        registrationOrNo: referenceNumber,
        checkNo: checkNo || null,
        ltoAmount: amount,
        dateRegistered: effectiveDate as unknown as Date,
        expiryDate: expiryDate as unknown as Date,
        status: "valid",
        remarks: remarks || `Logged LTO registration renewal for ${existingVehicle.plateNo}`,
      });

      // Update vehicle status back to compliant if it was expiring
      if (existingVehicle.status === "expiring_soon") {
        await db
          .update(schema.vehicles)
          .set({ status: "compliant_active" })
          .where(eq(schema.vehicles.id, vehicleId));
      }
    }

    if (renewalType === "gsis" || renewalType === "both") {
      await db.insert(schema.insurances).values({
        vehicleId,
        policyNo: referenceNumber,
        checkNo: checkNo || null,
        gsisAmount: amount,
        dateInsured: effectiveDate as unknown as Date,
        expiryDate: expiryDate as unknown as Date,
        status: "valid",
        remarks: remarks || `Logged GSIS policy renewal for ${existingVehicle.plateNo}`,
      });
    }

    revalidatePath("/vehicles");

    return {
      success: true,
      message: `Successfully logged ${renewalType.toUpperCase()} renewal for ${existingVehicle.plateNo}.`,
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
      error: "A database error occurred while recording the renewal.",
    };
  }
}

export async function updateVehicleStatusAction(
  vehicleId: number,
  status: VehicleStatus
): Promise<{ success: boolean; message?: string; error?: string }> {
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

export interface CreateVehicleResult {
  success: boolean;
  error?: string;
  fieldError?: {
    field: keyof VehicleFormData | "image";
    message: string;
  };
  vehicleId?: number;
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

    // Handle image file upload per file-handling rule
    let imageId: number | null = null;
    let imageUrl: string | null = null;

    const imageFile = formData.get("image");
    if (imageFile && imageFile instanceof File && imageFile.name) {
      if (imageFile.size === 0) {
        return {
          success: false,
          error: `File "${imageFile.name}" is empty (0 bytes). Empty files are rejected.`,
          fieldError: {
            field: "image",
            message: `File "${imageFile.name}" is empty (0 bytes). Empty files are rejected.`,
          },
        };
      }

      if (!imageFile.type.startsWith("image/")) {
        return {
          success: false,
          error: "Uploaded file must be a valid image (JPEG, PNG, WebP).",
          fieldError: {
            field: "image",
            message: "Only image files are accepted for vehicle photos.",
          },
        };
      }

      try {
        const buffer = Buffer.from(await imageFile.arrayBuffer());
        const storedFile = await saveFile({
          buffer,
          originalFilename: imageFile.name,
          mimeType: imageFile.type,
          type: "images",
        });

        imageId = storedFile.id;
        imageUrl = `/api/files/${storedFile.id}`;
      } catch (fileErr) {
        const errMsg =
          fileErr instanceof Error
            ? fileErr.message
            : "Failed to store uploaded vehicle photo.";
        return {
          success: false,
          error: errMsg,
          fieldError: {
            field: "image",
            message: errMsg,
          },
        };
      }
    }

    // Insert into vehicles table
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
      status: "compliant_active",
      odometerKm: validated.odometerKm,
      fuelBalanceLiters: validated.fuelBalanceLiters,
      imageId,
      imageUrl,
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
    return {
      success: false,
      error: "An unexpected database error occurred while creating the vehicle.",
    };
  }
}
