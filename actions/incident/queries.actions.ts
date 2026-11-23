"use server";

import { redirect } from "next/navigation";
import { eq, desc, and, inArray } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { checkDatabaseConnection } from "@/lib/db-health";
import type {
  InsuredVehicleWithIncident,
  IncidentRecordWithDetails,
  IncidentKpiStats,
  IncidentSeverity,
  IncidentStatus,
} from "@/types/incident.types";
import { calculateDaysRemaining, toIsoDate } from "./incident.helpers";

/**
 * Fetches all active drivers registered in the system.
 */
export async function getActiveDriversAction(): Promise<
  Array<{ id: number; fullName: string; licenseNo: string | null }>
> {
  try {
    const drivers = await db
      .select({
        id: schema.users.id,
        fullName: schema.users.fullName,
        licenseNo: schema.users.licenseNo,
      })
      .from(schema.users)
      .where(and(eq(schema.users.role, "driver"), eq(schema.users.isActive, true)));
    return drivers;
  } catch (err) {
    console.error("Failed to load active drivers:", err);
    return [];
  }
}

/**
 * Fetches insured vehicles along with their latest incident report status.
 */
export async function getInsuredVehiclesWithIncidentsAction(): Promise<
  InsuredVehicleWithIncident[]
> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const allVehicles = await db
    .select()
    .from(schema.vehicles)
    .orderBy(desc(schema.vehicles.id));

  const allOffices = await db.select().from(schema.offices);
  const officeMap = new Map(allOffices.map((o) => [o.id, o]));

  const allInsurances = await db
    .select()
    .from(schema.insurances)
    .orderBy(desc(schema.insurances.id));

  const latestInsuranceMap = new Map<number, typeof schema.insurances.$inferSelect>();
  for (const ins of allInsurances) {
    if (!latestInsuranceMap.has(ins.vehicleId)) {
      latestInsuranceMap.set(ins.vehicleId, ins);
    }
  }

  const activeIncidents = await db
    .select()
    .from(schema.incidentReports)
    .where(
      inArray(schema.incidentReports.status, ["for_gsis_approval", "under_repair"])
    )
    .orderBy(desc(schema.incidentReports.id));

  const activeIncidentMap = new Map<number, typeof schema.incidentReports.$inferSelect>();
  for (const inc of activeIncidents) {
    if (!activeIncidentMap.has(inc.vehicleId)) {
      activeIncidentMap.set(inc.vehicleId, inc);
    }
  }

  const results: InsuredVehicleWithIncident[] = [];

  for (const v of allVehicles) {
    const ins = latestInsuranceMap.get(v.id) || null;
    const office = v.officeId ? officeMap.get(v.officeId) || null : null;
    const activeInc = activeIncidentMap.get(v.id) || null;

    const expiryStr = toIsoDate(ins?.expiryDate);
    const daysRemaining = calculateDaysRemaining(expiryStr);

    const isEffective = Boolean(
      ins &&
        (ins.status === "valid" ||
          ins.status === "expiring_soon" ||
          ins.status === "one_time_initial" ||
          (daysRemaining !== null && daysRemaining >= -30))
    );

    if (isEffective) {
      results.push({
        id: v.id,
        plateNo: v.plateNo,
        chassisNo: v.chassisNo,
        brand: v.brand,
        model: v.model,
        yearModel: v.yearModel,
        vehicleType: v.vehicleType,
        color: v.color,
        assignedOffice: v.assignedOffice,
        officeName: office?.officeName,
        status: v.status,
        imageUrl: v.imageUrl || getEncryptedFileUrl(v.imageId),
        insuranceId: ins?.id || null,
        policyNo: ins?.policyNo || null,
        cocNo: ins?.cocNo || null,
        insuranceExpiryDate: expiryStr,
        insuranceDaysRemaining: daysRemaining,
        insuranceStatus: ins?.status || null,
        isInsuranceEffective: true,

        activeIncidentId: activeInc?.id || null,
        activeIncidentNumber: activeInc?.incidentNumber || null,
        activeIncidentType: activeInc?.incidentType || null,
        activeIncidentDate: toIsoDate(activeInc?.incidentDate),
        activeIncidentSeverity: (activeInc?.severity as IncidentSeverity) || null,
        activeIncidentStatus: (activeInc?.status as IncidentStatus) || null,
        hasActiveIncident: Boolean(activeInc),
        createdAt: toIsoDate(v.createdAt) || undefined,
      });
    }
  }

  return results;
}

/**
 * Fetches incident reports (defaults to active GSIS approval or under repair items).
 */
