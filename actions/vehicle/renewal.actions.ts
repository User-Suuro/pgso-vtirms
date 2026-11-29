"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { logVehicleActivity } from "@/lib/vehicle-activity";
import { renewalSchema, type RenewalFormData } from "@/schemas/renewal.schema";
import type { VehicleActivityChange } from "@/types/vehicle.types";
import { processUploadedDocument } from "./vehicle.helpers";

export async function logRenewalAction(
  data: RenewalFormData
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }

    const session = await getSession();
    if (!session || session.role !== "irp") {
      return {
        success: false,
        error: "Only IRP Personnel can log registration or insurance renewals.",
      };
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

    // Gap #1 (Option A): GSIS Insurance must be valid/completed before LTO Registration unless exempt
    const isExemptVehicle =
      existingVehicle.ownershipType === "donated" || existingVehicle.status === "exempt_active";
    if (renewalType === "lto" && !isExemptVehicle) {
      const latestIns = await db.query.insurances.findFirst({
        where: (ins, { eq: eqOp }) => eqOp(ins.vehicleId, vehicleId),
        orderBy: (ins, { desc }) => [desc(ins.id)],
      });
      const insExpiry = latestIns?.expiryDate ? new Date(latestIns.expiryDate) : null;
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const isInsActiveValid = Boolean(
        latestIns &&
        latestIns.status === "valid" &&
        latestIns.documentStatus !== "pending_documents" &&
        (!insExpiry || insExpiry >= now)
      );
      if (!isInsActiveValid) {
        return {
          success: false,
          error:
            "GSIS Insurance must be active and completed first before finalizing LTO Registration (per PGSO renewal sequence).",
        };
      }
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

const saveRenewalProgressInputSchema = z.object({
  vehicleId: z.coerce.number().int().positive({ message: "Please select a valid vehicle from the fleet." }),
  renewalType: z.enum(["lto", "gsis", "both"]).default("lto"),
});

function parsePositiveAmountString(raw: string | null | undefined): {
  isValid: boolean;
  hasValue: boolean;
  normalized: string | null;
} {
  const trimmed = (raw || "").trim();
  if (!trimmed) {
    return { isValid: false, hasValue: false, normalized: null };
  }
  const stripped = trimmed.replace(/[₱,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(stripped)) {
    return { isValid: false, hasValue: true, normalized: null };
  }
  const num = Number(stripped);
  if (!Number.isFinite(num) || num <= 0) {
    return { isValid: false, hasValue: true, normalized: null };
  }
  return { isValid: true, hasValue: true, normalized: stripped };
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

    const session = await getSession();
    if (!session || session.role !== "irp") {
      return {
        success: false,
        error: "Only Insurance & Registration Personnel (IRP) can record document renewals.",
      };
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

    const isExemptVehicle =
      existingVehicle.status === "exempt_active" ||
      existingVehicle.ownershipType === "donated";

    // Gap #1 (Option A — Strict Gate): GSIS Insurance must be valid and complete before completing LTO Registration
    if (renewalType === "lto" && !isExemptVehicle) {
      const latestInsCheck = await db.query.insurances.findFirst({
        where: (ins, { eq }) => eq(ins.vehicleId, vehicleId),
        orderBy: (ins, { desc }) => [desc(ins.id)],
      });
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const insExpiryTime = latestInsCheck?.expiryDate
        ? new Date(latestInsCheck.expiryDate).getTime()
        : null;
      const isInsActiveValid =
        Boolean(latestInsCheck) &&
        latestInsCheck?.documentStatus === "complete" &&
        latestInsCheck?.status !== "expired" &&
        (insExpiryTime === null || insExpiryTime >= startOfToday.getTime());

      if (!isInsActiveValid) {
        return {
          success: false,
          error:
            "GSIS Insurance Required First: Complete GSIS Insurance (including Certificate of Cover retrieval) before processing LTO Registration.",
        };
      }
    }

    // Process LTO documents if renewing LTO or both
    const ltoPendingItems: string[] = [];
    const activityChanges: VehicleActivityChange[] = [];

    if (renewalType === "lto" || renewalType === "both") {
      const ltoRegistrationOrNo = String(formData.get("ltoRegistrationOrNo") || "").trim() || null;
      const ltoCrNo = String(formData.get("ltoCrNo") || "").trim() || null;
      const ltoEmissionOrNo = String(formData.get("ltoEmissionOrNo") || "").trim() || null;
      const ltoDisbursementVoucherNo = String(formData.get("ltoDisbursementVoucherNo") || "").trim() || null;
      const ltoObligationRequestNo = String(formData.get("ltoObligationRequestNo") || "").trim() || null;
      const ltoCheckNo = String(formData.get("ltoCheckNo") || "").trim() || null;
      const ltoChequeReleaseDate = String(formData.get("ltoChequeReleaseDate") || "").trim() || null;
      const ltoQuotationRefNo = String(formData.get("ltoQuotationRefNo") || "").trim() || null;
      const ltoQuotationAmount = String(formData.get("ltoQuotationAmount") || "").trim() || null;
      const ltoMvisrNo = String(formData.get("ltoMvisrNo") || "").trim() || null;
      const ltoMvisrDateInspected = String(formData.get("ltoMvisrDateInspected") || "").trim() || null;
      const ltoAmountRaw = String(formData.get("ltoAmount") || "").trim() || null;
      const ltoAmountCheck = parsePositiveAmountString(ltoAmountRaw);
      if (ltoAmountCheck.hasValue && !ltoAmountCheck.isValid) {
        return {
          success: false,
          error: "Enter a valid positive LTO Registration Fee amount (e.g. 8487.18).",
        };
      }
      const ltoQuotationAmountCheck = parsePositiveAmountString(ltoQuotationAmount);
      if (ltoQuotationAmountCheck.hasValue && !ltoQuotationAmountCheck.isValid) {
        return {
          success: false,
          error: "Enter a valid positive LTO Quotation Amount (e.g. 8487.18).",
        };
      }
      const ltoAmount = ltoAmountCheck.normalized;
      const ltoDateRegistered = String(formData.get("ltoDateRegistered") || "").trim() || null;
      const ltoExpiryDate = String(formData.get("ltoExpiryDate") || "").trim() || null;
      if (ltoDateRegistered && ltoExpiryDate && ltoExpiryDate <= ltoDateRegistered) {
        return {
          success: false,
          error: "LTO Expiration Date must be later than the Date Registered.",
        };
      }
      const ltoRemarks = String(formData.get("ltoRemarks") || "").trim() || null;

      const existingReceiptFileId = Number(formData.get("ltoReceiptExistingFileId") || 0) || null;
      const existingCrFileId = Number(formData.get("ltoCrExistingFileId") || 0) || null;
      const existingVoucherFileId = Number(formData.get("ltoVoucherExistingFileId") || 0) || null;
      const existingObrFileId = Number(formData.get("ltoObrExistingFileId") || 0) || null;
      const existingQuotationFileId = Number(formData.get("ltoQuotationExistingFileId") || 0) || null;
      const existingEmissionFileId = Number(formData.get("ltoEmissionExistingFileId") || 0) || null;
      const existingMvisrFileId = Number(formData.get("ltoMvisrExistingFileId") || 0) || null;

      const newReceiptFileId = await processUploadedDocument(formData.get("ltoReceiptFile"));
      const newCrFileId = await processUploadedDocument(formData.get("ltoCrFile"));
      const newVoucherFileId = await processUploadedDocument(formData.get("ltoVoucherFile"));
      const newObrFileId = await processUploadedDocument(formData.get("ltoObrFile"));
      const newQuotationFileId = await processUploadedDocument(formData.get("ltoQuotationFile"));
      const newEmissionFileId = await processUploadedDocument(formData.get("ltoEmissionFile"));
      const newMvisrFileId = await processUploadedDocument(formData.get("ltoMvisrFile"));

      const receiptFileId = newReceiptFileId || existingReceiptFileId;
      const crFileId = newCrFileId || existingCrFileId;
      const voucherFileId = newVoucherFileId || existingVoucherFileId;
      const obrFileId = newObrFileId || existingObrFileId;
      const quotationFileId = newQuotationFileId || existingQuotationFileId;
      const emissionFileId = newEmissionFileId || existingEmissionFileId;
      const mvisrFileId = newMvisrFileId || existingMvisrFileId;

      if (!ltoDisbursementVoucherNo) ltoPendingItems.push("Disbursement Voucher (DV) No.");
      if (!voucherFileId) ltoPendingItems.push("Disbursement Voucher PDF/Image");
      if (!ltoObligationRequestNo) ltoPendingItems.push("Obligation Request (OBR) No.");
      if (!obrFileId) ltoPendingItems.push("Obligation Request (OBR) Scan");
      if (!ltoAmount) ltoPendingItems.push("LTO Registration Fee (₱)");
      if (!ltoEmissionOrNo) ltoPendingItems.push("Emission Official Receipt (OR) No.");
      if (!emissionFileId) ltoPendingItems.push("Certificate of Emission Compliance (CEC / OR) Scan");
      if (!ltoRegistrationOrNo) ltoPendingItems.push("Official Receipt (OR) No.");
      if (!receiptFileId) ltoPendingItems.push("Official Receipt Scan");
      if (!ltoCrNo) ltoPendingItems.push("Certificate of Registration (CR) No.");
      if (!crFileId) ltoPendingItems.push("Certificate of Registration (CR) Scan");
      if (!ltoExpiryDate) ltoPendingItems.push("Registration Expiration Date");

      const isLtoDone = ltoPendingItems.length === 0;
      const documentStatus: "complete" | "pending_documents" = isLtoDone
        ? "complete"
        : "pending_documents";

      let ltoStatus: "valid" | "expiring_soon" | "expired" = "valid";
      if (ltoExpiryDate) {
        const expiryTime = new Date(ltoExpiryDate).getTime();
        const now = Date.now();
        if (expiryTime < now) {
          ltoStatus = "expired";
        } else {
          const days = Math.ceil((expiryTime - now) / (1000 * 60 * 60 * 24));
          ltoStatus = days <= 30 ? "expiring_soon" : "valid";
        }
      }

      const cleanLtoRemarks = ltoRemarks
        ? ltoRemarks.replace(/(?:^|\s*•\s*)Pending:[\s\S]*$/i, "").trim() || null
        : null;
      let generatedRemarks = cleanLtoRemarks;
      if (!isLtoDone) {
        const pendingNote = `Pending: ${ltoPendingItems.join(", ")}`;
        generatedRemarks = cleanLtoRemarks ? `${cleanLtoRemarks} • ${pendingNote}` : pendingNote;
      }

      const latestReg = await db.query.registrations.findFirst({
        where: (regs, { eq }) => eq(regs.vehicleId, vehicleId),
        orderBy: (regs, { desc }) => [desc(regs.id)],
      });

      const shouldInsertNewReg = !latestReg || latestReg.documentStatus === "complete";
      const regSetPayload = {
        registrationOrNo: ltoRegistrationOrNo,
        crNo: ltoCrNo,
        emissionOrNo: ltoEmissionOrNo,
        disbursementVoucherNo: ltoDisbursementVoucherNo,
        obligationRequestNo: ltoObligationRequestNo,
        checkNo: ltoCheckNo,
        chequeReleaseDate: ltoChequeReleaseDate ? (ltoChequeReleaseDate as unknown as Date) : null,
        quotationRefNo: ltoQuotationRefNo,
        quotationAmount: ltoQuotationAmount,
        ltoAmount,
        dateRegistered: ltoDateRegistered ? (ltoDateRegistered as unknown as Date) : null,
        expiryDate: ltoExpiryDate ? (ltoExpiryDate as unknown as Date) : null,
        receiptFileId,
        crFileId,
        voucherFileId,
        obrFileId,
        quotationFileId,
        emissionFileId,
        mvisrNo: ltoMvisrNo,
        mvisrDateInspected: ltoMvisrDateInspected ? (ltoMvisrDateInspected as unknown as Date) : null,
        mvisrFileId,
        documentStatus,
        status: ltoStatus,
        remarks: generatedRemarks,
      };

      if (shouldInsertNewReg) {
        await db.insert(schema.registrations).values({
          vehicleId,
          ...regSetPayload,
        });
      } else {
        await db
          .update(schema.registrations)
          .set(regSetPayload)
          .where(eq(schema.registrations.id, latestReg.id));
      }

      activityChanges.push({
        field: "LTO Renewal Status",
        before: latestReg?.documentStatus === "complete" ? "Previous Cycle" : "In Progress",
        after: isLtoDone ? `Completed (OR: ${ltoRegistrationOrNo || "Recorded"})` : `Saved Progress (${ltoPendingItems.length} pending)`,
      });
    }

    // Process GSIS documents if renewing GSIS or both
    const gsisPendingItems: string[] = [];

    if (renewalType === "gsis" || renewalType === "both") {
      const transmittalMethodRaw = String(formData.get("gsisTransmittalMethod") || "").trim();
      const gsisTransmittalMethod: "physical" | "digital" | null =
        transmittalMethodRaw === "physical" || transmittalMethodRaw === "digital"
          ? transmittalMethodRaw
          : null;
      const gsisTransmittalDate = String(formData.get("gsisTransmittalDate") || "").trim() || null;
      const gsisQuotationRefNo = String(formData.get("gsisQuotationRefNo") || "").trim() || null;
      const gsisQuotationAmount = String(formData.get("gsisQuotationAmount") || "").trim() || null;
      const gsisPolicyNo = String(formData.get("gsisPolicyNo") || "").trim() || null;
      const gsisCocNo = String(formData.get("gsisCocNo") || "").trim() || null;
      const gsisOrNo = String(formData.get("gsisOrNo") || "").trim() || null;
      const gsisDisbursementVoucherNo = String(formData.get("gsisDisbursementVoucherNo") || "").trim() || null;
      const gsisObligationRequestNo = String(formData.get("gsisObligationRequestNo") || "").trim() || null;
      const gsisCheckNo = String(formData.get("gsisCheckNo") || "").trim() || null;
      const gsisBankTransferRefNo = String(formData.get("gsisBankTransferRefNo") || "").trim() || null;
      const gsisBankTransferDate = String(formData.get("gsisBankTransferDate") || "").trim() || null;
      const gsisAmountRaw = String(formData.get("gsisAmount") || "").trim() || null;
      const gsisAmountCheck = parsePositiveAmountString(gsisAmountRaw);
      if (gsisAmountCheck.hasValue && !gsisAmountCheck.isValid) {
        return {
          success: false,
          error: "Enter a valid positive GSIS Premium Amount (e.g. 5240.50).",
        };
      }
      const gsisQuotationAmountCheck = parsePositiveAmountString(gsisQuotationAmount);
      if (gsisQuotationAmountCheck.hasValue && !gsisQuotationAmountCheck.isValid) {
        return {
          success: false,
          error: "Enter a valid positive GSIS Quoted Premium Amount (e.g. 5240.50).",
        };
      }
      const gsisAmount = gsisAmountCheck.normalized;
      const gsisDateInsured = String(formData.get("gsisDateInsured") || "").trim() || null;
      const gsisExpiryDate = String(formData.get("gsisExpiryDate") || "").trim() || null;
      if (gsisDateInsured && gsisExpiryDate && gsisExpiryDate <= gsisDateInsured) {
        return {
          success: false,
          error: "GSIS Policy Expiration Date must be later than the Policy Inception Date.",
        };
      }
      const gsisRemarks = String(formData.get("gsisRemarks") || "").trim() || null;

      const existingPolicyFileId = Number(formData.get("gsisPolicyExistingFileId") || 0) || null;
      const existingReceiptFileId = Number(formData.get("gsisReceiptExistingFileId") || 0) || null;
      const existingVoucherFileId = Number(formData.get("gsisVoucherExistingFileId") || 0) || null;
      const existingObrFileId = Number(formData.get("gsisObrExistingFileId") || 0) || null;
      const existingTransmittalFileId = Number(formData.get("gsisTransmittalExistingFileId") || 0) || null;
      const existingQuotationFileId = Number(formData.get("gsisQuotationExistingFileId") || 0) || null;
      const existingBankTransferFileId = Number(formData.get("gsisBankTransferExistingFileId") || 0) || null;

      const newPolicyFileId = await processUploadedDocument(formData.get("gsisPolicyFile"));
      const newReceiptFileId = await processUploadedDocument(formData.get("gsisReceiptFile"));
      const newVoucherFileId = await processUploadedDocument(formData.get("gsisVoucherFile"));
      const newObrFileId = await processUploadedDocument(formData.get("gsisObrFile"));
      const newTransmittalFileId = await processUploadedDocument(formData.get("gsisTransmittalFile"));
      const newQuotationFileId = await processUploadedDocument(formData.get("gsisQuotationFile"));
      const newBankTransferFileId = await processUploadedDocument(formData.get("gsisBankTransferFile"));

      const policyFileId = newPolicyFileId || existingPolicyFileId;
      const receiptFileId = newReceiptFileId || existingReceiptFileId;
      const voucherFileId = newVoucherFileId || existingVoucherFileId;
      const obrFileId = newObrFileId || existingObrFileId;
      const transmittalFileId = newTransmittalFileId || existingTransmittalFileId;
      const quotationFileId = newQuotationFileId || existingQuotationFileId;
      const bankTransferFileId = newBankTransferFileId || existingBankTransferFileId;

      if (!gsisDisbursementVoucherNo) gsisPendingItems.push("Disbursement Voucher (DV) No.");
      if (!voucherFileId) gsisPendingItems.push("Disbursement Voucher Scan");
      if (!gsisObligationRequestNo) gsisPendingItems.push("Obligation Request (OBR) No.");
      if (!obrFileId) gsisPendingItems.push("Obligation Request (OBR) Scan");
      if (!gsisAmount) gsisPendingItems.push("GSIS Premium Amount (₱)");
      if (!gsisOrNo) gsisPendingItems.push("GSIS Official Receipt (OR) No.");
      if (!receiptFileId) gsisPendingItems.push("GSIS Official Receipt Scan");
      if (!gsisPolicyNo) gsisPendingItems.push("GSIS Policy Number");
      if (!policyFileId) gsisPendingItems.push("GSIS Policy / COC Scan");
      if (!gsisExpiryDate) gsisPendingItems.push("Policy Expiration Date");

      const isGsisDone = gsisPendingItems.length === 0;
      const documentStatus: "complete" | "pending_documents" = isGsisDone
        ? "complete"
        : "pending_documents";

      let gsisStatus: "valid" | "expiring_soon" | "expired" = "valid";
      if (gsisExpiryDate) {
        const expiryTime = new Date(gsisExpiryDate).getTime();
        const now = Date.now();
        if (expiryTime < now) {
          gsisStatus = "expired";
        } else {
          const days = Math.ceil((expiryTime - now) / (1000 * 60 * 60 * 24));
          gsisStatus = days <= 30 ? "expiring_soon" : "valid";
        }
      }

      const cleanGsisRemarks = gsisRemarks
        ? gsisRemarks.replace(/(?:^|\s*•\s*)Pending:[\s\S]*$/i, "").trim() || null
        : null;
      let generatedRemarks = cleanGsisRemarks;
      if (!isGsisDone) {
        const pendingNote = `Pending: ${gsisPendingItems.join(", ")}`;
        generatedRemarks = cleanGsisRemarks ? `${cleanGsisRemarks} • ${pendingNote}` : pendingNote;
      }

      const latestIns = await db.query.insurances.findFirst({
        where: (ins, { eq }) => eq(ins.vehicleId, vehicleId),
        orderBy: (ins, { desc }) => [desc(ins.id)],
      });

      const shouldInsertNewIns = !latestIns || latestIns.documentStatus === "complete";
      const insSetPayload = {
        policyNo: gsisPolicyNo,
        cocNo: gsisCocNo,
        gsisOrNo,
        disbursementVoucherNo: gsisDisbursementVoucherNo,
        obligationRequestNo: gsisObligationRequestNo,
        transmittalMethod: gsisTransmittalMethod,
        transmittalDate: gsisTransmittalDate ? (gsisTransmittalDate as unknown as Date) : null,
        quotationRefNo: gsisQuotationRefNo,
        quotationAmount: gsisQuotationAmount,
        checkNo: gsisCheckNo,
        bankTransferRefNo: gsisBankTransferRefNo,
        bankTransferDate: gsisBankTransferDate ? (gsisBankTransferDate as unknown as Date) : null,
        gsisAmount,
        dateInsured: gsisDateInsured ? (gsisDateInsured as unknown as Date) : null,
        expiryDate: gsisExpiryDate ? (gsisExpiryDate as unknown as Date) : null,
        policyFileId,
        receiptFileId,
        voucherFileId,
        obrFileId,
        transmittalFileId,
        quotationFileId,
        bankTransferFileId,
        documentStatus,
        status: gsisStatus,
        remarks: generatedRemarks,
      };

      if (shouldInsertNewIns) {
        await db.insert(schema.insurances).values({
          vehicleId,
          ...insSetPayload,
        });
      } else {
        await db
          .update(schema.insurances)
          .set(insSetPayload)
          .where(eq(schema.insurances.id, latestIns.id));
      }

      activityChanges.push({
        field: "GSIS Insurance Status",
        before: latestIns?.documentStatus === "complete" ? "Previous Cycle" : "In Progress",
        after: isGsisDone ? `Completed (Policy: ${gsisPolicyNo || "Recorded"})` : `Saved Progress (${gsisPendingItems.length} pending)`,
      });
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

    await logVehicleActivity({
      vehicleId,
      actionType: "renewal_logged",
      actorId: session.id,
      actorName: session.fullName,
      actorRole: "IRP Personnel",
      summary: `Processed ${renewalType.toUpperCase()} document renewal`,
      changes: activityChanges,
    });

    revalidatePath("/vehicles");
    revalidatePath(`/vehicles/${encodeURIComponent(existingVehicle.chassisNo)}`);
    revalidatePath("/dashboard");
    revalidatePath("/insurance-dashboard");
    revalidatePath("/event-calendar");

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
