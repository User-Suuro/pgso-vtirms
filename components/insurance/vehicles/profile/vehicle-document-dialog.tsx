"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  FileText,
  ShieldCheck,
  Download,
  Printer,
  Building,
  CreditCard,
  Eye,
  Gauge,
  Certificate,
  ArrowLeft,
  UploadSimple,
} from "@phosphor-icons/react/dist/ssr";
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
  canEdit?: boolean;
  isIrp?: boolean;
  onClose: () => void;
}

interface ComplianceDocumentItem {
  id: string;
  title: string;
  numberPrefix: string;
  number: string | null;
  secondaryPrefix: string | null;
  secondaryNumber: string | null;
  fileName: string | null;
  url: string | null | undefined;
  icon: typeof FileText;
  isRenewalOnly?: boolean;
}

function formatCurrency(amount: string | number | null | undefined): string {
  if (!amount || amount === "0" || amount === "0.00") return "—";
  const num =
    typeof amount === "number"
      ? amount
      : parseFloat(String(amount).replace(/[^0-9.-]/g, ""));
  if (isNaN(num) || num === 0) return "—";
  return `PHP ${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function triggerSameTabDownload(url: string, filename?: string | null) {
  const separator = url.includes("?") ? "&" : "?";
  const downloadUrl = `${url}${separator}download=1`;
  const anchor = document.createElement("a");
  anchor.href = downloadUrl;
  if (filename) anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

function printPreviewedScan(doc: ComplianceDocumentItem, plateNo: string, isPdf: boolean) {
  if (!doc.url) return;
  if (isPdf) {
    const win = window.open(doc.url, "_blank");
    if (!win) {
      toast.info("Pop-ups Blocked", {
        description: "Allow pop-ups to open and print this PDF document.",
      });
    }
    return;
  }

  const printWin = window.open("", "_blank");
  if (!printWin) {
    toast.info("Pop-ups Blocked", {
      description: "Allow pop-ups to open the print preview.",
    });
    return;
  }

  const escapedTitle = `${doc.title} — ${plateNo}`.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  printWin.document.open();
  printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>${escapedTitle}</title>
  <style>
    body { margin: 0; padding: 24px; font-family: system-ui, sans-serif; text-align: center; background: #fff; }
    h1 { font-size: 14px; margin: 0 0 12px; color: #111827; }
    img { max-width: 100%; max-height: 88vh; object-fit: contain; border: 1px solid #e5e7eb; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <h1>${escapedTitle}</h1>
  <img src="${doc.url}" alt="${escapedTitle}" onload="window.print()" />
</body>
</html>`);
  printWin.document.close();
}

