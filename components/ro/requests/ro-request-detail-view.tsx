"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarPlus,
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
  SteeringWheel,
  UploadSimple,
  Warning,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { PassengerChips } from "@/components/shared/passenger-chips";
import { InteractiveTripTicketSheet } from "@/components/trip-tickets/shared/interactive-trip-ticket-sheet";
import { InteractiveRisSheet } from "@/components/trip-tickets/shared/interactive-ris-sheet";
import {
  RoHeadApproveModal,
  RoHeadReturnModal,
} from "@/components/ro/head/ro-head-decision-modals";
import { RoCancelRequestModal } from "@/components/ro/requests/ro-cancel-request-modal";
import { FollowUpToCard } from "@/components/trip-tickets/shared/follow-up-to-card";
import { AdditionalToModal } from "@/components/trip-tickets/shared/additional-to-modal";
import { AdditionalToBanner } from "@/components/trip-tickets/shared/additional-to-banner";
import { TripActivityTimelineCard } from "@/components/trip-tickets/shared/trip-activity-timeline-card";
import { saveTripTicketDocumentAction } from "@/actions/trip-ticket.actions";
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
  const [additionalToOpen, setAdditionalToOpen] = useState(false);
  const [formPreviewTab, setFormPreviewTab] = useState<"tt" | "ris" | null>(null);
  const [uploadingStage, setUploadingStage] = useState<"trip_ticket" | "ris" | null>(null);
  const ttScanInputRef = useRef<HTMLInputElement | null>(null);
  const risScanInputRef = useRef<HTMLInputElement | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string;
    subtitle?: string;
  } | null>(null);

  const canModifyScans =
    data.filterBucket !== "cancelled" && data.filterBucket !== "liquidated";

  const handleUploadScan = async (
    stage: "trip_ticket" | "ris",
    file: File | null
  ) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.error("File Too Large", {
        description: "Please upload an image or PDF scan smaller than 15 MB.",
      });
      return;
    }

    const label = stage === "trip_ticket" ? "Signed Trip Ticket" : "Signed RIS";
    const toastId = toast.loading(`Uploading ${label} scan...`, {
      description: file.name,
    });
    setUploadingStage(stage);

    try {
      const formData = new FormData();
      formData.append(
        "identifier",
        data.tripTicketNumber || data.requestNumber || data.identifier
      );
      formData.append("stage", stage);
      formData.append("documentFile", file);

      const res = await saveTripTicketDocumentAction(formData);
      toast.dismiss(toastId);

      if (res.success) {
        toast.success(`${label} Scan Attached`, {
          description: `${file.name} is now linked to this record.`,
        });
        router.refresh();
      } else {
        toast.error("Upload Failed", {
          description: res.error || `Could not attach ${label} scan.`,
        });
      }
    } catch (err: unknown) {
      toast.dismiss(toastId);
      toast.error("Upload Error", {
        description: err instanceof Error ? err.message : "Failed to upload scan.",
      });
    } finally {
      setUploadingStage(null);
      if (stage === "trip_ticket" && ttScanInputRef.current) {
        ttScanInputRef.current.value = "";
      }
      if (stage === "ris" && risScanInputRef.current) {
        risScanInputRef.current.value = "";
      }
    }
  };

  useEffect(() => {
    if (data.requestId) {
      markQueueIdsViewed([`ro-head-${data.requestId}`], "ro_head");
      markQueueIdsViewed(
        [`ro-${data.requestId}-${data.requestStatus}-${data.ticketStatus || "none"}`],
        "ro_requests"
      );
    }
  }, [data.requestId, data.requestStatus, data.ticketStatus]);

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
      {/* Top Breadcrumb & Status Bar (aligned with TTP Request Review) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-border/70">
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

        <div className="flex items-center gap-3">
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
              className={`size-2 rounded-full ${
                data.statusTone === "destructive"
                  ? "bg-rose-600"
                  : data.statusTone === "amber"
                    ? "bg-amber-500"
                    : data.statusTone === "emerald"
                      ? "bg-emerald-600"
                      : "bg-primary"
              }`}
            />
            <span>{data.statusLabel}</span>
          </span>

          <Link
            href={canHeadDecide ? "/ro/approvals" : "/ro/requests"}
            className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="size-4" />
            <span>Back to Queue</span>
          </Link>
        </div>
      </div>

      {/* Request Title Header */}
      <div className="pt-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Request Review:{" "}
            <span className="font-mono text-primary">{data.identifier}</span>
          </h1>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
            {data.isEmergency
              ? "Urgent / Emergency"
              : data.approvalMode === "digital"
                ? "Digital Approval"
                : "Paper Routing"}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          {data.officeName} &bull; {data.destination}
        </p>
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

      {/* Additional Travel Order Banner (Rescheduled Post-RIS) */}
      {data.additionalTravelOrder && (
        <AdditionalToBanner
          additionalTravelOrder={data.additionalTravelOrder}
          canEdit={
            Boolean(data.tripTicketId) &&
            (data.ticketStatus === "scheduled" ||
              data.ticketStatus === "in_transit")
          }
          onViewFile={() => {
            if (!data.additionalTravelOrder?.fileUrl) return;
            setPreviewDoc({
              title: "Additional Travel Order (2nd TO)",
              url: data.additionalTravelOrder.fileUrl,
              subtitle: `${data.additionalTravelOrder.travelOrderNo} • ${data.identifier}`,
            });
          }}
          onEdit={() => setAdditionalToOpen(true)}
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

          {/* Grouped Convoy Units Switcher */}
          {data.convoyUnits && data.convoyUnits.length > 1 && (
            <section className="rounded-xl border border-blue-200 dark:border-primary/30 bg-blue-50/40 dark:bg-primary/5 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary text-primary-foreground shrink-0">
                    Convoy Units
                  </span>
                  <p className="text-xs font-semibold text-foreground">
                    {data.convoyUnits.length} vehicles under this trip &mdash; switch tabs to view each unit.
                  </p>
                </div>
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
                                : unit.statusTone === "amber"
                                  ? "bg-amber-500/15 text-amber-800"
                                  : "bg-blue-50 text-primary"
                          }`}
                        >
                          {unit.statusLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {unit.vehicleLabel} &mdash; {unit.driverLabel}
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

          {/* SECTION 1: TRAVEL ORDER (TO) DETAILS */}
          <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 font-bold text-xs">
                  TO
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    1. Travel Order (TO) Details
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Submitted on {data.createdAtLabel} under {data.requestNumber}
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
                      subtitle: `${data.travelOrderNo} • ${data.identifier}`,
                    })
                  }
                  className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
                >
                  <Eye className="size-4 text-muted-foreground" />
                  <span>View Uploaded TO</span>
                </Button>
              )}
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Requesting Office
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-foreground">
                    {data.officeShort}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground">
                    {data.isEmergency
                      ? "Emergency Trip (Scan to follow)"
                      : data.travelOrderFileUrl
                        ? "Requestor attached Scanned TO"
                        : data.travelOrderNo}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Travel Schedule
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {data.departureDateLabel}
                    {data.returnDateIso && data.returnDateIso !== data.departureDateIso
                      ? ` – ${data.returnDateLabel}`
                      : ""}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground">
                    {data.departureTimeLabel}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Requestor &amp; Passengers
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {data.requesterName}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground">
                    {data.passengerCount}{" "}
                    {data.passengerCount === 1 ? "Passenger" : "Passengers"}
                  </dd>
                </div>
              </dl>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 pt-4 border-t border-border/60">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Destination
                  </dt>
                  <dd className="mt-1 text-xs sm:text-sm font-medium text-foreground">
                    {data.destination}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Purpose
                  </dt>
                  <dd className="mt-1 text-xs sm:text-sm font-medium text-foreground leading-relaxed">
                    {cleanPurpose || data.purpose}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* SECTION 2: TRIP TICKET DETAILS */}
          <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shrink-0">
                  TT
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-foreground">
                      2. Trip Ticket Details
                    </h2>
                    <Badge variant="outline" className="text-[10px] font-semibold">
                      {data.approvalMode === "paper" ? "Paper" : "Digital"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Vehicle, Driver &amp; Passenger Details
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormPreviewTab("tt")}
                  className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <FileText className="size-4 text-primary" />
                  <span>Preview</span>
                </Button>
                {data.signedTtFileUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPreviewDoc({
                        title: "Signed Physical Trip Ticket",
                        url: data.signedTtFileUrl as string,
                        subtitle: data.identifier,
                      })
                    }
                    className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Eye className="size-4 text-muted-foreground" />
                    <span>View Uploaded TT</span>
                  </Button>
                )}
                {canModifyScans && (
                  <>
                    <input
                      ref={ttScanInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        void handleUploadScan("trip_ticket", file);
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingStage === "trip_ticket"}
                      onClick={() => ttScanInputRef.current?.click()}
                      className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer border-dashed"
                    >
                      <UploadSimple className="size-4 text-primary" />
                      <span>
                        {uploadingStage === "trip_ticket"
                          ? "Uploading..."
                          : data.signedTtFileUrl
                            ? "Replace Scan"
                            : "Attach Scan"}
                      </span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="p-4 rounded-xl bg-muted/40 border border-border">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-10 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                      <SteeringWheel className="size-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <strong className="text-sm font-bold text-foreground truncate">
                          {data.vehiclePlateNo
                            ? `${data.vehiclePlateNo}${data.vehicleBrandModel ? ` — ${data.vehicleBrandModel}` : ""}`
                            : data.vehicleLabel}
                        </strong>
                        {data.vehiclePlateNo && (
                          <>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                data.vehicleIsInsured
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                                  : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                              }`}
                            >
                              {data.vehicleIsInsured ? "Insured" : "Insurance Hold"}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                data.vehicleIsRegistered
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                                  : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                              }`}
                            >
                              {data.vehicleIsRegistered ? "Registered" : "LTO Expired"}
                            </span>
                            {data.vehicleOfficeCode && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border border-border bg-card text-foreground">
                                {data.vehicleOfficeCode}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                        <span>{data.driverLabel}</span>
                        {data.driverLicenseNo && (
                          <span className="font-mono text-[11px]">
                            • {data.driverLicenseNo}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            data.driverValidityTone === "emerald"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                              : data.driverValidityTone === "destructive"
                                ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                                : "bg-muted text-muted-foreground border-border"
                          }`}
                        >
                          {data.driverValidityTone === "emerald"
                            ? "Valid"
                            : data.driverValidityLabel}
                        </span>
                        {data.driverOfficeCode && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border border-border bg-card text-foreground">
                            {data.driverOfficeCode}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {(data.vehicleOdometerKm !== null ||
                    data.vehicleTankBalanceLiters !== null) && (
                    <div className="flex flex-col items-end gap-0.5 text-xs text-muted-foreground font-mono shrink-0 text-right">
                      {data.vehicleOdometerKm !== null && (
                        <span>
                          {data.vehicleOdometerKm.toLocaleString("en-US")} km
                        </span>
                      )}
                      {data.vehicleTankBalanceLiters !== null && (
                        <span>{data.vehicleTankBalanceLiters} L</span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Passengers
                </p>
                <div className="mt-1.5">
                  <PassengerChips
                    raw={data.passengerNames}
                    fallbackName={data.requesterName}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3: RIS & NUMBERING (Only shown when fuel > 0.0 L or RIS exists) */}
          {(data.fuelLiters > 0 || Boolean(data.risNumber)) && (
          <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-amber-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  RIS
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    3. RIS &amp; Numbering
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Fuel quantity &amp; sequential RIS voucher status
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormPreviewTab("ris")}
                  className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <FileText className="size-4 text-amber-600" />
                  <span>Preview</span>
                </Button>
                {data.signedRisFileUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPreviewDoc({
                        title: "Signed Physical RIS Copy",
                        url: data.signedRisFileUrl as string,
                        subtitle: data.risNumber || data.identifier,
                      })
                    }
                    className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Eye className="size-4 text-muted-foreground" />
                    <span>View Uploaded RIS</span>
                  </Button>
                )}
                {canModifyScans && (
                  <>
                    <input
                      ref={risScanInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        void handleUploadScan("ris", file);
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingStage === "ris"}
                      onClick={() => risScanInputRef.current?.click()}
                      className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer border-dashed"
                    >
                      <UploadSimple className="size-4 text-amber-600" />
                      <span>
                        {uploadingStage === "ris"
                          ? "Uploading..."
                          : data.signedRisFileUrl
                            ? "Replace Scan"
                            : "Attach Scan"}
                      </span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {data.risNumber ? (
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Issued Sequential RIS Voucher
                    </span>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold border-emerald-500/40 text-emerald-700 bg-background"
                    >
                      Stamped
                    </Badge>
                  </div>
                  <div className="text-lg font-bold font-mono text-foreground">
                    {data.risNumber}
                    {data.risSequenceNo ? ` (#${data.risSequenceNo})` : ""}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Issued via{" "}
                    {/motorpool.*depot/i.test(data.risDepotSource || "")
                      ? "Partner Gas Station"
                      : data.risDepotSource || "Partner Gas Station"}
                    {data.risIssuedAtLabel ? ` on ${data.risIssuedAtLabel}` : ""}
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 dark:bg-amber-950/20 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Pending PGSO Sequential RIS #
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                      Unnumbered
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Waiting for PGSO Trip Ticket Officer to verify and issue the sequential RIS number.
                  </p>
                </div>
              )}

              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Fuel Quantity
                  </dt>
                  <dd className="mt-1 text-sm font-bold font-mono text-foreground">
                    {data.fuelLiters.toFixed(1)} Liters
                  </dd>
                  <dd className="text-xs text-muted-foreground">
                    {data.fuelType === "gasoline" ? "Gasoline" : "Diesel"}
                    {data.risNetIssuedNote ? ` • ${data.risNetIssuedNote}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Charge To
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-foreground">
                    {data.chargeTo || data.officeShort}
                  </dd>
                  <dd className="text-xs text-muted-foreground">
                    Price filled at Gas Station
                  </dd>
                </div>
              </dl>
            </div>
          </section>
          )}
        </div>

        {/* Sticky Sidebar Actions */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border">
              <h2 className="text-base font-bold text-foreground">
                {canHeadDecide ? "Office Head Decision" : "Request Actions & Files"}
              </h2>
            </div>

            <div className="p-4 sm:p-6 space-y-4 text-xs">
              {/* Primary Decision / Workflow CTA */}
              {(canHeadDecide ||
                (Boolean(data.tripTicketNumber) && data.filterBucket !== "cancelled") ||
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

                  {data.tripTicketNumber && data.filterBucket !== "cancelled" && (
                    <Link
                      href={`/ro/liquidate/${encodeURIComponent(data.tripTicketNumber)}`}
                      className="w-full h-10 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <ClipboardText className="size-4" />
                      <span>
                        {data.filterBucket === "liquidated"
                          ? "Open Post-Trip Liquidation Audit"
                          : "Open Post-Trip Liquidation"}
                      </span>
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
                  (Boolean(data.tripTicketNumber) && data.filterBucket !== "cancelled") ||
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

                {data.additionalTravelOrder?.fileUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewDoc({
                        title: "Additional Travel Order (2nd TO)",
                        url: data.additionalTravelOrder?.fileUrl as string,
                        subtitle: `${data.additionalTravelOrder?.travelOrderNo} • ${data.identifier}`,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-primary/25 bg-primary/5 hover:bg-primary/10 text-primary font-semibold text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Eye className="size-4 shrink-0" />
                      <span>View 2nd Travel Order</span>
                    </span>
                    <span className="font-mono text-[11px] shrink-0">
                      {data.additionalTravelOrder.travelOrderNo}
                    </span>
                  </button>
                )}

                {Boolean(data.tripTicketId) &&
                  (data.ticketStatus === "scheduled" ||
                    data.ticketStatus === "in_transit") && (
                    <button
                      type="button"
                      onClick={() => setAdditionalToOpen(true)}
                      className="w-full h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <CalendarPlus className="size-4 text-primary shrink-0" />
                        <span>
                          {data.additionalTravelOrder
                            ? "Update Additional TO"
                            : "Add Additional TO (Reschedule)"}
                        </span>
                      </span>
                    </button>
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

          {/* Trip Activity Timeline (shared across RO & TTP/Admin) */}
          <TripActivityTimelineCard
            ticketKey={data.tripTicketNumber || data.identifier}
            activityLogs={data.activityLogs}
            createdAtLabel={data.createdAtLabel}
            requesterName={data.requesterName}
            officeShort={data.officeShort}
            isClosed={data.filterBucket === "liquidated"}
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

      <AdditionalToModal
        open={additionalToOpen}
        onOpenChange={setAdditionalToOpen}
        tripRequestId={data.requestId}
        currentDepartureDate={data.departureDateIso}
        currentReturnDate={data.returnDateIso || data.departureDateIso}
        currentDepartureTime={data.departureTimeRaw}
        currentReturnTime={data.returnTimeRaw}
        existingAdditionalTo={data.additionalTravelOrder}
        onSuccess={() => router.refresh()}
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

      {/* Official Document Format Preview Modal (matches TTP/Admin) */}
      <Dialog
        open={Boolean(formPreviewTab)}
        onOpenChange={(open) => {
          if (!open) setFormPreviewTab(null);
        }}
      >
        <DialogContent className="sm:max-w-5xl max-h-[92vh] flex flex-col gap-4 p-0 overflow-hidden bg-card">
          <DialogHeader className="px-5 pt-5 pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pr-12">
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                Official Document Format Preview
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {Boolean(data.risNumber) || data.fuelLiters > 0
                  ? "Standard PGSO Trip Ticket & COA Appendix 63 Fuel RIS layout for "
                  : "Standard PGSO Driver's Trip Ticket layout for "}
                <span className="font-mono font-semibold text-foreground">
                  {data.tripTicketNumber || data.identifier}
                </span>
              </DialogDescription>
            </div>
            {(Boolean(data.risNumber) || data.fuelLiters > 0) && (
              <div className="inline-flex items-center rounded-lg border border-border bg-muted p-1 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setFormPreviewTab("tt")}
                  className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    formPreviewTab === "tt"
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Driver&apos;s Trip Ticket
                </button>
                <button
                  type="button"
                  onClick={() => setFormPreviewTab("ris")}
                  className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    formPreviewTab === "ris"
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Fuel RIS Voucher
                </button>
              </div>
            )}
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 bg-muted/25">
            <div className="max-w-[880px] mx-auto">
              {formPreviewTab === "tt" && (() => {
                const hasFuelRis = Boolean(data.risNumber) || data.fuelLiters > 0;
                const priorBal = parseFloat(data.vehicleTankBalanceLiters || "0") || 0;
                const issuedL = hasFuelRis ? data.fuelLiters : 0;
                const totalTank = priorBal + issuedL;
                const consumedL = parseFloat(
                  data.liquidationPreview?.actualFuelConsumedLiters || "0"
                ) || 0;
                const endBal = Math.max(0, totalTank - consumedL);
                const distKm = data.liquidationPreview?.totalDistanceKm ?? 0;
                const cleanRemarks = (data.liquidationPreview?.remarks || "")
                  .replace(/^\[(ODOMETER DISCREPANCY REASON|RO OPTIONAL DUPLICATE HARDCOPY|PGSO AUDIT REASON):[^\]]*\]\s*/gm, "")
                  .trim();
                return (
                  <InteractiveTripTicketSheet
                    readOnly
                    fuelEditable={hasFuelRis}
                    officeName={data.officeName}
                    officeShort={data.officeShort}
                    tripTicketNo={data.tripTicketNumber || undefined}
                    issuanceDateLabel={data.dispatchedAtLabel || data.createdAtLabel}
                    plateNo={data.vehiclePlateNo || "TBD"}
                    vehicleModel={data.vehicleBrandModel || ""}
                    driverName={data.driverLabel || "Assigned Driver"}
                    fuelType={data.fuelType === "gasoline" ? "Gasoline" : "Diesel"}
                    fuelLiters={hasFuelRis && data.fuelLiters > 0 ? String(data.fuelLiters) : ""}
                    fuelAmount={hasFuelRis && data.liquidationPreview?.fuelCost ? `₱ ${data.liquidationPreview.fuelCost}` : ""}
                    destination={data.destination}
                    purpose={cleanPurpose || data.purpose}
                    chargeTo={data.chargeTo || data.officeShort}
                    requestorName={data.requesterName || ""}
                    passengers={(data.passengerNames || "")
                      .split(/[;\n,]+/)
                      .map((p) => p.trim())
                      .filter(
                        (p) =>
                          Boolean(p) &&
                          p.toLowerCase() !==
                            (data.requesterName || "").trim().toLowerCase()
                      )
                      .map((name) => ({ name }))}
                    itineraryStops={
                      data.liquidationPreview ||
                      data.requestStatus === "completed" ||
                      data.requestStatus === "liquidated"
                        ? data.itineraryStops || []
                        : []
                    }
                    startOdometer={
                      data.liquidationPreview
                        ? String(data.liquidationPreview.startingOdometer)
                        : data.vehicleOdometerKm !== null
                          ? String(data.vehicleOdometerKm)
                          : ""
                    }
                    endOdometer={
                      data.liquidationPreview
                        ? String(data.liquidationPreview.endingOdometer)
                        : ""
                    }
                    tankPriorBalance={priorBal > 0 ? `${priorBal.toFixed(1)} L` : ""}
                    tankIssuedOnStock={issuedL > 0 ? `${issuedL.toFixed(1)} L` : ""}
                    tankTotalFuel={totalTank > 0 ? `${totalTank.toFixed(1)} L` : ""}
                    actualFuelConsumed={
                      data.liquidationPreview
                        ? hasFuelRis
                          ? `${distKm} km / ${consumedL.toFixed(1)} L`
                          : `${distKm} km`
                        : ""
                    }
                    totalDistanceKm={distKm}
                    tankEndingBalance={
                      data.liquidationPreview && totalTank > 0
                        ? `${endBal.toFixed(1)} L`
                        : ""
                    }
                    remarks={cleanRemarks}
                    headSignatory={data.officeHeadApproverName || ""}
                    headSignatureUrl={
                      data.approvalMode === "digital"
                        ? data.officeHeadSignatureUrl
                        : null
                    }
                    isHeadDigitallySigned={Boolean(
                      data.officeHeadApprovedAtLabel && data.approvalMode === "digital"
                    )}
                    headSignedAtLabel={
                      data.approvalMode === "digital"
                        ? data.officeHeadApprovedAtLabel
                        : null
                    }
                    watermarkText={data.tripTicketNumber ? "" : "PREVIEW"}
                  />
                );
              })()}
              {formPreviewTab === "ris" && (Boolean(data.risNumber) || data.fuelLiters > 0) && (
                <InteractiveRisSheet
                  readOnly
                  officeName={data.officeName}
                  officeCode={data.officeShort}
                  dateLabel={data.risIssuedAtLabel || data.departureDateLabel}
                  destination={data.destination}
                  purpose={cleanPurpose || data.purpose}
                  chargeTo={data.chargeTo || data.officeShort}
                  watermarkText={data.risNumber ? "" : "PREVIEW"}
                  requestedByName={data.officeHeadApproverName || null}
                  requestedBySignatureUrl={
                    data.approvalMode === "digital"
                      ? data.officeHeadSignatureUrl
                      : null
                  }
                  isRequestedByDigitallySigned={Boolean(
                    data.approvalMode === "digital" && data.officeHeadApprovedAtLabel
                  )}
                  requestedBySignedAtLabel={
                    data.approvalMode === "digital"
                      ? data.officeHeadApprovedAtLabel
                      : null
                  }
                  executiveSignatureUrl={
                    data.approvalMode === "digital"
                      ? data.executiveSignatureUrl
                      : null
                  }
                  executiveApprovedByName={
                    data.approvalMode === "digital" && data.executiveApprovedAtLabel
                      ? data.executiveApproverName || data.approvingAuthorityTitle
                      : null
                  }
                  executiveApprovedAtLabel={
                    data.approvalMode === "digital"
                      ? data.executiveApprovedAtLabel
                      : null
                  }
                  isIssuedByDigitallySigned={Boolean(
                    data.approvalMode === "digital" && data.risNumber
                  )}
                  issuedBySignedAtLabel={
                    data.approvalMode === "digital" && data.risNumber
                      ? data.risIssuedAtLabel
                      : null
                  }
                  units={[
                    {
                      id: `ro-preview-ris-${data.requestId}`,
                      risNoLabel: data.risNumber || "PENDING",
                      plateNo: data.vehiclePlateNo || "TBD",
                      vehicleModel: data.vehicleBrandModel || "",
                      driverName: data.driverLabel || "Assigned Driver",
                      fuelType: data.fuelType === "gasoline" ? "Gasoline" : "Diesel",
                      fuelLiters:
                        data.fuelLiters > 0 ? data.fuelLiters.toFixed(1) : "0.0",
                    },
                  ]}
                />
              )}
            </div>
          </div>

          <DialogFooter className="px-5 py-3 border-t border-border bg-card flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormPreviewTab(null)}
              className="h-9 text-xs font-semibold cursor-pointer"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
