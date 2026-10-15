"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq, desc, or } from "drizzle-orm";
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

      const regExpiryStr = toIsoDateString(latestReg?.expiryDate);
      const insExpiryStr = toIsoDateString(latestIns?.expiryDate);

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
        latestRegistration: latestReg
          ? {
              id: latestReg.id,
              registrationOrNo: latestReg.registrationOrNo,
              crNo: latestReg.crNo,
              mvFileNo: latestReg.mvFileNo,
              emissionOrNo: latestReg.emissionOrNo,
              disbursementVoucherNo: latestReg.disbursementVoucherNo,
              checkNo: latestReg.checkNo,
              ltoAmount: latestReg.ltoAmount,
              dateRegistered: toIsoDateString(latestReg.dateRegistered),
              expiryDate: regExpiryStr,
              receiptFileId: latestReg.receiptFileId,
              receiptFileUrl: getEncryptedFileUrl(latestReg.receiptFileId),
              receiptFileName: latestReg.receiptFileId ? fileMap.get(latestReg.receiptFileId)?.originalFilename : null,
              crFileId: latestReg.crFileId,
              crFileUrl: getEncryptedFileUrl(latestReg.crFileId),
              crFileName: latestReg.crFileId ? fileMap.get(latestReg.crFileId)?.originalFilename : null,
              voucherFileId: latestReg.voucherFileId,
              voucherFileUrl: getEncryptedFileUrl(latestReg.voucherFileId),
              voucherFileName: latestReg.voucherFileId ? fileMap.get(latestReg.voucherFileId)?.originalFilename : null,
              emissionFileId: latestReg.emissionFileId,
              emissionFileUrl: getEncryptedFileUrl(latestReg.emissionFileId),
              emissionFileName: latestReg.emissionFileId ? fileMap.get(latestReg.emissionFileId)?.originalFilename : null,
              documentStatus: (latestReg.documentStatus || "complete") as DocumentStatus,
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
              disbursementVoucherNo: latestIns.disbursementVoucherNo,
              checkNo: latestIns.checkNo,
              gsisAmount: latestIns.gsisAmount,
              dateInsured: toIsoDateString(latestIns.dateInsured),
              expiryDate: insExpiryStr,
              policyFileId: latestIns.policyFileId,
              policyFileUrl: getEncryptedFileUrl(latestIns.policyFileId),
              policyFileName: latestIns.policyFileId ? fileMap.get(latestIns.policyFileId)?.originalFilename : null,
              receiptFileId: latestIns.receiptFileId,
              receiptFileUrl: getEncryptedFileUrl(latestIns.receiptFileId),
              receiptFileName: latestIns.receiptFileId ? fileMap.get(latestIns.receiptFileId)?.originalFilename : null,
              voucherFileId: latestIns.voucherFileId,
              voucherFileUrl: getEncryptedFileUrl(latestIns.voucherFileId),
              voucherFileName: latestIns.voucherFileId ? fileMap.get(latestIns.voucherFileId)?.originalFilename : null,
              documentStatus: (latestIns.documentStatus || "complete") as DocumentStatus,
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

    const [latestReg] = await db
      .select()
      .from(schema.registrations)
      .where(eq(schema.registrations.vehicleId, v.id))
      .orderBy(desc(schema.registrations.id))
      .limit(1);

    const [latestIns] = await db
      .select()
      .from(schema.insurances)
      .where(eq(schema.insurances.vehicleId, v.id))
      .orderBy(desc(schema.insurances.id))
      .limit(1);

    const fileIds: number[] = [];
    if (v.imageId) fileIds.push(v.imageId);
    if (v.frontImageId) fileIds.push(v.frontImageId);
    if (v.angleImageId) fileIds.push(v.angleImageId);
    if (v.sideImageId) fileIds.push(v.sideImageId);
    if (v.rearImageId) fileIds.push(v.rearImageId);
    if (latestReg?.receiptFileId) fileIds.push(latestReg.receiptFileId);
    if (latestReg?.crFileId) fileIds.push(latestReg.crFileId);
    if (latestReg?.voucherFileId) fileIds.push(latestReg.voucherFileId);
    if (latestIns?.policyFileId) fileIds.push(latestIns.policyFileId);
    if (latestIns?.receiptFileId) fileIds.push(latestIns.receiptFileId);
    if (latestIns?.voucherFileId) fileIds.push(latestIns.voucherFileId);

    const fileMap = new Map<number, typeof schema.files.$inferSelect>();
    if (fileIds.length > 0) {
      const allFiles = await db.select().from(schema.files);
      for (const f of allFiles) {
        if (fileIds.includes(f.id)) {
          fileMap.set(f.id, f);
        }
      }
    }

    const regExpiryStr = toIsoDateString(latestReg?.expiryDate);
    const insExpiryStr = toIsoDateString(latestIns?.expiryDate);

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
      latestRegistration: latestReg
        ? {
            id: latestReg.id,
            registrationOrNo: latestReg.registrationOrNo,
            crNo: latestReg.crNo,
            mvFileNo: latestReg.mvFileNo,
            emissionOrNo: latestReg.emissionOrNo,
            disbursementVoucherNo: latestReg.disbursementVoucherNo,
            checkNo: latestReg.checkNo,
            ltoAmount: latestReg.ltoAmount,
            dateRegistered: toIsoDateString(latestReg.dateRegistered),
            expiryDate: regExpiryStr,
            receiptFileId: latestReg.receiptFileId,
            receiptFileUrl: getEncryptedFileUrl(latestReg.receiptFileId),
            receiptFileName: latestReg.receiptFileId ? fileMap.get(latestReg.receiptFileId)?.originalFilename : null,
            crFileId: latestReg.crFileId,
            crFileUrl: getEncryptedFileUrl(latestReg.crFileId),
            crFileName: latestReg.crFileId ? fileMap.get(latestReg.crFileId)?.originalFilename : null,
            voucherFileId: latestReg.voucherFileId,
            voucherFileUrl: getEncryptedFileUrl(latestReg.voucherFileId),
            voucherFileName: latestReg.voucherFileId ? fileMap.get(latestReg.voucherFileId)?.originalFilename : null,
            emissionFileId: latestReg.emissionFileId,
            emissionFileUrl: getEncryptedFileUrl(latestReg.emissionFileId),
            emissionFileName: latestReg.emissionFileId ? fileMap.get(latestReg.emissionFileId)?.originalFilename : null,
            documentStatus: (latestReg.documentStatus || "complete") as DocumentStatus,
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
            disbursementVoucherNo: latestIns.disbursementVoucherNo,
            checkNo: latestIns.checkNo,
            gsisAmount: latestIns.gsisAmount,
            dateInsured: toIsoDateString(latestIns.dateInsured),
            expiryDate: insExpiryStr,
            policyFileId: latestIns.policyFileId,
            policyFileUrl: getEncryptedFileUrl(latestIns.policyFileId),
            policyFileName: latestIns.policyFileId ? fileMap.get(latestIns.policyFileId)?.originalFilename : null,
            receiptFileId: latestIns.receiptFileId,
            receiptFileUrl: getEncryptedFileUrl(latestIns.receiptFileId),
            receiptFileName: latestIns.receiptFileId ? fileMap.get(latestIns.receiptFileId)?.originalFilename : null,
            voucherFileId: latestIns.voucherFileId,
            voucherFileUrl: getEncryptedFileUrl(latestIns.voucherFileId),
            voucherFileName: latestIns.voucherFileId ? fileMap.get(latestIns.voucherFileId)?.originalFilename : null,
            documentStatus: (latestIns.documentStatus || "complete") as DocumentStatus,
            status: latestIns.status as InsuranceStatus,
            remarks: latestIns.remarks,
            daysRemaining: insDaysRemaining,
          }
        : null,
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

    const vehicleId = Number(formData.get("vehicleId"));
    if (!vehicleId || isNaN(vehicleId)) {
      return { success: false, error: "Please select a vehicle from the fleet." };
    }

    const existingVehicle = await db.query.vehicles.findFirst({
      where: (vehicles, { eq }) => eq(vehicles.id, vehicleId),
    });

    if (!existingVehicle) {
      return { success: false, error: "Selected vehicle could not be found." };
    }

    const renewalType = String(formData.get("renewalType") || "lto");

    // Process LTO documents if renewing LTO or both
    const ltoPendingItems: string[] = [];

    if (renewalType === "lto" || renewalType === "both") {
      const ltoRegistrationOrNo = String(formData.get("ltoRegistrationOrNo") || "").trim() || null;
      const ltoCrNo = String(formData.get("ltoCrNo") || "").trim() || null;
      const ltoEmissionOrNo = String(formData.get("ltoEmissionOrNo") || "").trim() || null;
      const ltoDisbursementVoucherNo = String(formData.get("ltoDisbursementVoucherNo") || "").trim() || null;
      const ltoCheckNo = String(formData.get("ltoCheckNo") || "").trim() || null;
      const ltoAmount = String(formData.get("ltoAmount") || "").trim() || null;
      const ltoDateRegistered = String(formData.get("ltoDateRegistered") || "").trim() || null;
      const ltoExpiryDate = String(formData.get("ltoExpiryDate") || "").trim() || null;
      const ltoRemarks = String(formData.get("ltoRemarks") || "").trim() || null;

      const existingReceiptFileId = Number(formData.get("ltoReceiptExistingFileId") || 0) || null;
      const existingCrFileId = Number(formData.get("ltoCrExistingFileId") || 0) || null;
      const existingVoucherFileId = Number(formData.get("ltoVoucherExistingFileId") || 0) || null;
      const existingEmissionFileId = Number(formData.get("ltoEmissionExistingFileId") || 0) || null;

      const newReceiptFileId = await processUploadedDocument(formData.get("ltoReceiptFile"));
      const newCrFileId = await processUploadedDocument(formData.get("ltoCrFile"));
      const newVoucherFileId = await processUploadedDocument(formData.get("ltoVoucherFile"));
      const newEmissionFileId = await processUploadedDocument(formData.get("ltoEmissionFile"));

      const receiptFileId = newReceiptFileId || existingReceiptFileId;
      const crFileId = newCrFileId || existingCrFileId;
      const voucherFileId = newVoucherFileId || existingVoucherFileId;
      const emissionFileId = newEmissionFileId || existingEmissionFileId;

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
          documentStatus,
          status: "valid",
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
            documentStatus,
            status: "valid",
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
          status: "valid",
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
            status: "valid",
            remarks: generatedRemarks,
          })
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
    const regComplete = isExempt || currentReg?.documentStatus === "complete";
    const insComplete = currentIns?.documentStatus === "complete";

    if (regComplete && insComplete && existingVehicle.status !== "under_repair") {
      await db
        .update(schema.vehicles)
        .set({ status: "compliant_active" })
        .where(eq(schema.vehicles.id, vehicleId));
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
      status: "compliant_active",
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
    return {
      success: false,
      error: "An unexpected database error occurred while creating the vehicle.",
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