export function VehicleDocumentDialog({
  vehicle,
  dialogType,
  canEdit = false,
  isIrp = false,
  onClose,
}: VehicleDocumentDialogProps) {
  const router = useRouter();
  const [previewDoc, setPreviewDoc] = useState<ComplianceDocumentItem | null>(null);
  const [imagePreviewFailed, setImagePreviewFailed] = useState(false);

  if (!dialogType) return null;

  const isLto = dialogType === "lto";
  const reg = vehicle.latestRegistration;
  const ins = vehicle.latestInsurance;

  function handleDialogClose() {
    setPreviewDoc(null);
    setImagePreviewFailed(false);
    onClose();
  }

  function handleNavigateToUploadScan(doc: ComplianceDocumentItem) {
    const section = isLto ? "lto" : "gsis";
    handleDialogClose();
    if (doc.isRenewalOnly) {
      router.push(
        `/vehicles/${encodeURIComponent(vehicle.chassisNo)}/renewal?type=${section}`
      );
      return;
    }
    router.push(
      `/vehicles/${encodeURIComponent(vehicle.chassisNo)}/edit?focus=${section}#compliance-${section}`
    );
  }

  function handleOpenPreview(doc: ComplianceDocumentItem) {
    if (!doc.url) {
      toast.info("No Scan Attached", {
        description: `No digital file has been uploaded for ${doc.title} yet.`,
      });
      return;
    }
    setImagePreviewFailed(false);
    setPreviewDoc(doc);
  }

  const isLtoExpired =
    reg?.status === "expired" ||
    (reg?.daysRemaining !== undefined && reg.daysRemaining <= 0);
  const isLtoDueSoon =
    reg?.status === "expiring_soon" ||
    (reg?.daysRemaining !== undefined && reg.daysRemaining > 0 && reg.daysRemaining <= 30);

  const isInsExpired =
    ins?.status === "expired" ||
    (ins?.daysRemaining !== undefined && ins.daysRemaining <= 0);
  const isInsDueSoon =
    ins?.status === "expiring_soon" ||
    (ins?.daysRemaining !== undefined && ins.daysRemaining > 0 && ins.daysRemaining <= 30);

  const ltoDocuments: ComplianceDocumentItem[] = [
    {
      id: "cr",
      title: "Certificate of Registration (CR)",
      numberPrefix: "CR No",
      number: reg?.crNo || null,
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.crFileName || (reg?.crFileUrl ? "LTO-CR" : null),
      url: reg?.crFileUrl,
      icon: Certificate,
    },
    {
      id: "or",
      title: "Official Receipt (OR)",
      numberPrefix: "OR No",
      number: reg?.registrationOrNo || null,
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.receiptFileName || (reg?.receiptFileUrl ? "LTO-OR" : null),
      url: reg?.receiptFileUrl,
      icon: CreditCard,
    },
    {
      id: "emission",
      title: "Certificate of Emission Compliance (CEC / OR)",
      numberPrefix: "Emission OR No",
      number: reg?.emissionOrNo || null,
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.emissionFileName || (reg?.emissionFileUrl ? "Emission-OR" : null),
      url: reg?.emissionFileUrl,
      icon: Gauge,
      isRenewalOnly: true,
    },
    {
      id: "dv",
      title: "Disbursement Voucher (DV)",
      numberPrefix: "DV No",
      number: reg?.disbursementVoucherNo || null,
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.voucherFileName || (reg?.voucherFileUrl ? "DV-LTO" : null),
      url: reg?.voucherFileUrl,
      icon: FileText,
      isRenewalOnly: true,
    },
    {
      id: "obr",
      title: "Obligation Request (OBR)",
      numberPrefix: "OBR No",
      number: reg?.obligationRequestNo || null,
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: reg?.obrFileName || (reg?.obrFileUrl ? "OBR-LTO" : null),
      url: reg?.obrFileUrl,
      icon: FileText,
      isRenewalOnly: true,
    },
    ...(reg?.quotationRefNo || reg?.quotationAmount || reg?.quotationFileUrl
      ? [
          {
            id: "lto_quotation",
            title: "Emission & LTO Assessment Quotation",
            numberPrefix: "Quote Ref",
            number: reg?.quotationRefNo || null,
            secondaryPrefix: reg?.quotationAmount ? "Quoted" : null,
            secondaryNumber: reg?.quotationAmount ? formatCurrency(reg.quotationAmount) : null,
            fileName: reg?.quotationFileName || (reg?.quotationFileUrl ? "LTO-Quotation" : null),
            url: reg?.quotationFileUrl,
            icon: FileText,
            isRenewalOnly: true,
          },
        ]
      : []),
    {
      id: "mvisr",
      title: "Motor Vehicle Inspection System Report (MVISR)",
      numberPrefix: "MVISR No",
      number: reg?.mvisrNo || null,
      secondaryPrefix: reg?.mvisrDateInspected ? "Inspected" : null,
      secondaryNumber: reg?.mvisrDateInspected
        ? new Date(reg.mvisrDateInspected).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })
        : null,
      fileName: reg?.mvisrFileName || (reg?.mvisrFileUrl ? "MVISR-Report" : null),
      url: reg?.mvisrFileUrl,
      icon: Gauge,
      isRenewalOnly: true,
    },
  ];

  const gsisDocuments: ComplianceDocumentItem[] = [
    {
      id: "policy",
      title: "GSIS Policy & Certificate of Cover",
      numberPrefix: "Policy No",
      number: ins?.policyNo || null,
      secondaryPrefix: "COC No",
      secondaryNumber: ins?.cocNo || null,
      fileName: ins?.policyFileName || (ins?.policyFileUrl ? "GSIS-Policy" : null),
      url: ins?.policyFileUrl,
      icon: ShieldCheck,
    },
    {
      id: "gsis_or",
      title: "GSIS Official Receipt (OR)",
      numberPrefix: "OR No",
      number: ins?.gsisOrNo || null,
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: ins?.receiptFileName || (ins?.receiptFileUrl ? "GSIS-OR" : null),
      url: ins?.receiptFileUrl,
      icon: CreditCard,
    },
    {
      id: "gsis_dv",
      title: "Disbursement Voucher (DV)",
      numberPrefix: "DV No",
      number: ins?.disbursementVoucherNo || null,
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: ins?.voucherFileName || (ins?.voucherFileUrl ? "DV-GSIS" : null),
      url: ins?.voucherFileUrl,
      icon: FileText,
      isRenewalOnly: true,
    },
    {
      id: "gsis_obr",
      title: "Obligation Request (OBR)",
      numberPrefix: "OBR No",
      number: ins?.obligationRequestNo || null,
      secondaryPrefix: null,
      secondaryNumber: null,
      fileName: ins?.obrFileName || (ins?.obrFileUrl ? "OBR-GSIS" : null),
      url: ins?.obrFileUrl,
      icon: FileText,
      isRenewalOnly: true,
    },
    ...(ins?.bankTransferRefNo || ins?.bankTransferFileUrl
      ? [
          {
            id: "gsis_bank_transfer",
            title: "Bank Transfer Receipt / Advice",
            numberPrefix: "Transfer Ref",
            number: ins?.bankTransferRefNo || null,
            secondaryPrefix: ins?.bankTransferDate ? "Date" : null,
            secondaryNumber: ins?.bankTransferDate ? formatDate(ins.bankTransferDate) : null,
            fileName:
              ins?.bankTransferFileName ||
              (ins?.bankTransferFileUrl ? "Bank-Transfer" : null),
            url: ins?.bankTransferFileUrl,
            icon: CreditCard,
            isRenewalOnly: true,
          },
        ]
      : []),
    ...(ins?.quotationRefNo || ins?.quotationAmount || ins?.quotationFileUrl
      ? [
          {
            id: "gsis_quotation",
            title: "GSIS Renewal Notice / Billing Quotation",
            numberPrefix: "Billing Ref",
            number: ins?.quotationRefNo || null,
            secondaryPrefix: ins?.quotationAmount ? "Quoted" : null,
            secondaryNumber: ins?.quotationAmount ? formatCurrency(ins.quotationAmount) : null,
            fileName: ins?.quotationFileName || (ins?.quotationFileUrl ? "GSIS-Quote" : null),
            url: ins?.quotationFileUrl,
            icon: FileText,
            isRenewalOnly: true,
          },
        ]
      : []),
    ...(ins?.transmittalMethod || ins?.transmittalFileUrl
      ? [
          {
            id: "gsis_transmittal",
            title: "GSIS Quotation Transmittal Form",
            numberPrefix: "Channel",
            number:
              ins?.transmittalMethod === "physical"
                ? "Physical (SM Daet / GSIS Naga)"
                : ins?.transmittalMethod === "digital"
                ? "Digital (Email)"
                : null,
            secondaryPrefix: ins?.transmittalDate ? "Submitted" : null,
            secondaryNumber: ins?.transmittalDate ? formatDate(ins.transmittalDate) : null,
            fileName:
              ins?.transmittalFileName ||
              (ins?.transmittalFileUrl ? "GSIS-Transmittal" : null),
            url: ins?.transmittalFileUrl,
            icon: FileText,
            isRenewalOnly: true,
          },
        ]
      : []),
  ];

  const currentDocuments = isLto ? ltoDocuments : gsisDocuments;
  const isPdfPreview = Boolean(
    previewDoc?.fileName?.toLowerCase().endsWith(".pdf") || imagePreviewFailed
  );

  return (
    <Dialog open={!!dialogType} onOpenChange={(open) => !open && handleDialogClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden bg-card border-border p-0 flex flex-col gap-0">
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
                {previewDoc
                  ? previewDoc.title
                  : isLto
                  ? "Official LTO Registration Records (OR / CR)"
                  : "GSIS Insurance Policy Records"}
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {vehicle.plateNo} — {vehicle.brand} {vehicle.model} ({vehicle.yearModel || "Current"})
              </p>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 bg-muted/10 overflow-y-auto flex-1">
          {previewDoc && previewDoc.url ? (
            <div className="p-4 sm:p-5 rounded-xl border border-border bg-card shadow-2xs space-y-4">
              {(previewDoc.number || previewDoc.fileName) && (
                <div className="flex items-center flex-wrap gap-2 pb-3 border-b border-border text-xs">
                  {previewDoc.number && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono font-bold bg-muted text-foreground border border-border">
                      <span className="text-muted-foreground font-medium">
                        {previewDoc.numberPrefix}:
                      </span>
                      <span>{previewDoc.number}</span>
                    </span>
                  )}
                  {previewDoc.fileName && (
                    <span className="text-xs font-mono text-muted-foreground truncate max-w-[360px]">
                      {previewDoc.fileName}
                    </span>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-border bg-muted/20 overflow-hidden flex items-center justify-center min-h-[340px]">
                {isPdfPreview ? (
                  <iframe
                    src={previewDoc.url}
                    title={previewDoc.title}
                    className="w-full h-[55vh] bg-background"
                  />
                ) : (
                  <div className="relative w-full h-[55vh] p-2">
                    <Image
                      src={previewDoc.url}
                      alt={previewDoc.title}
                      fill
                      unoptimized
                      className="object-contain p-2"
                      onError={() => setImagePreviewFailed(true)}
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
              {/* Banner */}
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
                    : "General Insurance Group • Provincial Government Policy"}
                </p>
              </div>

              {/* 1. Official Documents & Scans */}
              <div className="space-y-3">
                <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  {isLto
                    ? "Official Registration Documents & Scans"
                    : "Official Insurance Policy Documents & Scans"}
                </h5>

                <div className="space-y-2.5">
                  {currentDocuments.map((doc) => {
                    const isAttached = Boolean(doc.url);
                    const Icon = doc.icon;

                    return (
                      <div
                        key={doc.id}
                        className={cn(
                          "p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3",
                          isAttached
                            ? "bg-card border-border hover:border-primary/40 shadow-2xs"
                            : "bg-muted/20 border-dashed border-border"
                        )}
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <Icon className="size-4" />
                          </div>

                          <div className="min-w-0 space-y-1">
                            <span className="font-bold text-sm text-foreground block">
                              {doc.title}
                            </span>

                            {(doc.number || doc.secondaryNumber || doc.fileName) && (
                              <div className="flex items-center flex-wrap gap-2">
                                {doc.number && (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-mono text-xs font-bold bg-muted text-foreground border border-border">
                                    <span className="text-muted-foreground font-medium">
                                      {doc.numberPrefix}:
                                    </span>
                                    <span>{doc.number}</span>
                                  </span>
                                )}

                                {doc.secondaryNumber && (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-mono text-xs font-medium bg-muted text-muted-foreground border border-border">
                                    <span>{doc.secondaryPrefix}:</span>
                                    <span>{doc.secondaryNumber}</span>
                                  </span>
                                )}

                                {doc.fileName && (
                                  <span
                                    className="text-xs font-mono text-muted-foreground truncate max-w-[240px]"
                                    title={doc.fileName}
                                  >
                                    {doc.fileName}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center shrink-0 self-start sm:self-auto">
                          {isAttached ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleOpenPreview(doc)}
                              className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer border-border hover:border-primary/60 hover:bg-primary/5 text-foreground hover:text-primary transition-colors"
                            >
                              <Eye className="size-4" />
                              <span>View Scan</span>
                            </Button>
                          ) : (doc.isRenewalOnly ? isIrp : canEdit) ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleNavigateToUploadScan(doc)}
                              className="group/upload h-8 min-w-[132px] px-3 text-xs font-medium cursor-pointer border-border bg-muted/60 text-muted-foreground hover:border-primary/60 hover:bg-primary hover:text-primary-foreground transition-colors"
                            >
                              <span className="group-hover/upload:hidden">No scan uploaded</span>
                              <span className="hidden group-hover/upload:inline-flex items-center gap-1.5 font-semibold">
                                <UploadSimple className="size-3.5" />
                                <span>Upload Scan</span>
                              </span>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground font-medium px-2.5 py-1 rounded-md bg-muted/60 border border-border">
                              No scan uploaded
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Summary Grid */}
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
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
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

                    <div>
                      <span className="text-muted-foreground font-medium block">
                        Cheque / Warrant #:
                      </span>
                      <p className="font-mono font-bold text-foreground mt-0.5">
                        {reg?.checkNo || "—"}
                      </p>
                    </div>

                    <div>
                      <span className="text-muted-foreground font-medium block">
                        Cheque Release Date:
                      </span>
                      <p className="font-bold text-foreground mt-0.5">
                        {formatDate(reg?.chequeReleaseDate)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/20 border border-border text-xs">
                    <div>
                      <span className="text-muted-foreground font-medium block">
                        Date Insured:
                      </span>
                      <p className="font-bold text-foreground mt-0.5">
                        {formatDate(ins?.dateInsured)}
                      </p>
                    </div>

                    <div>
                      <span className="text-muted-foreground font-medium block">
                        Policy Expiry:
                      </span>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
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
                        Bank Transfer Ref #:
                      </span>
                      <p className="font-mono font-bold text-foreground mt-0.5">
                        {ins?.bankTransferRefNo || "—"}
                      </p>
                    </div>

                    <div>
                      <span className="text-muted-foreground font-medium block">
                        OBR Number:
                      </span>
                      <p className="font-mono font-bold text-foreground mt-0.5">
                        {ins?.obligationRequestNo || "—"}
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

              {/* Clean Archive Footer */}
              <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Provincial General Services Office (PGSO) Archive</span>
                <span className="font-mono">Plate No: {vehicle.plateNo}</span>
              </div>
            </div>
          )}
        </div>

        {/* Show Footer Actions ONLY when viewing a specific scan */}
        {previewDoc && previewDoc.url && (
          <DialogFooter className="p-4 border-t border-border bg-card flex flex-row items-center justify-between gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPreviewDoc(null);
                setImagePreviewFailed(false);
              }}
              className="text-xs font-semibold gap-1.5 cursor-pointer border-border h-8"
            >
              <ArrowLeft className="size-4" />
              <span>Back to Documents</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  printPreviewedScan(previewDoc, vehicle.plateNo, isPdfPreview)
                }
                className="text-xs font-semibold gap-1.5 cursor-pointer border-border h-8"
              >
                <Printer className="size-4" />
                <span>Print</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() =>
                  triggerSameTabDownload(previewDoc.url!, previewDoc.fileName)
                }
                className="text-xs font-semibold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer h-8"
              >
                <Download className="size-4" />
                <span>Download Scanned Copy</span>
              </Button>
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
