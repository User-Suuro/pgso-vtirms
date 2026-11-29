"use server";

import { redirect } from "next/navigation";
import { eq, desc, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkDatabaseConnection } from "@/lib/db-health";
import { VEHICLE_BRANDS } from "@/schemas/vehicle.schema";
import { sanitizeFileUrl } from "@/lib/file-security";
import { getVehicleActivityLogs } from "@/lib/vehicle-activity";
import type { VehicleWithDetails, VehicleStatus } from "@/types/vehicle.types";
import {
  calculateDaysRemaining,
  formatInsuranceInfo,
  formatRegistrationInfo,
  toIsoDateString,
} from "./vehicle.helpers";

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
    if (latestReg?.obrFileId) fileIds.push(latestReg.obrFileId);
    if (latestReg?.quotationFileId) fileIds.push(latestReg.quotationFileId);
    if (latestReg?.emissionFileId) fileIds.push(latestReg.emissionFileId);
    if (latestReg?.mvisrFileId) fileIds.push(latestReg.mvisrFileId);
    if (expiringReg?.receiptFileId) fileIds.push(expiringReg.receiptFileId);
    if (expiringReg?.crFileId) fileIds.push(expiringReg.crFileId);
    if (expiringReg?.voucherFileId) fileIds.push(expiringReg.voucherFileId);
    if (expiringReg?.obrFileId) fileIds.push(expiringReg.obrFileId);
    if (expiringReg?.quotationFileId) fileIds.push(expiringReg.quotationFileId);
    if (expiringReg?.emissionFileId) fileIds.push(expiringReg.emissionFileId);
    if (expiringReg?.mvisrFileId) fileIds.push(expiringReg.mvisrFileId);
    if (latestIns?.policyFileId) fileIds.push(latestIns.policyFileId);
    if (latestIns?.receiptFileId) fileIds.push(latestIns.receiptFileId);
    if (latestIns?.voucherFileId) fileIds.push(latestIns.voucherFileId);
    if (latestIns?.obrFileId) fileIds.push(latestIns.obrFileId);
    if (latestIns?.transmittalFileId) fileIds.push(latestIns.transmittalFileId);
    if (latestIns?.quotationFileId) fileIds.push(latestIns.quotationFileId);
    if (latestIns?.bankTransferFileId) fileIds.push(latestIns.bankTransferFileId);
    if (expiringIns?.policyFileId) fileIds.push(expiringIns.policyFileId);
    if (expiringIns?.receiptFileId) fileIds.push(expiringIns.receiptFileId);
    if (expiringIns?.voucherFileId) fileIds.push(expiringIns.voucherFileId);
    if (expiringIns?.obrFileId) fileIds.push(expiringIns.obrFileId);
    if (expiringIns?.transmittalFileId) fileIds.push(expiringIns.transmittalFileId);
    if (expiringIns?.quotationFileId) fileIds.push(expiringIns.quotationFileId);
    if (expiringIns?.bankTransferFileId) fileIds.push(expiringIns.bankTransferFileId);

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

    const activityLogs = await getVehicleActivityLogs(v.id);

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
      activityLogs,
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