export async function getIncidentRecordsAction(
  filter: "active" | "all" = "active"
): Promise<IncidentRecordWithDetails[]> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const reports =
    filter === "active"
      ? await db
          .select()
          .from(schema.incidentReports)
          .where(
            inArray(schema.incidentReports.status, ["for_gsis_approval", "under_repair"])
          )
          .orderBy(desc(schema.incidentReports.id))
      : await db
          .select()
          .from(schema.incidentReports)
          .orderBy(desc(schema.incidentReports.id));

  if (reports.length === 0) {
    return [];
  }

  const allVehicles = await db.select().from(schema.vehicles);
  const vehicleMap = new Map(allVehicles.map((v) => [v.id, v]));

  const allInsurances = await db.select().from(schema.insurances);
  const insuranceMap = new Map(allInsurances.map((i) => [i.id, i]));

  const allFiles = await db.select().from(schema.files);
  const fileMap = new Map(allFiles.map((f) => [f.id, f]));

  return reports.map((r: typeof schema.incidentReports.$inferSelect) => {
    const v = vehicleMap.get(r.vehicleId);
    const ins = r.insuranceId ? insuranceMap.get(r.insuranceId) : null;

    const reportFile = r.reportFileId ? fileMap.get(r.reportFileId) : null;
    const gsisReceipt = r.gsisReceiptFileId ? fileMap.get(r.gsisReceiptFileId) : null;
    const repairReceipt = r.repairReceiptFileId ? fileMap.get(r.repairReceiptFileId) : null;
    const compDoc = r.completionDocFileId ? fileMap.get(r.completionDocFileId) : null;

    return {
      id: r.id,
      incidentNumber: r.incidentNumber,
      vehicleId: r.vehicleId,
      plateNo: v?.plateNo || "Unknown",
      vehicleName: v ? `${v.brand} ${v.model}` : "Unknown Vehicle",
      chassisNo: v?.chassisNo || "N/A",
      assignedOffice: v?.assignedOffice || "N/A",
      insuranceId: r.insuranceId,
      policyNo: ins?.policyNo || "N/A",
      driverName: r.driverName,
      reportedBy: r.reportedBy,
      incidentDate: toIsoDate(r.incidentDate) || "",
      incidentTime: r.incidentTime,
      location: r.location,
      incidentType: r.incidentType,
      severity: r.severity as IncidentSeverity,
      description: r.description,
      status: r.status as IncidentStatus,

      reportFileId: r.reportFileId,
      reportFileUrl: getEncryptedFileUrl(r.reportFileId),
      reportFileName: reportFile?.originalFilename || null,

      damageImageId: r.damageImageId,
      damageImageUrl: getEncryptedFileUrl(r.damageImageId),
      damageImage2Id: r.damageImage2Id,
      damageImage2Url: getEncryptedFileUrl(r.damageImage2Id),

      gsisApprovalDate: toIsoDate(r.gsisApprovalDate),
      gsisFundAmount: r.gsisFundAmount,
      gsisCheckOrNo: r.gsisCheckOrNo,
      gsisReceiptFileId: r.gsisReceiptFileId,
      gsisReceiptFileUrl: getEncryptedFileUrl(r.gsisReceiptFileId),
      gsisReceiptFileName: gsisReceipt?.originalFilename || null,
      gsisRemarks: r.gsisRemarks,

      repairedDate: toIsoDate(r.repairedDate),
      repairShop: r.repairShop,
      repairCost: r.repairCost,
      repairInvoiceNo: r.repairInvoiceNo,
      repairReceiptFileId: r.repairReceiptFileId,
      repairReceiptFileUrl: getEncryptedFileUrl(r.repairReceiptFileId),
      repairReceiptFileName: repairReceipt?.originalFilename || null,

      completionDocFileId: r.completionDocFileId,
      completionDocFileUrl: getEncryptedFileUrl(r.completionDocFileId),
      completionDocFileName: compDoc?.originalFilename || null,

      resolutionRemarks: r.resolutionRemarks,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

/**
 * Fetches a single incident report record by its numerical ID.
 */
export async function getIncidentRecordByIdAction(
  id: number
): Promise<IncidentRecordWithDetails | null> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const [r] = await db
    .select()
    .from(schema.incidentReports)
    .where(eq(schema.incidentReports.id, id))
    .limit(1);

  if (!r) {
    return null;
  }

  const [v] = await db
    .select()
    .from(schema.vehicles)
    .where(eq(schema.vehicles.id, r.vehicleId))
    .limit(1);

  const ins = r.insuranceId
    ? (
        await db
          .select()
          .from(schema.insurances)
          .where(eq(schema.insurances.id, r.insuranceId))
          .limit(1)
      )[0]
    : null;

  const fileIds = [
    r.reportFileId,
    r.damageImageId,
    r.damageImage2Id,
    r.gsisReceiptFileId,
    r.repairReceiptFileId,
    r.completionDocFileId,
  ].filter((fid): fid is number => fid != null);

  const fileMap = new Map<number, typeof schema.files.$inferSelect>();
  if (fileIds.length > 0) {
    const files = await db
      .select()
      .from(schema.files)
      .where(inArray(schema.files.id, fileIds));
    files.forEach((f) => fileMap.set(f.id, f));
  }

  const reportFile = r.reportFileId ? fileMap.get(r.reportFileId) : null;
  const gsisReceipt = r.gsisReceiptFileId ? fileMap.get(r.gsisReceiptFileId) : null;
  const repairReceipt = r.repairReceiptFileId ? fileMap.get(r.repairReceiptFileId) : null;
  const compDoc = r.completionDocFileId ? fileMap.get(r.completionDocFileId) : null;

  return {
    id: r.id,
    incidentNumber: r.incidentNumber,
    vehicleId: r.vehicleId,
    plateNo: v?.plateNo || "Unknown",
    vehicleName: v ? `${v.brand} ${v.model}` : "Unknown Vehicle",
    chassisNo: v?.chassisNo || "N/A",
    assignedOffice: v?.assignedOffice || "N/A",
    insuranceId: r.insuranceId,
    policyNo: ins?.policyNo || "N/A",
    driverName: r.driverName,
    reportedBy: r.reportedBy,
    incidentDate: toIsoDate(r.incidentDate) || "",
    incidentTime: r.incidentTime,
    location: r.location,
    incidentType: r.incidentType,
    severity: r.severity as IncidentSeverity,
    description: r.description,
    status: r.status as IncidentStatus,

    reportFileId: r.reportFileId,
    reportFileUrl: getEncryptedFileUrl(r.reportFileId),
    reportFileName: reportFile?.originalFilename || null,

    damageImageId: r.damageImageId,
    damageImageUrl: getEncryptedFileUrl(r.damageImageId),
    damageImage2Id: r.damageImage2Id,
    damageImage2Url: getEncryptedFileUrl(r.damageImage2Id),

    gsisApprovalDate: toIsoDate(r.gsisApprovalDate),
    gsisFundAmount: r.gsisFundAmount,
    gsisCheckOrNo: r.gsisCheckOrNo,
    gsisReceiptFileId: r.gsisReceiptFileId,
    gsisReceiptFileUrl: getEncryptedFileUrl(r.gsisReceiptFileId),
    gsisReceiptFileName: gsisReceipt?.originalFilename || null,
    gsisRemarks: r.gsisRemarks,

    repairedDate: toIsoDate(r.repairedDate),
    repairShop: r.repairShop,
    repairCost: r.repairCost,
    repairInvoiceNo: r.repairInvoiceNo,
    repairReceiptFileId: r.repairReceiptFileId,
    repairReceiptFileUrl: getEncryptedFileUrl(r.repairReceiptFileId),
    repairReceiptFileName: repairReceipt?.originalFilename || null,

    completionDocFileId: r.completionDocFileId,
    completionDocFileUrl: getEncryptedFileUrl(r.completionDocFileId),
    completionDocFileName: compDoc?.originalFilename || null,

    resolutionRemarks: r.resolutionRemarks,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/**
 * Calculates summary KPI statistics for the Incident Reports page.
 */
export async function getIncidentKpiStatsAction(): Promise<IncidentKpiStats> {
  try {
    const insuredVehicles = await getInsuredVehiclesWithIncidentsAction();
    const allIncidents = await db.select().from(schema.incidentReports);

    const forGsisApprovalCount = allIncidents.filter(
      (inc) => inc.status === "for_gsis_approval"
    ).length;

    const underRepairCount = Math.max(
      allIncidents.filter((inc) => inc.status === "under_repair").length,
      insuredVehicles.filter(
        (v) => v.status === "under_repair" || v.activeIncidentStatus === "under_repair"
      ).length
    );

    const repairedVehicles = allIncidents.filter(
      (inc) => inc.status === "repaired" || inc.status === "closed"
    ).length;

    return {
      totalInsuredVehicles: insuredVehicles.length,
      forGsisApprovalCount,
      underRepairCount,
      vehiclesUnderRepair: underRepairCount,
      repairedVehicles,
      totalIncidents: allIncidents.length,
    };
  } catch (err) {
    console.error("Failed to calculate incident KPIs:", err);
    return {
      totalInsuredVehicles: 0,
      forGsisApprovalCount: 0,
      underRepairCount: 0,
      vehiclesUnderRepair: 0,
      repairedVehicles: 0,
      totalIncidents: 0,
    };
  }
}
