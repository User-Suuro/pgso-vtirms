"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText, ShieldCheck, CheckCircle, Clock, CircleNotch, ArrowSquareOut, CaretRight, CaretLeft, Eye, Warning, ClockCounterClockwise, Gauge, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";
import { toast } from "@/lib/toast";
import { FileUpload } from "@/components/shared/file-upload";
import { PesoAmount } from "@/components/shared/peso-amount";
import { saveRenewalProgressAction } from "@/actions/vehicle.actions";
import { VehicleSwitcherCombobox } from "./vehicle-switcher-combobox";
import { VehicleRenewalLockedCard } from "./vehicle-renewal-locked-card";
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
  const expiringReg = vehicle.expiringRegistration || (reg?.documentStatus === "complete" ? reg : null) || reg;
  const expiringIns = vehicle.expiringInsurance || (ins?.documentStatus === "complete" ? ins : null) || ins;

  function calculateDays(dateString: string | null | undefined): number | undefined {
    if (!dateString) return undefined;
    const expiry = new Date(dateString);
    if (isNaN(expiry.getTime())) return undefined;
    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const expiryDate = new Date(expiry.getFullYear(), expiry.getMonth(), expiry.getDate());
    return Math.ceil((expiryDate.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));
  }

  function formatReceivedDate(dateStr?: string | null): string {
    if (!dateStr) return "Received";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "Received";
    return `Received: ${d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
  }

  const ltoDays = expiringReg?.daysRemaining ?? calculateDays(expiringReg?.expiryDate);
  const gsisDays = expiringIns?.daysRemaining ?? calculateDays(expiringIns?.expiryDate);
  const renewalThresholdDays = renewalWindowMonths * 30;

  // LTO Urgency Statuses (calculated against actual expiring document):
  const isLtoExpired = Boolean(
    expiringReg?.status === "expired" || (ltoDays !== undefined && ltoDays <= 0)
  );
  const isLtoInDeadline = Boolean(
    !isLtoExpired &&
      (ltoDays !== undefined
        ? ltoDays > 0 && ltoDays <= renewalThresholdDays
        : expiringReg?.status === "expiring_soon")
  );
  // Renewable if vehicle has completed registration that is either expired or in deadline
  const isLtoRenewable = Boolean(
    reg && reg.documentStatus === "complete" && (isLtoExpired || isLtoInDeadline)
  );

  // GSIS Urgency Statuses (calculated against actual expiring document):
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

  // Eligible only if missing, or incomplete, or expired, or in renewal window
  const isLtoEligible =
    !reg ||
    reg.documentStatus !== "complete" ||
    isLtoExpired ||
    isLtoInDeadline;

  const isGsisEligible =
    !ins ||
    ins.documentStatus !== "complete" ||
    isGsisExpired ||
    isGsisInDeadline;

  const isVehicleEligible = isLtoEligible || isGsisEligible;

  // Defaults to whichever pipeline is eligible
  const defaultType: "lto" | "gsis" =
    isLtoEligible ? "lto" : isGsisEligible ? "gsis" : "lto";

  const today = new Date().toISOString().split("T")[0];
  const nextYear = new Date(new Date().setFullYear(new Date().getFullYear() + 1))
    .toISOString()
    .split("T")[0];

  const [renewalType, setRenewalType] = useState<"lto" | "gsis">(
    initialType ?? defaultType
  );
  const [activeStage, setActiveStage] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPreviousRecord, setShowPreviousRecord] = useState(false);

  // LTO Form State - if renewable, clear previous expired information for a fresh renewal
  const [ltoDisbursementVoucherNo, setLtoDisbursementVoucherNo] = useState(
    isLtoRenewable ? "" : reg?.disbursementVoucherNo || ""
  );
  const [ltoCheckNo, setLtoCheckNo] = useState(
    isLtoRenewable ? "" : reg?.checkNo || ""
  );
  const [ltoAmount, setLtoAmount] = useState(
    isLtoRenewable ? "" : reg?.ltoAmount || ""
  );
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
  const [ltoCrNo, setLtoCrNo] = useState(
    isLtoRenewable ? "" : reg?.crNo || ""
  );
  const [ltoEmissionOrNo, setLtoEmissionOrNo] = useState(
    isLtoRenewable ? "" : reg?.emissionOrNo || ""
  );
  const [ltoExpiryDate, setLtoExpiryDate] = useState(
    isLtoRenewable
      ? nextYear
      : reg?.expiryDate
      ? reg.expiryDate.split("T")[0]
      : nextYear
  );
  const [ltoRemarks, setLtoRemarks] = useState(
    isLtoRenewable ? "" : reg?.remarks || ""
  );

  const [ltoVoucherFile, setLtoVoucherFile] = useState<File | null>(null);
  const [ltoReceiptFile, setLtoReceiptFile] = useState<File | null>(null);
  const [ltoCrFile, setLtoCrFile] = useState<File | null>(null);
  const [ltoEmissionFile, setLtoEmissionFile] = useState<File | null>(null);

  // MVISR (Optional per Office of the President policy)
  const [ltoMvisrNo, setLtoMvisrNo] = useState(
    isLtoRenewable ? "" : reg?.mvisrNo || ""
  );
  const [ltoMvisrDateInspected, setLtoMvisrDateInspected] = useState(
    isLtoRenewable
      ? ""
      : reg?.mvisrDateInspected
      ? reg.mvisrDateInspected.split("T")[0]
      : ""
  );
  const [ltoMvisrFile, setLtoMvisrFile] = useState<File | null>(null);

  // GSIS Form State - if renewable, clear previous expired information for a fresh renewal
  const [gsisDisbursementVoucherNo, setGsisDisbursementVoucherNo] = useState(
    isGsisRenewable ? "" : ins?.disbursementVoucherNo || ""
  );
  const [gsisCheckNo, setGsisCheckNo] = useState(
    isGsisRenewable ? "" : ins?.checkNo || ""
  );
  const [gsisAmount, setGsisAmount] = useState(
    isGsisRenewable ? "" : ins?.gsisAmount || ""
  );
  const [gsisDateInsured, setGsisDateInsured] = useState(
    isGsisRenewable
      ? today
      : ins?.dateInsured
      ? ins.dateInsured.split("T")[0]
      : today
  );
  const [gsisOrNo, setGsisOrNo] = useState(
    isGsisRenewable ? "" : ins?.gsisOrNo || ""
  );
  const [gsisPolicyNo, setGsisPolicyNo] = useState(
    isGsisRenewable ? "" : ins?.policyNo || ""
  );
  const [gsisCocNo, setGsisCocNo] = useState(
    isGsisRenewable ? "" : ins?.cocNo || ""
  );
  const [gsisExpiryDate, setGsisExpiryDate] = useState(
    isGsisRenewable
      ? nextYear
      : ins?.expiryDate
      ? ins.expiryDate.split("T")[0]
      : nextYear
  );
  const [gsisRemarks, setGsisRemarks] = useState(
    isGsisRenewable ? "" : ins?.remarks || ""
  );

  const [gsisVoucherFile, setGsisVoucherFile] = useState<File | null>(null);
  const [gsisReceiptFile, setGsisReceiptFile] = useState<File | null>(null);
  const [gsisPolicyFile, setGsisPolicyFile] = useState<File | null>(null);

  // Live Progressive Status for LTO - only count files belonging to THIS renewal session
  const hasLtoDv = Boolean(
    ltoDisbursementVoucherNo.trim() &&
      (ltoVoucherFile || (!isLtoRenewable && reg?.voucherFileId))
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

  // Live Progressive Status for GSIS - only count files belonging to THIS renewal session
  const hasGsisDv = Boolean(
    gsisDisbursementVoucherNo.trim() &&
      (gsisVoucherFile || (!isGsisRenewable && ins?.voucherFileId))
  );
  const hasGsisOr = Boolean(
    gsisOrNo.trim() &&
      (gsisReceiptFile || (!isGsisRenewable && ins?.receiptFileId))
  );
  const hasGsisPolicy = Boolean(
    gsisPolicyNo.trim() &&
      (gsisPolicyFile || (!isGsisRenewable && ins?.policyFileId)) &&
      gsisExpiryDate.trim()
  );

  const gsisCompletedStages = [hasGsisDv, hasGsisOr, hasGsisPolicy].filter(Boolean).length;
  const isGsisFullyComplete = gsisCompletedStages === 3;

  const handleCategoryChange = (category: "lto" | "gsis") => {
    setRenewalType(category);
    setActiveStage(1);
  };

  async function handleSave() {
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("vehicleId", String(vehicle.id));
      formData.set("renewalType", renewalType);

      if (renewalType === "lto") {
        formData.set("ltoDisbursementVoucherNo", ltoDisbursementVoucherNo.trim());
        formData.set("ltoCheckNo", ltoCheckNo.trim());
        formData.set("ltoAmount", ltoAmount.trim());
        formData.set("ltoDateRegistered", ltoDateRegistered);
        formData.set("ltoRegistrationOrNo", ltoRegistrationOrNo.trim());
        formData.set("ltoCrNo", ltoCrNo.trim());
        formData.set("ltoEmissionOrNo", ltoEmissionOrNo.trim());
        formData.set("ltoMvisrNo", ltoMvisrNo.trim());
        formData.set("ltoMvisrDateInspected", ltoMvisrDateInspected.trim());
        formData.set("ltoExpiryDate", ltoExpiryDate);
        formData.set("ltoRemarks", ltoRemarks.trim());

        if (reg?.voucherFileId && !isLtoRenewable) {
          formData.set("ltoVoucherExistingFileId", String(reg.voucherFileId));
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

        if (ltoVoucherFile) formData.set("ltoVoucherFile", ltoVoucherFile);
        if (ltoReceiptFile) formData.set("ltoReceiptFile", ltoReceiptFile);
        if (ltoCrFile) formData.set("ltoCrFile", ltoCrFile);
        if (ltoEmissionFile) formData.set("ltoEmissionFile", ltoEmissionFile);
        if (ltoMvisrFile) formData.set("ltoMvisrFile", ltoMvisrFile);
      } else {
        formData.set("gsisDisbursementVoucherNo", gsisDisbursementVoucherNo.trim());
        formData.set("gsisCheckNo", gsisCheckNo.trim());
        formData.set("gsisAmount", gsisAmount.trim());
        formData.set("gsisDateInsured", gsisDateInsured);
        formData.set("gsisOrNo", gsisOrNo.trim());
        formData.set("gsisPolicyNo", gsisPolicyNo.trim());
        formData.set("gsisCocNo", gsisCocNo.trim());
        formData.set("gsisExpiryDate", gsisExpiryDate);
        formData.set("gsisRemarks", gsisRemarks.trim());

        if (ins?.voucherFileId && !isGsisRenewable) {
          formData.set("gsisVoucherExistingFileId", String(ins.voucherFileId));
        }
        if (ins?.receiptFileId && !isGsisRenewable) {
          formData.set("gsisReceiptExistingFileId", String(ins.receiptFileId));
        }
        if (ins?.policyFileId && !isGsisRenewable) {
          formData.set("gsisPolicyExistingFileId", String(ins.policyFileId));
        }

        if (gsisVoucherFile) formData.set("gsisVoucherFile", gsisVoucherFile);
        if (gsisReceiptFile) formData.set("gsisReceiptFile", gsisReceiptFile);
        if (gsisPolicyFile) formData.set("gsisPolicyFile", gsisPolicyFile);
      }

      const toastId = toast.loading("Saving renewal records...", {
        description: `Recording renewal documents for ${vehicle.plateNo}...`,
      });

      const result = await saveRenewalProgressAction(formData);

      if (!result.success) {
        toast.dismiss(toastId);
        toast.error("Renewal update failed", {
          description: result.error || "Please verify the form inputs.",
        });
        return;
      }

      toast.dismiss(toastId);
      if (result.documentStatus === "complete") {
        toast.success("Renewal recorded & verified!", {
          description: `All required documents and credentials for ${vehicle.plateNo} are compliant.`,
        });
      } else {
        toast.info("Progress saved as pending documents", {
          description: `${result.pendingItems?.length || 0} item(s) pending. Remarks updated.`,
        });
      }

      router.push(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`);
      router.refresh();
    } catch (err: unknown) {
      console.error("Renewal submission failed:", err);
      toast.error("Submission Error", {
        description:
          err instanceof Error
            ? err.message
            : "An unexpected error occurred during submission.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Navigation & Breadcrumbs */}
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

      {/* Header Banner - Highlighting Vehicle Information */}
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

        {/* View Profile Action */}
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

      {/* Searchable Target Vehicle Switcher */}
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
          <VehicleSwitcherCombobox
            vehicles={allVehicles}
            currentVehicle={vehicle}
          />
        </div>
      )}

      {/* RENEWAL ELIGIBILITY CHECK: If documents are complete and valid > renewal window, lock renewal */}
      {!isVehicleEligible ? (
        <VehicleRenewalLockedCard
          vehicle={vehicle}
          ltoDaysRemaining={ltoDays}
          gsisDaysRemaining={gsisDays}
          renewalWindowMonths={renewalWindowMonths}
        />
      ) : (
        <>
          {/* Category Selection (LTO vs GSIS) */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground">
              Renewal Category <span className="text-destructive">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* LTO Option */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                    <FileText className="size-3.5 text-primary" />
                    LTO Status
                  </span>
                  {reg?.documentStatus === "pending_documents" ? (
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] font-bold",
                        isLtoExpired
                          ? "border-destructive/30 text-destructive bg-destructive/10"
                          : "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                      )}
                    >
                      📝 In Progress ({ltoDays !== undefined ? (ltoDays <= 0 ? `${Math.abs(ltoDays)}d ago` : `${ltoDays}d left`) : "Pending"})
                    </Badge>
                  ) : isLtoExpired ? (
                    <Badge variant="outline" className="text-[10px] border-destructive/30 text-destructive bg-destructive/10 font-bold">
                      ⚠️ Expired ({ltoDays !== undefined ? `${Math.abs(ltoDays)}d ago` : "Overdue"})
                    </Badge>
                  ) : isLtoInDeadline ? (
                    <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 font-bold">
                      ⏳ In Deadline ({ltoDays}d left)
                    </Badge>
                  ) : !isLtoEligible ? (
                    <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600 bg-emerald-500/10 font-bold">
                      ✓ Valid &gt; {renewalWindowMonths} mos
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
                    LTO Registration Pipeline
                  </span>
                  <span className="text-[11px] font-normal opacity-80">
                    Disbursement Voucher, OR Receipt &amp; Certificate of Reg. (CR)
                  </span>
                </button>
              </div>

              {/* GSIS Option */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5 text-primary" />
                    GSIS Status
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
                      📝 In Progress ({gsisDays !== undefined ? (gsisDays <= 0 ? `${Math.abs(gsisDays)}d ago` : `${gsisDays}d left`) : "Pending"})
                    </Badge>
                  ) : isGsisExpired ? (
                    <Badge variant="outline" className="text-[10px] border-destructive/30 text-destructive bg-destructive/10 font-bold">
                      ⚠️ Expired ({gsisDays !== undefined ? `${Math.abs(gsisDays)}d ago` : "Overdue"})
                    </Badge>
                  ) : isGsisInDeadline ? (
                    <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 font-bold">
                      ⏳ In Deadline ({gsisDays}d left)
                    </Badge>
                  ) : !isGsisEligible ? (
                    <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600 bg-emerald-500/10 font-bold">
                      ✓ Valid &gt; {renewalWindowMonths} mos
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
                    GSIS Insurance Pipeline
                  </span>
                  <span className="text-[11px] font-normal opacity-80">
                    Disbursement Voucher, GSIS OR &amp; Policy / Certificate of Cover (COC)
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Locked Notice if active category is valid > renewal window */}
          {renewalType === "lto" && !isLtoEligible && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex gap-3 items-start">
              <ShieldCheck className="size-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950 dark:text-emerald-200">
                <p className="font-bold">LTO Registration is Complete &amp; Valid</p>
                <p className="mt-0.5 text-muted-foreground leading-relaxed">
                  Official Receipt and CR documents are active with {ltoDays ?? "valid"} days remaining ({expiringReg?.expiryDate ? new Date(expiringReg.expiryDate).toLocaleDateString() : "Active"}). Renewal unlocks {renewalWindowMonths} month{renewalWindowMonths === 1 ? "" : "s"} ({renewalThresholdDays} days) prior to expiration.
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

      {/* PROGRESSIVE MILESTONES: LTO REGISTRATION */}
      {renewalType === "lto" && (
        <Card className="p-4 sm:p-5 rounded-2xl border border-border bg-card space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3.5">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
                  <FileText className="size-4 text-primary" />
                  LTO Registration Document Pipeline
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  CR, Official Receipt, Emission OR, and Disbursement Voucher are mandatory. Update each step as new renewal documents arrive.
                </p>
              </div>

              {/* On/Off Switch to Show Previous Expiring Information */}
              {expiringReg && (isLtoExpired || isLtoInDeadline || reg?.documentStatus === "pending_documents") && (
                <div className="flex items-center gap-2.5 shrink-0 bg-muted/40 hover:bg-muted/60 px-3 py-1.5 rounded-xl border border-border transition-colors">
                  <label
                    htmlFor="lto-toggle-previous"
                    className="text-xs font-semibold text-foreground cursor-pointer select-none flex items-center gap-1.5"
                  >
                    <Eye className="size-3.5 text-primary" />
                    Show Previous Expiring
                  </label>
                  <Switch
                    id="lto-toggle-previous"
                    checked={showPreviousRecord}
                    onCheckedChange={setShowPreviousRecord}
                  />
                </div>
              )}
            </div>


          {/* Previous Expiring / Expired LTO Record Viewer */}
          {showPreviousRecord && expiringReg && (
            <Card className="p-4 sm:p-5 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <ClockCounterClockwise className="size-4 text-primary" />
                  <h4 className="font-bold text-xs sm:text-sm text-foreground">
                    Previous Expiring / Expired LTO Registration Details
                  </h4>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[10px] font-bold",
                    isLtoExpired
                      ? "border-destructive/30 text-destructive bg-destructive/10"
                      : "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                  )}
                >
                  {isLtoExpired ? "Expired Record" : "Expiring Record"}
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous OR No:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringReg.registrationOrNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous CR No:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringReg.crNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous Emission OR:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringReg.emissionOrNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous DV No:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringReg.disbursementVoucherNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous Expiry:</span>
                  <span className={cn("font-mono font-bold", isLtoExpired ? "text-destructive" : "text-amber-600")}>
                    {expiringReg.expiryDate ? new Date(expiringReg.expiryDate).toLocaleDateString() : "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Check / Ref No:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringReg.checkNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Fee Amount:</span>
                  <PesoAmount amount={expiringReg.ltoAmount} />
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Date Registered:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringReg.dateRegistered ? new Date(expiringReg.dateRegistered).toLocaleDateString() : "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous MVISR No:</span>
                  <span className="font-mono font-bold text-foreground truncate block" title={expiringReg.mvisrNo || "None"}>
                    {expiringReg.mvisrNo || "None (Optional)"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">MVISR Inspected:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringReg.mvisrDateInspected ? new Date(expiringReg.mvisrDateInspected).toLocaleDateString() : "None"}
                  </span>
                </div>
              </div>

              {/* Scanned files from previous record */}
              <div className="space-y-2 pt-2 border-t border-border/60">
                <span className="text-xs font-semibold text-foreground block">
                  Attached Scanned Documents from Previous Cycle:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {expiringReg.voucherFileUrl ? (
                    <a
                      href={expiringReg.voucherFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="truncate">{expiringReg.voucherFileName || "Disbursement Voucher.pdf"}</span>
                      </div>
                      <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2">
                      <FileText className="size-4 shrink-0" />
                      <span>No DV attached</span>
                    </div>
                  )}

                  {expiringReg.receiptFileUrl ? (
                    <a
                      href={expiringReg.receiptFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="truncate">{expiringReg.receiptFileName || "LTO Official Receipt.pdf"}</span>
                      </div>
                      <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2">
                      <FileText className="size-4 shrink-0" />
                      <span>No OR attached</span>
                    </div>
                  )}

                  {expiringReg.emissionFileUrl ? (
                    <a
                      href={expiringReg.emissionFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="truncate">{expiringReg.emissionFileName || "Emission Certificate.pdf"}</span>
                      </div>
                      <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2">
                      <FileText className="size-4 shrink-0" />
                      <span>No Emission attached</span>
                    </div>
                  )}

                  {expiringReg.crFileUrl ? (
                    <a
                      href={expiringReg.crFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="truncate">{expiringReg.crFileName || "Certificate of Reg.pdf"}</span>
                      </div>
                      <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2">
                      <FileText className="size-4 shrink-0" />
                      <span>No CR attached</span>
                    </div>
                  )}

                  {expiringReg.mvisrFileUrl ? (
                    <a
                      href={expiringReg.mvisrFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="truncate">{expiringReg.mvisrFileName || "MVISR Report.pdf"}</span>
                      </div>
                      <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2">
                      <FileText className="size-4 shrink-0" />
                      <span>No MVISR attached</span>
                    </div>
                  )}
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-end gap-2">
                  {expiringReg.emissionOrNo && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setLtoEmissionOrNo(expiringReg.emissionOrNo || "");
                        toast.info("Copied Emission OR Number to renewal form");
                      }}
                      className="h-7 text-[11px] font-semibold text-primary hover:text-primary/90 cursor-pointer"
                    >
                      Copy Previous Emission OR No. ({expiringReg.emissionOrNo})
                    </Button>
                  )}
                  {expiringReg.crNo && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setLtoCrNo(expiringReg.crNo || "");
                        toast.info("Copied CR Number to renewal form");
                      }}
                      className="h-7 text-[11px] font-semibold text-primary hover:text-primary/90 cursor-pointer"
                    >
                      Copy Previous CR No. ({expiringReg.crNo})
                    </Button>
                  )}
                  {expiringReg.mvisrNo && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setLtoMvisrNo(expiringReg.mvisrNo || "");
                        if (expiringReg.mvisrDateInspected) {
                          setLtoMvisrDateInspected(expiringReg.mvisrDateInspected.split("T")[0]);
                        }
                        toast.info("Copied MVISR details to renewal form");
                      }}
                      className="h-7 text-[11px] font-semibold text-primary hover:text-primary/90 cursor-pointer"
                    >
                      Copy Previous MVISR No. ({expiringReg.mvisrNo})
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Document Upload Selector Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-foreground">
              Upload Renewal Documents (Any Order)
            </span>
            <Badge
              variant="outline"
              className={cn(
                "text-[11px] font-bold w-fit",
                isLtoFullyComplete
                  ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                  : ltoCompletedStages > 0
                  ? "text-primary border-primary/30 bg-primary/10"
                  : "text-muted-foreground border-border bg-muted/20"
              )}
            >
              {ltoCompletedStages} of 5 Attached
            </Badge>
          </div>

          {/* Document Selection Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveStage(1)}
              className={cn(
                "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
                activeStage === 1
                  ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                  : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Disbursement Voucher</span>
                {hasLtoDv ? (
                  <CheckCircle className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <Clock className="size-4 text-amber-600 shrink-0" />
                )}
              </div>
              <span className="text-[11px] opacity-80 truncate">
                {hasLtoDv
                  ? formatReceivedDate(ltoDateRegistered || reg?.dateRegistered || today)
                  : "Awaiting New DV"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveStage(2)}
              className={cn(
                "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
                activeStage === 2
                  ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                  : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Emission Testing</span>
                {hasLtoEmission ? (
                  <CheckCircle className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <Clock className="size-4 text-amber-600 shrink-0" />
                )}
              </div>
              <span className="text-[11px] opacity-80 truncate">
                {hasLtoEmission
                  ? formatReceivedDate(reg?.dateRegistered || today)
                  : "Awaiting Emission OR"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveStage(3)}
              className={cn(
                "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
                activeStage === 3
                  ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                  : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Official Receipt</span>
                {hasLtoOr ? (
                  <CheckCircle className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <Clock className="size-4 text-amber-600 shrink-0" />
                )}
              </div>
              <span className="text-[11px] opacity-80 truncate">
                {hasLtoOr
                  ? formatReceivedDate(ltoDateRegistered || reg?.dateRegistered || today)
                  : "Awaiting New LTO OR"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveStage(4)}
              className={cn(
                "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
                activeStage === 4
                  ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                  : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Certificate of Reg.</span>
                {hasLtoCr ? (
                  <CheckCircle className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <Clock className="size-4 text-amber-600 shrink-0" />
                )}
              </div>
              <span className="text-[11px] opacity-80 truncate">
                {hasLtoCr
                  ? formatReceivedDate(reg?.dateRegistered || today)
                  : "Awaiting New LTO CR"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveStage(5)}
              className={cn(
                "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer col-span-2 sm:col-span-1",
                activeStage === 5
                  ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                  : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">MVISR</span>
                {hasLtoMvisr ? (
                  <CheckCircle className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <span className="text-[10px] text-muted-foreground font-semibold px-1.5 py-0.5 rounded bg-muted">
                    Optional
                  </span>
                )}
              </div>
              <span className="text-[11px] opacity-80 truncate">
                {hasLtoMvisr
                  ? ltoMvisrDateInspected
                    ? `Inspected: ${new Date(ltoMvisrDateInspected).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                    : "MVISR Attached"
                  : "Not Required (OP)"}
              </span>
            </button>
          </div>

          {/* Disbursement Voucher (DV) */}
          {activeStage === 1 && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
                  <FileText className="size-4 text-primary" />
                  Disbursement Voucher (DV) Details & Upload
                </h4>
                <Badge variant="outline" className="text-[10px] font-semibold">
                  Required for Disbursement
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Disbursement Voucher No. <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={ltoDisbursementVoucherNo}
                    onChange={(e) => setLtoDisbursementVoucherNo(e.target.value)}
                    placeholder="e.g. DV-2026-0041"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Check / Ref No. (Optional)
                  </label>
                  <Input
                    value={ltoCheckNo}
                    onChange={(e) => setLtoCheckNo(e.target.value)}
                    placeholder="e.g. CK-1693583"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    LTO Registration Fee (₱) <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={ltoAmount}
                    onChange={(e) => setLtoAmount(e.target.value)}
                    placeholder="e.g. 8487.18"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Voucher / Payment Date
                  </label>
                  <DatePicker
                    value={ltoDateRegistered}
                    onChange={setLtoDateRegistered}
                    placeholder="Select payment date"
                    className="h-10 text-xs sm:text-sm bg-background"
                  />
                </div>
              </div>

              <div className="pt-2">
                <FileUpload
                  label="Upload Disbursement Voucher (PDF Document)"
                  helperText="Official signed DV document in PDF format (Max 25MB)"
                  fileType="document"
                  accept=".pdf,application/pdf"
                  value={ltoVoucherFile}
                  onChange={setLtoVoucherFile}
                  existingUrl={isLtoRenewable ? undefined : reg?.voucherFileUrl}
                />
                {!isLtoRenewable && reg?.voucherFileUrl && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                    <ArrowSquareOut className="size-3" />
                    <a
                      href={reg.voucherFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline font-medium"
                    >
                      View Currently Attached DV: {reg.voucherFileName || "voucher.pdf"}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(2)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <span>Next: Emission Testing</span>
                  <CaretRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Emission Testing (CEC / OR) */}
          {activeStage === 2 && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
                  <Gauge className="size-4 text-primary" />
                  Emission Testing (CEC / OR) Details & Upload
                </h4>
                <Badge variant="outline" className="text-[10px] font-semibold text-destructive border-destructive/30">
                  Mandatory for LTO Renewal
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Emission Official Receipt (OR) No. <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={ltoEmissionOrNo}
                    onChange={(e) => setLtoEmissionOrNo(e.target.value)}
                    placeholder="e.g. PETC-2026-88192"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>
              </div>

              <div className="pt-2">
                <FileUpload
                  label="Upload Certificate of Emission Compliance (CEC / OR) (PDF Document)"
                  helperText="Official Private Emission Testing Center (PETC) test result and receipt in PDF format (Max 25MB)"
                  fileType="document"
                  accept=".pdf,application/pdf"
                  value={ltoEmissionFile}
                  onChange={setLtoEmissionFile}
                  existingUrl={isLtoRenewable ? undefined : reg?.emissionFileUrl}
                />
                {!isLtoRenewable && reg?.emissionFileUrl && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                    <ArrowSquareOut className="size-3" />
                    <a
                      href={reg.emissionFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline font-medium"
                    >
                      View Currently Attached Emission Certificate: {reg.emissionFileName || "emission.pdf"}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(1)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <CaretLeft className="size-3.5" />
                  <span>Previous: Disbursement Voucher</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(3)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <span>Next: Official Receipt</span>
                  <CaretRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Official Receipt (OR) */}
          {activeStage === 3 && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
                  <FileText className="size-4 text-primary" />
                  Official Receipt (OR) Details & Upload
                </h4>
                <Badge variant="outline" className="text-[10px] font-semibold">
                  Required Proof of Payment
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Official Receipt (OR) No. <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={ltoRegistrationOrNo}
                    onChange={(e) => setLtoRegistrationOrNo(e.target.value)}
                    placeholder="e.g. OR-2026-994812"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Date Registered / Paid
                  </label>
                  <DatePicker
                    value={ltoDateRegistered}
                    onChange={setLtoDateRegistered}
                    placeholder="Select date registered"
                    className="h-10 text-xs sm:text-sm bg-background"
                  />
                </div>
              </div>

              <div className="pt-2">
                <FileUpload
                  label="Upload LTO Official Receipt (PDF Document)"
                  helperText="Official electronic or scanned LTO receipt (Max 25MB)"
                  fileType="document"
                  accept=".pdf,application/pdf"
                  value={ltoReceiptFile}
                  onChange={setLtoReceiptFile}
                  existingUrl={isLtoRenewable ? undefined : reg?.receiptFileUrl}
                />
                {!isLtoRenewable && reg?.receiptFileUrl && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                    <ArrowSquareOut className="size-3" />
                    <a
                      href={reg.receiptFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline font-medium"
                    >
                      View Currently Attached Receipt: {reg.receiptFileName || "receipt.pdf"}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(2)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <CaretLeft className="size-3.5" />
                  <span>Previous: Emission Testing</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(4)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <span>Next: Certificate of Reg.</span>
                  <CaretRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Certificate of Registration (CR) */}
          {activeStage === 4 && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
                  <SealCheck className="size-4 text-primary" />
                  Certificate of Registration (CR) Details & Upload
                </h4>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold text-destructive border-destructive/30"
                >
                  Mandatory Document
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Certificate of Registration (CR) No. <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={ltoCrNo}
                    onChange={(e) => setLtoCrNo(e.target.value)}
                    placeholder="e.g. CR-8839120"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Registration Expiration Date <span className="text-destructive">*</span>
                  </label>
                  <DatePicker
                    value={ltoExpiryDate}
                    onChange={setLtoExpiryDate}
                    placeholder="MM/DD/YYYY"
                    className="h-10 text-xs sm:text-sm bg-background"
                  />
                </div>
              </div>

              <div className="pt-2">
                <FileUpload
                  label="Upload Certificate of Registration (CR) (PDF Document)"
                  helperText="Official scanned copy of the LTO Certificate of Registration (Max 25MB)"
                  fileType="document"
                  accept=".pdf,application/pdf"
                  value={ltoCrFile}
                  onChange={setLtoCrFile}
                  existingUrl={isLtoRenewable ? undefined : reg?.crFileUrl}
                />
                {!isLtoRenewable && reg?.crFileUrl && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                    <ArrowSquareOut className="size-3" />
                    <a
                      href={reg.crFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline font-medium"
                    >
                      View Currently Attached CR: {reg.crFileName || "cr.pdf"}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(3)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <CaretLeft className="size-3.5" />
                  <span>Previous: Official Receipt</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(5)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <span>Next: MVISR (Optional)</span>
                  <CaretRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Motor Vehicle Inspection System Report (MVISR) - Optional */}
          {activeStage === 5 && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
                  <Gauge className="size-4 text-primary" />
                  Motor Vehicle Inspection System Report (MVISR) Details & Upload
                </h4>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold text-primary border-primary/30 bg-primary/10 w-fit"
                >
                  Optional Document (Office of the President)
                </Badge>
              </div>

              <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 text-xs text-foreground">
                <p className="font-medium">
                  <strong>Policy Guidance:</strong> The Motor Vehicle Inspection System Report (MVISR) is strictly optional and not mandatory for vehicle registration renewal under Office of the President directives. If an inspection was completed at an authorized PMVIC, you may record the inspection details and scan below.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    MVISR Number (Optional)
                  </label>
                  <Input
                    value={ltoMvisrNo}
                    onChange={(e) => setLtoMvisrNo(e.target.value)}
                    placeholder="e.g. 260901P01R005003V000290"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Date Inspected (Optional)
                  </label>
                  <DatePicker
                    value={ltoMvisrDateInspected}
                    onChange={setLtoMvisrDateInspected}
                    placeholder="Select date inspected"
                    className="h-10 text-xs sm:text-sm bg-background"
                  />
                </div>
              </div>

              <div className="pt-2">
                <FileUpload
                  label="Upload MVISR Document (PDF or Scan) (Optional)"
                  helperText="Official Private Motor Vehicle Inspection Center (PMVIC) report (Max 25MB)"
                  fileType="document"
                  accept=".pdf,application/pdf,image/*"
                  value={ltoMvisrFile}
                  onChange={setLtoMvisrFile}
                  existingUrl={isLtoRenewable ? undefined : reg?.mvisrFileUrl}
                />
                {!isLtoRenewable && reg?.mvisrFileUrl && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                    <ArrowSquareOut className="size-3" />
                    <a
                      href={reg.mvisrFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline font-medium"
                    >
                      View Currently Attached MVISR: {reg.mvisrFileName || "mvisr.pdf"}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex justify-start pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(4)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <CaretLeft className="size-3.5" />
                  <span>Previous: Certificate of Reg.</span>
                </Button>
              </div>
            </div>
          )}

          {/* LTO Document Remarks & Suggestions */}
          <div className="space-y-2 pt-2 border-t border-border">
            <label className="text-xs font-semibold text-foreground">
              Document Notes & Process Remarks (Optional)
            </label>
            <Input
              value={ltoRemarks}
              onChange={(e) => setLtoRemarks(e.target.value)}
              placeholder="e.g. DV approved; awaiting CR release from LTO Daet District Office"
              className="h-10 text-xs sm:text-sm"
            />

            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] text-muted-foreground font-semibold">Quick Status Remarks:</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "LTO Registration Missing",
                  "CR on file, awaiting OR",
                  "Disbursement Voucher released",
                  "Awaiting Emission Test Result",
                  "Passed Emission, awaiting LTO OR",
                  "Awaiting Land Transportation Office release",
                  "Registered & Cleared for Travel",
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setLtoRemarks(chip)}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full border border-border bg-muted/40 hover:bg-muted text-foreground transition-colors cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* PROGRESSIVE MILESTONES: GSIS INSURANCE */}
      {renewalType === "gsis" && (
        <Card className="p-4 sm:p-5 rounded-2xl border border-border bg-card space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3.5">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-primary" />
                  GSIS Insurance Document Pipeline
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Policy, Official Receipt, and Disbursement Voucher are mandatory. Update each step as new documents arrive.
                </p>
              </div>

              {/* On/Off Switch to Show Previous Expiring Information */}
              {expiringIns && (isGsisExpired || isGsisInDeadline || ins?.documentStatus === "pending_documents") && (
                <div className="flex items-center gap-2.5 shrink-0 bg-muted/40 hover:bg-muted/60 px-3 py-1.5 rounded-xl border border-border transition-colors">
                  <label
                    htmlFor="gsis-toggle-previous"
                    className="text-xs font-semibold text-foreground cursor-pointer select-none flex items-center gap-1.5"
                  >
                    <Eye className="size-3.5 text-primary" />
                    Show Previous Expiring
                  </label>
                  <Switch
                    id="gsis-toggle-previous"
                    checked={showPreviousRecord}
                    onCheckedChange={setShowPreviousRecord}
                  />
                </div>
              )}
            </div>


          {/* Previous Expiring / Expired GSIS Record Viewer */}
          {showPreviousRecord && expiringIns && (
            <Card className="p-4 sm:p-5 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <ClockCounterClockwise className="size-4 text-primary" />
                  <h4 className="font-bold text-xs sm:text-sm text-foreground">
                    Previous Expiring / Expired GSIS Insurance Details
                  </h4>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[10px] font-bold",
                    isGsisExpired
                      ? "border-destructive/30 text-destructive bg-destructive/10"
                      : "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                  )}
                >
                  {isGsisExpired ? "Expired Policy" : "Expiring Policy"}
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous Policy No:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringIns.policyNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous COC No:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringIns.cocNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous GSIS OR No:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringIns.gsisOrNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous Expiry:</span>
                  <span className={cn("font-mono font-bold", isGsisExpired ? "text-destructive" : "text-amber-600")}>
                    {expiringIns.expiryDate ? new Date(expiringIns.expiryDate).toLocaleDateString() : "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Previous DV No:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringIns.disbursementVoucherNo || "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Premium Amount:</span>
                  <PesoAmount amount={expiringIns.gsisAmount} />
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Date Insured:</span>
                  <span className="font-mono font-bold text-foreground">
                    {expiringIns.dateInsured ? new Date(expiringIns.dateInsured).toLocaleDateString() : "None"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">Recorded Status:</span>
                  <span className="font-bold uppercase text-[11px] text-foreground">
                    {expiringIns.status}
                  </span>
                </div>
              </div>

              {/* Scanned files from previous record */}
              <div className="space-y-2 pt-2 border-t border-border/60">
                <span className="text-xs font-semibold text-foreground block">
                  Attached Scanned Documents from Previous Cycle:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {expiringIns.voucherFileUrl ? (
                    <a
                      href={expiringIns.voucherFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="truncate">{expiringIns.voucherFileName || "Disbursement Voucher.pdf"}</span>
                      </div>
                      <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2">
                      <FileText className="size-4 shrink-0" />
                      <span>No DV attached</span>
                    </div>
                  )}

                  {expiringIns.receiptFileUrl ? (
                    <a
                      href={expiringIns.receiptFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="truncate">{expiringIns.receiptFileName || "GSIS Official Receipt.pdf"}</span>
                      </div>
                      <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2">
                      <FileText className="size-4 shrink-0" />
                      <span>No GSIS OR attached</span>
                    </div>
                  )}

                  {expiringIns.policyFileUrl ? (
                    <a
                      href={expiringIns.policyFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="size-4 text-primary shrink-0" />
                        <span className="truncate">{expiringIns.policyFileName || "GSIS Policy Schedule.pdf"}</span>
                      </div>
                      <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                    </a>
                  ) : (
                    <div className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2">
                      <FileText className="size-4 shrink-0" />
                      <span>No Policy attached</span>
                    </div>
                  )}
                </div>

                {expiringIns.policyNo && (
                  <div className="pt-1 flex items-center justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setGsisPolicyNo(expiringIns.policyNo || "");
                        toast.info("Copied Policy Number to renewal form");
                      }}
                      className="h-7 text-[11px] font-semibold text-primary hover:text-primary/90 cursor-pointer"
                    >
                      Copy Previous Policy No. ({expiringIns.policyNo}) to Form
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Document Upload Selector Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-foreground">
              Upload Insurance Documents (Any Order)
            </span>
            <Badge
              variant="outline"
              className={cn(
                "text-[11px] font-bold w-fit",
                isGsisFullyComplete
                  ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                  : gsisCompletedStages > 0
                  ? "text-primary border-primary/30 bg-primary/10"
                  : "text-muted-foreground border-border bg-muted/20"
              )}
            >
              {gsisCompletedStages} of 3 Attached
            </Badge>
          </div>

          {/* Document Selection Tabs for GSIS */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setActiveStage(1)}
              className={cn(
                "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
                activeStage === 1
                  ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                  : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Disbursement Voucher</span>
                {hasGsisDv ? (
                  <CheckCircle className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <Clock className="size-4 text-amber-600 shrink-0" />
                )}
              </div>
              <span className="text-[11px] opacity-80 truncate">
                {hasGsisDv
                  ? formatReceivedDate(gsisDateInsured || ins?.dateInsured || today)
                  : "Awaiting New DV"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveStage(2)}
              className={cn(
                "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
                activeStage === 2
                  ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                  : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Official Receipt</span>
                {hasGsisOr ? (
                  <CheckCircle className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <Clock className="size-4 text-amber-600 shrink-0" />
                )}
              </div>
              <span className="text-[11px] opacity-80 truncate">
                {hasGsisOr
                  ? formatReceivedDate(gsisDateInsured || ins?.dateInsured || today)
                  : "Awaiting New GSIS OR"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveStage(3)}
              className={cn(
                "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
                activeStage === 3
                  ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                  : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Insurance Policy / COC</span>
                {hasGsisPolicy ? (
                  <CheckCircle className="size-4 text-emerald-600 shrink-0" />
                ) : (
                  <Clock className="size-4 text-amber-600 shrink-0" />
                )}
              </div>
              <span className="text-[11px] opacity-80 truncate">
                {hasGsisPolicy
                  ? formatReceivedDate(gsisDateInsured || ins?.dateInsured || today)
                  : "Awaiting New Policy/COC"}
              </span>
            </button>
          </div>

          {/* Disbursement Voucher (DV) for GSIS */}
          {activeStage === 1 && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
                  <FileText className="size-4 text-primary" />
                  Disbursement Voucher (DV) Details & Upload
                </h4>
                <Badge variant="outline" className="text-[10px] font-semibold">
                  Required for Disbursement
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Disbursement Voucher No. <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={gsisDisbursementVoucherNo}
                    onChange={(e) => setGsisDisbursementVoucherNo(e.target.value)}
                    placeholder="e.g. DV-2026-0099"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Check / Ref No. (Optional)
                  </label>
                  <Input
                    value={gsisCheckNo}
                    onChange={(e) => setGsisCheckNo(e.target.value)}
                    placeholder="e.g. CK-9812401"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Premium Amount (₱) <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={gsisAmount}
                    onChange={(e) => setGsisAmount(e.target.value)}
                    placeholder="e.g. 5240.50"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Voucher / Payment Date
                  </label>
                  <DatePicker
                    value={gsisDateInsured}
                    onChange={setGsisDateInsured}
                    placeholder="Select payment date"
                    className="h-10 text-xs sm:text-sm bg-background"
                  />
                </div>
              </div>

              <div className="pt-2">
                <FileUpload
                  label="Upload Disbursement Voucher (PDF Document)"
                  helperText="Official signed DV document in PDF format (Max 25MB)"
                  fileType="document"
                  accept=".pdf,application/pdf"
                  value={gsisVoucherFile}
                  onChange={setGsisVoucherFile}
                  existingUrl={isGsisRenewable ? undefined : ins?.voucherFileUrl}
                />
                {!isGsisRenewable && ins?.voucherFileUrl && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                    <ArrowSquareOut className="size-3" />
                    <a
                      href={ins.voucherFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline font-medium"
                    >
                      View Currently Attached DV: {ins.voucherFileName || "voucher.pdf"}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(2)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <span>Next: Official Receipt</span>
                  <CaretRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Official Receipt (OR) for GSIS */}
          {activeStage === 2 && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
                  <FileText className="size-4 text-primary" />
                  GSIS Official Receipt (OR) Details & Upload
                </h4>
                <Badge variant="outline" className="text-[10px] font-semibold">
                  Required Proof of Premium Payment
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    GSIS Official Receipt (OR) No. <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={gsisOrNo}
                    onChange={(e) => setGsisOrNo(e.target.value)}
                    placeholder="e.g. GSIS-OR-772910"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Date Paid / Receipt Date
                  </label>
                  <DatePicker
                    value={gsisDateInsured}
                    onChange={setGsisDateInsured}
                    placeholder="Select receipt date"
                    className="h-10 text-xs sm:text-sm bg-background"
                  />
                </div>
              </div>

              <div className="pt-2">
                <FileUpload
                  label="Upload GSIS Official Receipt (PDF Document)"
                  helperText="Official GSIS official receipt or electronic validated payment (Max 25MB)"
                  fileType="document"
                  accept=".pdf,application/pdf"
                  value={gsisReceiptFile}
                  onChange={setGsisReceiptFile}
                  existingUrl={isGsisRenewable ? undefined : ins?.receiptFileUrl}
                />
                {!isGsisRenewable && ins?.receiptFileUrl && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                    <ArrowSquareOut className="size-3" />
                    <a
                      href={ins.receiptFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline font-medium"
                    >
                      View Currently Attached GSIS Receipt: {ins.receiptFileName || "receipt.pdf"}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(1)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <CaretLeft className="size-3.5" />
                  <span>Previous: Disbursement Voucher</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(3)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <span>Next: Policy & Cover</span>
                  <CaretRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Policy / COC for GSIS */}
          {activeStage === 3 && (
            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-primary" />
                  GSIS Policy & Certificate of Cover (COC) Details & Upload
                </h4>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold text-destructive border-destructive/30"
                >
                  Mandatory Document
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    GSIS Policy Number <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={gsisPolicyNo}
                    onChange={(e) => setGsisPolicyNo(e.target.value)}
                    placeholder="e.g. POL-GSIS-2026-0041"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Certificate of Cover (COC) No.
                  </label>
                  <Input
                    value={gsisCocNo}
                    onChange={(e) => setGsisCocNo(e.target.value)}
                    placeholder="e.g. COC-994120"
                    className="h-10 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Policy Inception Date
                  </label>
                  <DatePicker
                    value={gsisDateInsured}
                    onChange={setGsisDateInsured}
                    placeholder="Select inception date"
                    className="h-10 text-xs sm:text-sm bg-background"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Policy Expiration Date <span className="text-destructive">*</span>
                  </label>
                  <DatePicker
                    value={gsisExpiryDate}
                    onChange={setGsisExpiryDate}
                    placeholder="MM/DD/YYYY"
                    className="h-10 text-xs sm:text-sm bg-background"
                  />
                </div>
              </div>

              <div className="pt-2">
                <FileUpload
                  label="Upload Policy / COC Document (PDF Document)"
                  helperText="Official scanned GSIS policy schedule or certificate of cover (Max 25MB)"
                  fileType="document"
                  accept=".pdf,application/pdf"
                  value={gsisPolicyFile}
                  onChange={setGsisPolicyFile}
                  existingUrl={isGsisRenewable ? undefined : ins?.policyFileUrl}
                />
                {!isGsisRenewable && ins?.policyFileUrl && (
                  <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                    <ArrowSquareOut className="size-3" />
                    <a
                      href={ins.policyFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline font-medium"
                    >
                      View Currently Attached Policy: {ins.policyFileName || "policy.pdf"}
                    </a>
                  </div>
                )}
              </div>

              <div className="flex justify-start pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveStage(2)}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <CaretLeft className="size-3.5" />
                  <span>Previous: Official Receipt</span>
                </Button>
              </div>
            </div>
          )}

          {/* GSIS Document Remarks & Suggestions */}
          <div className="space-y-2 pt-2 border-t border-border">
            <label className="text-xs font-semibold text-foreground">
              Insurance Notes & Process Remarks (Optional)
            </label>
            <Input
              value={gsisRemarks}
              onChange={(e) => setGsisRemarks(e.target.value)}
              placeholder="e.g. Disbursement Voucher processed; awaiting policy copy from GSIS"
              className="h-10 text-xs sm:text-sm"
            />

            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] text-muted-foreground font-semibold">Quick Status Remarks:</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Insurance Missing",
                  "Disbursement Voucher released",
                  "Awaiting policy copy from GSIS Daet",
                  "Full GSIS Protection Active",
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setGsisRemarks(chip)}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full border border-border bg-muted/40 hover:bg-muted text-foreground transition-colors cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>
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
          const isCurrentCategoryLocked =
            (renewalType === "lto" && !isLtoEligible) ||
            (renewalType === "gsis" && !isGsisEligible);

          return (
            <Button
              type="button"
              onClick={handleSave}
              disabled={isSubmitting || isCurrentCategoryLocked}
              className="h-10 px-6 text-xs font-bold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <CircleNotch className="size-4 animate-spin" />
                  <span>Saving Document Progress...</span>
                </>
              ) : isCurrentCategoryLocked ? (
                <span>Renewal Locked (Valid &gt; {renewalWindowMonths} Month{renewalWindowMonths === 1 ? "" : "s"})</span>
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
</div>
);
}
