"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkDatabaseConnection } from "@/lib/db-health";
import { renewalSchema, type RenewalFormData } from "@/schemas/renewal.schema";
import { processUploadedDocument } from "./vehicle.helpers";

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
          ltoStatus = days <= 30 ? "expiring_soon" : "valid";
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
          gsisStatus = days <= 30 ? "expiring_soon" : "valid";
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
