"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq, desc, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkDatabaseConnection } from "@/lib/db-health";
import { renewalSchema, type RenewalFormData } from "@/schemas/renewal.schema";
import { vehicleSchema, type VehicleFormData, VEHICLE_BRANDS } from "@/schemas/vehicle.schema";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl, sanitizeFileUrl } from "@/lib/file-security";
import type {
  VehicleWithDetails,
  VehicleStatus,
  RegistrationStatus,
  InsuranceStatus,
  DocumentStatus,
  VehicleRegistrationInfo,
  VehicleInsuranceInfo,
} from "@/types/vehicle.types";

function toIsoDateString(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val);
  const isoMatch = str.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  return str;
}

function calculateDaysRemaining(dateString: string | null): number | undefined {
  if (!dateString) return undefined;
  const expiry = new Date(dateString);
  const today = new Date();
  const diffTime = expiry.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

function formatRegistrationInfo(
  reg: typeof schema.registrations.$inferSelect | null,
  fileMap: Map<number, typeof schema.files.$inferSelect>
): VehicleRegistrationInfo | null {
  if (!reg) return null;
  const expiryStr = toIsoDateString(reg.expiryDate);
  return {
    id: reg.id,
    registrationOrNo: reg.registrationOrNo,
    crNo: reg.crNo,
    mvFileNo: reg.mvFileNo,
    emissionOrNo: reg.emissionOrNo,
    disbursementVoucherNo: reg.disbursementVoucherNo,
    checkNo: reg.checkNo,
    ltoAmount: reg.ltoAmount,
    dateRegistered: toIsoDateString(reg.dateRegistered),
    expiryDate: expiryStr,
    receiptFileId: reg.receiptFileId,
    receiptFileUrl: getEncryptedFileUrl(reg.receiptFileId),
    receiptFileName: reg.receiptFileId ? fileMap.get(reg.receiptFileId)?.originalFilename : null,
    crFileId: reg.crFileId,
    crFileUrl: getEncryptedFileUrl(reg.crFileId),
    crFileName: reg.crFileId ? fileMap.get(reg.crFileId)?.originalFilename : null,
    voucherFileId: reg.voucherFileId,
    voucherFileUrl: getEncryptedFileUrl(reg.voucherFileId),
    voucherFileName: reg.voucherFileId ? fileMap.get(reg.voucherFileId)?.originalFilename : null,
    emissionFileId: reg.emissionFileId,
    emissionFileUrl: getEncryptedFileUrl(reg.emissionFileId),
    emissionFileName: reg.emissionFileId ? fileMap.get(reg.emissionFileId)?.originalFilename : null,
    mvisrNo: reg.mvisrNo,
    mvisrDateInspected: toIsoDateString(reg.mvisrDateInspected),
    mvisrFileId: reg.mvisrFileId,
    mvisrFileUrl: getEncryptedFileUrl(reg.mvisrFileId),
    mvisrFileName: reg.mvisrFileId ? fileMap.get(reg.mvisrFileId)?.originalFilename : null,
    documentStatus: (reg.documentStatus || "complete") as DocumentStatus,
    status: reg.status as RegistrationStatus,
    remarks: reg.remarks,
    daysRemaining: calculateDaysRemaining(expiryStr),
  };
}

function formatInsuranceInfo(
  ins: typeof schema.insurances.$inferSelect | null,
  fileMap: Map<number, typeof schema.files.$inferSelect>
): VehicleInsuranceInfo | null {
  if (!ins) return null;
  const expiryStr = toIsoDateString(ins.expiryDate);
  return {
    id: ins.id,
    policyNo: ins.policyNo,
    cocNo: ins.cocNo,
    gsisOrNo: ins.gsisOrNo,
    disbursementVoucherNo: ins.disbursementVoucherNo,
    checkNo: ins.checkNo,
    gsisAmount: ins.gsisAmount,
    dateInsured: toIsoDateString(ins.dateInsured),
    expiryDate: expiryStr,
    policyFileId: ins.policyFileId,
    policyFileUrl: getEncryptedFileUrl(ins.policyFileId),
    policyFileName: ins.policyFileId ? fileMap.get(ins.policyFileId)?.originalFilename : null,
    receiptFileId: ins.receiptFileId,
    receiptFileUrl: getEncryptedFileUrl(ins.receiptFileId),
    receiptFileName: ins.receiptFileId ? fileMap.get(ins.receiptFileId)?.originalFilename : null,
    voucherFileId: ins.voucherFileId,
    voucherFileUrl: getEncryptedFileUrl(ins.voucherFileId),
    voucherFileName: ins.voucherFileId ? fileMap.get(ins.voucherFileId)?.originalFilename : null,
    documentStatus: (ins.documentStatus || "complete") as DocumentStatus,
    status: ins.status as InsuranceStatus,
    remarks: ins.remarks,
    daysRemaining: calculateDaysRemaining(expiryStr),
  };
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

    const allFiles = await db.select().from(schema.files);
    const fileMap = new Map(allFiles.map((f) => [f.id, f]));

    const allRegistrations = await db
      .select()
      .from(schema.registrations)
      .orderBy(desc(schema.registrations.id));

    const allInsurances = await db
      .select()
      .from(schema.insurances)
      .orderBy(desc(schema.insurances.id));

    const activeTrips = await db
      .select({ vehicleId: schema.tripTickets.vehicleId })
      .from(schema.tripTickets)
      .where(eq(schema.tripTickets.status, "in_transit"));

    const inTransitVehicleIds = new Set<number>(
      activeTrips
        .map((t) => t.vehicleId)
        .filter((id): id is number => typeof id === "number")
    );

    const latestRegMap = new Map<number, typeof schema.registrations.$inferSelect>();
    const completedRegMap = new Map<number, typeof schema.registrations.$inferSelect>();
    for (const reg of allRegistrations) {
      if (!latestRegMap.has(reg.vehicleId)) {
        latestRegMap.set(reg.vehicleId, reg);
      }
      if (!completedRegMap.has(reg.vehicleId) && (reg.documentStatus === "complete" || !reg.documentStatus)) {
        completedRegMap.set(reg.vehicleId, reg);
      }
    }

    const latestInsMap = new Map<number, typeof schema.insurances.$inferSelect>();
    const completedInsMap = new Map<number, typeof schema.insurances.$inferSelect>();
    for (const ins of allInsurances) {
      if (!latestInsMap.has(ins.vehicleId)) {
        latestInsMap.set(ins.vehicleId, ins);
      }
      if (!completedInsMap.has(ins.vehicleId) && (ins.documentStatus === "complete" || !ins.documentStatus)) {
        completedInsMap.set(ins.vehicleId, ins);
      }
    }

    return allVehicles.map((v) => {
      const latestReg = latestRegMap.get(v.id) || null;
      const completedReg = completedRegMap.get(v.id) || null;
      const expiringReg = latestReg?.documentStatus === "pending_documents" ? (completedReg || latestReg) : latestReg;

      const latestIns = latestInsMap.get(v.id) || null;
      const completedIns = completedInsMap.get(v.id) || null;
      const expiringIns = latestIns?.documentStatus === "pending_documents" ? (completedIns || latestIns) : latestIns;

      const office = v.officeId ? officeMap.get(v.officeId) || null : null;

      const regExpiryStr = toIsoDateString(expiringReg?.expiryDate);
      const insExpiryStr = toIsoDateString(expiringIns?.expiryDate);

      const regDaysRemaining = calculateDaysRemaining(regExpiryStr);
      const insDaysRemaining = calculateDaysRemaining(insExpiryStr);

      const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";
      const isRegComplete =
        isExempt ||
        (expiringReg?.documentStatus === "complete" &&
          (expiringReg?.status === "valid" ||
            expiringReg?.status === "exempt_perpetual" ||
            (regDaysRemaining !== undefined && regDaysRemaining > 0)));
      const isInsComplete =
        expiringIns?.documentStatus === "complete" &&
        (expiringIns?.status === "valid" ||
          expiringIns?.status === "one_time_initial" ||
          (insDaysRemaining !== undefined && insDaysRemaining > 0));

      const isRegExpired =
        !isExempt &&
        (!expiringReg ||
          expiringReg.status === "expired" ||
          (regDaysRemaining !== undefined && regDaysRemaining <= 0));
      const isInsExpired =
        !expiringIns ||
        expiringIns.status === "expired" ||
        (insDaysRemaining !== undefined && insDaysRemaining <= 0);

      let effectiveStatus: VehicleStatus = v.status as VehicleStatus;
      if (
        v.status !== "under_repair" &&
        v.status !== "inactive" &&
        v.status !== "unserviceable" &&
        v.status !== "condemned" &&
        !isExempt
      ) {
        if (!isRegComplete || !isInsComplete) {
          effectiveStatus = "expiring_soon";
        }
      }

      const operationalStatus =
        v.status === "inactive"
          ? "inactive"
          : v.status === "under_repair"
          ? "under_repair"
          : v.status === "unserviceable" ||
            v.status === "condemned" ||
            isRegExpired ||
            isInsExpired
          ? "compliance_hold"
          : inTransitVehicleIds.has(v.id)
          ? "on_trip"
          : "standby";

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
        status: effectiveStatus,
        operationalStatus,
        odometerKm: v.odometerKm,
        fuelBalanceLiters: v.fuelBalanceLiters,
        imageUrl: sanitizeFileUrl(v.imageUrl, v.imageId),
        imageId: v.imageId,
        frontImageUrl: sanitizeFileUrl(v.frontImageUrl, v.frontImageId) || sanitizeFileUrl(v.imageUrl, v.imageId),
        frontImageId: v.frontImageId || v.imageId,
        angleImageUrl: sanitizeFileUrl(v.angleImageUrl, v.angleImageId),
        angleImageId: v.angleImageId,
        sideImageUrl: sanitizeFileUrl(v.sideImageUrl, v.sideImageId),
        sideImageId: v.sideImageId,
        rearImageUrl: sanitizeFileUrl(v.rearImageUrl, v.rearImageId),
        rearImageId: v.rearImageId,
        dateAcquired: toIsoDateString(v.dateAcquired),
        createdAt: v.createdAt.toISOString(),
        updatedAt: v.updatedAt.toISOString(),
        latestRegistration: formatRegistrationInfo(latestReg, fileMap),
        latestInsurance: formatInsuranceInfo(latestIns, fileMap),
        expiringRegistration: formatRegistrationInfo(expiringReg, fileMap),
        expiringInsurance: formatInsuranceInfo(expiringIns, fileMap),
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

export async function getVehicleByChassisOrIdAction(
  identifier: string | number
): Promise<VehicleWithDetails | null> {
  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }

    let condition;
    if (typeof identifier === "number") {
      condition = eq(schema.vehicles.id, identifier);
    } else {
      const decoded = decodeURIComponent(identifier).trim();
      const num = Number(decoded);
      if (!isNaN(num) && num > 0 && String(num) === decoded) {
        condition = or(
          eq(schema.vehicles.id, num),
          eq(schema.vehicles.chassisNo, decoded),
          eq(schema.vehicles.plateNo, decoded)
        );
      } else {
        condition = or(
          eq(schema.vehicles.chassisNo, decoded),
          eq(schema.vehicles.plateNo, decoded)
        );
      }
    }

    const [v] = await db
      .select()
      .from(schema.vehicles)
      .where(condition)
      .limit(1);

    if (!v) return null;

    let office: typeof schema.offices.$inferSelect | null = null;
    if (v.officeId) {
      const [o] = await db
        .select()
        .from(schema.offices)
        .where(eq(schema.offices.id, v.officeId))
        .limit(1);
      office = o || null;
    }

    const allRegs = await db
      .select()
      .from(schema.registrations)
      .where(eq(schema.registrations.vehicleId, v.id))
      .orderBy(desc(schema.registrations.id));

    const latestReg = allRegs[0] || null;
    const completedReg = allRegs.find((r) => r.documentStatus === "complete" || !r.documentStatus) || null;
    const expiringReg = latestReg?.documentStatus === "pending_documents" ? (completedReg || latestReg) : latestReg;

    const allInss = await db
      .select()
      .from(schema.insurances)
      .where(eq(schema.insurances.vehicleId, v.id))
      .orderBy(desc(schema.insurances.id));

    const latestIns = allInss[0] || null;
    const completedIns = allInss.find((i) => i.documentStatus === "complete" || !i.documentStatus) || null;
    const expiringIns = latestIns?.documentStatus === "pending_documents" ? (completedIns || latestIns) : latestIns;

    const fileIds: number[] = [];
    if (v.imageId) fileIds.push(v.imageId);
    if (v.frontImageId) fileIds.push(v.frontImageId);
    if (v.angleImageId) fileIds.push(v.angleImageId);
    if (v.sideImageId) fileIds.push(v.sideImageId);
    if (v.rearImageId) fileIds.push(v.rearImageId);
    if (latestReg?.receiptFileId) fileIds.push(latestReg.receiptFileId);
    if (latestReg?.crFileId) fileIds.push(latestReg.crFileId);
    if (latestReg?.voucherFileId) fileIds.push(latestReg.voucherFileId);
    if (latestReg?.emissionFileId) fileIds.push(latestReg.emissionFileId);
    if (latestReg?.mvisrFileId) fileIds.push(latestReg.mvisrFileId);
    if (expiringReg?.receiptFileId) fileIds.push(expiringReg.receiptFileId);
    if (expiringReg?.crFileId) fileIds.push(expiringReg.crFileId);
    if (expiringReg?.voucherFileId) fileIds.push(expiringReg.voucherFileId);
    if (expiringReg?.emissionFileId) fileIds.push(expiringReg.emissionFileId);
    if (expiringReg?.mvisrFileId) fileIds.push(expiringReg.mvisrFileId);
    if (latestIns?.policyFileId) fileIds.push(latestIns.policyFileId);
    if (latestIns?.receiptFileId) fileIds.push(latestIns.receiptFileId);
    if (latestIns?.voucherFileId) fileIds.push(latestIns.voucherFileId);
    if (expiringIns?.policyFileId) fileIds.push(expiringIns.policyFileId);
    if (expiringIns?.receiptFileId) fileIds.push(expiringIns.receiptFileId);
    if (expiringIns?.voucherFileId) fileIds.push(expiringIns.voucherFileId);

    const fileMap = new Map<number, typeof schema.files.$inferSelect>();
    if (fileIds.length > 0) {
      const allFiles = await db.select().from(schema.files);
      for (const f of allFiles) {
        if (fileIds.includes(f.id)) {
          fileMap.set(f.id, f);
        }
      }
    }

    const regExpiryStr = toIsoDateString(expiringReg?.expiryDate);
    const insExpiryStr = toIsoDateString(expiringIns?.expiryDate);

    const regDaysRemaining = calculateDaysRemaining(regExpiryStr);
    const insDaysRemaining = calculateDaysRemaining(insExpiryStr);

    const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";
    const isRegComplete = isExempt || (expiringReg?.documentStatus === "complete" && (expiringReg?.status === "valid" || (regDaysRemaining !== undefined && regDaysRemaining > 0)));
    const isInsComplete = expiringIns?.documentStatus === "complete" && (expiringIns?.status === "valid" || (insDaysRemaining !== undefined && insDaysRemaining > 0));

    let effectiveStatus: VehicleStatus = v.status as VehicleStatus;
    if (v.status !== "under_repair" && v.status !== "inactive" && !isExempt) {
      if (!isRegComplete || !isInsComplete) {
        effectiveStatus = "expiring_soon";
      }
    }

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
      status: effectiveStatus,
      odometerKm: v.odometerKm,
      fuelBalanceLiters: v.fuelBalanceLiters,
      imageUrl: sanitizeFileUrl(v.imageUrl, v.imageId),
      imageId: v.imageId,
      frontImageUrl: sanitizeFileUrl(v.frontImageUrl, v.frontImageId) || sanitizeFileUrl(v.imageUrl, v.imageId),
      frontImageId: v.frontImageId || v.imageId,
      angleImageUrl: sanitizeFileUrl(v.angleImageUrl, v.angleImageId),
      angleImageId: v.angleImageId,
      sideImageUrl: sanitizeFileUrl(v.sideImageUrl, v.sideImageId),
      sideImageId: v.sideImageId,
      rearImageUrl: sanitizeFileUrl(v.rearImageUrl, v.rearImageId),
      rearImageId: v.rearImageId,
      dateAcquired: toIsoDateString(v.dateAcquired),
      createdAt: v.createdAt.toISOString(),
      updatedAt: v.updatedAt.toISOString(),
      latestRegistration: formatRegistrationInfo(latestReg, fileMap),
      latestInsurance: formatInsuranceInfo(latestIns, fileMap),
      expiringRegistration: formatRegistrationInfo(expiringReg, fileMap),
      expiringInsurance: formatInsuranceInfo(expiringIns, fileMap),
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
    console.error("Failed to fetch vehicle:", err);
    return null;
  }
}

export async function getVehicleByIdAction(id: number): Promise<VehicleWithDetails | null> {
  return getVehicleByChassisOrIdAction(id);
}

export async function getVehicleByChassisAction(chassisNo: string): Promise<VehicleWithDetails | null> {
  return getVehicleByChassisOrIdAction(chassisNo);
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
      ltoRegistrationOrNo,
      ltoCrNo,
      ltoEmissionOrNo,
      ltoAmount,
      ltoDateRegistered,
      ltoExpiryDate,
      ltoCheckNo,
      ltoRemarks,
      ltoMvisrNo,
      ltoMvisrDateInspected,
      gsisPolicyNo,
      gsisCocNo,
      gsisAmount,
      gsisDateInsured,
      gsisExpiryDate,
      gsisCheckNo,
      gsisRemarks,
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
        registrationOrNo: ltoRegistrationOrNo!,
        crNo: ltoCrNo || null,
        emissionOrNo: ltoEmissionOrNo || null,
        checkNo: ltoCheckNo || null,
        mvisrNo: ltoMvisrNo || null,
        mvisrDateInspected: ltoMvisrDateInspected ? (ltoMvisrDateInspected as unknown as Date) : null,
        ltoAmount: ltoAmount!,
        dateRegistered: ltoDateRegistered as unknown as Date,
        expiryDate: ltoExpiryDate as unknown as Date,
        status: "valid",
        remarks: ltoRemarks?.trim() || null,
      });
    }

    if (renewalType === "gsis" || renewalType === "both") {
      await db.insert(schema.insurances).values({
        vehicleId,
        policyNo: gsisPolicyNo!,
        cocNo: gsisCocNo || null,
        checkNo: gsisCheckNo || null,
        gsisAmount: gsisAmount!,
        dateInsured: gsisDateInsured as unknown as Date,
        expiryDate: gsisExpiryDate as unknown as Date,
        status: "valid",
        remarks: gsisRemarks?.trim() || null,
      });
    }

    // Check if vehicle has both registration & insurance and can be set to compliant
    const hasReg =
      renewalType === "lto" ||
      renewalType === "both" ||
      Boolean(
        await db.query.registrations.findFirst({
          where: (regs, { eq }) => eq(regs.vehicleId, vehicleId),
        })
      );
    const hasIns =
      renewalType === "gsis" ||
      renewalType === "both" ||
      Boolean(
        await db.query.insurances.findFirst({
          where: (ins, { eq }) => eq(ins.vehicleId, vehicleId),
        })
      );

    if (hasReg && hasIns && existingVehicle.status !== "under_repair") {
      await db
        .update(schema.vehicles)
        .set({ status: "compliant_active" })
        .where(eq(schema.vehicles.id, vehicleId));
    }

    const typeLabel =
      renewalType === "both"
        ? "LTO Registration & GSIS Insurance"
        : renewalType === "lto"
        ? "LTO Registration"
        : "GSIS Insurance";

    revalidatePath("/vehicles");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: `Successfully logged ${typeLabel} renewal for ${existingVehicle.plateNo}.`,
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

