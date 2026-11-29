"use client";

import {
  ArrowSquareOut,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Clock,
  ClockCounterClockwise,
  Eye,
  FileText,
  Gauge,
  SealCheck,
} from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";
import { toast } from "@/lib/toast";
import { FileUpload } from "@/components/shared/file-upload";
import { PesoAmount } from "@/components/shared/peso-amount";
import type { VehicleRegistrationInfo } from "@/types/vehicle.types";

export interface LtoRenewalPipelineProps {
  reg: VehicleRegistrationInfo | null;
  expiringReg: VehicleRegistrationInfo | null;
  isLtoExpired: boolean;
  isLtoInDeadline: boolean;
  isLtoRenewable: boolean;
  showPreviousRecord: boolean;
  onShowPreviousRecordChange: (checked: boolean) => void;
  activeStage: number;
  onStageChange: (stage: number) => void;
  today: string;

  // Progress indicators
  hasLtoDv: boolean;
  hasLtoEmission: boolean;
  hasLtoOr: boolean;
  hasLtoCr: boolean;
  hasLtoMvisr: boolean;
  ltoCompletedStages: number;
  isLtoFullyComplete: boolean;

  // Stage 1: Quotation (Optional) & Payment Forms (DV & OBR)
  ltoQuotationRefNo: string;
  setLtoQuotationRefNo: (val: string) => void;
  ltoQuotationAmount: string;
  onQuotationAmountChange: (val: string) => void;
  ltoQuotationFile: File | null;
  setLtoQuotationFile: (file: File | null) => void;
  ltoDisbursementVoucherNo: string;
  setLtoDisbursementVoucherNo: (val: string) => void;
  ltoVoucherFile: File | null;
  setLtoVoucherFile: (file: File | null) => void;
  ltoObligationRequestNo: string;
  setLtoObligationRequestNo: (val: string) => void;
  ltoObrFile: File | null;
  setLtoObrFile: (file: File | null) => void;
  ltoCheckNo: string;
  setLtoCheckNo: (val: string) => void;
  ltoChequeReleaseDate: string;
  setLtoChequeReleaseDate: (val: string) => void;
  ltoAmount: string;
  setLtoAmount: (val: string) => void;
  ltoDateRegistered: string;
  setLtoDateRegistered: (val: string) => void;

  // Stage 2: Emission Testing
  ltoEmissionOrNo: string;
  setLtoEmissionOrNo: (val: string) => void;
  ltoEmissionFile: File | null;
  setLtoEmissionFile: (file: File | null) => void;

  // Stage 3: Official Receipt
  ltoRegistrationOrNo: string;
  setLtoRegistrationOrNo: (val: string) => void;
  ltoReceiptFile: File | null;
  setLtoReceiptFile: (file: File | null) => void;

  // Stage 4: Certificate of Registration
  ltoCrNo: string;
  setLtoCrNo: (val: string) => void;
  ltoExpiryDate: string;
  setLtoExpiryDate: (val: string) => void;
  ltoCrFile: File | null;
  setLtoCrFile: (file: File | null) => void;

  // Stage 5: MVISR (Optional)
  ltoMvisrNo: string;
  setLtoMvisrNo: (val: string) => void;
  ltoMvisrDateInspected: string;
  setLtoMvisrDateInspected: (val: string) => void;
  ltoMvisrFile: File | null;
  setLtoMvisrFile: (file: File | null) => void;

  // Remarks
  ltoRemarks: string;
  setLtoRemarks: (val: string) => void;
}

