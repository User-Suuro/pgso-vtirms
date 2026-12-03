"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CaretRight,
  Check,
  CheckCircle,
  Eye,
  FileText,
  Lock,
  Printer,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { ApprovalTimelineCard } from "@/components/shared/approval-timeline-card";
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { ReadinessPills } from "@/components/shared/readiness-pills";
import { PassengerChips } from "@/components/shared/passenger-chips";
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

  useEffect(() => {
    if (data.requestId) {
      markQueueIdsViewed([`go-${data.requestId}`], "go");
    }
  }, [data.requestId]);

  const isPending = data.bucket === "pending";
  const isSigned = data.bucket === "signed";
  const isDispatchedOrIssued = Boolean(data.tripTicketNumber);
  const progressWidth = isDispatchedOrIssued
    ? "100%"
    : isSigned
      ? "66%"
      : "33%";

  const primaryUrls = new Set(
    [data.goEndorsementMemoFileUrl, data.travelOrderFileUrl].filter(Boolean)
  );
  const secondaryAttachments = data.attachments.filter(
    (att) => !primaryUrls.has(att.url)
  );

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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground font-mono">
              {data.identifier}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              {data.isCivilianLending
                ? "Civilian Lending • GO Gate"
                : data.approvalMode === "paper"
                  ? "Paper Routing"
                  : "Digital RIS Sign-Off"}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                data.statusTone === "destructive"
                  ? "text-rose-600"
                  : data.statusTone === "amber"
                    ? "text-amber-600"
                    : "text-emerald-600"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  data.statusTone === "destructive"
                    ? "bg-rose-600"
                    : data.statusTone === "amber"
                      ? "bg-amber-600"
                      : "bg-emerald-600"
                }`}
              />
              <span>{data.statusLabel}</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {data.requestingOffice} &bull; {data.destination}
          </p>
        </div>

        <Link
          href="/go/approvals"
          className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5 w-fit"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Queue</span>
        </Link>
      </div>

      {/* 2-Column Review Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Grouped Convoy Units Bar */}
          {data.convoyUnits.length > 1 && (
            <section className="rounded-xl border border-blue-200 dark:border-primary/30 bg-blue-50/40 dark:bg-primary/5 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary text-primary-foreground shrink-0">
                    Convoy Units
                  </span>
                  <p className="text-xs font-semibold text-foreground">
                    {data.convoyUnits.length} vehicles linked to{" "}
                    <span className="font-mono">{data.travelOrderNo}</span> &mdash; switch tabs to review and sign each unit.
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-primary shrink-0">
                  {data.convoyUnits.filter((u) => !u.isPending).length} of {data.convoyUnits.length} Signed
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
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            unit.statusTone === "emerald"
                              ? "bg-emerald-500/10 text-emerald-700"
                              : unit.statusTone === "destructive"
                                ? "bg-rose-500/10 text-rose-700"
                                : "bg-amber-500/10 text-amber-700"
                          }`}
                        >
                          {unit.statusLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {unit.vehicleLabel} &bull; {unit.driverLabel}
                      </p>
                    </div>
                    {unit.isCurrent && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-primary shrink-0">
                        Viewing
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* 4-Step Progress Bar */}
          <section className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-2xs">
            <div className="relative grid grid-cols-4 gap-2 max-w-4xl mx-auto">
              <div className="absolute top-5 left-[12%] right-[12%] h-0.5 bg-border z-0 overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: progressWidth }}
                />
              </div>
              <div className="relative z-10 flex flex-col items-center gap-2">
                <div className="rounded-full bg-card">
                  <div className="size-10 rounded-full bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shadow-xs">
                    <Check className="size-4" />
                  </div>
                </div>
                <span className="text-[11px] font-bold text-primary text-center leading-tight">
                  1. Head / Gate Cleared
                </span>
              </div>
              <div className="relative z-10 flex flex-col items-center gap-2">
                <div className="rounded-full bg-card">
                  <div
                    className={`size-10 rounded-full font-bold text-xs flex items-center justify-center shadow-xs ${
                      isSigned
                        ? "bg-primary text-primary-foreground"
                        : isPending
                          ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                          : "bg-rose-600 text-white"
                    }`}
                  >
                    {isSigned ? <Check className="size-4" /> : "2"}
                  </div>
                </div>
                <span
                  className={`text-[11px] font-bold text-center leading-tight ${
                    isSigned || isPending ? "text-primary" : "text-rose-600"
                  }`}
                >
                  2. GO / PA Sign-Off
                </span>
              </div>
              <div className="relative z-10 flex flex-col items-center gap-2">
                <div className="rounded-full bg-card">
                  <div
                    className={`size-10 rounded-full font-bold text-xs flex items-center justify-center shadow-2xs ${
                      isDispatchedOrIssued
                        ? "bg-primary text-primary-foreground"
                        : isSigned
                          ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                          : "bg-card border-2 border-border text-muted-foreground"
                    }`}
                  >
                    {isDispatchedOrIssued ? <Check className="size-4" /> : "3"}
                  </div>
                </div>
                <span
                  className={`text-[11px] text-center leading-tight ${
                    isSigned || isDispatchedOrIssued
                      ? "font-bold text-primary"
                      : "font-medium text-muted-foreground"
                  }`}
                >
                  3. PGSO RIS # Issue
                </span>
              </div>
              <div className="relative z-10 flex flex-col items-center gap-2">
                <div className="rounded-full bg-card">
                  <div
                    className={`size-10 rounded-full font-bold text-xs flex items-center justify-center shadow-2xs ${
                      isDispatchedOrIssued
                        ? "bg-primary text-primary-foreground"
                        : "bg-card border-2 border-border text-muted-foreground"
                    }`}
                  >
                    {isDispatchedOrIssued ? <Check className="size-4" /> : "4"}
                  </div>
                </div>
                <span
                  className={`text-[11px] text-center leading-tight ${
                    isDispatchedOrIssued
                      ? "font-bold text-primary"
                      : "font-medium text-muted-foreground"
                  }`}
                >
                  4. Print &amp; Dispatch
                </span>
              </div>
            </div>
          </section>

          {/* Request & Endorsement Summary */}
          <section className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-foreground">
                  Request &amp; Endorsement Summary
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Submitted on {data.createdAtLabel} under {data.requestNumber}
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-foreground px-2.5 py-1 rounded-lg bg-muted/40 border border-border">
                {data.travelOrderNo}
              </span>
            </div>

            <div className="px-4 sm:px-6 pt-6 pb-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <p className="text-muted-foreground font-medium">
                  Requesting Entity / Office
                </p>
                <p className="font-semibold text-foreground">{data.requestingOffice}</p>
                <p className="text-[11px] text-muted-foreground">
                  Requester: {data.requesterName}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-muted-foreground font-medium">Travel Schedule</p>
                <p className="font-semibold font-mono text-foreground">
                  {data.returnDateIso && data.returnDateIso !== data.departureDateIso
                    ? `${data.departureDateLabel} (${data.departureTimeLabel.split(" - ")[0]}) → ${data.returnDateLabel} (${data.returnTimeLabel})`
                    : `${data.departureDateLabel} • ${data.departureTimeLabel}`}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-muted-foreground font-medium">Destination &amp; Scope</p>
                <p className="font-semibold text-foreground">{data.destination}</p>
              </div>
              <div className="space-y-2">
                <p className="text-muted-foreground font-medium">
                  Vehicle &amp; Assigned Driver
                </p>
                <p className="font-semibold text-foreground">
                  {data.vehicleLabel} ({data.driverLabel})
                </p>
                <ReadinessPills
                  vehicleValidityLabel={data.vehicleValidityLabel}
                  vehicleValidityTone={data.vehicleValidityTone}
                  driverValidityLabel={data.driverValidityLabel}
                  driverValidityTone={data.driverValidityTone}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <p className="text-muted-foreground font-medium">
                  Prior Endorsement / Clearance
                </p>
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                  {data.officeHeadName
                    ? `Office Head Signed • ${data.officeHeadName}${
                        data.officeHeadApprovedAtLabel
                          ? ` (${data.officeHeadApprovedAtLabel})`
                          : ""
                      }`
                    : data.isCivilianLending
                      ? data.hasMemoAttachment
                        ? "Civilian Lending Application • GO Endorsement Memo Attached"
                        : "Civilian Lending Application • Pending GO Memo Scan"
                      : "Counter / Office Endorsed"}
                </p>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <p className="text-muted-foreground font-medium">
                  Purpose &amp; Authorized Passengers ({data.passengerCount})
                </p>
                <p className="text-foreground leading-relaxed">{data.purpose}</p>
                <PassengerChips
                  raw={data.passengerNames}
                  fallbackName={data.requesterName}
                />
              </div>
            </div>
          </section>

          {/* Estimated RIS Fuel Provision */}
          <section className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Estimated RIS Fuel Provision
              </h2>
            </div>
            <div className="px-4 sm:px-6 pt-6 pb-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">Requested Fuel</p>
                <p className="font-mono font-bold text-base text-foreground">
                  {data.fuelLabel}
                </p>
                {data.risNetIssuedNote && (
                  <p className="text-[11px] text-muted-foreground">
                    {data.risNetIssuedNote}
                  </p>
                )}
              </div>
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">
                  Est. Cost (Daet ₱{data.dieselRate.toFixed(2)}/L)
                </p>
                <p className="font-mono font-bold text-base text-primary">
                  ₱
                  {data.estimatedCostPeso.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">Fleet Compliance</p>
                <p className="font-semibold text-foreground">{data.vehicleLtoLabel}</p>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Executive Decision Card & Timeline */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 pt-8 pb-5 border-b border-border">
              <h2 className="text-base font-bold text-foreground">Executive Decision</h2>
              <p className="text-xs text-muted-foreground mt-1">
                Sign RIS Approved by: or verify Civilian GO Memo
              </p>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs">
              <div className="p-3 rounded-lg border border-border bg-muted/15 space-y-0.5">
                <p className="text-[11px] text-muted-foreground">Signing Authority</p>
                <p className="font-semibold text-foreground">{userName}</p>
                <p className="text-[11px] text-muted-foreground">{signerTitleLabel}</p>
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
                      {data.isCivilianLending
                        ? "Verify GO Endorsement Memo"
                        : "Sign & Approve RIS"}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setReturnOpen(true)}
                    className="w-full h-10 text-xs font-semibold border-rose-500/30 text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1.5 cursor-pointer"
                  >
                    <XCircle className="size-4" />
                    <span>Disapprove / Return (Reason Required)</span>
                  </Button>
                </div>
              ) : isSigned ? (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-semibold text-center">
                  Signed by {data.executiveApprovedByTitle || userName} on{" "}
                  {data.executiveApprovedAtLabel}
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs">
                  <strong>Disapproved / Returned:</strong>{" "}
                  {data.deficiencyRemarks || "Returned for revision"}
                </div>
              )}

              {/* Documents & Printable Preview */}
              <div className="pt-3 border-t border-border space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Documents &amp; Printables
                </p>

                {data.goEndorsementMemoFileUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        title: "GO Endorsement Memo",
                        url: data.goEndorsementMemoFileUrl as string,
                        subtitle: data.identifier,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-primary/25 bg-primary/5 hover:bg-primary/10 text-primary font-semibold text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Eye className="size-4 shrink-0" />
                      <span>View GO Endorsement Memo</span>
                    </span>
                    <FileText className="size-4 shrink-0" />
                  </button>
                )}

                {data.travelOrderFileUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        title: "Official Travel Order (TO)",
                        url: data.travelOrderFileUrl as string,
                        subtitle: `${data.travelOrderNo} • ${data.identifier}`,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-primary/25 bg-primary/5 hover:bg-primary/10 text-primary font-semibold text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Eye className="size-4 shrink-0" />
                      <span>View Travel Order (TO)</span>
                    </span>
                    <span className="font-mono text-[11px] shrink-0">
                      {data.travelOrderNo}
                    </span>
                  </button>
                ) : data.isEmergency ? (
                  <div className="px-3 py-2 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] leading-snug">
                    Emergency trip — TO scan due next working day.
                  </div>
                ) : (
                  !data.goEndorsementMemoFileUrl && (
                    <div className="px-3 py-2 rounded-lg border border-dashed border-border text-[11px] text-muted-foreground">
                      No Travel Order or Memo scan uploaded on this request yet.
                    </div>
                  )
                )}

                {secondaryAttachments.map((att) => (
                  <button
                    key={att.url}
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        title: att.label,
                        url: att.url,
                        subtitle: data.identifier,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-border bg-muted/20 hover:bg-muted/40 flex items-center justify-between gap-2 transition-colors cursor-pointer text-left"
                  >
                    <span className="font-medium text-foreground truncate">
                      {att.label}
                    </span>
                    <FileText className="size-4 text-primary shrink-0" />
                  </button>
                ))}

                {isDispatchedOrIssued && data.tripTicketNumber ? (
                  <Link
                    href={`/go/print/${encodeURIComponent(data.tripTicketNumber)}`}
                    className="w-full h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Printer className="size-4 text-primary shrink-0" />
                      <span>Print Official Slips</span>
                    </span>
                    <CaretRight className="size-3.5 text-muted-foreground" />
                  </Link>
                ) : (
                  <Link
                    href={`/go/print/${encodeURIComponent(data.identifier)}`}
                    className="w-full h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Eye className="size-4 text-primary shrink-0" />
                      <span>Preview Printables</span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[10px] font-semibold">
                      <Lock className="size-2.5" />
                      <span>Locked</span>
                    </span>
                  </Link>
                )}
              </div>
            </div>
          </div>

          <ApprovalTimelineCard
            identifier={data.identifier}
            timeline={data.timeline}
            activityLogs={data.activityLogs}
          />
        </aside>
      </div>

      <GoApproveSignModal
        item={data}
        signerTitleLabel={signerTitleLabel}
        userName={userName}
        signatureImageUrl={signatureImageUrl ?? data.signatureImageUrl}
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
    </div>
  );
}
