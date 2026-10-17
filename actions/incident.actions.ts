"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, desc, and, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { saveFile } from "@/lib/file-storage";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getSession } from "@/lib/auth";
import {
  fileIncidentSchema,
  approveGsisFundSchema,
  completeRepairSchema,
} from "@/schemas/incident-report.schema";
import type {
  InsuredVehicleWithIncident,
  IncidentRecordWithDetails,
  IncidentKpiStats,
  IncidentSeverity,
  IncidentStatus,
} from "@/types/incident.types";

/**
 * Helper to process an uploaded file item from FormData and save it via saveFile.
 */
async function processUploadedFile(
  fileItem: unknown,
  storageType: "documents" | "images" = "documents"
): Promise<number | null> {
  if (
    fileItem &&
    typeof fileItem === "object" &&
    "arrayBuffer" in fileItem &&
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
      mimeType: file.type || (storageType === "images" ? "image/jpeg" : "application/pdf"),
      type: storageType,
    });
    return storedFile.id;
  }
  return null;
}

function toIsoDate(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === "string") return val.split("T")[0];
  if (val instanceof Date) return val.toISOString().split("T")[0];
  return null;
}

function calculateDaysRemaining(expiryStr: string | null): number | null {
  if (!expiryStr) return null;
  const expiry = new Date(expiryStr);
  if (isNaN(expiry.getTime())) return null;
  const now = new Date();
  const diffTime = expiry.getTime() - now.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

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

  // Fetch active incidents (for_gsis_approval or under_repair)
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
 * Fetches incident reports.
 * Per user requirement: Defaults to only listing incidents that are
 * "under repair" or "in insurance process" (for_gsis_approval).
 * An optional showAll parameter is provided for auditing archive views.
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

      // Stage 2
      gsisApprovalDate: toIsoDate(r.gsisApprovalDate),
      gsisFundAmount: r.gsisFundAmount,
      gsisCheckOrNo: r.gsisCheckOrNo,
      gsisReceiptFileId: r.gsisReceiptFileId,
      gsisReceiptFileUrl: getEncryptedFileUrl(r.gsisReceiptFileId),
      gsisReceiptFileName: gsisReceipt?.originalFilename || null,
      gsisRemarks: r.gsisRemarks,

      // Stage 3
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

    // Stage 2
    gsisApprovalDate: toIsoDate(r.gsisApprovalDate),
    gsisFundAmount: r.gsisFundAmount,
    gsisCheckOrNo: r.gsisCheckOrNo,
    gsisReceiptFileId: r.gsisReceiptFileId,
    gsisReceiptFileUrl: getEncryptedFileUrl(r.gsisReceiptFileId),
    gsisReceiptFileName: gsisReceipt?.originalFilename || null,
    gsisRemarks: r.gsisRemarks,

    // Stage 3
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

/**
 * Stage 1: Files a new incident report.
 * Automatically takes reporting officer from login session.
 * Supports multiple drivers selected.
 * Sets initial status to 'for_gsis_approval' (For GSIS Approval / Auditing).
 */
export async function fileIncidentReportAction(
  formData: FormData
): Promise<{
  success: boolean;
  incidentNumber?: string;
  error?: string;
}> {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Authentication required to file incident reports." };
    }

    const driverNamesRaw = formData.get("driverNames");
    let driverNamesArray: string[] = [];
    if (typeof driverNamesRaw === "string") {
      try {
        const parsed = JSON.parse(driverNamesRaw);
        if (Array.isArray(parsed)) driverNamesArray = parsed;
        else driverNamesArray = [driverNamesRaw];
      } catch {
        driverNamesArray = driverNamesRaw.split(",").map((s) => s.trim()).filter(Boolean);
      }
    }

    const vehicleIdRaw = formData.get("vehicleId");
    const vehicleId = vehicleIdRaw ? Number(vehicleIdRaw) : undefined;

    const rawData = {
      vehicleId,
      incidentDate: formData.get("incidentDate"),
      incidentTime: formData.get("incidentTime") || undefined,
      location: formData.get("location"),
      driverNames: driverNamesArray,
      incidentType: formData.get("incidentType"),
      severity: formData.get("severity"),
      description: formData.get("description"),
      estimatedCost: formData.get("estimatedCost") || undefined,
      travelOrderMode: formData.get("travelOrderMode") || "no_travel_order",
      travelOrderNo: (formData.get("travelOrderNo") as string) || undefined,
      noTravelOrderReason: (formData.get("noTravelOrderReason") as string) || undefined,
    };

    const parsed = fileIncidentSchema.safeParse(rawData);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || "Validation failed";
      return { success: false, error: firstError };
    }

    const { data } = parsed;

    const [vehicle] = await db
      .select()
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, data.vehicleId))
      .limit(1);

    if (!vehicle) {
      return { success: false, error: "Selected vehicle does not exist." };
    }

    const [insurance] = await db
      .select()
      .from(schema.insurances)
      .where(eq(schema.insurances.vehicleId, data.vehicleId))
      .orderBy(desc(schema.insurances.id))
      .limit(1);

    // Backing files: Police blotter / driver affidavit (required)
    const reportFileItem = formData.get("reportFile");
    const reportFileId = await processUploadedFile(reportFileItem, "documents");
    if (!reportFileId) {
      return {
        success: false,
        error: "Incident Report document (Police Blotter, Driver Affidavit, or Incident Report Form) is required.",
      };
    }

    // Damage photo 1 (required)
    const damageImageItem = formData.get("damageImage");
    const damageImageId = await processUploadedFile(damageImageItem, "images");
    if (!damageImageId) {
      return {
        success: false,
        error: "Primary damage photograph showing vehicle exterior damage is required.",
      };
    }

    // Damage photo 2 (optional)
    const damageImage2Item = formData.get("damageImage2");
    const damageImage2Id = await processUploadedFile(damageImage2Item, "images");

    // Generate sequence INC-YYYY-XXXX
    const currentYear = new Date().getFullYear();
    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.incidentReports);
    const nextSeq = String((countResult[0]?.count || 0) + 1).padStart(4, "0");
    const incidentNumber = `INC-${currentYear}-${nextSeq}`;

    // Join driver names
    const driverNameString = data.driverNames.join(", ");

    // Insert Incident Report in Stage 1: 'for_gsis_approval'
    await db.insert(schema.incidentReports).values({
      incidentNumber,
      vehicleId: data.vehicleId,
      insuranceId: insurance?.id || null,
      driverName: driverNameString,
      reportedBy: session.fullName, // From active login session
      incidentDate: new Date(data.incidentDate),
      incidentTime: data.incidentTime || null,
      location: data.location,
      incidentType: data.incidentType,
      severity: data.severity,
      description: data.description,
      status: "for_gsis_approval", // Stage 1
      reportFileId,
      damageImageId,
      damageImage2Id,
    });

    revalidatePath("/incident-reports");
    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${vehicle.chassisNo}`);
    revalidatePath("/dashboard");

    return {
      success: true,
      incidentNumber,
    };
  } catch (err: unknown) {
    console.error("Failed to file incident report:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to file incident report.",
    };
  }
}

/**
 * Stage 2: GSIS Approves and releases funds for repair.
 * User submits the GSIS Official Receipt (OR) / Disbursement Voucher document,
 * approved fund amount, and check/OR number.
 * Transitions incident report and vehicle status to 'under_repair'.
 */
export async function approveGsisFundAction(
  formData: FormData
): Promise<{
  success: boolean;
  incidentNumber?: string;
  error?: string;
}> {
  try {
    const rawData = {
      incidentId: Number(formData.get("incidentId")),
      gsisApprovalDate: formData.get("gsisApprovalDate"),
      gsisFundAmount: formData.get("gsisFundAmount"),
      gsisCheckOrNo: formData.get("gsisCheckOrNo"),
      gsisRemarks: formData.get("gsisRemarks") || undefined,
    };

    const parsed = approveGsisFundSchema.safeParse(rawData);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || "Validation failed";
      return { success: false, error: firstError };
    }

    const { data } = parsed;

    const [incident] = await db
      .select()
      .from(schema.incidentReports)
      .where(eq(schema.incidentReports.id, data.incidentId))
      .limit(1);

    if (!incident) {
      return { success: false, error: "Incident report not found." };
    }

    // GSIS Official Receipt / Disbursement document is required
    const receiptFileItem = formData.get("gsisReceiptFile");
    const gsisReceiptFileId = await processUploadedFile(receiptFileItem, "documents");
    if (!gsisReceiptFileId) {
      return {
        success: false,
        error: "GSIS Official Receipt (OR) or Disbursement Voucher document is required as backing proof.",
      };
    }

    // Update incident to Stage 2: 'under_repair'
    await db
      .update(schema.incidentReports)
      .set({
        status: "under_repair",
        gsisApprovalDate: new Date(data.gsisApprovalDate),
        gsisFundAmount: data.gsisFundAmount,
        gsisCheckOrNo: data.gsisCheckOrNo,
        gsisReceiptFileId,
        gsisRemarks: data.gsisRemarks || null,
      })
      .where(eq(schema.incidentReports.id, data.incidentId));

    // Update vehicle status to 'under_repair'
    await db
      .update(schema.vehicles)
      .set({ status: "under_repair" })
      .where(eq(schema.vehicles.id, incident.vehicleId));

    const [vehicle] = await db
      .select()
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, incident.vehicleId))
      .limit(1);

    revalidatePath("/incident-reports");
    revalidatePath("/vehicles");
    if (vehicle) revalidatePath(`/vehicles/${vehicle.chassisNo}`);
    revalidatePath("/dashboard");

    return {
      success: true,
      incidentNumber: incident.incidentNumber,
    };
  } catch (err: unknown) {
    console.error("Failed to approve GSIS fund:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record GSIS fund approval.",
    };
  }
}

/**
 * Stage 3: Vehicle repair is completed by shop/place.
 * User submits the Shop Official Receipt (OR), final cost, and inspection notes.
 * Marks incident as 'repaired' and restores vehicle status to 'compliant_active'.
 */
export async function completeVehicleRepairAction(
  formData: FormData
): Promise<{
  success: boolean;
  plateNo?: string;
  error?: string;
}> {
  try {
    const rawData = {
      incidentId: Number(formData.get("incidentId")),
      repairedDate: formData.get("repairedDate"),
      repairShop: formData.get("repairShop"),
      repairCost: formData.get("repairCost"),
      repairInvoiceNo: formData.get("repairInvoiceNo"),
      resolutionRemarks: formData.get("resolutionRemarks"),
    };

    const parsed = completeRepairSchema.safeParse(rawData);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || "Validation failed";
      return { success: false, error: firstError };
    }

    const { data } = parsed;

    const [incident] = await db
      .select()
      .from(schema.incidentReports)
      .where(eq(schema.incidentReports.id, data.incidentId))
      .limit(1);

    if (!incident) {
      return { success: false, error: "Incident report record not found." };
    }

    // Shop Official Receipt (OR) document is required
    const receiptFileItem = formData.get("repairReceiptFile");
    const repairReceiptFileId = await processUploadedFile(receiptFileItem, "documents");
    if (!repairReceiptFileId) {
      return {
        success: false,
        error: "Shop Official Receipt (OR) from the repair facility is required as backing proof.",
      };
    }

    const compDocItem = formData.get("completionDocFile");
    const completionDocFileId = await processUploadedFile(compDocItem, "documents");

    // Update incident report to Stage 3: 'repaired'
    await db
      .update(schema.incidentReports)
      .set({
        status: "repaired",
        repairedDate: new Date(data.repairedDate),
        repairShop: data.repairShop,
        repairCost: data.repairCost,
        repairInvoiceNo: data.repairInvoiceNo,
        repairReceiptFileId,
        completionDocFileId,
        resolutionRemarks: data.resolutionRemarks,
      })
      .where(eq(schema.incidentReports.id, data.incidentId));

    const [vehicle] = await db
      .select()
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, incident.vehicleId))
      .limit(1);

    if (vehicle) {
      const otherActiveIncidents = await db
        .select()
        .from(schema.incidentReports)
        .where(
          and(
            eq(schema.incidentReports.vehicleId, vehicle.id),
            inArray(schema.incidentReports.status, ["for_gsis_approval", "under_repair"]),
            sql`${schema.incidentReports.id} != ${incident.id}`
          )
        );

      if (otherActiveIncidents.length === 0) {
        const latestReg = await db.query.registrations.findFirst({
          where: (regs, { eq }) => eq(regs.vehicleId, vehicle.id),
          orderBy: (regs, { desc }) => [desc(regs.id)],
        });
        const latestIns = await db.query.insurances.findFirst({
          where: (ins, { eq }) => eq(ins.vehicleId, vehicle.id),
          orderBy: (ins, { desc }) => [desc(ins.id)],
        });
        const isExempt = vehicle.status === "exempt_active" || vehicle.ownershipType === "donated";
        const regComplete = isExempt || (latestReg?.documentStatus === "complete" && latestReg?.status === "valid");
        const insComplete = latestIns?.documentStatus === "complete" && latestIns?.status === "valid";

        const newStatus = isExempt ? "exempt_active" : (regComplete && insComplete ? "compliant_active" : "expiring_soon");

        await db
          .update(schema.vehicles)
          .set({ status: newStatus })
          .where(eq(schema.vehicles.id, vehicle.id));
      }

      revalidatePath("/incident-reports");
      revalidatePath("/vehicles");
      revalidatePath(`/vehicles/${vehicle.chassisNo}`);
      revalidatePath("/dashboard");
    }

    return {
      success: true,
      plateNo: vehicle?.plateNo,
    };
  } catch (err: unknown) {
    console.error("Failed to complete vehicle repair:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to complete vehicle repair.",
    };
  }
}
