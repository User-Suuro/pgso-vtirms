"use server";

import { revalidatePath } from "next/cache";
import { eq, desc, and, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  fileIncidentSchema,
  approveGsisFundSchema,
  completeRepairSchema,
} from "@/schemas/incident-report.schema";
import { processUploadedFile } from "./incident.helpers";

/**
 * Stage 1: Files a new incident report.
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

    const reportFileItem = formData.get("reportFile");
    const reportFileId = await processUploadedFile(reportFileItem, "documents");
    if (!reportFileId) {
      return {
        success: false,
        error: "Incident Report document (Police Blotter, Driver Affidavit, or Incident Report Form) is required.",
      };
    }

    const damageImageItem = formData.get("damageImage");
    const damageImageId = await processUploadedFile(damageImageItem, "images");
    if (!damageImageId) {
      return {
        success: false,
        error: "Primary damage photograph showing vehicle exterior damage is required.",
      };
    }

    const damageImage2Item = formData.get("damageImage2");
    const damageImage2Id = await processUploadedFile(damageImage2Item, "images");

    const currentYear = new Date().getFullYear();
    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.incidentReports);
    const nextSeq = String((countResult[0]?.count || 0) + 1).padStart(4, "0");
    const incidentNumber = `INC-${currentYear}-${nextSeq}`;

    const driverNameString = data.driverNames.join(", ");
    const metadataNotes = [
      data.travelOrderMode === "with_travel_order" && data.travelOrderNo?.trim()
        ? `Travel Order: ${data.travelOrderNo.trim()}`
        : data.noTravelOrderReason?.trim()
          ? `No Travel Order Reason: ${data.noTravelOrderReason.trim()}`
          : null,
      data.estimatedCost?.trim() ? `Est. Damage Cost: ₱${data.estimatedCost.trim()}` : null,
    ].filter(Boolean);
    const fullDescription =
      metadataNotes.length > 0
        ? `${data.description}\n\n[${metadataNotes.join(" • ")}]`
        : data.description;

    await db.insert(schema.incidentReports).values({
      incidentNumber,
      vehicleId: data.vehicleId,
      insuranceId: insurance?.id || null,
      driverName: driverNameString,
      reportedBy: session.fullName,
      incidentDate: new Date(data.incidentDate),
      incidentTime: data.incidentTime || null,
      location: data.location,
      incidentType: data.incidentType,
      severity: data.severity,
      description: fullDescription,
      status: "for_gsis_approval",
      reportFileId,
      damageImageId,
      damageImage2Id,
    });

    if (data.severity === "moderate" || data.severity === "severe") {
      await db
        .update(schema.vehicles)
        .set({ status: "under_repair" })
        .where(eq(schema.vehicles.id, data.vehicleId));
    }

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
 */
export async function approveGsisFundAction(
  formData: FormData
): Promise<{
  success: boolean;
  incidentNumber?: string;
  error?: string;
}> {
  try {
    const session = await getSession();
    if (!session || (session.role !== "admin" && session.role !== "irp")) {
      return {
        success: false,
        error: "Unauthorized: Only IRP Personnel or Administrators can approve GSIS repair funds.",
      };
    }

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

    const receiptFileItem = formData.get("gsisReceiptFile");
    const gsisReceiptFileId = await processUploadedFile(receiptFileItem, "documents");
    if (!gsisReceiptFileId) {
      return {
        success: false,
        error: "GSIS Official Receipt (OR) or Disbursement Voucher document is required as backing proof.",
      };
    }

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
 */
export async function completeVehicleRepairAction(
  formData: FormData
): Promise<{
  success: boolean;
  plateNo?: string;
  error?: string;
}> {
  try {
    const session = await getSession();
    if (!session || (session.role !== "admin" && session.role !== "irp")) {
      return {
        success: false,
        error: "Unauthorized: Only IRP Personnel or Administrators can approve GSIS repair funds.",
      };
    }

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
        const now = new Date();
        const regValid =
          isExempt ||
          (latestReg?.documentStatus === "complete" &&
            (latestReg?.status === "valid" || latestReg?.status === "exempt_perpetual") &&
            (!latestReg?.expiryDate || new Date(latestReg.expiryDate) > now));
        const insValid =
          latestIns?.documentStatus === "complete" &&
          (latestIns?.status === "valid" || latestIns?.status === "one_time_initial") &&
          (!latestIns?.expiryDate || new Date(latestIns.expiryDate) > now);

        const newStatus = isExempt
          ? "exempt_active"
          : regValid && insValid
            ? "compliant_active"
            : "expiring_soon";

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