function formatReceivedDate(dateStr?: string | null): string {
  if (!dateStr) return "Received";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "Received";
  return `Received: ${d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

export function LtoRenewalPipeline({
  reg,
  expiringReg,
  isLtoExpired,
  isLtoInDeadline,
  isLtoRenewable,
  showPreviousRecord,
  onShowPreviousRecordChange,
  activeStage,
  onStageChange,
  today,
  hasLtoDv,
  hasLtoEmission,
  hasLtoOr,
  hasLtoCr,
  hasLtoMvisr,
  ltoCompletedStages,
  isLtoFullyComplete,
  ltoQuotationRefNo,
  setLtoQuotationRefNo,
  ltoQuotationAmount,
  onQuotationAmountChange,
  ltoQuotationFile,
  setLtoQuotationFile,
  ltoDisbursementVoucherNo,
  setLtoDisbursementVoucherNo,
  ltoVoucherFile,
  setLtoVoucherFile,
  ltoObligationRequestNo,
  setLtoObligationRequestNo,
  ltoObrFile,
  setLtoObrFile,
  ltoCheckNo,
  setLtoCheckNo,
  ltoChequeReleaseDate,
  setLtoChequeReleaseDate,
  ltoAmount,
  setLtoAmount,
  ltoDateRegistered,
  setLtoDateRegistered,
  ltoEmissionOrNo,
  setLtoEmissionOrNo,
  ltoEmissionFile,
  setLtoEmissionFile,
  ltoRegistrationOrNo,
  setLtoRegistrationOrNo,
  ltoReceiptFile,
  setLtoReceiptFile,
  ltoCrNo,
  setLtoCrNo,
  ltoExpiryDate,
  setLtoExpiryDate,
  ltoCrFile,
  setLtoCrFile,
  ltoMvisrNo,
  setLtoMvisrNo,
  ltoMvisrDateInspected,
  setLtoMvisrDateInspected,
  ltoMvisrFile,
  setLtoMvisrFile,
  ltoRemarks,
  setLtoRemarks,
}: LtoRenewalPipelineProps) {
  return (
    <Card className="p-4 sm:p-6 rounded-2xl border border-border bg-card space-y-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h3 className="font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
            <FileText className="size-4 text-primary" />
            Step 2: LTO Registration Document Pipeline
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            DV &amp; Obligation Request (OBR), Emission OR, LTO Official Receipt, and Certificate of Registration are mandatory.
          </p>
        </div>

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
              onCheckedChange={onShowPreviousRecordChange}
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
              <span className="text-[11px] text-muted-foreground block">Previous OBR No:</span>
              <span className="font-mono font-bold text-foreground">
                {expiringReg.obligationRequestNo || "None"}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-card border border-border/60">
              <span className="text-[11px] text-muted-foreground block">Previous Expiry:</span>
              <span className={cn("font-mono font-bold", isLtoExpired ? "text-destructive" : "text-amber-600")}>
                {expiringReg.expiryDate ? new Date(expiringReg.expiryDate).toLocaleDateString() : "None"}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-card border border-border/60">
              <span className="text-[11px] text-muted-foreground block">Cheque No:</span>
              <span className="font-mono font-bold text-foreground">
                {expiringReg.checkNo || "None"}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-card border border-border/60">
              <span className="text-[11px] text-muted-foreground block">Fee Amount:</span>
              <PesoAmount amount={expiringReg.ltoAmount} />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-border/60">
            <span className="text-xs font-semibold text-foreground block">
              Attached Scanned Documents from Previous Cycle:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {[
                { url: expiringReg.voucherFileUrl, name: expiringReg.voucherFileName, empty: "No DV attached", fallback: "Disbursement Voucher" },
                { url: expiringReg.obrFileUrl, name: expiringReg.obrFileName, empty: "No OBR attached", fallback: "Obligation Request" },
                { url: expiringReg.emissionFileUrl, name: expiringReg.emissionFileName, empty: "No Emission attached", fallback: "Emission Certificate" },
                { url: expiringReg.receiptFileUrl, name: expiringReg.receiptFileName, empty: "No LTO OR attached", fallback: "LTO Official Receipt" },
                { url: expiringReg.crFileUrl, name: expiringReg.crFileName, empty: "No CR attached", fallback: "Certificate of Reg." },
                { url: expiringReg.mvisrFileUrl, name: expiringReg.mvisrFileName, empty: "No MVISR attached", fallback: "MVISR Report" },
              ].map((item) =>
                item.url ? (
                  <a
                    key={item.fallback}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium flex items-center justify-between gap-2 transition-colors group text-foreground"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileText className="size-4 text-primary shrink-0" />
                      <span className="truncate">{item.name || item.fallback}</span>
                    </div>
                    <ArrowSquareOut className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                  </a>
                ) : (
                  <div
                    key={item.fallback}
                    className="p-2.5 rounded-lg border border-dashed border-border bg-card/50 text-xs text-muted-foreground flex items-center gap-2"
                  >
                    <FileText className="size-4 shrink-0" />
                    <span>{item.empty}</span>
                  </div>
                )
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
                  Copy Previous Emission OR ({expiringReg.emissionOrNo})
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
                  Copy Previous MVISR ({expiringReg.mvisrNo})
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Stage Header */}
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

      {/* 5 LTO Stage Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => onStageChange(1)}
          className={cn(
            "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
            activeStage === 1
              ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
              : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold truncate">Payment (DV &amp; OBR)</span>
            {hasLtoDv ? (
              <CheckCircle className="size-4 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="size-4 text-amber-600 shrink-0" />
            )}
          </div>
          <span className="text-[11px] opacity-80 truncate">
            {hasLtoDv
              ? formatReceivedDate(ltoDateRegistered || reg?.dateRegistered || today)
              : "Awaiting DV & OBR"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStageChange(2)}
          className={cn(
            "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
            activeStage === 2
              ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
              : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold truncate">Emission Testing</span>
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
          onClick={() => onStageChange(3)}
          className={cn(
            "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
            activeStage === 3
              ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
              : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold truncate">Official Receipt</span>
            {hasLtoOr ? (
              <CheckCircle className="size-4 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="size-4 text-amber-600 shrink-0" />
            )}
          </div>
          <span className="text-[11px] opacity-80 truncate">
            {hasLtoOr
              ? formatReceivedDate(ltoDateRegistered || reg?.dateRegistered || today)
              : "Awaiting LTO OR"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStageChange(4)}
          className={cn(
            "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer",
            activeStage === 4
              ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
              : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold truncate">Certificate of Reg.</span>
            {hasLtoCr ? (
              <CheckCircle className="size-4 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="size-4 text-amber-600 shrink-0" />
            )}
          </div>
          <span className="text-[11px] opacity-80 truncate">
            {hasLtoCr
              ? formatReceivedDate(reg?.dateRegistered || today)
              : "Awaiting LTO CR"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStageChange(5)}
          className={cn(
            "p-3 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer col-span-2 sm:col-span-1",
            activeStage === 5
              ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
              : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-bold truncate">MVISR</span>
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

      {/* Stage 1: Emission & LTO Quotation (Optional) + Payment Forms (DV & OBR) */}
      {activeStage === 1 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <FileText className="size-4 text-primary" />
              Payment Forms (DV &amp; OBR), Cheque &amp; Quotation
            </h4>
            <Badge
              variant="outline"
              className="text-[10px] font-semibold text-destructive border-destructive/30"
            >
              DV &amp; OBR Mandatory
            </Badge>
          </div>

          {/* Optional Emission & LTO Quotation */}
          <div className="p-3.5 rounded-lg border border-border bg-card space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">
                Emission &amp; LTO Assessment Quotation (Optional)
              </span>
              <span className="text-[11px] text-muted-foreground">
                Pre-fills LTO Registration Fee below
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  LTO / Emission Quotation Ref No.
                </label>
                <Input
                  value={ltoQuotationRefNo}
                  onChange={(e) => setLtoQuotationRefNo(e.target.value)}
                  placeholder="e.g. LTO-QUOTE-2026-041"
                  className="h-9 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Quoted Total Amount (₱)
                </label>
                <Input
                  value={ltoQuotationAmount}
                  onChange={(e) => onQuotationAmountChange(e.target.value)}
                  placeholder="Auto-prefills DV Amount"
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>
            <FileUpload
              label="Upload Quotation / Assessment Slip (Optional)"
              helperText="Optional PETC + LTO assessment breakdown (PDF or image, Max 25MB)"
              fileType="document"
              accept=".pdf,application/pdf,image/*"
              value={ltoQuotationFile}
              onChange={setLtoQuotationFile}
              existingUrl={isLtoRenewable ? undefined : reg?.quotationFileUrl}
            />
            {!isLtoRenewable && reg?.quotationFileUrl && (
              <div className="pt-1 flex items-center gap-1.5 text-[11px] text-primary">
                <ArrowSquareOut className="size-3" />
                <a
                  href={reg.quotationFileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline font-medium"
                >
                  View Attached Quotation: {reg.quotationFileName || "quotation"}
                </a>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Disbursement Voucher (DV) No. <span className="text-destructive">*</span>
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
                Obligation Request (OBR) No. <span className="text-destructive">*</span>
              </label>
              <Input
                value={ltoObligationRequestNo}
                onChange={(e) => setLtoObligationRequestNo(e.target.value)}
                placeholder="e.g. OBR-2026-0091"
                className="h-10 text-xs sm:text-sm font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Cheque No.
              </label>
              <Input
                value={ltoCheckNo}
                onChange={(e) => setLtoCheckNo(e.target.value)}
                placeholder="e.g. CHK-1693583"
                className="h-10 text-xs sm:text-sm font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Cheque Release Date (Optional)
              </label>
              <DatePicker
                value={ltoChequeReleaseDate}
                onChange={setLtoChequeReleaseDate}
                placeholder="Select cheque release date"
                className="h-10 text-xs sm:text-sm bg-background"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <FileUpload
                label="Upload Disbursement Voucher (PDF or Image) *"
                helperText="Official signed DV document (Max 25MB)"
                fileType="document"
                accept=".pdf,application/pdf,image/*"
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
                    className="hover:underline font-medium truncate"
                  >
                    View DV: {reg.voucherFileName || "voucher"}
                  </a>
                </div>
              )}
            </div>

            <div>
              <FileUpload
                label="Upload Obligation Request / OBR (PDF or Image) *"
                helperText="Signed OBR document (Max 25MB)"
                fileType="document"
                accept=".pdf,application/pdf,image/*"
                value={ltoObrFile}
                onChange={setLtoObrFile}
                existingUrl={isLtoRenewable ? undefined : reg?.obrFileUrl}
              />
              {!isLtoRenewable && reg?.obrFileUrl && (
                <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                  <ArrowSquareOut className="size-3" />
                  <a
                    href={reg.obrFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline font-medium truncate"
                  >
                    View OBR: {reg.obrFileName || "obr"}
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onStageChange(2)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <span>Next: Emission Testing</span>
              <CaretRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Stage 2: Emission Testing */}
      {activeStage === 2 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <Gauge className="size-4 text-primary" />
              Emission Testing (CEC / OR) Details &amp; Upload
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
              label="Upload Certificate of Emission Compliance (CEC / OR) *"
              helperText="Official PETC test result and receipt (PDF or image, Max 25MB)"
              fileType="document"
              accept=".pdf,application/pdf,image/*"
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
              onClick={() => onStageChange(1)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-3.5" />
              <span>Previous: Payment Forms</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onStageChange(3)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <span>Next: Official Receipt</span>
              <CaretRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Stage 3: Official Receipt */}
      {activeStage === 3 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <FileText className="size-4 text-primary" />
              Official Receipt (OR) Details &amp; Upload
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
              label="Upload LTO Official Receipt (PDF or Image) *"
              helperText="Official electronic or scanned LTO receipt (Max 25MB)"
              fileType="document"
              accept=".pdf,application/pdf,image/*"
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
              onClick={() => onStageChange(2)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-3.5" />
              <span>Previous: Emission Testing</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onStageChange(4)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <span>Next: Certificate of Reg.</span>
              <CaretRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Stage 4: Certificate of Registration */}
      {activeStage === 4 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <SealCheck className="size-4 text-primary" />
              Certificate of Registration (CR) Details &amp; Upload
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
              label="Upload Certificate of Registration (CR) (PDF or Image) *"
              helperText="Official scanned copy of the LTO Certificate of Registration (Max 25MB)"
              fileType="document"
              accept=".pdf,application/pdf,image/*"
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
              onClick={() => onStageChange(3)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-3.5" />
              <span>Previous: Official Receipt</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onStageChange(5)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <span>Next: MVISR (Optional)</span>
              <CaretRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Stage 5: MVISR (Optional) */}
      {activeStage === 5 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <Gauge className="size-4 text-primary" />
              Motor Vehicle Inspection System Report (MVISR)
            </h4>
            <Badge
              variant="outline"
              className="text-[10px] font-semibold text-primary border-primary/30 bg-primary/10 w-fit"
            >
              Optional Document (Office of the President)
            </Badge>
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
              label="Upload MVISR Document (Optional)"
              helperText="Official PMVIC report (PDF or image, Max 25MB)"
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
              onClick={() => onStageChange(4)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-3.5" />
              <span>Previous: Certificate of Reg.</span>
            </Button>
          </div>
        </div>
      )}

      {/* LTO Remarks */}
      <div className="space-y-2 pt-2 border-t border-border">
        <label className="text-xs font-semibold text-foreground">
          Document Notes &amp; Process Remarks (Optional)
        </label>
        <Input
          value={ltoRemarks}
          onChange={(e) => setLtoRemarks(e.target.value)}
          placeholder="e.g. DV & OBR approved; awaiting CR release from LTO Daet District Office"
          className="h-10 text-xs sm:text-sm"
        />
        <div className="flex flex-wrap gap-1.5 pt-1">
          {[
            "DV & OBR in processing",
            "Passed Emission, awaiting LTO OR",
            "Cheque released for LTO payment",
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
    </Card>
  );
}
