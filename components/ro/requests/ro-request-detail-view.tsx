"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CaretRight,
  Check,
  CheckCircle,
  ClipboardText,
  Copy,
  Eye,
  FileText,
  Lock,
  PencilSimple,
  Printer,
  Warning,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { ApprovalTimelineCard } from "@/components/shared/approval-timeline-card";
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { ReadinessPills } from "@/components/shared/readiness-pills";
import { PassengerChips } from "@/components/shared/passenger-chips";
import {
  RoHeadApproveModal,
  RoHeadReturnModal,
} from "@/components/ro/head/ro-head-decision-modals";
import { RoCancelRequestModal } from "@/components/ro/requests/ro-cancel-request-modal";
import { FollowUpToCard } from "@/components/trip-tickets/shared/follow-up-to-card";
import { markQueueIdsViewed } from "@/lib/user-preferences";
import type { RoRequestDetailViewData } from "@/types/ro.types";

interface RoRequestDetailViewProps {
  data: RoRequestDetailViewData;
}

export function RoRequestDetailView({ data }: RoRequestDetailViewProps) {
  const router = useRouter();
  const [approveOpen, setApproveOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string;
    subtitle?: string;
  } | null>(null);

  useEffect(() => {
    if (data.requestId) {
      markQueueIdsViewed([`ro-head-${data.requestId}`], "ro_head");
      markQueueIdsViewed(
        [`ro-${data.requestId}-${data.filterBucket}`],
        "ro_requests"
      );
    }
  }, [data.requestId, data.filterBucket]);

  const canHeadDecide =
    data.isOfficeHead && data.requestStatus === "pending_office_head";
  const headApprovalWarning = [
    data.vehicleValidityTone === "destructive"
      ? `Vehicle: ${data.vehicleValidityLabel}`
      : null,
    data.driverValidityTone === "destructive"
      ? `Driver: ${data.driverValidityLabel}`
      : null,
  ]
    .filter(Boolean)
    .join(" • ");
  const totalSteps = Math.max(2, data.timeline.length);
  const doneCount = data.timeline.filter((t) => t.tone === "done").length;
  const progressWidth = `${Math.min(
    100,
    Math.max(0, Math.round((Math.max(0, doneCount - 1) / (totalSteps - 1)) * 100))
  )}%`;

  const urgentMatch = (data.purpose || "").match(/\s*(?:—|--|-)?\s*\[Urgent:\s*([^\]]+)\]\s*$/i);
  const extractedUrgentReason = urgentMatch?.[1]?.trim() || "";
  const cleanPurpose = (data.purpose || "")
    .replace(/\s*(?:—|--|-)?\s*\[Urgent:\s*[^\]]+\]\s*$/i, "")
    .trim();

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
        <Link
          href={canHeadDecide ? "/ro/approvals" : "/ro/requests"}
          className="font-bold text-primary hover:underline"
        >
          {canHeadDecide ? "For My Approval" : "My Requests"}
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
              {data.isEmergency
                ? "Urgent / Emergency"
                : data.approvalMode === "digital"
                  ? "Digital Approval"
                  : "Paper Routing"}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                data.statusTone === "destructive"
                  ? "text-rose-600"
                  : data.statusTone === "amber"
                    ? "text-amber-600"
                    : data.statusTone === "emerald"
                      ? "text-emerald-600"
                      : "text-primary"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  data.statusTone === "destructive"
                    ? "bg-rose-600"
                    : data.statusTone === "amber"
                      ? "bg-amber-600"
                      : data.statusTone === "emerald"
                        ? "bg-emerald-600"
                        : "bg-primary"
                }`}
              />
              <span>{data.statusLabel}</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {data.officeName} &bull; {data.destination}
          </p>
        </div>

        <Link
          href={canHeadDecide ? "/ro/approvals" : "/ro/requests"}
          className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5 w-fit"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Queue</span>
        </Link>
      </div>

      {/* Deficiency / Return Banner */}
      {data.needsRevision && (
        <div className="p-4 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-800 text-xs flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-2.5">
            <Warning className="size-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Returned for Revision</p>
              <p className="mt-0.5">
                {data.deficiencyReason || "Revision needed"}
                {data.deficiencyRemarks ? ` — ${data.deficiencyRemarks}` : ""}
              </p>
            </div>
          </div>
          {data.canEdit && (
            <Link
              href={`/ro/requests/new?edit=${encodeURIComponent(data.requestNumber)}`}
              className="h-9 px-3.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <PencilSimple className="size-4" />
              <span>Edit &amp; Resubmit</span>
            </Link>
          )}
        </div>
      )}

      {/* Cancellation / Rejection Record */}
      {data.filterBucket === "cancelled" && data.cancellationReason && (
        <div className="p-4 rounded-xl border border-border bg-muted/40 text-xs flex items-start gap-2.5">
          <XCircle className="size-5 text-muted-foreground shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-foreground">Cancellation / Rejection Reason</p>
            <p className="mt-0.5 text-muted-foreground">{data.cancellationReason}</p>
          </div>
        </div>
      )}

      {/* Follow-Up Travel Order Upload for Urgent Dispatches */}
      {data.isEmergencyMissingFollowUpTo && (
        <FollowUpToCard
          tripRequestId={data.requestId}
          currentTravelOrderNo={data.travelOrderNo}
          urgentReason={extractedUrgentReason}
          onSuccess={() => router.refresh()}
        />
      )}

      {/* 2-Column Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* 5-Step Progress Stepper */}
          <section className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-2xs">
            <div className="relative grid grid-cols-5 gap-2 max-w-4xl mx-auto">
              <div className="absolute top-5 left-[10%] right-[10%] h-0.5 bg-border z-0 overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: progressWidth }}
                />
              </div>
              {data.timeline.map((step, idx) => (
                <div key={step.label} className="relative z-10 flex flex-col items-center gap-2">
                  <div className="rounded-full bg-card">
                    <div
                      className={`size-10 rounded-full font-bold text-xs flex items-center justify-center shadow-xs ${
                        step.tone === "done"
                          ? "bg-primary text-primary-foreground"
                          : step.tone === "active"
                            ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                            : step.tone === "error"
                              ? "bg-rose-600 text-white"
                              : "bg-card border-2 border-border text-muted-foreground"
                      }`}
                    >
                      {step.tone === "done" ? <Check className="size-4" /> : idx + 1}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] text-center leading-tight ${
                      step.tone === "done" || step.tone === "active"
                        ? "font-bold text-primary"
                        : step.tone === "error"
                          ? "font-bold text-rose-600"
                          : "font-medium text-muted-foreground"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Trip Ticket & Travel Order Details */}
          <section className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-foreground">
                  Trip Ticket &amp; Travel Order Details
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
                <p className="text-muted-foreground font-medium">Requesting Personnel</p>
                <p className="font-semibold text-foreground">{data.requesterName}</p>
              </div>
              <div className="space-y-1">
                <p className="text-muted-foreground font-medium">Travel Schedule</p>
                <p className="font-semibold font-mono text-foreground">
                  {data.returnDateIso && data.returnDateIso !== data.departureDateIso
                    ? `${data.departureDateLabel} (${data.departureTimeRaw}) → ${data.returnDateLabel} (${data.returnTimeRaw})`
                    : `${data.departureDateLabel} • ${data.departureTimeLabel}`}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-muted-foreground font-medium">Destination</p>
                <p className="font-semibold text-foreground">{data.destination}</p>
              </div>
              <div className="space-y-2">
                <p className="text-muted-foreground font-medium">Vehicle &amp; Assigned Driver</p>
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
                  Purpose &amp; Authorized Passengers ({data.passengerCount})
                </p>
                <p className="text-foreground leading-relaxed">{cleanPurpose || data.purpose}</p>
                <PassengerChips
                  raw={data.passengerNames}
                  fallbackName={data.requesterName}
                />
              </div>
            </div>
            {/* Official Approval & Sign-Off Chain */}
            <div className="px-4 sm:px-6 py-5 border-t border-border bg-muted/15 space-y-3 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Approval &amp; Sign-Off Chain
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg border border-border bg-card space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground font-medium">
                      1. Department Endorsement
                    </span>
                    <span
                      className={`size-2 rounded-full ${
                        data.officeHeadApprovedAtLabel
                          ? "bg-primary"
                          : "bg-amber-500"
                      }`}
                    />
                  </div>
                  <p className="font-semibold text-foreground truncate">
                    {data.officeHeadApproverName ||
                      (data.approvalMode === "paper"
                        ? "Paper Packet Routing"
                        : "Pending Office Head / OIC")}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {data.officeHeadApprovedAtLabel
                      ? `${data.officeHeadApproverRole || "Office Head"} • ${data.officeHeadApprovedAtLabel}`
                      : "Awaiting endorsement"}
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-border bg-card space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground font-medium">
                      2. Executive Sign-Off
                    </span>
                    <span
                      className={`size-2 rounded-full ${
                        data.executiveApprovedAtLabel || Boolean(data.tripTicketNumber)
                          ? "bg-primary"
                          : "bg-amber-500"
                      }`}
                    />
                  </div>
                  <p className="font-semibold text-foreground truncate">
                    {data.executiveApproverName ||
                      data.approvingAuthorityTitle ||
                      "Governor / Prov. Admin"}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {data.executiveApprovedAtLabel
                      ? `Signed • ${data.executiveApprovedAtLabel}`
                      : data.approvalMode === "paper" && data.tripTicketNumber
                        ? "Verified on physical TO/RIS"
                        : "Awaiting executive approval"}
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-border bg-card space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground font-medium">
                      3. PGSO Dispatch &amp; RIS
                    </span>
                    <span
                      className={`size-2 rounded-full ${
                        data.dispatchedAtLabel || Boolean(data.risNumber)
                          ? "bg-primary"
                          : "bg-muted-foreground/40"
                      }`}
                    />
                  </div>
                  <p className="font-semibold text-foreground truncate">
                    {data.ttpDispatchedByName || "Pending PGSO TTP Officer"}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {data.dispatchedAtLabel
                      ? `${data.risNumber || "RIS Issued"} • ${data.dispatchedAtLabel}`
                      : "Awaiting RIS numbering"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Fuel & Compliance Summary */}
          <section className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Fuel Estimate &amp; Pre-Check Summary
              </h2>
            </div>
            <div className="px-4 sm:px-6 pt-6 pb-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">Requested Fuel (RIS)</p>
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

        {/* Sticky Sidebar Actions */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 pt-8 pb-5 border-b border-border">
              <h2 className="text-base font-bold text-foreground">
                {canHeadDecide ? "Office Head Decision" : "Request Actions & Files"}
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                {canHeadDecide
                  ? "Sign off TT & RIS or return for revision"
                  : "Print slips, inspect attachments, or add another vehicle"}
              </p>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs">
              {/* Primary Decision / Workflow CTA */}
              {(canHeadDecide ||
                (data.needsLiquidation && Boolean(data.tripTicketNumber)) ||
                (data.needsRevision && data.canEdit)) && (
                <div className="space-y-2">
                  {canHeadDecide && (
                    <>
                      <Button
                        type="button"
                        onClick={() => setApproveOpen(true)}
                        className="w-full h-10 text-xs font-bold gap-1.5 cursor-pointer"
                      >
                        <CheckCircle className="size-4" />
                        <span>Approve &amp; Endorse to PGSO</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setReturnOpen(true)}
                        className="w-full h-9 text-xs font-semibold border-rose-500/30 text-rose-600 hover:bg-rose-50 hover:text-rose-700 gap-1.5 cursor-pointer"
                      >
                        <XCircle className="size-4" />
                        <span>Return to Staff</span>
                      </Button>
                    </>
                  )}

                  {data.needsLiquidation && data.tripTicketNumber && (
                    <Link
                      href={`/ro/liquidate/${encodeURIComponent(data.tripTicketNumber)}`}
                      className="w-full h-10 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <ClipboardText className="size-4" />
                      <span>Submit Post-Trip Liquidation</span>
                    </Link>
                  )}

                  {data.needsRevision && data.canEdit && (
                    <Link
                      href={`/ro/requests/new?edit=${encodeURIComponent(data.requestNumber)}`}
                      className="w-full h-10 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <PencilSimple className="size-4" />
                      <span>Edit &amp; Resubmit</span>
                    </Link>
                  )}
                </div>
              )}

              {/* Documents & Printable Preview */}
              <div
                className={`space-y-2 ${
                  canHeadDecide ||
                  (data.needsLiquidation && Boolean(data.tripTicketNumber)) ||
                  (data.needsRevision && data.canEdit)
                    ? "pt-3 border-t border-border"
                    : ""
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Documents &amp; Printables
                </p>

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
                  <div className="px-3 py-2 rounded-lg border border-dashed border-border text-[11px] text-muted-foreground">
                    No Travel Order scan uploaded on this request yet.
                  </div>
                )}

                {data.attachments
                  .filter((att) => att.url !== data.travelOrderFileUrl)
                  .map((att) => (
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

                {data.canPrint ? (
                  <Link
                    href={`/ro/print/${encodeURIComponent(data.tripTicketNumber || data.identifier)}`}
                    className="w-full h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Printer className="size-4 text-primary shrink-0" />
                      <span>Print Official Slips</span>
                    </span>
                    <CaretRight className="size-3.5 text-muted-foreground" />
                  </Link>
                ) : (
                  data.filterBucket !== "cancelled" && (
                    <Link
                      href={`/ro/print/${encodeURIComponent(data.identifier)}`}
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
                  )
                )}
              </div>

              {/* Secondary Management Actions */}
              {((!data.needsRevision && data.canEdit) ||
                (!data.isEmergency && Boolean(data.travelOrderNo)) ||
                data.canCancel) && (
                <div className="pt-3 border-t border-border space-y-2">
                  {((!data.needsRevision && data.canEdit) ||
                    (!data.isEmergency && Boolean(data.travelOrderNo))) && (
                    <div
                      className={`grid gap-2 ${
                        !data.needsRevision &&
                        data.canEdit &&
                        !data.isEmergency &&
                        data.travelOrderNo
                          ? "grid-cols-2"
                          : "grid-cols-1"
                      }`}
                    >
                      {!data.needsRevision && data.canEdit && (
                        <Link
                          href={`/ro/requests/new?edit=${encodeURIComponent(data.requestNumber)}`}
                          className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <PencilSimple className="size-3.5" />
                          <span>Edit Details</span>
                        </Link>
                      )}
                      {!data.isEmergency && data.travelOrderNo && (
                        <Link
                          href={`/ro/requests/new?to=${encodeURIComponent(data.travelOrderNo)}`}
                          className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Copy className="size-3.5 text-primary" />
                          <span>Same TO</span>
                        </Link>
                      )}
                    </div>
                  )}

                  {data.canCancel && (
                    <button
                      type="button"
                      onClick={() => setCancelOpen(true)}
                      className="w-full h-8 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer inline-flex items-center justify-center"
                    >
                      Cancel Request
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <ApprovalTimelineCard
            identifier={data.identifier}
            timeline={data.timeline}
            activityLogs={data.activityLogs}
          />
        </aside>
      </div>

      <RoHeadApproveModal
        item={data}
        userName={data.userName}
        userPosition={data.userPosition}
        officeShort={data.officeShort}
        signatureImageUrl={data.signatureImageUrl}
        complianceWarning={headApprovalWarning || null}
        open={approveOpen}
        onOpenChange={setApproveOpen}
      />

      <RoHeadReturnModal
        item={data}
        open={returnOpen}
        onOpenChange={setReturnOpen}
      />

      <RoCancelRequestModal
        request={data}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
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
