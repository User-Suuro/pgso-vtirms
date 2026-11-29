"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  CircleNotch,
  Eye,
  FileText,
  SealCheck,
  ShieldCheck,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "cn";
import { toast } from "@/lib/toast";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { saveRenewalProgressAction } from "@/actions/vehicle.actions";
import { VehicleSwitcherCombobox } from "./vehicle-switcher-combobox";
import { VehicleRenewalLockedCard } from "./vehicle-renewal-locked-card";
import { GsisRenewalPipeline } from "./gsis-renewal-pipeline";
import { LtoRenewalPipeline } from "./lto-renewal-pipeline";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleRenewalViewProps {
  vehicle: VehicleWithDetails;
  allVehicles?: VehicleWithDetails[];
  renewalWindowMonths?: number;
  initialType?: "lto" | "gsis";
}

export function VehicleRenewalView({
  vehicle,
  allVehicles = [],
  renewalWindowMonths = 3,
  initialType,
}: VehicleRenewalViewProps) {
  const router = useRouter();
  const reg = vehicle.latestRegistration;
  const ins = vehicle.latestInsurance;
  const expiringReg =
    vehicle.expiringRegistration || (reg?.documentStatus === "complete" ? reg : null) || reg;
  const expiringIns =
    vehicle.expiringInsurance || (ins?.documentStatus === "complete" ? ins : null) || ins;

  function calculateDays(dateString: string | null | undefined): number | undefined {
    if (!dateString) return undefined;
    const expiry = new Date(dateString);
    if (isNaN(expiry.getTime())) return undefined;
    const todayDate = new Date();
    const startOfToday = new Date(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      todayDate.getDate()
    );
    const expiryDate = new Date(expiry.getFullYear(), expiry.getMonth(), expiry.getDate());
    return Math.ceil((expiryDate.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));
  }

  const ltoDays = expiringReg?.daysRemaining ?? calculateDays(expiringReg?.expiryDate);
  const gsisDays = expiringIns?.daysRemaining ?? calculateDays(expiringIns?.expiryDate);
  const renewalThresholdDays = renewalWindowMonths * 30;

  // LTO Urgency Statuses
  const isLtoExpired = Boolean(
    expiringReg?.status === "expired" || (ltoDays !== undefined && ltoDays <= 0)
  );
  const isLtoInDeadline = Boolean(
    !isLtoExpired &&
      (ltoDays !== undefined
        ? ltoDays > 0 && ltoDays <= renewalThresholdDays
        : expiringReg?.status === "expiring_soon")
  );
  const isLtoRenewable = Boolean(
    reg && reg.documentStatus === "complete" && (isLtoExpired || isLtoInDeadline)
  );

  // GSIS Urgency Statuses
  const isGsisExpired = Boolean(
    expiringIns?.status === "expired" || (gsisDays !== undefined && gsisDays <= 0)
  );
  const isGsisInDeadline = Boolean(
    !isGsisExpired &&
      (gsisDays !== undefined
        ? gsisDays > 0 && gsisDays <= renewalThresholdDays
        : expiringIns?.status === "expiring_soon")
  );
  const isGsisRenewable = Boolean(
    ins && ins.documentStatus === "complete" && (isGsisExpired || isGsisInDeadline)
  );

  // Gap #1 (Option A — Strict Gate): LTO is locked until GSIS is completed & active (unless donated/exempt)
  const isExemptVehicle =
    vehicle.ownershipType === "donated" || vehicle.status === "exempt_active";

  const isLtoEligible =
    !isExemptVehicle &&
    (!reg || reg.documentStatus !== "complete" || isLtoExpired || isLtoInDeadline);
  const isGsisEligible =
    !ins || ins.documentStatus !== "complete" || isGsisExpired || isGsisInDeadline;
  const isVehicleEligible = isLtoEligible || isGsisEligible;

  const latestInsDays = calculateDays(ins?.expiryDate);
  const isGsisActiveCompleted = Boolean(
    ins &&
      ins.documentStatus === "complete" &&
      ins.status !== "expired" &&
      (latestInsDays === undefined || latestInsDays >= 0)
  );
  const isLtoBlockedByGsis = !isExemptVehicle && !isGsisActiveCompleted;

  // Open whichever due step expires first (unless Step 1 GSIS is missing/incomplete/expired and blocks LTO)
  const isLtoDueBeforeActiveGsis =
    !isLtoBlockedByGsis &&
    isLtoEligible &&
    (!isGsisEligible ||
      (isLtoExpired && !isGsisExpired) ||
      (ltoDays !== undefined && gsisDays !== undefined && ltoDays < gsisDays));

  const defaultType: "lto" | "gsis" = isLtoDueBeforeActiveGsis
    ? "lto"
    : isGsisEligible || isLtoBlockedByGsis
    ? "gsis"
    : isLtoEligible
    ? "lto"
    : "gsis";

  const today = new Date().toISOString().split("T")[0];
  const nextYear = new Date(new Date().setFullYear(new Date().getFullYear() + 1))
    .toISOString()
    .split("T")[0];

  const [renewalType, setRenewalType] = useState<"lto" | "gsis">(
    initialType ?? defaultType
  );
  const [activeStage, setActiveStage] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmSaveOpen, setIsConfirmSaveOpen] = useState(false);
  const [saveOutcomeModal, setSaveOutcomeModal] = useState<{
    kind: "gsis_complete" | "lto_complete" | "partial";
    category: "gsis" | "lto";
    pendingItems: string[];
  } | null>(null);
  const [hasCompletedGsisJustNow, setHasCompletedGsisJustNow] = useState(false);
  const [showPreviousRecord, setShowPreviousRecord] = useState(false);

  const isGsisCompletedOrSavedNow = isGsisActiveCompleted || hasCompletedGsisJustNow;
  const isLtoLockedBySequence = !isExemptVehicle && !isGsisCompletedOrSavedNow;

  // LTO Form State
  const [ltoQuotationRefNo, setLtoQuotationRefNo] = useState(
    isLtoRenewable ? "" : reg?.quotationRefNo || ""
  );
  const [ltoQuotationAmount, setLtoQuotationAmount] = useState(
    isLtoRenewable ? "" : reg?.quotationAmount || ""
  );
  const [ltoDisbursementVoucherNo, setLtoDisbursementVoucherNo] = useState(
    isLtoRenewable ? "" : reg?.disbursementVoucherNo || ""
  );
  const [ltoObligationRequestNo, setLtoObligationRequestNo] = useState(
    isLtoRenewable ? "" : reg?.obligationRequestNo || ""
  );
  const [ltoCheckNo, setLtoCheckNo] = useState(isLtoRenewable ? "" : reg?.checkNo || "");
  const [ltoChequeReleaseDate, setLtoChequeReleaseDate] = useState(
    isLtoRenewable
      ? ""
      : reg?.chequeReleaseDate
      ? reg.chequeReleaseDate.split("T")[0]
      : ""
  );
  const [ltoAmount, setLtoAmount] = useState(isLtoRenewable ? "" : reg?.ltoAmount || "");
  const [ltoDateRegistered, setLtoDateRegistered] = useState(
    isLtoRenewable
      ? today
      : reg?.dateRegistered
      ? reg.dateRegistered.split("T")[0]
      : today
  );
  const [ltoRegistrationOrNo, setLtoRegistrationOrNo] = useState(
    isLtoRenewable ? "" : reg?.registrationOrNo || ""
  );
  const [ltoCrNo, setLtoCrNo] = useState(isLtoRenewable ? "" : reg?.crNo || "");
  const [ltoEmissionOrNo, setLtoEmissionOrNo] = useState(
    isLtoRenewable ? "" : reg?.emissionOrNo || ""
  );
  const [ltoExpiryDate, setLtoExpiryDate] = useState(
    isLtoRenewable ? nextYear : reg?.expiryDate ? reg.expiryDate.split("T")[0] : nextYear
  );
  function extractManualRemarks(value: string | null | undefined): string {
    if (!value) return "";
    return value.replace(/(?:^|\s*•\s*)Pending:[\s\S]*$/i, "").trim();
  }

  const [ltoRemarks, setLtoRemarks] = useState(
    isLtoRenewable ? "" : extractManualRemarks(reg?.remarks)
  );

  const [ltoQuotationFile, setLtoQuotationFile] = useState<File | null>(null);
  const [ltoVoucherFile, setLtoVoucherFile] = useState<File | null>(null);
  const [ltoObrFile, setLtoObrFile] = useState<File | null>(null);
  const [ltoReceiptFile, setLtoReceiptFile] = useState<File | null>(null);
  const [ltoCrFile, setLtoCrFile] = useState<File | null>(null);
  const [ltoEmissionFile, setLtoEmissionFile] = useState<File | null>(null);

  // MVISR (Optional)
  const [ltoMvisrNo, setLtoMvisrNo] = useState(isLtoRenewable ? "" : reg?.mvisrNo || "");
  const [ltoMvisrDateInspected, setLtoMvisrDateInspected] = useState(
    isLtoRenewable
      ? ""
      : reg?.mvisrDateInspected
      ? reg.mvisrDateInspected.split("T")[0]
      : ""
  );
  const [ltoMvisrFile, setLtoMvisrFile] = useState<File | null>(null);

  // GSIS Form State
  const [gsisTransmittalMethod, setGsisTransmittalMethod] = useState<
    "" | "physical" | "digital"
  >(isGsisRenewable ? "" : ins?.transmittalMethod || "");
  const [gsisTransmittalDate, setGsisTransmittalDate] = useState(
    isGsisRenewable
      ? ""
      : ins?.transmittalDate
      ? ins.transmittalDate.split("T")[0]
      : ""
  );
  const [gsisQuotationRefNo, setGsisQuotationRefNo] = useState(
    isGsisRenewable ? "" : ins?.quotationRefNo || ""
  );
  const [gsisQuotationAmount, setGsisQuotationAmount] = useState(
    isGsisRenewable ? "" : ins?.quotationAmount || ""
  );
  const [gsisDisbursementVoucherNo, setGsisDisbursementVoucherNo] = useState(
    isGsisRenewable ? "" : ins?.disbursementVoucherNo || ""
  );
  const [gsisObligationRequestNo, setGsisObligationRequestNo] = useState(
    isGsisRenewable ? "" : ins?.obligationRequestNo || ""
  );
  const [gsisCheckNo, setGsisCheckNo] = useState(isGsisRenewable ? "" : ins?.checkNo || "");
  const [gsisBankTransferRefNo, setGsisBankTransferRefNo] = useState(
    isGsisRenewable ? "" : ins?.bankTransferRefNo || ""
  );
  const [gsisBankTransferDate, setGsisBankTransferDate] = useState(
    isGsisRenewable
      ? ""
      : ins?.bankTransferDate
      ? ins.bankTransferDate.split("T")[0]
      : ""
  );
  const [gsisAmount, setGsisAmount] = useState(isGsisRenewable ? "" : ins?.gsisAmount || "");
  const [gsisDateInsured, setGsisDateInsured] = useState(
    isGsisRenewable ? today : ins?.dateInsured ? ins.dateInsured.split("T")[0] : today
  );
  const [gsisOrNo, setGsisOrNo] = useState(isGsisRenewable ? "" : ins?.gsisOrNo || "");
  const [gsisPolicyNo, setGsisPolicyNo] = useState(isGsisRenewable ? "" : ins?.policyNo || "");
  const [gsisCocNo, setGsisCocNo] = useState(isGsisRenewable ? "" : ins?.cocNo || "");
  const [gsisExpiryDate, setGsisExpiryDate] = useState(
    isGsisRenewable ? nextYear : ins?.expiryDate ? ins.expiryDate.split("T")[0] : nextYear
  );
  const [gsisRemarks, setGsisRemarks] = useState(
    isGsisRenewable ? "" : extractManualRemarks(ins?.remarks)
  );

  const [gsisTransmittalFile, setGsisTransmittalFile] = useState<File | null>(null);
  const [gsisQuotationFile, setGsisQuotationFile] = useState<File | null>(null);
  const [gsisVoucherFile, setGsisVoucherFile] = useState<File | null>(null);
  const [gsisObrFile, setGsisObrFile] = useState<File | null>(null);
  const [gsisBankTransferFile, setGsisBankTransferFile] = useState<File | null>(null);
  const [gsisReceiptFile, setGsisReceiptFile] = useState<File | null>(null);
  const [gsisPolicyFile, setGsisPolicyFile] = useState<File | null>(null);

  const handleLtoQuotationAmountChange = (val: string) => {
    setLtoQuotationAmount(val);
    if (!ltoAmount || ltoAmount === ltoQuotationAmount) {
      setLtoAmount(val);
    }
  };

  const handleGsisQuotationAmountChange = (val: string) => {
    setGsisQuotationAmount(val);
    if (!gsisAmount || gsisAmount === gsisQuotationAmount) {
      setGsisAmount(val);
    }
  };

  const hasValidPositiveAmount = (raw: string): boolean => {
    const cleaned = raw.trim().replace(/[₱,\s]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return false;
    const num = Number(cleaned);
    return Number.isFinite(num) && num > 0;
  };

  // Live Progress for LTO (DV, OBR & Fee all required in Stage 1)
  const hasLtoDv = Boolean(
    ltoDisbursementVoucherNo.trim() &&
      (ltoVoucherFile || (!isLtoRenewable && reg?.voucherFileId)) &&
      ltoObligationRequestNo.trim() &&
      (ltoObrFile || (!isLtoRenewable && reg?.obrFileId)) &&
      hasValidPositiveAmount(ltoAmount)
  );
  const hasLtoEmission = Boolean(
    ltoEmissionOrNo.trim() &&
      (ltoEmissionFile || (!isLtoRenewable && reg?.emissionFileId))
  );
  const hasLtoOr = Boolean(
    ltoRegistrationOrNo.trim() &&
      (ltoReceiptFile || (!isLtoRenewable && reg?.receiptFileId))
  );
  const hasLtoCr = Boolean(
    ltoCrNo.trim() &&
      (ltoCrFile || (!isLtoRenewable && reg?.crFileId)) &&
      ltoExpiryDate.trim()
  );
  const hasLtoMvisr = Boolean(
    ltoMvisrNo.trim() ||
      ltoMvisrDateInspected.trim() ||
      ltoMvisrFile ||
      (!isLtoRenewable && reg?.mvisrFileId)
  );

  const ltoMandatoryCompleted = [hasLtoDv, hasLtoEmission, hasLtoOr, hasLtoCr].filter(Boolean).length;
  const isLtoFullyComplete = ltoMandatoryCompleted === 4;
  const ltoCompletedStages = [hasLtoDv, hasLtoEmission, hasLtoOr, hasLtoCr, hasLtoMvisr].filter(Boolean).length;

  // Live Progress for GSIS (Transmittal/Quote optional; DV & OBR + Bank Transfer & OR + Policy/COC mandatory)
  const hasGsisTransmittal = Boolean(
    gsisTransmittalMethod ||
      gsisQuotationRefNo.trim() ||
      gsisQuotationAmount.trim() ||
      gsisTransmittalFile ||
      gsisQuotationFile ||
      (!isGsisRenewable && (ins?.transmittalFileId || ins?.quotationFileId))
  );
  const hasGsisPayment = Boolean(
    gsisDisbursementVoucherNo.trim() &&
      (gsisVoucherFile || (!isGsisRenewable && ins?.voucherFileId)) &&
      gsisObligationRequestNo.trim() &&
      (gsisObrFile || (!isGsisRenewable && ins?.obrFileId)) &&
      hasValidPositiveAmount(gsisAmount)
  );
  const hasGsisBankAndOr = Boolean(
    gsisOrNo.trim() &&
      (gsisReceiptFile || (!isGsisRenewable && ins?.receiptFileId))
  );
  const hasGsisPolicy = Boolean(
    gsisPolicyNo.trim() &&
      (gsisPolicyFile || (!isGsisRenewable && ins?.policyFileId)) &&
      gsisExpiryDate.trim()
  );

  const gsisMandatoryCompleted = [hasGsisPayment, hasGsisBankAndOr, hasGsisPolicy].filter(Boolean).length;
  const isGsisFullyComplete = gsisMandatoryCompleted === 3;

  const handleCategoryChange = (category: "lto" | "gsis") => {
    setRenewalType(category);
    setActiveStage(1);
  };

  async function handleSave() {
    setIsSubmitting(true);
    let toastId: string | number | undefined;
    try {
      const formData = new FormData();
      formData.set("vehicleId", String(vehicle.id));
      formData.set("renewalType", renewalType);

      if (renewalType === "lto") {
        formData.set("ltoQuotationRefNo", ltoQuotationRefNo.trim());
        formData.set("ltoQuotationAmount", ltoQuotationAmount.trim());
        formData.set("ltoDisbursementVoucherNo", ltoDisbursementVoucherNo.trim());
        formData.set("ltoObligationRequestNo", ltoObligationRequestNo.trim());
        formData.set("ltoCheckNo", ltoCheckNo.trim());
        formData.set("ltoChequeReleaseDate", ltoChequeReleaseDate.trim());
        formData.set("ltoAmount", ltoAmount.trim());
        formData.set("ltoDateRegistered", ltoDateRegistered);
        formData.set("ltoRegistrationOrNo", ltoRegistrationOrNo.trim());
        formData.set("ltoCrNo", ltoCrNo.trim());
        formData.set("ltoEmissionOrNo", ltoEmissionOrNo.trim());
        formData.set("ltoMvisrNo", ltoMvisrNo.trim());
        formData.set("ltoMvisrDateInspected", ltoMvisrDateInspected.trim());
        formData.set("ltoExpiryDate", ltoExpiryDate);
        formData.set("ltoRemarks", ltoRemarks.trim());

        if (reg?.quotationFileId && !isLtoRenewable) {
          formData.set("ltoQuotationExistingFileId", String(reg.quotationFileId));
        }
        if (reg?.voucherFileId && !isLtoRenewable) {
          formData.set("ltoVoucherExistingFileId", String(reg.voucherFileId));
        }
        if (reg?.obrFileId && !isLtoRenewable) {
          formData.set("ltoObrExistingFileId", String(reg.obrFileId));
        }
        if (reg?.receiptFileId && !isLtoRenewable) {
          formData.set("ltoReceiptExistingFileId", String(reg.receiptFileId));
        }
        if (reg?.crFileId && !isLtoRenewable) {
          formData.set("ltoCrExistingFileId", String(reg.crFileId));
        }
        if (reg?.emissionFileId && !isLtoRenewable) {
          formData.set("ltoEmissionExistingFileId", String(reg.emissionFileId));
        }
        if (reg?.mvisrFileId && !isLtoRenewable) {
          formData.set("ltoMvisrExistingFileId", String(reg.mvisrFileId));
        }

        if (ltoQuotationFile) formData.set("ltoQuotationFile", ltoQuotationFile);
        if (ltoVoucherFile) formData.set("ltoVoucherFile", ltoVoucherFile);
        if (ltoObrFile) formData.set("ltoObrFile", ltoObrFile);
        if (ltoReceiptFile) formData.set("ltoReceiptFile", ltoReceiptFile);
        if (ltoCrFile) formData.set("ltoCrFile", ltoCrFile);
        if (ltoEmissionFile) formData.set("ltoEmissionFile", ltoEmissionFile);
        if (ltoMvisrFile) formData.set("ltoMvisrFile", ltoMvisrFile);
      } else {
        formData.set("gsisTransmittalMethod", gsisTransmittalMethod);
        formData.set("gsisTransmittalDate", gsisTransmittalDate.trim());
        formData.set("gsisQuotationRefNo", gsisQuotationRefNo.trim());
        formData.set("gsisQuotationAmount", gsisQuotationAmount.trim());
        formData.set("gsisDisbursementVoucherNo", gsisDisbursementVoucherNo.trim());
        formData.set("gsisObligationRequestNo", gsisObligationRequestNo.trim());
        formData.set("gsisCheckNo", gsisCheckNo.trim());
        formData.set("gsisBankTransferRefNo", gsisBankTransferRefNo.trim());
        formData.set("gsisBankTransferDate", gsisBankTransferDate.trim());
        formData.set("gsisAmount", gsisAmount.trim());
        formData.set("gsisDateInsured", gsisDateInsured);
        formData.set("gsisOrNo", gsisOrNo.trim());
        formData.set("gsisPolicyNo", gsisPolicyNo.trim());
        formData.set("gsisCocNo", gsisCocNo.trim());
        formData.set("gsisExpiryDate", gsisExpiryDate);
        formData.set("gsisRemarks", gsisRemarks.trim());

        if (ins?.transmittalFileId && !isGsisRenewable) {
          formData.set("gsisTransmittalExistingFileId", String(ins.transmittalFileId));
        }
        if (ins?.quotationFileId && !isGsisRenewable) {
          formData.set("gsisQuotationExistingFileId", String(ins.quotationFileId));
        }
        if (ins?.voucherFileId && !isGsisRenewable) {
          formData.set("gsisVoucherExistingFileId", String(ins.voucherFileId));
        }
        if (ins?.obrFileId && !isGsisRenewable) {
          formData.set("gsisObrExistingFileId", String(ins.obrFileId));
        }
        if (ins?.bankTransferFileId && !isGsisRenewable) {
          formData.set("gsisBankTransferExistingFileId", String(ins.bankTransferFileId));
        }
        if (ins?.receiptFileId && !isGsisRenewable) {
          formData.set("gsisReceiptExistingFileId", String(ins.receiptFileId));
        }
        if (ins?.policyFileId && !isGsisRenewable) {
          formData.set("gsisPolicyExistingFileId", String(ins.policyFileId));
        }

        if (gsisTransmittalFile) formData.set("gsisTransmittalFile", gsisTransmittalFile);
        if (gsisQuotationFile) formData.set("gsisQuotationFile", gsisQuotationFile);
        if (gsisVoucherFile) formData.set("gsisVoucherFile", gsisVoucherFile);
        if (gsisObrFile) formData.set("gsisObrFile", gsisObrFile);
        if (gsisBankTransferFile) formData.set("gsisBankTransferFile", gsisBankTransferFile);
        if (gsisReceiptFile) formData.set("gsisReceiptFile", gsisReceiptFile);
        if (gsisPolicyFile) formData.set("gsisPolicyFile", gsisPolicyFile);
      }

      toastId = toast.loading("Saving renewal records...", {
        description: `Recording renewal documents for ${vehicle.plateNo}...`,
      });

      const result = await saveRenewalProgressAction(formData);

      if (!result.success) {
        toast.dismiss(toastId);
        toastId = undefined;
        toast.error("Renewal update failed", {
          description: result.error || "Please verify the form inputs.",
        });
        return;
      }

      toast.dismiss(toastId);
      toastId = undefined;
      if (result.documentStatus === "complete") {
        toast.success("Renewal recorded & verified!", {
          description: `All required documents and credentials for ${vehicle.plateNo} are compliant.`,
        });
        if (renewalType === "gsis") {
          setHasCompletedGsisJustNow(true);
          setSaveOutcomeModal({
            kind: "gsis_complete",
            category: "gsis",
            pendingItems: [],
          });
        } else {
          setSaveOutcomeModal({
            kind: "lto_complete",
            category: "lto",
            pendingItems: [],
          });
        }
      } else {
        const pending = result.pendingItems ?? [];
        toast.info("Progress saved", {
          description: `${pending.length} item(s) still remaining for this step.`,
        });
        setSaveOutcomeModal({
          kind: "partial",
          category: renewalType,
          pendingItems: pending,
        });
      }

      router.refresh();
    } catch (err: unknown) {
      if (toastId !== undefined) {
        toast.dismiss(toastId);
      }
      console.error("Renewal submission failed:", err);
      const rawMessage = err instanceof Error ? err.message : "";
      const isNetworkOrSizeError = rawMessage.toLowerCase().includes("failed to fetch");
      toast.error("Submission Error", {
        description: isNetworkOrSizeError
          ? "Could not reach the server. If you attached large files, restart the dev server or refresh the page and try again."
          : rawMessage || "An unexpected error occurred during submission.",
      });
    } finally {
      if (toastId !== undefined) {
        toast.dismiss(toastId);
      }
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/dashboard" className="hover:text-foreground transition-colors">
          Dashboard
        </Link>
        <span>/</span>
        <Link href="/vehicles" className="hover:text-foreground transition-colors">
          Vehicle Management
        </Link>
        <span>/</span>
        <Link
          href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`}
          className="hover:text-foreground transition-colors font-medium font-mono"
        >
          {vehicle.plateNo}
        </Link>
        <span>/</span>
        <span className="font-semibold text-foreground">Document Renewal</span>
      </nav>

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-2xs">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <Link
            href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`}
            className="size-11 rounded-xl border border-border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors shrink-0 shadow-2xs"
            title="Back to vehicle profile"
          >
            <ArrowLeft className="size-5" />
          </Link>

          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5">
                <SealCheck className="size-3" />
                Document Renewal
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight font-mono">
                {vehicle.plateNo}
              </h1>
              <span className="text-xl sm:text-2xl font-bold text-foreground">
                {vehicle.brand} {vehicle.model}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>
                Office: <strong className="text-foreground font-semibold">{vehicle.assignedOffice || "Provincial Fleet"}</strong>
              </span>
              <span>•</span>
              <span className="font-mono">
                Chassis: <strong className="text-foreground font-semibold">{vehicle.chassisNo}</strong>
              </span>
              {vehicle.engineNo && (
                <>
                  <span>•</span>
                  <span className="font-mono">
                    Engine: <strong className="text-foreground font-semibold">{vehicle.engineNo}</strong>
                  </span>
                </>
              )}
              <span>•</span>
              <span>
                {vehicle.vehicleType} ({vehicle.fuelType})
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "h-9 px-3.5 text-xs font-semibold border-border bg-card hover:bg-muted text-foreground"
            )}
          >
            <Eye className="size-3.5 mr-1.5 text-muted-foreground" />
            Vehicle Profile
          </Link>
        </div>
      </div>

      {/* Vehicle Switcher */}
      {allVehicles.length > 1 && (
        <div className="p-4 bg-card rounded-2xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div>
            <span className="text-xs font-bold text-foreground block">
              Switch Target Fleet Vehicle:
            </span>
            <span className="text-[11px] text-muted-foreground">
              Search by plate number, make/model, chassis number, or assigned office.
            </span>
          </div>
          <VehicleSwitcherCombobox vehicles={allVehicles} currentVehicle={vehicle} />
        </div>
      )}

      {!isVehicleEligible ? (
        <VehicleRenewalLockedCard
          vehicle={vehicle}
          ltoDaysRemaining={ltoDays}
          gsisDaysRemaining={gsisDays}
          renewalWindowMonths={renewalWindowMonths}
        />
      ) : (
        <>
          {/* Step 1: GSIS Insurance (Left) -> Step 2: LTO Registration (Right) */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground">
              Renewal Sequence (Step 1: GSIS Insurance → Step 2: LTO Registration) <span className="text-destructive">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Step 1: GSIS Option */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5 text-primary" />
                    Step 1 · GSIS Status
                  </span>
                  {ins?.documentStatus === "pending_documents" ? (
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] font-bold",
                        isGsisExpired
                          ? "border-destructive/30 text-destructive bg-destructive/10"
                          : "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                      )}
                    >
                      In Progress ({gsisDays !== undefined ? (gsisDays <= 0 ? `${Math.abs(gsisDays)}d ago` : `${gsisDays}d left`) : "Pending"})
                    </Badge>
                  ) : isGsisExpired ? (
                    <Badge variant="outline" className="text-[10px] border-destructive/30 text-destructive bg-destructive/10 font-bold">
                      Expired ({gsisDays !== undefined ? `${Math.abs(gsisDays)}d ago` : "Overdue"})
                    </Badge>
                  ) : isGsisInDeadline ? (
                    <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 font-bold">
                      In Deadline ({gsisDays}d left)
                    </Badge>
                  ) : !isGsisEligible ? (
                    <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600 bg-emerald-500/10 font-bold">
                      Valid &gt; {renewalWindowMonths} mos
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] border-muted-foreground/30 text-muted-foreground bg-muted/20 font-bold">
                      Incomplete
                    </Badge>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleCategoryChange("gsis")}
                  className={`p-3.5 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer h-full ${
                    renewalType === "gsis"
                      ? "border-primary bg-primary/10 text-primary font-bold shadow-2xs ring-1 ring-primary/30"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    Step 1: GSIS Insurance Pipeline
                  </span>
                  <span className="text-[11px] font-normal opacity-80">
                    Transmittal &amp; Quote, DV &amp; OBR, Bank Transfer &amp; OR, Policy / COC
                  </span>
                </button>
              </div>

              {/* Step 2: LTO Option */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                    <FileText className="size-3.5 text-primary" />
                    Step 2 · LTO Status
                  </span>
                  {isExemptVehicle ? (
                    <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600 bg-emerald-500/10 font-bold">
                      Perpetual (Exempt)
                    </Badge>
                  ) : isLtoLockedBySequence ? (
                    <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-700 dark:text-amber-400 bg-amber-500/10 font-bold">
                      Requires Step 1 GSIS First
                    </Badge>
                  ) : reg?.documentStatus === "pending_documents" ? (
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] font-bold",
                        isLtoExpired
                          ? "border-destructive/30 text-destructive bg-destructive/10"
                          : "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                      )}
                    >
                      In Progress ({ltoDays !== undefined ? (ltoDays <= 0 ? `${Math.abs(ltoDays)}d ago` : `${ltoDays}d left`) : "Pending"})
                    </Badge>
                  ) : isLtoExpired ? (
                    <Badge variant="outline" className="text-[10px] border-destructive/30 text-destructive bg-destructive/10 font-bold">
                      Expired ({ltoDays !== undefined ? `${Math.abs(ltoDays)}d ago` : "Overdue"})
                    </Badge>
                  ) : isLtoInDeadline ? (
                    <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 font-bold">
                      In Deadline ({ltoDays}d left)
                    </Badge>
                  ) : !isLtoEligible ? (
                    <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600 bg-emerald-500/10 font-bold">
                      Valid &gt; {renewalWindowMonths} mos
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] border-muted-foreground/30 text-muted-foreground bg-muted/20 font-bold">
                      Incomplete
                    </Badge>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleCategoryChange("lto")}
                  className={`p-3.5 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer h-full ${
                    renewalType === "lto"
                      ? "border-primary bg-primary/10 text-primary font-bold shadow-2xs ring-1 ring-primary/30"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    Step 2: LTO Registration Pipeline
                  </span>
                  <span className="text-[11px] font-normal opacity-80">
                    DV &amp; OBR, Emission Testing, LTO OR Receipt, Certificate of Reg. (CR)
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Gap #1 Strict Gate Notice when Step 1 GSIS is incomplete/expired */}
          {renewalType === "lto" && isLtoLockedBySequence && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex gap-3 items-start">
                <Warning className="size-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold">Step 1 Required: Complete GSIS Insurance First</p>
                  <p className="mt-0.5 leading-relaxed opacity-90">
                    Per PGSO renewal sequence, LTO Registration cannot be finalized until GSIS Insurance (including Certificate of Cover retrieval) is active and verified for {vehicle.plateNo}.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => handleCategoryChange("gsis")}
                className="shrink-0 h-9 px-3.5 text-xs font-semibold cursor-pointer"
              >
                Go to Step 1: GSIS Insurance
              </Button>
            </div>
          )}

          {/* Locked Notice if active category is valid > renewal window or exempt */}
          {renewalType === "lto" && !isLtoEligible && !isLtoLockedBySequence && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex gap-3 items-start">
              <ShieldCheck className="size-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950 dark:text-emerald-200">
                <p className="font-bold">
                  {isExemptVehicle
                    ? "LTO Registration Perpetually Exempt (Donated Unit)"
                    : "LTO Registration is Complete & Valid"}
                </p>
                <p className="mt-0.5 text-muted-foreground leading-relaxed">
                  {isExemptVehicle
                    ? "Donated units carry perpetual LTO exemption and only require annual GSIS Insurance renewal in Step 1."
                    : `Official Receipt and CR documents are active with ${ltoDays ?? "valid"} days remaining (${expiringReg?.expiryDate ? new Date(expiringReg.expiryDate).toLocaleDateString() : "Active"}). Renewal unlocks ${renewalWindowMonths} month${renewalWindowMonths === 1 ? "" : "s"} (${renewalThresholdDays} days) prior to expiration.`}
                </p>
              </div>
            </div>
          )}

          {renewalType === "gsis" && !isGsisEligible && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex gap-3 items-start">
              <ShieldCheck className="size-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950 dark:text-emerald-200">
                <p className="font-bold">GSIS Insurance Policy is Complete &amp; Valid</p>
                <p className="mt-0.5 text-muted-foreground leading-relaxed">
                  Policy and Certificate of Cover are active with {gsisDays ?? "valid"} days remaining ({expiringIns?.expiryDate ? new Date(expiringIns.expiryDate).toLocaleDateString() : "Active"}). Renewal unlocks {renewalWindowMonths} month{renewalWindowMonths === 1 ? "" : "s"} ({renewalThresholdDays} days) prior to expiration.
                </p>
              </div>
            </div>
          )}

          {renewalType === "gsis" ? (
            <GsisRenewalPipeline
              ins={ins || null}
              expiringIns={expiringIns || null}
              isGsisExpired={isGsisExpired}
              isGsisInDeadline={isGsisInDeadline}
              isGsisRenewable={isGsisRenewable}
              showPreviousRecord={showPreviousRecord}
              onShowPreviousRecordChange={setShowPreviousRecord}
              activeStage={activeStage}
              onStageChange={setActiveStage}
              today={today}
              hasGsisTransmittal={hasGsisTransmittal}
              hasGsisPayment={hasGsisPayment}
              hasGsisBankAndOr={hasGsisBankAndOr}
              hasGsisPolicy={hasGsisPolicy}
              gsisMandatoryCompleted={gsisMandatoryCompleted}
              isGsisFullyComplete={isGsisFullyComplete}
              gsisTransmittalMethod={gsisTransmittalMethod}
              setGsisTransmittalMethod={setGsisTransmittalMethod}
              gsisTransmittalDate={gsisTransmittalDate}
              setGsisTransmittalDate={setGsisTransmittalDate}
              gsisTransmittalFile={gsisTransmittalFile}
              setGsisTransmittalFile={setGsisTransmittalFile}
              gsisQuotationRefNo={gsisQuotationRefNo}
              setGsisQuotationRefNo={setGsisQuotationRefNo}
              gsisQuotationAmount={gsisQuotationAmount}
              onQuotationAmountChange={handleGsisQuotationAmountChange}
              gsisQuotationFile={gsisQuotationFile}
              setGsisQuotationFile={setGsisQuotationFile}
              gsisDisbursementVoucherNo={gsisDisbursementVoucherNo}
              setGsisDisbursementVoucherNo={setGsisDisbursementVoucherNo}
              gsisVoucherFile={gsisVoucherFile}
              setGsisVoucherFile={setGsisVoucherFile}
              gsisObligationRequestNo={gsisObligationRequestNo}
              setGsisObligationRequestNo={setGsisObligationRequestNo}
              gsisObrFile={gsisObrFile}
              setGsisObrFile={setGsisObrFile}
              gsisCheckNo={gsisCheckNo}
              setGsisCheckNo={setGsisCheckNo}
              gsisAmount={gsisAmount}
              setGsisAmount={setGsisAmount}
              gsisDateInsured={gsisDateInsured}
              setGsisDateInsured={setGsisDateInsured}
              gsisBankTransferRefNo={gsisBankTransferRefNo}
              setGsisBankTransferRefNo={setGsisBankTransferRefNo}
              gsisBankTransferDate={gsisBankTransferDate}
              setGsisBankTransferDate={setGsisBankTransferDate}
              gsisBankTransferFile={gsisBankTransferFile}
              setGsisBankTransferFile={setGsisBankTransferFile}
              gsisOrNo={gsisOrNo}
              setGsisOrNo={setGsisOrNo}
              gsisReceiptFile={gsisReceiptFile}
              setGsisReceiptFile={setGsisReceiptFile}
              gsisPolicyNo={gsisPolicyNo}
              setGsisPolicyNo={setGsisPolicyNo}
              gsisCocNo={gsisCocNo}
              setGsisCocNo={setGsisCocNo}
              gsisExpiryDate={gsisExpiryDate}
              setGsisExpiryDate={setGsisExpiryDate}
              gsisPolicyFile={gsisPolicyFile}
              setGsisPolicyFile={setGsisPolicyFile}
              gsisRemarks={gsisRemarks}
              setGsisRemarks={setGsisRemarks}
            />
          ) : (
            <LtoRenewalPipeline
              reg={reg || null}
              expiringReg={expiringReg || null}
              isLtoExpired={isLtoExpired}
              isLtoInDeadline={isLtoInDeadline}
              isLtoRenewable={isLtoRenewable}
              showPreviousRecord={showPreviousRecord}
              onShowPreviousRecordChange={setShowPreviousRecord}
              activeStage={activeStage}
              onStageChange={setActiveStage}
              today={today}
              hasLtoDv={hasLtoDv}
              hasLtoEmission={hasLtoEmission}
              hasLtoOr={hasLtoOr}
              hasLtoCr={hasLtoCr}
              hasLtoMvisr={hasLtoMvisr}
              ltoCompletedStages={ltoCompletedStages}
              isLtoFullyComplete={isLtoFullyComplete}
              ltoQuotationRefNo={ltoQuotationRefNo}
              setLtoQuotationRefNo={setLtoQuotationRefNo}
              ltoQuotationAmount={ltoQuotationAmount}
              onQuotationAmountChange={handleLtoQuotationAmountChange}
              ltoQuotationFile={ltoQuotationFile}
              setLtoQuotationFile={setLtoQuotationFile}
              ltoDisbursementVoucherNo={ltoDisbursementVoucherNo}
              setLtoDisbursementVoucherNo={setLtoDisbursementVoucherNo}
              ltoVoucherFile={ltoVoucherFile}
              setLtoVoucherFile={setLtoVoucherFile}
              ltoObligationRequestNo={ltoObligationRequestNo}
              setLtoObligationRequestNo={setLtoObligationRequestNo}
              ltoObrFile={ltoObrFile}
              setLtoObrFile={setLtoObrFile}
              ltoCheckNo={ltoCheckNo}
              setLtoCheckNo={setLtoCheckNo}
              ltoChequeReleaseDate={ltoChequeReleaseDate}
              setLtoChequeReleaseDate={setLtoChequeReleaseDate}
              ltoAmount={ltoAmount}
              setLtoAmount={setLtoAmount}
              ltoDateRegistered={ltoDateRegistered}
              setLtoDateRegistered={setLtoDateRegistered}
              ltoEmissionOrNo={ltoEmissionOrNo}
              setLtoEmissionOrNo={setLtoEmissionOrNo}
              ltoEmissionFile={ltoEmissionFile}
              setLtoEmissionFile={setLtoEmissionFile}
              ltoRegistrationOrNo={ltoRegistrationOrNo}
              setLtoRegistrationOrNo={setLtoRegistrationOrNo}
              ltoReceiptFile={ltoReceiptFile}
              setLtoReceiptFile={setLtoReceiptFile}
              ltoCrNo={ltoCrNo}
              setLtoCrNo={setLtoCrNo}
              ltoExpiryDate={ltoExpiryDate}
              setLtoExpiryDate={setLtoExpiryDate}
              ltoCrFile={ltoCrFile}
              setLtoCrFile={setLtoCrFile}
              ltoMvisrNo={ltoMvisrNo}
              setLtoMvisrNo={setLtoMvisrNo}
              ltoMvisrDateInspected={ltoMvisrDateInspected}
              setLtoMvisrDateInspected={setLtoMvisrDateInspected}
              ltoMvisrFile={ltoMvisrFile}
              setLtoMvisrFile={setLtoMvisrFile}
              ltoRemarks={ltoRemarks}
              setLtoRemarks={setLtoRemarks}
            />
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-card border border-border shadow-xs">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`)}
              disabled={isSubmitting}
              className="h-10 px-5 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>

            {(() => {
              const isLockedByValidity =
                (renewalType === "lto" && !isLtoEligible) ||
                (renewalType === "gsis" && !isGsisEligible && !hasCompletedGsisJustNow);
              const isLockedBySequence = renewalType === "lto" && isLtoLockedBySequence;
              const isCurrentCategoryLocked = isLockedByValidity || isLockedBySequence;

              return (
                <Button
                  type="button"
                  onClick={() => setIsConfirmSaveOpen(true)}
                  disabled={isSubmitting || isCurrentCategoryLocked}
                  className="h-10 px-6 text-xs font-bold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <CircleNotch className="size-4 animate-spin" />
                      <span>Saving Document Progress...</span>
                    </>
                  ) : isLockedBySequence ? (
                    <span>Complete Step 1 (GSIS Insurance) First</span>
                  ) : isLockedByValidity ? (
                    <span>
                      {renewalType === "lto" && isExemptVehicle
                        ? "Exempt from Annual LTO Renewal"
                        : `Renewal Locked (Valid > ${renewalWindowMonths} Month${renewalWindowMonths === 1 ? "" : "s"})`}
                    </span>
                  ) : (
                    <>
                      <CheckCircle className="size-4" />
                      <span>
                        {renewalType === "lto"
                          ? isLtoFullyComplete
                            ? "Save & Verify Full LTO Registration"
                            : "Save LTO Records"
                          : isGsisFullyComplete
                          ? "Save & Verify Full GSIS Insurance"
                          : "Save GSIS Records"}
                      </span>
                    </>
                  )}
                </Button>
              );
            })()}
          </div>
        </>
      )}

      <ConfirmationModal
        isOpen={isConfirmSaveOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setIsConfirmSaveOpen(false);
        }}
        title={
          renewalType === "lto"
            ? isLtoFullyComplete
              ? "Save & Verify LTO Registration?"
              : "Save LTO Renewal Progress?"
            : isGsisFullyComplete
            ? "Save & Verify GSIS Insurance?"
            : "Save GSIS Renewal Progress?"
        }
        description={`Record the current ${
          renewalType === "lto" ? "LTO registration" : "GSIS insurance"
        } numbers and uploaded scans for ${vehicle.plateNo} (${vehicle.chassisNo})?`}
        confirmText="Confirm & Save"
        variant="primary"
        isLoading={isSubmitting}
        onConfirm={async () => {
          setIsConfirmSaveOpen(false);
          await handleSave();
        }}
      />

      <Dialog
        open={Boolean(saveOutcomeModal)}
        onOpenChange={(open) => {
          if (!open) {
            setSaveOutcomeModal(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md p-6">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "size-10 rounded-xl border flex items-center justify-center shrink-0",
                  saveOutcomeModal?.kind === "partial"
                    ? "bg-primary/10 border-primary/20 text-primary"
                    : "bg-emerald-500/10 border-emerald-500/20 text-emerald-600"
                )}
              >
                <CheckCircle className="size-6" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-foreground">
                  {saveOutcomeModal?.kind === "gsis_complete"
                    ? "Done with Step 1: GSIS Insurance"
                    : saveOutcomeModal?.kind === "lto_complete"
                    ? "Done with Step 2: LTO Registration"
                    : `Progress Saved — ${
                        saveOutcomeModal?.category === "gsis"
                          ? "Step 1: GSIS Insurance"
                          : "Step 2: LTO Registration"
                      }`}
                </DialogTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {vehicle.plateNo} — {vehicle.brand} {vehicle.model}
                </p>
              </div>
            </div>
            <DialogDescription className="pt-2 text-xs sm:text-sm text-muted-foreground">
              {saveOutcomeModal?.kind === "gsis_complete"
                ? isLtoEligible
                  ? "Your GSIS Insurance policy and scans are saved and verified. Step 2 (LTO Registration) is now unlocked. What would you like to do next?"
                  : "Your GSIS Insurance policy and scans are saved and verified. This vehicle's LTO Registration is currently still valid."
                : saveOutcomeModal?.kind === "lto_complete"
                ? "All mandatory LTO Registration records and scans are saved and verified. The vehicle compliance record is now up to date."
                : `Your current entries and uploaded scans are saved. Complete the remaining ${
                    saveOutcomeModal?.pendingItems.length || "required"
                  } item(s) to finish this step${
                    saveOutcomeModal?.pendingItems.length
                      ? `: ${saveOutcomeModal.pendingItems.slice(0, 3).join(", ")}${
                          saveOutcomeModal.pendingItems.length > 3
                            ? ` (+${saveOutcomeModal.pendingItems.length - 3} more)`
                            : ""
                        }`
                      : ""
                  }.`}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="pt-2 sm:justify-between">
            <Button
              type="button"
              variant={saveOutcomeModal?.kind === "lto_complete" ? "default" : "outline"}
              onClick={() => {
                setSaveOutcomeModal(null);
                router.push(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`);
              }}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <Eye className="size-4" />
              <span>
                {saveOutcomeModal?.kind === "gsis_complete"
                  ? "View GSIS Details"
                  : saveOutcomeModal?.kind === "lto_complete"
                  ? "View Full Vehicle Details"
                  : "Save & Exit to Profile"}
              </span>
            </Button>

            {saveOutcomeModal?.kind === "gsis_complete" && isLtoEligible && (
              <Button
                type="button"
                onClick={() => {
                  setSaveOutcomeModal(null);
                  handleCategoryChange("lto");
                }}
                className="gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <span>Proceed to Step 2: LTO Registration</span>
                <ArrowRight className="size-4" />
              </Button>
            )}

            {saveOutcomeModal?.kind === "lto_complete" && !hasLtoMvisr && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSaveOutcomeModal(null);
                  setRenewalType("lto");
                  setActiveStage(5);
                }}
                className="gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <span>Add Optional MVISR</span>
                <ArrowRight className="size-4" />
              </Button>
            )}

            {saveOutcomeModal?.kind === "partial" && (
              <Button
                type="button"
                onClick={() => {
                  const category = saveOutcomeModal.category;
                  const nextStage =
                    category === "gsis"
                      ? !hasGsisPayment
                        ? 2
                        : !hasGsisBankAndOr
                        ? 3
                        : !hasGsisPolicy
                        ? 4
                        : activeStage
                      : !hasLtoDv
                      ? 1
                      : !hasLtoEmission
                      ? 2
                      : !hasLtoOr
                      ? 3
                      : !hasLtoCr
                      ? 4
                      : activeStage;
                  setSaveOutcomeModal(null);
                  setActiveStage(nextStage);
                }}
                className="gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <span>Continue to Next Stage</span>
                <ArrowRight className="size-4" />
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
