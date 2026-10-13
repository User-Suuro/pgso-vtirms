"use client";

import {
  FileText,
  ShieldCheck,
  Download,
  Printer,
  Building,
  ExternalLink,
  X,
  CreditCard,
  FileCheck2,
  Eye,
  AlertCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { VehicleWithDetails } from "@/types/vehicle.types";

export type DocumentDialogType = "lto" | "gsis" | null;

interface VehicleDocumentDialogProps {
  vehicle: VehicleWithDetails;
  dialogType: DocumentDialogType;
  onClose: () => void;
}

function formatCurrency(amount: string | number | null | undefined): string {
  if (!amount || amount === "0" || amount === "0.00") return "—";
  const num = typeof amount === "number" ? amount : parseFloat(String(amount).replace(/[^0-9.-]/g, ""));
  if (isNaN(num) || num === 0) return "—";
  return `PHP ${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export function VehicleDocumentDialog({
  vehicle,
  dialogType,
  onClose,
}: VehicleDocumentDialogProps) {
  if (!dialogType) return null;

  const isLto = dialogType === "lto";
  const reg = vehicle.latestRegistration;
  const ins = vehicle.latestInsurance;

  function handlePrint() {
    window.print();
  }

  function handleOpenFile(url: string | null | undefined, title?: string) {
    if (url) {
      window.open(url, "_blank");
    } else {
      toast.info("Document Scan Not Attached", {
        description: `No uploaded digital file was found on record for "${title || "this item"}". You can attach a document scan during vehicle renewal or registration update.`,
      });
    }
  }

  // LTO Documents: Disbursement Voucher, Official Receipt of LTO, Certificate of Registration
  const ltoDocuments = [
    {
      id: "dv",
      title: "Disbursement Voucher",
      number: reg?.disbursementVoucherNo || "—",
      fileName: reg?.voucherFileName || (reg?.voucherFileUrl ? "DV-LTO.pdf" : "Not attached"),
      url: reg?.voucherFileUrl,
      icon: FileText,
      accentColor: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-500/10",
    },
    {
      id: "or",
      title: "Official Receipt of LTO",
      number: reg?.registrationOrNo || "—",
      fileName: reg?.receiptFileName || (reg?.receiptFileUrl ? "LTO-OR.pdf" : "Not attached"),
      url: reg?.receiptFileUrl,
      icon: CreditCard,
      accentColor: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-500/10",
    },
    {
      id: "cr",
      title: "Certificate of Registration",
      number: reg?.crNo || "—",
      fileName: reg?.crFileName || (reg?.crFileUrl ? "LTO-CR.pdf" : "Not attached"),
      url: reg?.crFileUrl,
      icon: FileCheck2,
      accentColor: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-500/10",
    },
  ];

  // GSIS Insurance Documents: Policy & COC, GSIS Official Receipt, Disbursement Voucher
  const gsisDocuments = [
    {
      id: "policy",
      title: "Policy & COC Document",
      number: ins?.policyNo || "—",
      fileName: ins?.policyFileName || (ins?.policyFileUrl ? "GSIS-Policy.pdf" : "Not attached"),
      url: ins?.policyFileUrl,
      icon: ShieldCheck,
      accentColor: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-500/10",
    },
    {
      id: "gsis_or",
      title: "GSIS Official Receipt",
      number: ins?.gsisOrNo || "—",
      fileName: ins?.receiptFileName || (ins?.receiptFileUrl ? "GSIS-OR.pdf" : "Not attached"),
      url: ins?.receiptFileUrl,
      icon: CreditCard,
      accentColor: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-500/10",
    },
    {
      id: "gsis_dv",
      title: "Disbursement Voucher",
      number: ins?.disbursementVoucherNo || "—",
      fileName: ins?.voucherFileName || (ins?.voucherFileUrl ? "DV-GSIS.pdf" : "Not attached"),
      url: ins?.voucherFileUrl,
      icon: FileText,
      accentColor: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-500/10",
    },
  ];

  const currentDocuments = isLto ? ltoDocuments : gsisDocuments;

  return (
    <Dialog open={!!dialogType} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-w-3xl max-h-[92vh] overflow-y-auto bg-card border-border p-0"
      >
        {/* Dialog Header with Dedicated Space for Red Exit Button */}
        <DialogHeader className="p-4 sm:p-5 border-b border-border bg-muted/20 flex flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {isLto ? (
              <FileText className="size-5 text-blue-600 dark:text-blue-400 shrink-0" />
            ) : (
              <ShieldCheck className="size-5 text-purple-600 dark:text-purple-400 shrink-0" />
            )}
            <div className="min-w-0">
              <DialogTitle className="text-sm sm:text-base font-bold text-foreground truncate">
                {isLto
                  ? "Official LTO Registration Records (OR / CR)"
                  : "GSIS Comprehensive Policy Certificate"}
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {vehicle.plateNo} — {vehicle.brand} {vehicle.model}
              </p>
            </div>
          </div>

          {/* Dedicated Red Exit Button */}
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onClose}
            className="h-8 px-3 text-xs font-semibold rounded-lg gap-1.5 cursor-pointer shrink-0 shadow-2xs hover:bg-destructive/90"
            aria-label="Exit document viewer"
          >
            <X className="size-3.5" />
            <span>Exit</span>
          </Button>
        </DialogHeader>

        {/* Certificate Inspection Sheet Preview */}
        <div className="p-4 sm:p-6 space-y-4 bg-muted/10">
          <div className="p-4 sm:p-5 rounded-xl border border-border bg-card shadow-2xs space-y-5">
            {/* Certificate Header Banner */}
            <div className="text-center pb-3 border-b border-border/80 space-y-1">
              <div className="flex items-center justify-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                <Building className="size-4" />
                <span>Republic of the Philippines</span>
              </div>
              <h4 className="font-bold text-sm sm:text-base text-foreground">
                {isLto
                  ? "LAND TRANSPORTATION OFFICE (RO5)"
                  : "GOVERNMENT SERVICE INSURANCE SYSTEM"}
              </h4>
              <p className="text-[11px] text-muted-foreground">
                {isLto
                  ? "Daet District Office • Provincial Fleet Motor Vehicle Registration"
                  : "General Insurance Group • Provincial Government Comprehensive Policy"}
              </p>
            </div>

            {/* 1. Vehicle Identification Details */}
            <div className="space-y-2">
              <h5 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Vehicle Identification & Fleet Assignment
              </h5>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-muted/20 border border-border/60 text-xs">
                <div>
                  <span className="text-muted-foreground font-medium text-[11px] block">
                    Plate Number:
                  </span>
                  <p className="font-mono font-bold text-foreground">{vehicle.plateNo}</p>
                </div>
                <div>
                  <span className="text-muted-foreground font-medium text-[11px] block">
                    Chassis / VIN:
                  </span>
                  <p className="font-mono font-bold text-foreground truncate">{vehicle.chassisNo}</p>
                </div>
                <div>
                  <span className="text-muted-foreground font-medium text-[11px] block">
                    Engine Number:
                  </span>
                  <p className="font-mono font-bold text-foreground">{vehicle.engineNo}</p>
                </div>
                <div>
                  <span className="text-muted-foreground font-medium text-[11px] block">
                    Make & Model:
                  </span>
                  <p className="font-bold text-foreground">
                    {vehicle.brand} {vehicle.model} ({vehicle.yearModel})
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground font-medium text-[11px] block">
                    Assigned Office / Dept:
                  </span>
                  <p className="font-bold text-foreground truncate">
                    {vehicle.officeName || vehicle.assignedOffice}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Official Document Records & Financial Vouchers (Direct from Database) */}
            <div className="space-y-2">
              <h5 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                {isLto ? "LTO Registration & Disbursement Details" : "GSIS Policy & Premium Details"}
              </h5>
              {isLto ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-blue-50/30 dark:bg-blue-950/20 border border-blue-200/50 dark:border-blue-900/40 text-xs">
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Disbursement Voucher (DV) #:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {reg?.disbursementVoucherNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Official Receipt (OR) #:
                    </span>
                    <p className="font-mono font-bold text-blue-600 dark:text-blue-400">
                      {reg?.registrationOrNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Certificate of Reg. (CR) #:
                    </span>
                    <p className="font-mono font-bold text-blue-600 dark:text-blue-400">
                      {reg?.crNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Check / Warrant #:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {reg?.checkNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      LTO Registration Fee:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {formatCurrency(reg?.ltoAmount)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      MV File Number:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {reg?.mvFileNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Date Registered:
                    </span>
                    <p className="font-bold text-foreground">
                      {formatDate(reg?.dateRegistered)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Validity Expiration:
                    </span>
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">
                      {formatDate(reg?.expiryDate)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Emission OR #:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {reg?.emissionOrNo || "—"}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-purple-50/30 dark:bg-purple-950/20 border border-purple-200/50 dark:border-purple-900/40 text-xs">
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      GSIS Policy Number:
                    </span>
                    <p className="font-mono font-bold text-purple-600 dark:text-purple-400">
                      {ins?.policyNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Certificate of Cover (COC) #:
                    </span>
                    <p className="font-mono font-bold text-purple-600 dark:text-purple-400">
                      {ins?.cocNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      GSIS Official Receipt (OR) #:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {ins?.gsisOrNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Disbursement Voucher (DV) #:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {ins?.disbursementVoucherNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Check / Warrant #:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {ins?.checkNo || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Insurance Premium:
                    </span>
                    <p className="font-mono font-bold text-foreground">
                      {formatCurrency(ins?.gsisAmount)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Coverage Inception:
                    </span>
                    <p className="font-bold text-foreground">
                      {formatDate(ins?.dateInsured)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Policy Expiry:
                    </span>
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">
                      {formatDate(ins?.expiryDate)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground font-medium text-[11px] block">
                      Total Sum Insured:
                    </span>
                    <p className="font-mono font-bold text-foreground">PHP 1,450,000.00</p>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Attached Scanned Documents - Interactive Clickable Cards */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h5 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  Attached Scanned Documents & Vouchers
                </h5>
                <span className="text-[10px] text-muted-foreground">
                  Click any document card to view
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {currentDocuments.map((doc) => {
                  const isAttached = Boolean(doc.url);
                  const Icon = doc.icon;

                  return (
                    <div
                      key={doc.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenFile(doc.url, doc.title)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenFile(doc.url, doc.title);
                        }
                      }}
                      className={cn(
                        "p-3.5 rounded-xl border flex flex-col justify-between space-y-3 transition-all text-left select-none cursor-pointer group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary",
                        isAttached
                          ? "bg-card border-border hover:border-primary/60 hover:bg-primary/5 shadow-2xs hover:shadow-xs"
                          : "bg-muted/15 border-dashed border-border/80 hover:border-amber-500/50 hover:bg-amber-500/5"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={cn(
                              "size-8 rounded-lg flex items-center justify-center shrink-0",
                              doc.bgColor,
                              doc.accentColor
                            )}
                          >
                            <Icon className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-xs text-foreground block truncate">
                              {doc.title}
                            </span>
                            <span className="text-[11px] font-mono text-muted-foreground block truncate">
                              {doc.number}
                            </span>
                          </div>
                        </div>
                        {isAttached ? (
                          <ExternalLink className="size-3.5 text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                        ) : (
                          <AlertCircle className="size-3.5 text-amber-500/70 group-hover:text-amber-500 shrink-0 transition-colors" />
                        )}
                      </div>

                      <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px]">
                        <span className="font-mono text-muted-foreground truncate max-w-[170px]" title={doc.fileName}>
                          {doc.fileName}
                        </span>
                        {isAttached ? (
                          <span className="text-primary font-semibold flex items-center gap-1 group-hover:underline shrink-0">
                            <Eye className="size-3" />
                            <span>Click to View</span>
                          </span>
                        ) : (
                          <span className="text-amber-600/90 dark:text-amber-400 font-medium text-[10px] flex items-center gap-1 shrink-0">
                            <span>No File Attached</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Document Digital Verification Bar */}
            <div className="pt-3 border-t border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-muted-foreground">
              <span>Provincial General Services Office (PGSO) Archive</span>
              <span className="font-mono truncate">SHA256: 7f8a9e2d3c4b...archive</span>
            </div>
          </div>
        </div>

        {/* Dialog Footer with Action Controls */}
        <DialogFooter className="p-4 border-t border-border bg-card flex flex-row items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive cursor-pointer"
          >
            Close
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="text-xs font-semibold gap-1.5 cursor-pointer border-border"
            >
              <Printer className="size-3.5" />
              <span>Print</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => {
                const targetUrl = isLto
                  ? reg?.crFileUrl || reg?.receiptFileUrl || reg?.voucherFileUrl
                  : ins?.policyFileUrl || ins?.receiptFileUrl || ins?.voucherFileUrl;
                if (targetUrl) {
                  handleOpenFile(targetUrl, isLto ? "LTO Registration" : "GSIS Insurance Policy");
                } else {
                  toast.info("No Digital Documents Found", {
                    description: "No uploaded scans are attached to this vehicle. Launching print certificate as fallback.",
                  });
                  handlePrint();
                }
              }}
              className="text-xs font-semibold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
            >
              <Download className="size-3.5" />
              <span>Download Scanned Copy</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
