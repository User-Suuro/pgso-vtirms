"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CarFront } from "lucide-react";
import {
  ArrowLeft,
  CaretRight,
  Check,
  CheckCircle,
  Eye,
  FileText,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { ReadinessPills } from "@/components/shared/readiness-pills";
import { PassengerChips } from "@/components/shared/passenger-chips";
import { InteractiveTripTicketSheet } from "@/components/trip-tickets/shared/interactive-trip-ticket-sheet";
import { InteractiveRisSheet } from "@/components/trip-tickets/shared/interactive-ris-sheet";
import { TripActivityTimelineCard } from "@/components/trip-tickets/shared/trip-activity-timeline-card";
import {
  GoApproveSignModal,
  GoConvoyPendingModal,
  GoReturnRequestModal,
} from "@/components/go/shared/go-decision-modals";
import { markQueueIdsViewed } from "@/lib/user-preferences";
import type { GoPendingConvoyNotice, GoRequestReviewData } from "@/types/go.types";

interface GoRequestReviewViewProps {
  data: GoRequestReviewData;
  userName: string;
  signerTitleLabel: string;
  signatureImageUrl?: string | null;
}

const STEPS = [
  { id: 1, label: "1. Submitted / TO Attached" },
  { id: 2, label: "2. Head & GO/PA Signed" },
  { id: 3, label: "3. PGSO Verify & RIS #" },
  { id: 4, label: "4. Ready / Dispatched" },
  { id: 5, label: "5. Post-Trip Audit" },
];

export function GoRequestReviewView({
  data,
  userName,
  signerTitleLabel,
  signatureImageUrl,
}: GoRequestReviewViewProps) {
  const [approveOpen, setApproveOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [convoyNotice, setConvoyNotice] = useState<GoPendingConvoyNotice | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string;
    subtitle?: string;
  } | null>(null);
  const [formPreviewTab, setFormPreviewTab] = useState<"tt" | "ris" | null>(null);

  useEffect(() => {
    if (data.requestId) {
      markQueueIdsViewed([`go-${data.requestId}`], "go");
    }
  }, [data.requestId]);

  const isPending = data.bucket === "pending";
  const isSigned = data.bucket === "signed";
  const isDispatchedOrIssued = Boolean(data.tripTicketNumber);
  const effectiveSignatureUrl = signatureImageUrl ?? data.signatureImageUrl;
  const hasRealToNo = Boolean(
    data.travelOrderNo &&
      data.travelOrderNo.trim().toLowerCase() !== "pending to" &&
      data.travelOrderNo.trim().toLowerCase() !== "follow-up to due"
  );
  const hasFuelRequest = data.fuelLiters > 0;
  const cleanSignerTitle = (() => {
    const raw = (signerTitleLabel || "").trim();
    const nameLower = userName.trim().toLowerCase();
    if (nameLower && raw.toLowerCase().startsWith(nameLower)) {
      const rest = raw.slice(userName.trim().length).trim();
      const parenMatch = rest.match(/^\((.+)\)$/);
      if (parenMatch) return parenMatch[1].trim();
      return rest.replace(/^[-–—•·:,\s]+/, "").trim();
    }
    return raw;
  })();
  const plateNoFromLabel = data.vehicleLabel.split(/[•—-]/)[0]?.trim() || data.vehicleLabel;
  const modelFromLabel = data.vehicleLabel.split(/[•—-]/).slice(1).join(" ").trim();
  const extraPassengerList = (data.passengerNames || "")
    .split(/[;\n|]+/)
    .map((p) => p.replace(/\s*\([^()]+\)\s*$/, "").trim())
    .filter(
      (p) =>
        Boolean(p) &&
        p.toLowerCase() !== (data.requesterName || "").trim().toLowerCase()
    )
    .map((name) => ({ name }));

  // Compute current active step (matches TTP / RO 5-step bar)
  const currentStep = isDispatchedOrIssued ? 4 : isSigned ? 3 : 2;
  const progressPercent = `${((currentStep - 1) / (STEPS.length - 1)) * 100}%`;

  const convoyTitle =
    data.convoyUnits.length > 1
      ? `Convoy Request Review: ${data.convoyUnits[0]?.identifier} & ${
          data.convoyUnits
            .slice(1)
            .map((u) => u.identifier.split("-").pop() || u.identifier)
            .join(" & ")
        }`
      : `Request Review: ${data.identifier}`;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
        <Link href="/go/approvals" className="font-bold text-primary hover:underline">
          Executive Sign-Off
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" />
        <span className="font-bold text-foreground font-mono truncate">
          {data.identifier}
        </span>
      </nav>

      {/* Header (matches TTP/Admin Review Header) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {convoyTitle}
          </h1>
          {data.convoyUnits.length > 1 && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              Convoy ({data.convoyUnits.length} Units)
            </span>
          )}
        </div>

        <Link
          href="/go/approvals"
          className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Queue</span>
        </Link>
      </div>

      {/* 2-Column Review Workspace (exact parity with TTP/Admin & RO) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* 5-Step Progress Bar (same as TTP/Admin) */}
          <section className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-2xs">
            <div className="relative grid grid-cols-5 gap-2 max-w-4xl mx-auto">
              <div className="absolute top-5 left-[10%] right-[10%] h-0.5 bg-border z-0 overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: progressPercent }}
                />
              </div>

              {STEPS.map((step) => {
                const isDone = step.id < currentStep;
                const isActive = step.id === currentStep;
                const isReturnedStep = !isPending && !isSigned && step.id === 2;
                return (
                  <div
                    key={step.id}
                    className="relative z-10 flex flex-col items-center gap-2"
                  >
                    <div className="rounded-full bg-card">
                      <div
                        className={`size-10 rounded-full font-bold text-xs flex items-center justify-center transition-all ${
                          isReturnedStep
                            ? "bg-rose-600 text-white shadow-xs ring-4 ring-rose-500/20"
                            : isDone
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : isActive
                                ? "bg-primary text-primary-foreground shadow-xs ring-4 ring-primary/20"
                                : "bg-card border-2 border-border text-muted-foreground"
                        }`}
                      >
                        {isDone ? <Check className="size-4" /> : step.id}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] text-center leading-tight hidden sm:inline ${
                        isReturnedStep
                          ? "font-bold text-rose-600"
                          : isDone || isActive
                            ? "font-bold text-primary"
                            : "font-medium text-muted-foreground"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Grouped Convoy Units Bar (directly below stepper, matching TTP/Admin) */}
          {data.convoyUnits.length > 1 && (
            <section className="rounded-xl border border-blue-200 dark:border-primary/30 bg-blue-50/40 dark:bg-primary/5 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary text-primary-foreground shrink-0">
                    Convoy Units
                  </span>
                  <p className="text-xs font-semibold text-foreground">
                    {data.convoyUnits.length} vehicles under the same trip &mdash; switch tabs to review and sign each unit.
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-primary shrink-0">
                  {data.convoyUnits.filter((u) => !u.isPending).length} of{" "}
                  {data.convoyUnits.length} Signed
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.convoyUnits.map((unit) => (
                  <Link
                    key={unit.id}
                    href={unit.href}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                      unit.isCurrent
                        ? "bg-card border-primary ring-2 ring-primary/20 shadow-2xs"
                        : "bg-card/80 border-border hover:bg-card"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-primary">
                          {unit.identifier}
                        </span>
                        <span className="text-[10px] font-semibold text-muted-foreground">
                          {data.approvalMode === "paper" ? "Paper" : "Digital Approval"}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {unit.vehicleLabel} &mdash; {unit.driverLabel}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                        unit.statusTone === "emerald"
                          ? "bg-emerald-500/10 text-emerald-700"
                          : unit.statusTone === "destructive"
                            ? "bg-rose-500/10 text-rose-700"
                            : "bg-amber-500/15 text-amber-800"
                      }`}
                    >
                      {unit.isPending ? "Needs Sign" : unit.statusLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Card 1: 1. Travel Order (TO) Details */}
          <section className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-blue-50 text-primary border border-blue-200 dark:bg-blue-500/15 dark:border-blue-500/30 font-bold text-xs flex items-center justify-center shrink-0">
                  TO
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-foreground">
                    1. Travel Order (TO) Details
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Submitted Travel Order details{hasRealToNo ? ` • ${data.travelOrderNo}` : ""}
                  </p>
                </div>
              </div>

              {data.travelOrderFileUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPreviewDoc({
                      title: "Official Travel Order (TO)",
                      url: data.travelOrderFileUrl as string,
                      subtitle: hasRealToNo
                        ? `${data.travelOrderNo} • ${data.identifier}`
                        : data.identifier,
                    })
                  }
                  className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Eye className="size-4 text-muted-foreground" />
                  <span>View Uploaded TO</span>
                </Button>
              )}
            </div>

            <div className="px-4 sm:px-6 py-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Requesting Office
                  </p>
                  <p className="font-bold text-foreground">{data.officeShort}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {data.requestingOffice}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Travel Schedule
                  </p>
                  <p className="font-bold text-foreground">
                    {data.returnDateIso && data.returnDateIso !== data.departureDateIso
                      ? `${data.departureDateLabel} – ${data.returnDateLabel}`
                      : data.departureDateLabel}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {data.departureTimeLabel}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Requestor &amp; Passengers
                  </p>
                  <p className="font-bold text-foreground">{data.requesterName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {data.passengerCount}{" "}
                    {data.passengerCount === 1 ? "Passenger" : "Passengers"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-border/60">
                <div className="space-y-0.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Destination
                  </p>
                  <p className="font-semibold text-foreground">{data.destination}</p>
                </div>
                <div className="space-y-0.5 sm:col-span-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Purpose
                  </p>
                  <p className="font-medium text-foreground leading-relaxed">
                    {data.purpose}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Card 2: 2. Trip Ticket Details */}
          <section className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shrink-0">
                  TT
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-foreground">
                      2. Trip Ticket Details
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-muted text-muted-foreground border border-border">
                      {data.approvalMode === "paper" ? "Paper" : "Digital"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Vehicle, Driver &amp; Passenger Details
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFormPreviewTab("tt")}
                className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <FileText className="size-4 text-muted-foreground" />
                <span>Preview</span>
              </Button>
            </div>

            <div className="px-4 sm:px-6 py-5 space-y-4 text-xs">
              <div className="rounded-xl border border-border bg-muted/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="size-10 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                    <CarFront className="size-5" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold text-foreground text-sm truncate">
                      {data.vehicleLabel}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {data.driverLabel}
                      {data.officeHeadName
                        ? ` • Office Head Endorsed (${data.officeHeadName})`
                        : ""}
                    </p>
                    <ReadinessPills
                      vehicleValidityLabel={data.vehicleValidityLabel}
                      vehicleValidityTone={data.vehicleValidityTone}
                      driverValidityLabel={data.driverValidityLabel}
                      driverValidityTone={data.driverValidityTone}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Passengers
                </p>
                <PassengerChips
                  raw={data.passengerNames}
                  fallbackName={data.requesterName}
                />
              </div>
            </div>
          </section>

          {/* Card 3: 3. Fuel Voucher (RIS) */}
          <section className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-amber-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  RIS
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-foreground">
                    3. Fuel Voucher (RIS)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {hasFuelRequest
                      ? "Requested fuel allocation for executive sign-off"
                      : "No fuel requested — running on existing tank balance"}
                  </p>
                </div>
              </div>

              {hasFuelRequest && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormPreviewTab("ris")}
                  className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <FileText className="size-4 text-muted-foreground" />
                  <span>Preview</span>
                </Button>
              )}
            </div>

            <div className="px-4 sm:px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Fuel Quantity
                </p>
                <p className="font-mono font-bold text-sm text-foreground">
                  {hasFuelRequest ? data.fuelLabel : "No Fuel Requested"}
                </p>
                {data.risNetIssuedNote && (
                  <p className="text-[11px] text-muted-foreground">
                    {data.risNetIssuedNote}
                  </p>
                )}
              </div>

              <div className="space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Charge To
                </p>
                <p className="font-bold text-sm text-foreground">{data.officeShort}</p>
                <p className="text-[11px] text-muted-foreground">
                  Price filled at Gas Station
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Executive Decision Card & Trip Activity Timeline */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border">
              <h2 className="text-base font-bold text-foreground">Executive Decision</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Review and digitally sign this request
              </p>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs">
              <div className="p-4 rounded-lg border border-border bg-muted/15 flex flex-col items-center text-center space-y-2">
                <p className="text-[11px] text-muted-foreground">Signing Authority</p>
                {effectiveSignatureUrl ? (
                  <div className="py-1 flex justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={effectiveSignatureUrl}
                      alt={`${userName} digital signature`}
                      className="h-12 w-auto max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-full px-3 py-2 rounded-md border border-dashed border-primary/30 bg-primary/5 space-y-0.5">
                    <p className="italic text-lg font-semibold text-primary leading-snug">
                      {userName}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {isSigned && data.executiveApprovedAtLabel
                        ? `Signed: ${data.executiveApprovedAtLabel}`
                        : "Timestamp applied upon sign-off"}
                    </p>
                  </div>
                )}
                <div className="space-y-0.5">
                  <p className="font-semibold text-foreground">{userName}</p>
                  {cleanSignerTitle && (
                    <p className="text-[11px] text-muted-foreground">{cleanSignerTitle}</p>
                  )}
                </div>
              </div>

              {isPending ? (
                <div className="space-y-2">
                  <Button
                    type="button"
                    onClick={() => setApproveOpen(true)}
                    className="w-full h-10 text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <CheckCircle className="size-4" />
                    <span>
                      {hasFuelRequest ? "Approve & Sign RIS" : "Approve Trip Dispatch"}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setReturnOpen(true)}
                    className="w-full h-10 text-xs font-semibold border-rose-500/30 text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1.5 cursor-pointer"
                  >
                    <XCircle className="size-4" />
                    <span>Disapprove / Return</span>
                  </Button>
                </div>
              ) : isSigned ? (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-center space-y-0.5">
                  <p className="font-semibold">
                    Signed by {data.executiveApprovedByTitle || userName}
                  </p>
                  {data.executiveApprovedAtLabel && (
                    <p className="text-[11px] font-mono opacity-85">
                      {data.executiveApprovedAtLabel}
                    </p>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs">
                  <strong>Disapproved / Returned:</strong>{" "}
                  {data.deficiencyRemarks || "Returned for revision"}
                </div>
              )}
            </div>
          </div>

          <TripActivityTimelineCard
            ticketKey={data.identifier}
            activityLogs={data.activityLogs}
            createdAtLabel={data.createdAtLabel}
            requesterName={data.requesterName}
            officeShort={data.officeShort}
          />
        </aside>
      </div>

      <GoApproveSignModal
        item={data}
        signerTitleLabel={signerTitleLabel}
        userName={userName}
        signatureImageUrl={effectiveSignatureUrl}
        open={approveOpen}
        onOpenChange={setApproveOpen}
        onSuccess={(notice) => {
          if (notice && notice.remainingUnits.length > 0) {
            setConvoyNotice(notice);
          }
        }}
      />

      <GoConvoyPendingModal
        notice={convoyNotice}
        onClose={() => setConvoyNotice(null)}
      />

      <GoReturnRequestModal
        item={data}
        open={returnOpen}
        onOpenChange={setReturnOpen}
      />

      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
        title={previewDoc?.title || "Document Preview"}
        subtitle={previewDoc?.subtitle}
        url={previewDoc?.url || null}
      />

      <Dialog
        open={formPreviewTab !== null}
        onOpenChange={(open) => {
          if (!open) setFormPreviewTab(null);
        }}
      >
        <DialogContent className="max-w-[96vw] sm:max-w-[960px] max-h-[92vh] overflow-y-auto p-0 gap-0">
          <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20">
            <DialogTitle className="text-base font-bold text-foreground">
              {formPreviewTab === "tt"
                ? `Driver's Trip Ticket Preview — ${data.identifier}`
                : `Requisition and Issue Slip (RIS) Preview — ${data.identifier}`}
            </DialogTitle>
          </DialogHeader>
          <div className="p-4 sm:p-6 bg-muted/30 overflow-x-auto">
            {formPreviewTab === "tt" && (
              <InteractiveTripTicketSheet
                readOnly
                fuelEditable={hasFuelRequest}
                officeName={data.requestingOffice}
                officeShort={data.officeShort}
                tripTicketNo={data.tripTicketNumber || undefined}
                issuanceDateLabel={data.createdAtLabel}
                plateNo={plateNoFromLabel}
                vehicleModel={modelFromLabel}
                driverName={data.driverLabel}
                fuelType={data.fuelLabel.toLowerCase().includes("gas") ? "Gasoline" : "Diesel"}
                fuelLiters={hasFuelRequest ? String(data.fuelLiters) : ""}
                destination={data.destination}
                purpose={data.purpose}
                chargeTo={data.officeShort}
                requestorName={data.requesterName}
                passengers={extraPassengerList}
                itineraryStops={[]}
                headSignatory={data.officeHeadName || undefined}
                isHeadDigitallySigned={Boolean(
                  data.officeHeadName && data.approvalMode === "digital"
                )}
                headSignedAtLabel={
                  data.approvalMode === "digital"
                    ? data.officeHeadApprovedAtLabel
                    : null
                }
              />
            )}
            {formPreviewTab === "ris" && hasFuelRequest && (
              <InteractiveRisSheet
                readOnly
                officeName={data.requestingOffice}
                officeCode={data.officeShort}
                dateLabel={data.createdAtLabel}
                destination={data.destination}
                purpose={data.purpose}
                chargeTo={data.officeShort}
                requestedByName={data.officeHeadName || null}
                isRequestedByDigitallySigned={Boolean(
                  data.approvalMode === "digital" && data.officeHeadName
                )}
                requestedBySignedAtLabel={
                  data.approvalMode === "digital"
                    ? data.officeHeadApprovedAtLabel
                    : null
                }
                executiveSignatureUrl={
                  data.approvalMode === "digital" && isSigned
                    ? effectiveSignatureUrl
                    : null
                }
                executiveApprovedByName={
                  data.approvalMode === "digital" && isSigned
                    ? data.executiveApprovedByTitle || userName
                    : null
                }
                executiveApprovedAtLabel={
                  data.approvalMode === "digital" && isSigned
                    ? data.executiveApprovedAtLabel
                    : null
                }
                units={[
                  {
                    id: `go-preview-ris-${data.requestId}`,
                    risNoLabel: "Pending PGSO",
                    plateNo: plateNoFromLabel,
                    vehicleModel: modelFromLabel,
                    driverName: data.driverLabel,
                    fuelType: data.fuelLabel.toLowerCase().includes("gas")
                      ? "Gasoline"
                      : "Diesel",
                    fuelLiters: String(data.fuelLiters),
                    noFuelNeeded: false,
                  },
                ]}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
