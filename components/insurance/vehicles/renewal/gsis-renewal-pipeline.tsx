"use client";

import {
  ArrowSquareOut,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Clock,
  ClockCounterClockwise,
  CreditCard,
  Eye,
  FileText,
  ShieldCheck,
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
import type { VehicleInsuranceInfo } from "@/types/vehicle.types";

export interface GsisRenewalPipelineProps {
  ins: VehicleInsuranceInfo | null;
  expiringIns: VehicleInsuranceInfo | null;
  isGsisExpired: boolean;
  isGsisInDeadline: boolean;
  isGsisRenewable: boolean;
  showPreviousRecord: boolean;
  onShowPreviousRecordChange: (checked: boolean) => void;
  activeStage: number;
  onStageChange: (stage: number) => void;
  today: string;

  // Progress indicators
  hasGsisTransmittal: boolean;
  hasGsisPayment: boolean;
  hasGsisBankAndOr: boolean;
  hasGsisPolicy: boolean;
  gsisMandatoryCompleted: number;
  isGsisFullyComplete: boolean;

  // Stage 1: Transmittal & Quotation (Optional)
  gsisTransmittalMethod: "" | "physical" | "digital";
  setGsisTransmittalMethod: (val: "" | "physical" | "digital") => void;
  gsisTransmittalDate: string;
  setGsisTransmittalDate: (val: string) => void;
  gsisTransmittalFile: File | null;
  setGsisTransmittalFile: (file: File | null) => void;
  gsisQuotationRefNo: string;
  setGsisQuotationRefNo: (val: string) => void;
  gsisQuotationAmount: string;
  onQuotationAmountChange: (val: string) => void;
  gsisQuotationFile: File | null;
  setGsisQuotationFile: (file: File | null) => void;

  // Stage 2: Payment Forms (DV & OBR)
  gsisDisbursementVoucherNo: string;
  setGsisDisbursementVoucherNo: (val: string) => void;
  gsisVoucherFile: File | null;
  setGsisVoucherFile: (file: File | null) => void;
  gsisObligationRequestNo: string;
  setGsisObligationRequestNo: (val: string) => void;
  gsisObrFile: File | null;
  setGsisObrFile: (file: File | null) => void;
  gsisCheckNo: string;
  setGsisCheckNo: (val: string) => void;
  gsisAmount: string;
  setGsisAmount: (val: string) => void;
  gsisDateInsured: string;
  setGsisDateInsured: (val: string) => void;

  // Stage 3: Bank Transfer & Official Receipt
  gsisBankTransferRefNo: string;
  setGsisBankTransferRefNo: (val: string) => void;
  gsisBankTransferDate: string;
  setGsisBankTransferDate: (val: string) => void;
  gsisBankTransferFile: File | null;
  setGsisBankTransferFile: (file: File | null) => void;
  gsisOrNo: string;
  setGsisOrNo: (val: string) => void;
  gsisReceiptFile: File | null;
  setGsisReceiptFile: (file: File | null) => void;

  // Stage 4: Policy / COC
  gsisPolicyNo: string;
  setGsisPolicyNo: (val: string) => void;
  gsisCocNo: string;
  setGsisCocNo: (val: string) => void;
  gsisExpiryDate: string;
  setGsisExpiryDate: (val: string) => void;
  gsisPolicyFile: File | null;
  setGsisPolicyFile: (file: File | null) => void;

  // Remarks
  gsisRemarks: string;
  setGsisRemarks: (val: string) => void;
}

function formatReceivedDate(dateStr?: string | null): string {
  if (!dateStr) return "Recorded";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "Recorded";
  return `Recorded: ${d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

export function GsisRenewalPipeline({
  ins,
  expiringIns,
  isGsisExpired,
  isGsisInDeadline,
  isGsisRenewable,
  showPreviousRecord,
  onShowPreviousRecordChange,
  activeStage,
  onStageChange,
  today,
  hasGsisTransmittal,
  hasGsisPayment,
  hasGsisBankAndOr,
  hasGsisPolicy,
  gsisMandatoryCompleted,
  isGsisFullyComplete,
  gsisTransmittalMethod,
  setGsisTransmittalMethod,
  gsisTransmittalDate,
  setGsisTransmittalDate,
  gsisTransmittalFile,
  setGsisTransmittalFile,
  gsisQuotationRefNo,
  setGsisQuotationRefNo,
  gsisQuotationAmount,
  onQuotationAmountChange,
  gsisQuotationFile,
  setGsisQuotationFile,
  gsisDisbursementVoucherNo,
  setGsisDisbursementVoucherNo,
  gsisVoucherFile,
  setGsisVoucherFile,
  gsisObligationRequestNo,
  setGsisObligationRequestNo,
  gsisObrFile,
  setGsisObrFile,
  gsisCheckNo,
  setGsisCheckNo,
  gsisAmount,
  setGsisAmount,
  gsisDateInsured,
  setGsisDateInsured,
  gsisBankTransferRefNo,
  setGsisBankTransferRefNo,
  gsisBankTransferDate,
  setGsisBankTransferDate,
  gsisBankTransferFile,
  setGsisBankTransferFile,
  gsisOrNo,
  setGsisOrNo,
  gsisReceiptFile,
  setGsisReceiptFile,
  gsisPolicyNo,
  setGsisPolicyNo,
  gsisCocNo,
  setGsisCocNo,
  gsisExpiryDate,
  setGsisExpiryDate,
  gsisPolicyFile,
  setGsisPolicyFile,
  gsisRemarks,
  setGsisRemarks,
}: GsisRenewalPipelineProps) {
  return (
    <Card className="p-4 sm:p-6 rounded-2xl border border-border bg-card space-y-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h3 className="font-bold text-xs uppercase tracking-wider text-foreground flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-primary" />
            Step 1: GSIS Insurance Document Pipeline
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            DV &amp; Obligation Request (OBR), GSIS Official Receipt, and Policy / COC are mandatory before LTO registration.
          </p>
        </div>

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
              onCheckedChange={onShowPreviousRecordChange}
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
              <span className="text-[11px] text-muted-foreground block">Previous OBR No:</span>
              <span className="font-mono font-bold text-foreground">
                {expiringIns.obligationRequestNo || "None"}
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
          </div>

          <div className="space-y-2 pt-2 border-t border-border/60">
            <span className="text-xs font-semibold text-foreground block">
              Attached Scanned Documents from Previous Cycle:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {[
                { url: expiringIns.voucherFileUrl, name: expiringIns.voucherFileName, empty: "No DV attached", fallback: "Disbursement Voucher" },
                { url: expiringIns.obrFileUrl, name: expiringIns.obrFileName, empty: "No OBR attached", fallback: "Obligation Request" },
                { url: expiringIns.receiptFileUrl, name: expiringIns.receiptFileName, empty: "No GSIS OR attached", fallback: "GSIS Official Receipt" },
                { url: expiringIns.policyFileUrl, name: expiringIns.policyFileName, empty: "No Policy attached", fallback: "GSIS Policy / COC" },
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

      {/* Stage Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span className="text-xs font-bold text-foreground">
          GSIS Renewal Stages (Save progress anytime)
        </span>
        <Badge
          variant="outline"
          className={cn(
            "text-[11px] font-bold w-fit",
            isGsisFullyComplete
              ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
              : gsisMandatoryCompleted > 0
              ? "text-primary border-primary/30 bg-primary/10"
              : "text-muted-foreground border-border bg-muted/20"
          )}
        >
          {gsisMandatoryCompleted} of 3 Mandatory Completed
        </Badge>
      </div>

      {/* 4 GSIS Stage Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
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
            <span className="text-xs font-bold truncate">Transmittal &amp; Quote</span>
            {hasGsisTransmittal ? (
              <CheckCircle className="size-4 text-emerald-600 shrink-0" />
            ) : (
              <span className="text-[10px] text-muted-foreground font-semibold px-1.5 py-0.5 rounded bg-muted">
                Optional
              </span>
            )}
          </div>
          <span className="text-[11px] opacity-80 truncate">
            {hasGsisTransmittal
              ? gsisQuotationAmount
                ? `Quoted ₱${gsisQuotationAmount}`
                : "Submission Logged"
              : "Notice / Billing Ref"}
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
            <span className="text-xs font-bold truncate">Payment Forms (DV &amp; OBR)</span>
            {hasGsisPayment ? (
              <CheckCircle className="size-4 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="size-4 text-amber-600 shrink-0" />
            )}
          </div>
          <span className="text-[11px] opacity-80 truncate">
            {hasGsisPayment
              ? formatReceivedDate(gsisDateInsured || ins?.dateInsured || today)
              : "Awaiting DV & OBR"}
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
            <span className="text-xs font-bold truncate">Bank Transfer &amp; OR</span>
            {hasGsisBankAndOr ? (
              <CheckCircle className="size-4 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="size-4 text-amber-600 shrink-0" />
            )}
          </div>
          <span className="text-[11px] opacity-80 truncate">
            {hasGsisBankAndOr
              ? formatReceivedDate(gsisBankTransferDate || gsisDateInsured || today)
              : "Awaiting GSIS OR"}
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
            <span className="text-xs font-bold truncate">Policy / COC</span>
            {hasGsisPolicy ? (
              <CheckCircle className="size-4 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="size-4 text-amber-600 shrink-0" />
            )}
          </div>
          <span className="text-[11px] opacity-80 truncate">
            {hasGsisPolicy
              ? formatReceivedDate(gsisDateInsured || ins?.dateInsured || today)
              : "Awaiting Policy & COC"}
          </span>
        </button>
      </div>

      {/* Stage 1: Transmittal & Quotation (Optional) */}
      {activeStage === 1 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <FileText className="size-4 text-primary" />
              GSIS Transmittal &amp; Renewal Quotation
            </h4>
            <Badge variant="outline" className="text-[10px] font-semibold">
              Optional Stage
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Transmittal Channel (Optional)
              </label>
              <select
                value={gsisTransmittalMethod}
                onChange={(e) =>
                  setGsisTransmittalMethod(e.target.value as "" | "physical" | "digital")
                }
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-xs sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Select submission method...</option>
                <option value="physical">Physical — SM Daet / GSIS Naga</option>
                <option value="digital">Digital — Email</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Date Transmitted (Optional)
              </label>
              <DatePicker
                value={gsisTransmittalDate}
                onChange={setGsisTransmittalDate}
                placeholder="Select date transmitted"
                className="h-10 text-xs sm:text-sm bg-background"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                GSIS Billing / Renewal Notice Ref No.
              </label>
              <Input
                value={gsisQuotationRefNo}
                onChange={(e) => setGsisQuotationRefNo(e.target.value)}
                placeholder="e.g. GSIS-BILL-2026-104"
                className="h-10 text-xs sm:text-sm font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Quoted Premium Amount (₱)
              </label>
              <Input
                value={gsisQuotationAmount}
                onChange={(e) => onQuotationAmountChange(e.target.value)}
                placeholder="Auto-prefills DV Premium Amount"
                className="h-10 text-xs sm:text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <FileUpload
                label="Signed Transmittal Scan (Optional)"
                helperText="PDF or photo of received transmittal list (Max 25MB)"
                fileType="document"
                accept=".pdf,application/pdf,image/*"
                value={gsisTransmittalFile}
                onChange={setGsisTransmittalFile}
                existingUrl={isGsisRenewable ? undefined : ins?.transmittalFileUrl}
              />
              {!isGsisRenewable && ins?.transmittalFileUrl && (
                <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                  <ArrowSquareOut className="size-3" />
                  <a
                    href={ins.transmittalFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline font-medium truncate"
                  >
                    View Transmittal: {ins.transmittalFileName || "transmittal"}
                  </a>
                </div>
              )}
            </div>

            <div>
              <FileUpload
                label="GSIS Billing / Quotation Scan (Optional)"
                helperText="PDF or photo of GSIS renewal notice / quote (Max 25MB)"
                fileType="document"
                accept=".pdf,application/pdf,image/*"
                value={gsisQuotationFile}
                onChange={setGsisQuotationFile}
                existingUrl={isGsisRenewable ? undefined : ins?.quotationFileUrl}
              />
              {!isGsisRenewable && ins?.quotationFileUrl && (
                <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                  <ArrowSquareOut className="size-3" />
                  <a
                    href={ins.quotationFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline font-medium truncate"
                  >
                    View Quotation: {ins.quotationFileName || "quotation"}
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
              <span>Next: Payment Forms (DV &amp; OBR)</span>
              <CaretRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Stage 2: Payment Forms (DV & OBR) */}
      {activeStage === 2 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <FileText className="size-4 text-primary" />
              Disbursement Voucher (DV) &amp; Obligation Request (OBR)
            </h4>
            <Badge
              variant="outline"
              className="text-[10px] font-semibold text-destructive border-destructive/30"
            >
              Both Scans Mandatory
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Disbursement Voucher (DV) No. <span className="text-destructive">*</span>
              </label>
              <Input
                value={gsisDisbursementVoucherNo}
                onChange={(e) => setGsisDisbursementVoucherNo(e.target.value)}
                placeholder="e.g. CF 2608-7875"
                className="h-10 text-xs sm:text-sm font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Obligation Request (OBR) No. <span className="text-destructive">*</span>
              </label>
              <Input
                value={gsisObligationRequestNo}
                onChange={(e) => setGsisObligationRequestNo(e.target.value)}
                placeholder="e.g. 101-608-7679-87740"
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

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-foreground">
                Warrant / Check No. (Optional)
              </label>
              <Input
                value={gsisCheckNo}
                onChange={(e) => setGsisCheckNo(e.target.value)}
                placeholder="e.g. 1732576"
                className="h-10 text-xs sm:text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <FileUpload
                label="Upload Disbursement Voucher (PDF or Image) *"
                helperText="Signed DV document (PDF or photo, Max 25MB)"
                fileType="document"
                accept=".pdf,application/pdf,image/*"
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
                    className="hover:underline font-medium truncate"
                  >
                    View DV: {ins.voucherFileName || "voucher"}
                  </a>
                </div>
              )}
            </div>

            <div>
              <FileUpload
                label="Upload Obligation Request / OBR (PDF or Image) *"
                helperText="Signed OBR document (PDF or photo, Max 25MB)"
                fileType="document"
                accept=".pdf,application/pdf,image/*"
                value={gsisObrFile}
                onChange={setGsisObrFile}
                existingUrl={isGsisRenewable ? undefined : ins?.obrFileUrl}
              />
              {!isGsisRenewable && ins?.obrFileUrl && (
                <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                  <ArrowSquareOut className="size-3" />
                  <a
                    href={ins.obrFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline font-medium truncate"
                  >
                    View OBR: {ins.obrFileName || "obr"}
                  </a>
                </div>
              )}
            </div>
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
              <span>Previous: Transmittal &amp; Quote</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onStageChange(3)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <span>Next: Bank Transfer &amp; OR</span>
              <CaretRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Stage 3: Bank Transfer & GSIS Official Receipt */}
      {activeStage === 3 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <CreditCard className="size-4 text-primary" />
              Bank Transfer &amp; GSIS Official Receipt (OR)
            </h4>
            <Badge variant="outline" className="text-[10px] font-semibold">
              GSIS OR Mandatory
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Bank Transfer Reference No.
              </label>
              <Input
                value={gsisBankTransferRefNo}
                onChange={(e) => setGsisBankTransferRefNo(e.target.value)}
                placeholder="e.g. LDDAP-ADA / LBP-2026-8841"
                className="h-10 text-xs sm:text-sm font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Bank Transfer Release Date
              </label>
              <DatePicker
                value={gsisBankTransferDate}
                onChange={setGsisBankTransferDate}
                placeholder="Select transfer date"
                className="h-10 text-xs sm:text-sm bg-background"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                GSIS Official Receipt (OR) No. <span className="text-destructive">*</span>
              </label>
              <Input
                value={gsisOrNo}
                onChange={(e) => setGsisOrNo(e.target.value)}
                placeholder="e.g. 5700029020"
                className="h-10 text-xs sm:text-sm font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Receipt / Date Paid
              </label>
              <DatePicker
                value={gsisDateInsured}
                onChange={setGsisDateInsured}
                placeholder="Select receipt date"
                className="h-10 text-xs sm:text-sm bg-background"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <FileUpload
                label="Upload Bank Transfer Receipt / Advice (Optional)"
                helperText="Optional LBP bank transfer slip or ADA proof (Max 25MB)"
                fileType="document"
                accept=".pdf,application/pdf,image/*"
                value={gsisBankTransferFile}
                onChange={setGsisBankTransferFile}
                existingUrl={isGsisRenewable ? undefined : ins?.bankTransferFileUrl}
              />
              {!isGsisRenewable && ins?.bankTransferFileUrl && (
                <div className="pt-1.5 flex items-center gap-1.5 text-[11px] text-primary">
                  <ArrowSquareOut className="size-3" />
                  <a
                    href={ins.bankTransferFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline font-medium truncate"
                  >
                    View Transfer Advice: {ins.bankTransferFileName || "bank-transfer"}
                  </a>
                </div>
              )}
            </div>

            <div>
              <FileUpload
                label="Upload GSIS Official Receipt (PDF or Image) *"
                helperText="Validated GSIS official receipt after bank transfer (Max 25MB)"
                fileType="document"
                accept=".pdf,application/pdf,image/*"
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
                    className="hover:underline font-medium truncate"
                  >
                    View GSIS OR: {ins.receiptFileName || "receipt"}
                  </a>
                </div>
              )}
            </div>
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
              <span>Previous: Payment Forms</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onStageChange(4)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <span>Next: Policy / COC</span>
              <CaretRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Stage 4: Policy / COC */}
      {activeStage === 4 && (
        <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-xs sm:text-sm text-foreground flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-primary" />
              GSIS Policy &amp; Certificate of Cover (COC) Details &amp; Upload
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
                placeholder="e.g. MV-CV-GSISNAG-0007010"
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
                placeholder="e.g. 21E3-3302-C17C-81CS"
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
              label="Upload Policy / COC Document (PDF or Image) *"
              helperText="Official GSIS policy schedule or Certificate of Cover (Max 25MB)"
              fileType="document"
              accept=".pdf,application/pdf,image/*"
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
              onClick={() => onStageChange(3)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-3.5" />
              <span>Previous: Bank Transfer &amp; OR</span>
            </Button>
          </div>
        </div>
      )}

      {/* GSIS Remarks */}
      <div className="space-y-2 pt-2 border-t border-border">
        <label className="text-xs font-semibold text-foreground">
          Insurance Notes &amp; Process Remarks (Optional)
        </label>
        <Input
          value={gsisRemarks}
          onChange={(e) => setGsisRemarks(e.target.value)}
          placeholder="e.g. Transmitted to SM Daet GSIS desk; awaiting DV/OBR and policy release"
          className="h-10 text-xs sm:text-sm"
        />
        <div className="flex flex-wrap gap-1.5 pt-1">
          {[
            "Transmittal submitted to GSIS",
            "DV & OBR in processing",
            "Bank transfer completed; awaiting GSIS OR",
            "COC & Policy Active",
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
    </Card>
  );
}