async function processUploadedDocument(fileItem: unknown): Promise<number | null> {
  if (
    fileItem &&
    typeof fileItem === "object" &&
    "name" in fileItem &&
    "size" in fileItem &&
    typeof (fileItem as { size: number }).size === "number" &&
    (fileItem as { size: number }).size > 0 &&
    typeof (fileItem as { name: string }).name === "string" &&
    (fileItem as { name: string }).name.trim().length > 0
  ) {
    const file = fileItem as File;
    const buffer = Buffer.from(await file.arrayBuffer());
    const storedFile = await saveFile({
      buffer,
      originalFilename: file.name,
      mimeType: file.type || "application/pdf",
      type: "documents",
    });
    return storedFile.id;
  }
  return null;
}

const saveRenewalProgressInputSchema = z.object({
  vehicleId: z.coerce.number().int().positive({ message: "Please select a valid vehicle from the fleet." }),
  renewalType: z.enum(["lto", "gsis", "both"]).default("lto"),
});

export async function saveRenewalProgressAction(
  formData: FormData
): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  documentStatus?: "complete" | "pending_documents";
  pendingItems?: string[];
}> {
  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }

    const parseResult = saveRenewalProgressInputSchema.safeParse({
      vehicleId: formData.get("vehicleId"),
      renewalType: formData.get("renewalType") || "lto",
    });

    if (!parseResult.success) {
      return {
        success: false,
        error: parseResult.error.issues[0]?.message || "Please select a vehicle from the fleet.",
      };
    }

    const { vehicleId, renewalType } = parseResult.data;

    const existingVehicle = await db.query.vehicles.findFirst({
      where: (vehicles, { eq }) => eq(vehicles.id, vehicleId),
    });

    if (!existingVehicle) {
      return { success: false, error: "Selected vehicle could not be found." };
    }

    // Process LTO documents if renewing LTO or both
    const ltoPendingItems: string[] = [];

    if (renewalType === "lto" || renewalType === "both") {
      const ltoRegistrationOrNo = String(formData.get("ltoRegistrationOrNo") || "").trim() || null;
      const ltoCrNo = String(formData.get("ltoCrNo") || "").trim() || null;
      const ltoEmissionOrNo = String(formData.get("ltoEmissionOrNo") || "").trim() || null;
      const ltoDisbursementVoucherNo = String(formData.get("ltoDisbursementVoucherNo") || "").trim() || null;
      const ltoCheckNo = String(formData.get("ltoCheckNo") || "").trim() || null;
      const ltoMvisrNo = String(formData.get("ltoMvisrNo") || "").trim() || null;
      const ltoMvisrDateInspected = String(formData.get("ltoMvisrDateInspected") || "").trim() || null;
      const ltoAmount = String(formData.get("ltoAmount") || "").trim() || null;
      const ltoDateRegistered = String(formData.get("ltoDateRegistered") || "").trim() || null;
      const ltoExpiryDate = String(formData.get("ltoExpiryDate") || "").trim() || null;
      const ltoRemarks = String(formData.get("ltoRemarks") || "").trim() || null;

      const existingReceiptFileId = Number(formData.get("ltoReceiptExistingFileId") || 0) || null;
      const existingCrFileId = Number(formData.get("ltoCrExistingFileId") || 0) || null;
      const existingVoucherFileId = Number(formData.get("ltoVoucherExistingFileId") || 0) || null;
      const existingEmissionFileId = Number(formData.get("ltoEmissionExistingFileId") || 0) || null;
      const existingMvisrFileId = Number(formData.get("ltoMvisrExistingFileId") || 0) || null;

      const newReceiptFileId = await processUploadedDocument(formData.get("ltoReceiptFile"));
      const newCrFileId = await processUploadedDocument(formData.get("ltoCrFile"));
      const newVoucherFileId = await processUploadedDocument(formData.get("ltoVoucherFile"));
      const newEmissionFileId = await processUploadedDocument(formData.get("ltoEmissionFile"));
      const newMvisrFileId = await processUploadedDocument(formData.get("ltoMvisrFile"));

      const receiptFileId = newReceiptFileId || existingReceiptFileId;
      const crFileId = newCrFileId || existingCrFileId;
      const voucherFileId = newVoucherFileId || existingVoucherFileId;
      const emissionFileId = newEmissionFileId || existingEmissionFileId;
      const mvisrFileId = newMvisrFileId || existingMvisrFileId;

      // Verification of completeness (CR, Emission, and DV are mandatory per user requirement):
      if (!ltoDisbursementVoucherNo) ltoPendingItems.push("Disbursement Voucher (DV) No.");
      if (!voucherFileId) ltoPendingItems.push("Disbursement Voucher PDF");
      if (!ltoEmissionOrNo) ltoPendingItems.push("Emission Official Receipt (OR) No.");
      if (!emissionFileId) ltoPendingItems.push("Certificate of Emission Compliance (CEC / OR) PDF");
      if (!ltoRegistrationOrNo) ltoPendingItems.push("Official Receipt (OR) No.");
      if (!receiptFileId) ltoPendingItems.push("Official Receipt PDF");
      if (!ltoCrNo) ltoPendingItems.push("Certificate of Registration (CR) No.");
      if (!crFileId) ltoPendingItems.push("Certificate of Registration (CR) PDF");
      if (!ltoExpiryDate) ltoPendingItems.push("Registration Expiration Date");

      const isLtoDone = ltoPendingItems.length === 0;
      const documentStatus = isLtoDone ? "complete" : "pending_documents";

      let ltoStatus: "valid" | "expiring_soon" | "expired" = "valid";
      if (ltoExpiryDate) {
        const expiryTime = new Date(ltoExpiryDate).getTime();
        const now = Date.now();
        if (expiryTime < now) {
          ltoStatus = "expired";
        } else {
          const days = Math.ceil((expiryTime - now) / (1000 * 60 * 60 * 24));
          if (days <= 30) {
            ltoStatus = "expiring_soon";
          } else {
            ltoStatus = "valid";
          }
        }
      }

      let generatedRemarks = ltoRemarks;
      if (!isLtoDone) {
        const pendingNote = `Pending: ${ltoPendingItems.join(", ")}`;
        generatedRemarks = ltoRemarks ? `${ltoRemarks} • ${pendingNote}` : pendingNote;
      }

      const latestReg = await db.query.registrations.findFirst({
        where: (regs, { eq }) => eq(regs.vehicleId, vehicleId),
        orderBy: (regs, { desc }) => [desc(regs.id)],
      });

      const shouldInsertNewReg = !latestReg || latestReg.documentStatus === "complete";

      if (shouldInsertNewReg) {
        await db.insert(schema.registrations).values({
          vehicleId,
          registrationOrNo: ltoRegistrationOrNo,
          crNo: ltoCrNo,
          emissionOrNo: ltoEmissionOrNo,
          disbursementVoucherNo: ltoDisbursementVoucherNo,
          checkNo: ltoCheckNo,
          ltoAmount,
          dateRegistered: ltoDateRegistered ? (ltoDateRegistered as unknown as Date) : null,
          expiryDate: ltoExpiryDate ? (ltoExpiryDate as unknown as Date) : null,
          receiptFileId,
          crFileId,
          voucherFileId,
          emissionFileId,
          mvisrNo: ltoMvisrNo,
          mvisrDateInspected: ltoMvisrDateInspected ? (ltoMvisrDateInspected as unknown as Date) : null,
          mvisrFileId,
          documentStatus,
          status: ltoStatus,
          remarks: generatedRemarks,
        });
      } else {
        await db
          .update(schema.registrations)
          .set({
            registrationOrNo: ltoRegistrationOrNo,
            crNo: ltoCrNo,
            emissionOrNo: ltoEmissionOrNo,
            disbursementVoucherNo: ltoDisbursementVoucherNo,
            checkNo: ltoCheckNo,
            ltoAmount,
            dateRegistered: ltoDateRegistered ? (ltoDateRegistered as unknown as Date) : null,
            expiryDate: ltoExpiryDate ? (ltoExpiryDate as unknown as Date) : null,
            receiptFileId,
            crFileId,
            voucherFileId,
            emissionFileId,
            mvisrNo: ltoMvisrNo,
            mvisrDateInspected: ltoMvisrDateInspected ? (ltoMvisrDateInspected as unknown as Date) : null,
            mvisrFileId,
            documentStatus,
            status: ltoStatus,
            remarks: generatedRemarks,
          })
          .where(eq(schema.registrations.id, latestReg.id));
      }
    }

    // Process GSIS documents if renewing GSIS or both
    const gsisPendingItems: string[] = [];

    if (renewalType === "gsis" || renewalType === "both") {
      const gsisPolicyNo = String(formData.get("gsisPolicyNo") || "").trim() || null;
      const gsisCocNo = String(formData.get("gsisCocNo") || "").trim() || null;
      const gsisOrNo = String(formData.get("gsisOrNo") || "").trim() || null;
      const gsisDisbursementVoucherNo = String(formData.get("gsisDisbursementVoucherNo") || "").trim() || null;
      const gsisCheckNo = String(formData.get("gsisCheckNo") || "").trim() || null;
      const gsisAmount = String(formData.get("gsisAmount") || "").trim() || null;
      const gsisDateInsured = String(formData.get("gsisDateInsured") || "").trim() || null;
      const gsisExpiryDate = String(formData.get("gsisExpiryDate") || "").trim() || null;
      const gsisRemarks = String(formData.get("gsisRemarks") || "").trim() || null;

      const existingPolicyFileId = Number(formData.get("gsisPolicyExistingFileId") || 0) || null;
      const existingReceiptFileId = Number(formData.get("gsisReceiptExistingFileId") || 0) || null;
      const existingVoucherFileId = Number(formData.get("gsisVoucherExistingFileId") || 0) || null;

      const newPolicyFileId = await processUploadedDocument(formData.get("gsisPolicyFile"));
      const newReceiptFileId = await processUploadedDocument(formData.get("gsisReceiptFile"));
      const newVoucherFileId = await processUploadedDocument(formData.get("gsisVoucherFile"));

      const policyFileId = newPolicyFileId || existingPolicyFileId;
      const receiptFileId = newReceiptFileId || existingReceiptFileId;
      const voucherFileId = newVoucherFileId || existingVoucherFileId;

      // Mandatory for complete: Policy No & File, DV No & File, OR No & File
      if (!gsisDisbursementVoucherNo) gsisPendingItems.push("Disbursement Voucher (DV) No.");
      if (!voucherFileId) gsisPendingItems.push("Disbursement Voucher PDF");
      if (!gsisOrNo) gsisPendingItems.push("GSIS Official Receipt (OR) No.");
      if (!receiptFileId) gsisPendingItems.push("GSIS Official Receipt PDF");
      if (!gsisPolicyNo) gsisPendingItems.push("GSIS Policy Number");
      if (!policyFileId) gsisPendingItems.push("GSIS Policy / COC PDF");
      if (!gsisExpiryDate) gsisPendingItems.push("Policy Expiration Date");

      const isGsisDone = gsisPendingItems.length === 0;
      const documentStatus = isGsisDone ? "complete" : "pending_documents";

      let gsisStatus: "valid" | "expiring_soon" | "expired" = "valid";
      if (gsisExpiryDate) {
        const expiryTime = new Date(gsisExpiryDate).getTime();
        const now = Date.now();
        if (expiryTime < now) {
          gsisStatus = "expired";
        } else {
          const days = Math.ceil((expiryTime - now) / (1000 * 60 * 60 * 24));
          if (days <= 30) {
            gsisStatus = "expiring_soon";
          } else {
            gsisStatus = "valid";
          }
        }
      }

      let generatedRemarks = gsisRemarks;
      if (!isGsisDone) {
        const pendingNote = `Pending: ${gsisPendingItems.join(", ")}`;
        generatedRemarks = gsisRemarks ? `${gsisRemarks} • ${pendingNote}` : pendingNote;
      }

      const latestIns = await db.query.insurances.findFirst({
        where: (ins, { eq }) => eq(ins.vehicleId, vehicleId),
        orderBy: (ins, { desc }) => [desc(ins.id)],
      });

      const shouldInsertNewIns = !latestIns || latestIns.documentStatus === "complete";

      if (shouldInsertNewIns) {
        await db.insert(schema.insurances).values({
          vehicleId,
          policyNo: gsisPolicyNo,
          cocNo: gsisCocNo,
          gsisOrNo,
          disbursementVoucherNo: gsisDisbursementVoucherNo,
          checkNo: gsisCheckNo,
          gsisAmount,
          dateInsured: gsisDateInsured ? (gsisDateInsured as unknown as Date) : null,
          expiryDate: gsisExpiryDate ? (gsisExpiryDate as unknown as Date) : null,
          policyFileId,
          receiptFileId,
          voucherFileId,
          documentStatus,
          status: gsisStatus,
          remarks: generatedRemarks,
        });
      } else {
        await db
          .update(schema.insurances)
          .set({
            policyNo: gsisPolicyNo,
            cocNo: gsisCocNo,
            gsisOrNo,
            disbursementVoucherNo: gsisDisbursementVoucherNo,
            checkNo: gsisCheckNo,
            gsisAmount,
            dateInsured: gsisDateInsured ? (gsisDateInsured as unknown as Date) : null,
            expiryDate: gsisExpiryDate ? (gsisExpiryDate as unknown as Date) : null,
            policyFileId,
            receiptFileId,
            voucherFileId,
            documentStatus,
            status: gsisStatus,
            remarks: generatedRemarks,
          })
          .where(eq(schema.insurances.id, latestIns.id));
      }
    }

    // Evaluate vehicle overall compliance
    const currentReg = await db.query.registrations.findFirst({
      where: (regs, { eq }) => eq(regs.vehicleId, vehicleId),
      orderBy: (regs, { desc }) => [desc(regs.id)],
    });
    const currentIns = await db.query.insurances.findFirst({
      where: (ins, { eq }) => eq(ins.vehicleId, vehicleId),
      orderBy: (ins, { desc }) => [desc(ins.id)],
    });

    const isExempt = existingVehicle.status === "exempt_active" || existingVehicle.ownershipType === "donated";
    const regComplete = isExempt || (currentReg?.documentStatus === "complete" && currentReg?.status === "valid");
    const insComplete = currentIns?.documentStatus === "complete" && currentIns?.status === "valid";

    if (existingVehicle.status !== "under_repair" && existingVehicle.status !== "inactive") {
      if (isExempt) {
        await db
          .update(schema.vehicles)
          .set({ status: "exempt_active" })
          .where(eq(schema.vehicles.id, vehicleId));
      } else if (regComplete && insComplete) {
        await db
          .update(schema.vehicles)
          .set({ status: "compliant_active" })
          .where(eq(schema.vehicles.id, vehicleId));
      } else {
        await db
          .update(schema.vehicles)
          .set({ status: "expiring_soon" })
          .where(eq(schema.vehicles.id, vehicleId));
      }
    }

    revalidatePath("/vehicles");
    revalidatePath("/dashboard");

    const allPending = [...ltoPendingItems, ...gsisPendingItems];
    const isFullyComplete = allPending.length === 0;

    return {
      success: true,
      documentStatus: isFullyComplete ? "complete" : "pending_documents",
      pendingItems: allPending,
      message: isFullyComplete
        ? `All documents verified and recorded for ${existingVehicle.plateNo}. Vehicle is fully compliant.`
        : `Progress saved for ${existingVehicle.plateNo}. Pending: ${allPending.join(", ")}.`,
    };
  } catch (err: unknown) {
    console.error("saveRenewalProgressAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "A database error occurred while updating documents.",
    };
  }
}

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

