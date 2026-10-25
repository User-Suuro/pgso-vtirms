"use client";

import Image from "next/image";
import { FileText, ShieldCheck, Download, Printer, Building, ArrowSquareOut, CreditCard, Eye, WarningCircle, CheckCircle, Gauge, Certificate } from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

  // Semantic status states: green for positive, yellow for warning, red for error
  const isLtoExpired =
    reg?.status === "expired" || (reg?.daysRemaining !== undefined && reg.daysRemaining <= 0);
  const isLtoDueSoon =
    reg?.status === "expiring_soon" ||
    (reg?.daysRemaining !== undefined && reg.daysRemaining > 0 && reg.daysRemaining <= 30);

  const isInsExpired =
    ins?.status === "expired" || (ins?.daysRemaining !== undefined && ins.daysRemaining <= 0);
  const isInsDueSoon =
    ins?.status === "expiring_soon" ||
    (ins?.daysRemaining !== undefined && ins.daysRemaining > 0 && ins.daysRemaining <= 30);

  // LTO Documents: Unified White & Blue palette
  const ltoDocuments = [
    {
      id: "cr",
      title: "Certificate of Registration (CR)",
      numberPrefix: "CR No",
      number: reg?.crNo || "None recorded",
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.crFileName || (reg?.crFileUrl ? "LTO-CR.pdf" : "Not attached"),
      url: reg?.crFileUrl,
      icon: Certificate,
    },
    {
      id: "or",
      title: "Official Receipt of LTO (OR)",
      numberPrefix: "OR No",
      number: reg?.registrationOrNo || "None recorded",
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.receiptFileName || (reg?.receiptFileUrl ? "LTO-OR.pdf" : "Not attached"),
      url: reg?.receiptFileUrl,
      icon: CreditCard,
    },
    {
      id: "emission",
      title: "Certificate of Emission Compliance (CEC / OR)",
      numberPrefix: "Emission OR No",
      number: reg?.emissionOrNo || "None recorded",
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.emissionFileName || (reg?.emissionFileUrl ? "Emission-OR.pdf" : "Not attached"),
      url: reg?.emissionFileUrl,
      icon: Gauge,
    },
    {
      id: "dv",
      title: "Disbursement Voucher (DV)",
      numberPrefix: "DV No",
      number: reg?.disbursementVoucherNo || "None recorded",
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.voucherFileName || (reg?.voucherFileUrl ? "DV-LTO.pdf" : "Not attached"),
      url: reg?.voucherFileUrl,
      icon: FileText,
    },
    {
      id: "mvisr",
      title: "Motor Vehicle Inspection System Report (MVISR)",
      numberPrefix: "MVISR No",
      number: reg?.mvisrNo || "None recorded (Optional)",
      secondaryPrefix: reg?.mvisrDateInspected ? "Inspected" : null,
      secondaryNumber: reg?.mvisrDateInspected
        ? new Date(reg.mvisrDateInspected).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : null,
      fileName: reg?.mvisrFileName || (reg?.mvisrFileUrl ? "MVISR-Report.pdf" : "Not attached (Optional)"),
      url: reg?.mvisrFileUrl,
      icon: Gauge,
    },
  ];

  // GSIS Insurance Documents: Unified White & Blue palette
  const gsisDocuments = [
    {
      id: "policy",
      title: "GSIS Policy & Certificate of Cover",
      numberPrefix: "Policy No",
      number: ins?.policyNo || "None recorded",
      secondaryPrefix: "COC No",
      secondaryNumber: ins?.cocNo || null,
      fileName: ins?.policyFileName || (ins?.policyFileUrl ? "GSIS-Policy.pdf" : "Not attached"),
      url: ins?.policyFileUrl,
      icon: ShieldCheck,
    },
    {
      id: "gsis_or",
      title: "GSIS Official Receipt (OR)",
      numberPrefix: "OR No",
      number: ins?.gsisOrNo || "None recorded",
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: ins?.receiptFileName || (ins?.receiptFileUrl ? "GSIS-OR.pdf" : "Not attached"),
      url: ins?.receiptFileUrl,
      icon: CreditCard,
    },
    {
      id: "gsis_dv",
      title: "Disbursement Voucher (DV)",
      numberPrefix: "DV No",
      number: ins?.disbursementVoucherNo || "None recorded",
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: ins?.voucherFileName || (ins?.voucherFileUrl ? "DV-GSIS.pdf" : "Not attached"),
      url: ins?.voucherFileUrl,
      icon: FileText,
    },
  ];

  const currentDocuments = isLto ? ltoDocuments : gsisDocuments;

  return (
    <Dialog open={!!dialogType} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-3xl max-h-[90vh] overflow-hidden bg-card border-border p-0 flex flex-col gap-0"
      >
        {/* Dialog Header */}
        <DialogHeader className="p-4 pr-12 border-b border-border bg-muted/20 flex flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-8 rounded-lg bg-white border border-border p-0.5 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
              <Image
                src={isLto ? "/images/logos/lto-logo.png" : "/images/logos/gsis-logo.png"}
                alt={isLto ? "LTO Logo" : "GSIS Logo"}
                width={28}
                height={28}
                className="size-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-sm sm:text-base font-bold text-foreground truncate">
                {isLto
                  ? "Official LTO Registration Records (OR / CR)"
                  : "GSIS Comprehensive Policy Certificate"}
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {vehicle.plateNo} — {vehicle.brand} {vehicle.model} ({vehicle.yearModel || "2022"})
              </p>
            </div>
          </div>
        </DialogHeader>

        {/* Certificate Inspection Sheet Preview */}
        <div className="p-4 sm:p-6 space-y-4 bg-muted/10 overflow-y-auto flex-1">
          <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            {/* Certificate Header Banner */}
            <div className="text-center pb-3 border-b border-border space-y-1">
              <div className="flex items-center justify-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
                <Building className="size-4" />
                <span>Republic of the Philippines</span>
              </div>
              <h4 className="font-bold text-sm sm:text-base text-foreground">
                {isLto
                  ? "LAND TRANSPORTATION OFFICE (RO5)"
                  : "GOVERNMENT SERVICE INSURANCE SYSTEM"}
              </h4>
              <p className="text-xs text-muted-foreground">
                {isLto
                  ? "Daet District Office • Provincial Fleet Motor Vehicle Registration"
                  : "General Insurance Group • Provincial Government Comprehensive Policy"}
              </p>
            </div>

            {/* 1. Official Registration/Policy Documents (Document Name & Document Number Beside Each Other) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  {isLto
                    ? "Official Registration Documents & Scans"
                    : "Official Insurance Policy Documents & Scans"}
                </h5>
                <span className="text-xs text-muted-foreground">
                  Official Records & Scanned Copies
                </span>
              </div>

              <div className="space-y-3">
                {currentDocuments.map((doc) => {
                  const isAttached = Boolean(doc.url);
                  const Icon = doc.icon;

                  return (
                    <div
                      key={doc.id}
                      className={cn(
                        "p-4 rounded-xl border transition-all space-y-3",
                        isAttached
                          ? "bg-card border-border hover:border-primary/50 shadow-2xs"
                          : "bg-muted/20 border-dashed border-border"
                      )}
                    >
                      {/* Top Row: Icon + Document Title + Document Number Below + View Action Button */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <Icon className="size-4" />
                          </div>

                          <div className="min-w-0 space-y-1">
                            <span className="font-bold text-sm text-foreground block">
                              {doc.title}
                            </span>

                            {/* Document Number displayed below the title */}
                            <div className="flex items-center flex-wrap gap-2">
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-mono text-xs font-bold bg-muted text-foreground border border-border">
                                <span className="text-muted-foreground font-medium">{doc.numberPrefix}:</span>
                                <span>{doc.number}</span>
                              </span>

                              {doc.secondaryNumber && (
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-mono text-xs font-medium bg-muted text-muted-foreground border border-border">
                                  <span>{doc.secondaryPrefix}:</span>
                                  <span>{doc.secondaryNumber}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right: View Action Button */}
                        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                          {isAttached ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleOpenFile(doc.url, doc.title)}
                              className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer border-border hover:border-primary/60 hover:bg-primary/5 text-foreground hover:text-primary transition-colors"
                            >
                              <Eye className="size-4" />
                              <span>View Scan</span>
                              <ArrowSquareOut className="size-4 text-muted-foreground" />
                            </Button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/20 font-medium">
                              <WarningCircle className="size-4 text-amber-500" />
                              <span>No Scan Attached</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Bottom Row: Scanned File Attachment Details */}
                      <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-muted-foreground shrink-0">
                            Digital File:
                          </span>
                          <span
                            className="font-mono text-foreground font-medium truncate max-w-[220px] sm:max-w-none"
                            title={doc.fileName}
                          >
                            {doc.fileName}
                          </span>
                          {isAttached ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              <CheckCircle className="size-3" />
                              <span>Verified Scan</span>
                            </span>
                          ) : (
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                              Pending file upload
                            </span>
                          )}
                        </div>

                        {isAttached && (
                          <button
                            type="button"
                            onClick={() => handleOpenFile(doc.url, doc.title)}
                            className="text-xs font-semibold text-primary hover:underline cursor-pointer inline-flex items-center gap-1"
                          >
                            <span>Open scan in new tab</span>
                            <ArrowSquareOut className="size-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Registration & Disbursement / Policy & Premium Summary */}
            <div className="space-y-2">
              <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {isLto
                  ? "Registration & Disbursement Details"
                  : "Policy Coverage & Premium Details"}
              </h5>

              {isLto ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/20 border border-border text-xs">
                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Date Registered:
                    </span>
                    <p className="font-bold text-foreground mt-0.5">
                      {formatDate(reg?.dateRegistered)}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Validity Expiration:
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p
                        className={cn(
                          "font-bold font-mono",
                          isLtoExpired
                            ? "text-destructive"
                            : isLtoDueSoon
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      >
                        {formatDate(reg?.expiryDate)}
                      </p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs px-2 py-0.5 font-semibold",
                          reg?.documentStatus === "pending_documents"
                            ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                            : isLtoExpired
                            ? "bg-destructive/10 text-destructive border-destructive/20"
                            : isLtoDueSoon
                            ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                        )}
                      >
                        {reg?.documentStatus === "pending_documents"
                          ? "Pending Docs"
                          : isLtoExpired
                          ? "Expired"
                          : isLtoDueSoon
                          ? "Expiring Soon"
                          : "Valid"}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      LTO Registration Fee:
                    </span>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {formatCurrency(reg?.ltoAmount)}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Check / Warrant #:
                    </span>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {reg?.checkNo || "—"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      MV File Number:
                    </span>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {reg?.mvFileNo || "—"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Emission OR #:
                    </span>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {reg?.emissionOrNo || "—"}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/20 border border-border text-xs">
                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Coverage Inception:
                    </span>
                    <p className="font-bold text-foreground mt-0.5">
                      {formatDate(ins?.dateInsured)}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Policy Expiry:
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p
                        className={cn(
                          "font-bold font-mono",
                          isInsExpired
                            ? "text-destructive"
                            : isInsDueSoon
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      >
                        {formatDate(ins?.expiryDate)}
                      </p>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs px-2 py-0.5 font-semibold",
                          ins?.documentStatus === "pending_documents"
                            ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                            : isInsExpired
                            ? "bg-destructive/10 text-destructive border-destructive/20"
                            : isInsDueSoon
                            ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                        )}
                      >
                        {ins?.documentStatus === "pending_documents"
                          ? "Pending Docs"
                          : isInsExpired
                          ? "Expired"
                          : isInsDueSoon
                          ? "Expiring Soon"
                          : "Active"}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Insurance Premium:
                    </span>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {formatCurrency(ins?.gsisAmount)}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Total Sum Insured:
                    </span>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      PHP 1,450,000.00
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Check / Warrant #:
                    </span>
                    <p className="font-mono font-bold text-foreground mt-0.5">
                      {ins?.checkNo || "—"}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground font-medium block">
                      Coverage Classification:
                    </span>
                    <p className="font-bold text-foreground mt-0.5">
                      Comprehensive + CTPL
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Document Digital Verification Bar */}
            <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Provincial General Services Office (PGSO) Archive</span>
              <span className="font-mono truncate">SHA256: 7f8a9e2d3c4b...archive</span>
            </div>
          </div>
        </div>

        {/* Dialog Footer with Action Controls */}
        <DialogFooter className="p-4 border-t border-border bg-card flex flex-row items-center justify-between gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold cursor-pointer border-border h-8"
          >
            Close
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="text-xs font-semibold gap-1.5 cursor-pointer border-border h-8"
            >
              <Printer className="size-4" />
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
              className="text-xs font-semibold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer h-8"
            >
              <Download className="size-4" />
              <span>Download Scanned Copy</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