export interface CreateVehicleResult {
  success: boolean;
  error?: string;
  fieldError?: {
    field:
      | keyof VehicleFormData
      | "image"
      | "frontImage"
      | "angleImage"
      | "sideImage"
      | "rearImage";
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

    // 1. Front View (supports "frontImage" or legacy "image")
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

    // 2. Front 3/4 Angle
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

    // 3. Side Profile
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

    // 4. Rear / Cargo Bed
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

    // Keep legacy imageId / imageUrl synchronized with primary front photo
    const imageId = frontImageId;
    const imageUrl = frontImageUrl;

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

export async function getDistinctBrandsAction(): Promise<string[]> {
  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      return Array.from(VEHICLE_BRANDS);
    }

    const rows = await db
      .selectDistinct({ brand: schema.vehicles.brand })
      .from(schema.vehicles);

    // Basic data cleaning: normalize, merge with standard brands, deduplicate
    const brandMap = new Map<string, string>();

    // Seed standard brands
    for (const b of VEHICLE_BRANDS) {
      const trimmed = b.trim();
      brandMap.set(trimmed.toLowerCase(), trimmed);
    }

    // Add existing database brands
    for (const row of rows) {
      if (row.brand) {
        const trimmed = row.brand.trim();
        if (trimmed.length > 0 && !brandMap.has(trimmed.toLowerCase())) {
          brandMap.set(trimmed.toLowerCase(), trimmed);
        }
      }
    }

    return Array.from(brandMap.values()).sort((a, b) => a.localeCompare(b));
  } catch (error) {
    console.error("Failed to fetch distinct vehicle brands:", error);
    return Array.from(VEHICLE_BRANDS);
  }
}
