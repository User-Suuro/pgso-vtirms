"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowUUpLeft,
  Check,
  CheckCircle,
  Eye,
  FileText,
  Lock,
  Printer,
  ShieldCheck,
  Car,
  User,
  UploadSimple,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PassengerChips } from "@/components/shared/passenger-chips";
import { FollowUpToCard } from "@/components/trip-tickets/shared/follow-up-to-card";
import { TripActivityTimelineCard } from "@/components/trip-tickets/shared/trip-activity-timeline-card";
import { saveTripTicketDocumentAction } from "@/actions/trip-ticket.actions";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

interface LiquidationRightRailProps {
  record: TripTicketDetailRecord;
  portalMode: "ttp" | "ro";
  isSinglePass?: boolean;
  listHref: string;
  detailHref: string;
  printHref: string;
  totalDistance: number;
  actualConsumed: number;
  calculatedCredit: string;
  endingTankBalance?: number;
  isOverTank?: boolean;
  stopsCount: number;
  stopsTotalKm: number;
  areAllStopsComplete?: boolean;
  isOdometerValid: boolean;
  isFuelValid: boolean;
  hasFuelAmount?: boolean;
  requiresFuelReceipt?: boolean;
  hasFuelReceiptAttachment?: boolean;
  hasPhysicalTicketAttachment: boolean;
  isSignedCopyReceived: boolean;
  needsFollowUpTo: boolean;
  isRoSubmitted?: boolean;
  isLiquidationReturned?: boolean;
  isAmendingClosed?: boolean;
  canAmendClosed?: boolean;
  isSubmitting: boolean;
  onOpenDoc: (docKey: "to" | "tt" | "ris" | "odo_photo") => void;
  onNavigateOut?: (e: React.MouseEvent<HTMLAnchorElement>, targetHref: string) => void;
  onOpenReturnModal?: () => void;
  onOpenAmendModal?: () => void;
  onCancelAmend?: () => void;
  onTtScanUploaded?: (fileId: number) => void;
}

/**
 * Sticky Right 4-Column Sidebar for Post-Trip Liquidation Audit, matching TtpRequestReviewView.
 */
export function LiquidationRightRail({
  record,
  portalMode,
  isSinglePass = false,
  listHref,
  detailHref,
  printHref,
  totalDistance,
  actualConsumed,
  calculatedCredit,
  endingTankBalance,
  isOverTank = false,
  stopsCount,
  stopsTotalKm,
  areAllStopsComplete = true,
  isOdometerValid,
  isFuelValid,
  hasFuelAmount = true,
  requiresFuelReceipt = false,
  hasFuelReceiptAttachment = false,
  hasPhysicalTicketAttachment,
  isSignedCopyReceived,
  needsFollowUpTo,
  isRoSubmitted = false,
  isLiquidationReturned = false,
  isAmendingClosed = false,
  canAmendClosed = false,
  isSubmitting,
  onOpenDoc,
  onNavigateOut,
  onOpenReturnModal,
  onOpenAmendModal,
  onCancelAmend,
  onTtScanUploaded,
}: LiquidationRightRailProps) {
  const router = useRouter();
  const ttInputRef = useRef<HTMLInputElement | null>(null);
  const risInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState<"trip_ticket" | "ris" | null>(null);
  const officeShort = getOfficeShortcut(record.requestingOffice);
  const ticketKey = record.tripTicketNumber || record.businessIdentifier;
  const hasTtScan =
    hasPhysicalTicketAttachment ||
    Boolean(record.documents.tripTicketFileUrl || record.documents.physicalTicketFileUrl);
  const hasRisScan = Boolean(record.documents.risFileUrl);
  const hasFuelRis =
    Boolean(record.ris) &&
    (parseFloat(record.ris?.netIssuedLiters || record.ris?.allocatedLiters || "0") || 0) > 0;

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
    setUploadingDoc(stage);
    try {
      const formData = new FormData();
      formData.append("identifier", ticketKey);
      formData.append("stage", stage);
      formData.append("documentFile", file);
      const res = await saveTripTicketDocumentAction(formData);
      toast.dismiss(toastId);
      if (res.success) {
        if (stage === "trip_ticket" && res.fileId) {
          onTtScanUploaded?.(res.fileId);
        }
        toast.success(`${label} Scan Attached`, {
          description: `${file.name} is now linked to this trip.`,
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
        description: err instanceof Error ? err.message : `Failed to upload ${label} scan.`,
      });
    } finally {
      setUploadingDoc(null);
      if (stage === "trip_ticket" && ttInputRef.current) ttInputRef.current.value = "";
      if (stage === "ris" && risInputRef.current) risInputRef.current.value = "";
    }
  };

  const scrollAndHighlight = (containerId: string) => {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("ring-2", "ring-primary", "ring-offset-2", "transition-shadow");
    setTimeout(() => {
      el.classList.remove("ring-2", "ring-primary", "ring-offset-2");
    }, 1200);

    if (containerId === "tt-itinerary-section") {
      const addLegBtn = document.getElementById("tt-add-leg-btn") as HTMLButtonElement | null;
      if (addLegBtn) {
        const applyHoverLook = () => {
          addLegBtn.style.backgroundColor = "#f1f5f9";
          addLegBtn.style.borderColor = "#cbd5e1";
          addLegBtn.style.color = "#0f172a";
        };
        const clearHoverLook = () => {
          addLegBtn.style.backgroundColor = "";
          addLegBtn.style.borderColor = "";
          addLegBtn.style.color = "";
        };
        // Flash twice with the exact hover color right after the section highlight ends (1200ms)
        setTimeout(() => {
          applyHoverLook();
          setTimeout(() => {
            clearHoverLook();
            setTimeout(() => {
              applyHoverLook();
              setTimeout(() => {
                clearHoverLook();
              }, 350);
            }, 220);
          }, 350);
        }, 1250);
      }
    }
  };

  const handleToCrossCheckClick = () => {
    if (record.documents.travelOrderFileUrl && !needsFollowUpTo) {
      onOpenDoc("to");
      return;
    }
    if (needsFollowUpTo) {
      scrollAndHighlight("follow-up-to-card");
      return;
    }
    onOpenDoc("to");
  };

  const checklistItems = [
    ...(record.isEmergency
      ? [
          {
            id: "chk-follow-to",
            done: !needsFollowUpTo,
            title: "Follow-Up Travel Order",
            sub: needsFollowUpTo
              ? portalMode === "ro"
                ? "Due within 1 working day (PGSO needs this to close)"
                : "Record signed Follow-Up TO below before closing"
              : `${record.travelOrderNo} verified`,
            badge: needsFollowUpTo
              ? portalMode === "ro"
                ? "PENDING"
                : "REQUIRED"
              : "VERIFIED",
            targetId: "follow-up-to-card",
            focusId: "followup-to-issuance-date",
          },
        ]
      : []),
    {
      id: "chk-stops",
      done: stopsCount > 0 && areAllStopsComplete,
      title: "Itinerary Waypoint Legs",
      sub:
        stopsCount === 0
          ? "Add at least 1 waypoint leg in Digital TT"
          : !areAllStopsComplete
            ? "Fill in both From and To locations for every leg"
            : `${stopsCount} leg${stopsCount === 1 ? "" : "s"} • ${stopsTotalKm} km total`,
      badge:
        stopsCount === 0
          ? "REQUIRED"
          : !areAllStopsComplete
            ? "INCOMPLETE"
            : "LOGGED",
      targetId: "tt-itinerary-section",
      focusId: "tt-itinerary-first-input",
    },
    {
      id: "chk-odo",
      done: isOdometerValid,
      title: "Odometer & Distance Validated",
      sub: isOdometerValid
        ? `${totalDistance.toLocaleString()} km logged`
        : "Check odometer readings or enter broken odometer remarks in Digital TT",
      badge: isOdometerValid ? "READY" : "CHECK",
      targetId: "tt-odometer-section",
      focusId: "tt-ending-odometer-input",
    },
    ...(hasFuelRis
      ? [
          {
            id: "chk-fuel",
            done: isFuelValid && !isOverTank && (!requiresFuelReceipt || hasFuelReceiptAttachment),
            title: "Actual Fuel & Receipt Encoded",
            sub: isOverTank
              ? "Consumed liters exceed available fuel in tank — edit in Digital TT"
              : requiresFuelReceipt && !hasFuelAmount
                ? "Enter Fuel Amount Paid in Digital TT above (from receipt)"
                : requiresFuelReceipt && !hasFuelReceiptAttachment
                  ? "Attach Fuel Receipt Photo in Fuel and Receipt"
                  : !isFuelValid
                    ? "Enter Fuel Consumed, Station & OR # (or mark receipt lost)"
                    : `${actualConsumed.toFixed(1)} L used • ${(typeof endingTankBalance === "number" ? endingTankBalance : Math.max(0, Number(calculatedCredit))).toFixed(1)} L tank bal.`,
            badge: isOverTank
              ? "OVER TANK"
              : requiresFuelReceipt && !hasFuelAmount
                ? "AMOUNT REQ."
                : requiresFuelReceipt && !hasFuelReceiptAttachment
                  ? "RECEIPT REQ."
                  : isFuelValid
                    ? "READY"
                    : "REQUIRED",
            targetId: "fuel-receipt-section",
            focusId: undefined,
          },
        ]
      : []),
    {
      id: "chk-physical",
      done: portalMode === "ro" ? hasTtScan : !isSignedCopyReceived || hasTtScan,
      title: "Signed Physical Trip Ticket",
      sub:
        portalMode === "ro"
          ? hasTtScan
            ? "Scan attached — PGSO receives copy automatically"
            : "Attach photo/scan of signed TT above"
          : isSignedCopyReceived
            ? hasTtScan
              ? "Signed scan attached and verified"
              : "Attach signed TT scan above"
            : "Optional",
      badge:
        portalMode === "ro"
          ? hasTtScan
            ? "ATTACHED"
            : "REQUIRED"
          : isSignedCopyReceived
            ? hasTtScan
              ? "ATTACHED"
              : "REQUIRED"
            : "OPTIONAL",
      targetId: "cross-check-tt-scan",
      focusId: undefined,
    },
    ...(portalMode === "ro" && hasFuelRis
      ? [
          {
            id: "chk-ris-scan",
            done: hasRisScan,
            title: "Signed Physical RIS",
            sub: hasRisScan
              ? "RIS scan attached for PGSO verification"
              : "Attach photo/scan of signed RIS above",
            badge: hasRisScan ? "ATTACHED" : "REQUIRED",
            targetId: "cross-check-ris-scan",
            focusId: undefined,
          },
        ]
      : []),
  ];

  const completedChecklist = checklistItems.filter((item) => item.done).length;

  return (
    <aside className="lg:col-span-4 lg:sticky lg:top-6 space-y-5">
      {/* STICKY CARD 1: COA LIQUIDATION CHECKLIST & PRIMARY ACTIONS */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-border flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary shrink-0" />
              <span>
                {portalMode === "ro"
                  ? "Return & Initial Liquidation"
                  : isSinglePass
                    ? "Single-Pass Liquidation & Close"
                    : "COA Final Audit Action"}
              </span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {portalMode === "ro"
                ? hasFuelRis
                  ? "Record arrival, fuel consumed & driver rating"
                  : "Record arrival, odometer & driver rating"
                : isSinglePass
                  ? hasFuelRis
                    ? "Mark returned, reconcile fuel & close record"
                    : "Mark returned, verify odometer & close record"
                  : "Verify reconciliation requirements & close record"}
            </p>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border shrink-0 ${
              completedChecklist === checklistItems.length
                ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                : "bg-muted text-muted-foreground border-border"
            }`}
          >
            {completedChecklist}/{checklistItems.length}
          </span>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Physical Documents Cross-Check (TO, TT, RIS) */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Physical Documents Cross-Check
            </p>
            <div className={`grid gap-2 ${hasFuelRis ? "grid-cols-3" : "grid-cols-2"}`}>
              <button
                type="button"
                onClick={handleToCrossCheckClick}
                className="p-2 rounded-lg border border-border bg-muted/20 hover:bg-muted/40 text-left transition-colors cursor-pointer"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                  TO Scan
                </span>
                <span className="text-xs font-semibold text-primary inline-flex items-center gap-1 mt-0.5">
                  <Eye className="size-3.5 shrink-0" />
                  <span>
                    {record.documents.travelOrderFileUrl
                      ? "View"
                      : needsFollowUpTo
                        ? "Add"
                        : "None"}
                  </span>
                </span>
              </button>

              <div
                id="cross-check-tt-scan"
                className="p-2 rounded-lg border border-border bg-muted/20 text-left transition-shadow"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                  TT Scan
                </span>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenDoc("tt")}
                    className="text-xs font-semibold text-primary inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <Eye className="size-3.5 shrink-0" />
                    <span>{hasTtScan ? "View" : "None"}</span>
                  </button>
                  <input
                    ref={ttInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      void handleUploadScan("trip_ticket", file);
                    }}
                  />
                  {record.ticketStatus !== "liquidated_closed" && !isRoSubmitted && (
                    <button
                      type="button"
                      disabled={uploadingDoc === "trip_ticket"}
                      onClick={() => ttInputRef.current?.click()}
                      title={hasTtScan ? "Replace TT scan" : "Attach TT scan"}
                      className="text-[10px] font-semibold text-amber-700 hover:underline cursor-pointer inline-flex items-center gap-0.5"
                    >
                      <UploadSimple className="size-3" />
                      <span>
                        {uploadingDoc === "trip_ticket"
                          ? "..."
                          : hasTtScan
                            ? "Edit"
                            : "Add"}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {hasFuelRis && (
                <div
                  id="cross-check-ris-scan"
                  className="p-2 rounded-lg border border-border bg-muted/20 text-left transition-shadow"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    RIS Scan
                  </span>
                  <div className="flex items-center justify-between gap-1 mt-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenDoc("ris")}
                      className="text-xs font-semibold text-primary inline-flex items-center gap-1 cursor-pointer hover:underline"
                    >
                      <Eye className="size-3.5 shrink-0" />
                      <span>{hasRisScan ? "View" : "None"}</span>
                    </button>
                    <input
                      ref={risInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        void handleUploadScan("ris", file);
                      }}
                    />
                    {record.ticketStatus !== "liquidated_closed" && !isRoSubmitted && (
                      <button
                        type="button"
                        disabled={uploadingDoc === "ris"}
                        onClick={() => risInputRef.current?.click()}
                        title={hasRisScan ? "Replace RIS scan" : "Attach RIS scan"}
                        className="text-[10px] font-semibold text-amber-700 hover:underline cursor-pointer inline-flex items-center gap-0.5"
                      >
                        <UploadSimple className="size-3" />
                        <span>
                          {uploadingDoc === "ris" ? "..." : hasRisScan ? "Edit" : "Add"}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {record.driverFieldLog?.odometerPhotoUrl && (
              <button
                type="button"
                onClick={() => onOpenDoc("odo_photo")}
                className="w-full p-2.5 rounded-lg border border-border bg-muted/20 hover:bg-muted/40 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <span className="text-[11px] font-semibold text-foreground">
                  Driver Return Odometer Photo
                </span>
                <span className="text-xs font-semibold text-primary inline-flex items-center gap-1 shrink-0">
                  <Eye className="size-3.5" />
                  <span>View Photo</span>
                </span>
              </button>
            )}
          </div>

          {/* Live Checklist Rows (clickable to jump & highlight) */}
          <div className="space-y-2 text-xs">
            {checklistItems.map((chk) => (
              <button
                key={chk.id}
                type="button"
                onClick={() => scrollAndHighlight(chk.targetId)}
                className={`w-full text-left p-2.5 rounded-lg border flex items-start justify-between gap-2 cursor-pointer transition-colors hover:border-primary/50 ${
                  chk.done
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : "border-border bg-muted/20"
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span
                    className={`size-4 rounded flex items-center justify-center shrink-0 mt-0.5 ${
                      chk.done
                        ? "bg-emerald-600 text-white"
                        : "border border-muted-foreground/40 bg-background"
                    }`}
                  >
                    {chk.done && <Check className="size-3" />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-foreground truncate">{chk.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                      {chk.sub}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold shrink-0 ${
                    chk.done
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-muted-foreground"
                  }`}
                >
                  {chk.badge}
                </span>
              </button>
            ))}
          </div>

          {/* Primary & Utility Action Buttons */}
          <div className="pt-4 border-t border-border space-y-2.5">
            {record.ticketStatus === "liquidated_closed" && !isAmendingClosed ? (
              <div className="space-y-2">
                <div className="w-full h-10 px-3 rounded-lg bg-card border border-border text-foreground font-semibold text-xs flex items-center justify-center gap-2">
                  <CheckCircle className="size-4 shrink-0 text-emerald-600" weight="fill" />
                  <span>
                    {record.liquidation?.amendedAt
                      ? "Liquidation Updated & Closed"
                      : "Liquidation Closed & Saved"}
                  </span>
                </div>
                {canAmendClosed && onOpenAmendModal && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onOpenAmendModal}
                    className="w-full h-10 text-xs font-semibold gap-2 cursor-pointer"
                  >
                    <Lock className="size-4 text-muted-foreground" />
                    <span>Edit Liquidation (Admin Password)</span>
                  </Button>
                )}
              </div>
            ) : isAmendingClosed ? (
              <div className="space-y-2">
                <Button
                  type="submit"
                  disabled={isSubmitting || isOverTank}
                  className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <CheckCircle className="size-4" />
                  <span>
                    {isOverTank
                      ? "Consumed Exceeds Total in Tank"
                      : isSubmitting
                        ? "Saving Changes..."
                        : "Save Updated Liquidation"}
                  </span>
                </Button>
                {onCancelAmend && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={onCancelAmend}
                    className="w-full h-10 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </Button>
                )}
              </div>
            ) : isRoSubmitted ? (
              <div className="w-full h-10 px-3 rounded-lg bg-card border border-border text-foreground font-semibold text-xs flex items-center justify-center gap-2">
                <CheckCircle className="size-4 shrink-0 text-emerald-600" weight="fill" />
                <span>Submitted to PGSO — Pending COA Audit</span>
              </div>
            ) : portalMode === "ttp" && isLiquidationReturned ? (
              <div className="w-full h-10 px-3 rounded-lg bg-card border border-amber-500/30 text-foreground font-semibold text-xs flex items-center justify-center gap-2">
                <ArrowUUpLeft className="size-4 shrink-0 text-amber-600" />
                <span>Returned to RO — Awaiting Resubmission</span>
              </div>
            ) : (
              <>
                <Button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    (portalMode !== "ro" && needsFollowUpTo) ||
                    isOverTank ||
                    (requiresFuelReceipt && !hasFuelReceiptAttachment) ||
                    (portalMode === "ro" && (!hasTtScan || (hasFuelRis && !hasRisScan)))
                  }
                  className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <CheckCircle className="size-4" />
                  <span>
                    {portalMode !== "ro" && needsFollowUpTo
                      ? "Follow-Up Travel Order Required"
                      : isOverTank
                        ? "Consumed Exceeds Total in Tank"
                        : requiresFuelReceipt && !hasFuelReceiptAttachment
                          ? "Attach Fuel Receipt Required"
                          : portalMode === "ro" && !hasTtScan
                            ? "Attach Signed TT Scan Required"
                            : portalMode === "ro" && hasFuelRis && !hasRisScan
                              ? "Attach Signed RIS Scan Required"
                            : isSubmitting
                              ? portalMode === "ro"
                                ? "Submitting to PGSO..."
                                : isSinglePass
                                  ? "Closing Trip..."
                                  : "Finalizing Audit..."
                              : portalMode === "ro"
                                ? isLiquidationReturned
                                  ? "Resubmit Revised Liquidation to PGSO"
                                  : record.ticketStatus === "in_transit" ||
                                      record.ticketStatus === "scheduled"
                                    ? "Mark Returned & Submit to PGSO"
                                    : "Submit Liquidation & Rating to PGSO"
                                : isSinglePass
                                  ? record.ticketStatus === "in_transit" ||
                                    record.ticketStatus === "scheduled"
                                    ? "Mark Returned & Close Trip"
                                    : "Save Liquidation & Close Trip"
                                  : "Approve Liquidation & Close Audit"}
                  </span>
                </Button>

                {portalMode === "ttp" &&
                  !isSinglePass &&
                  Boolean(record.liquidation) &&
                  onOpenReturnModal && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={onOpenReturnModal}
                      className="w-full h-9 text-xs font-semibold text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive gap-2 cursor-pointer"
                    >
                      <ArrowUUpLeft className="size-4 shrink-0" />
                      <span>Return to RO for Revision</span>
                    </Button>
                  )}
              </>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Link
                href={printHref}
                className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Printer className="size-3.5 text-primary shrink-0" />
                <span>{hasFuelRis ? "Print TT & RIS" : "Print Trip Ticket"}</span>
              </Link>
              <Link
                href={detailHref}
                onClick={(e) => onNavigateOut?.(e, detailHref)}
                className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Eye className="size-3.5 text-muted-foreground shrink-0" />
                <span>{portalMode === "ro" ? "Request Details" : "Full Review"}</span>
              </Link>
            </div>

            <Link
              href={listHref}
              onClick={(e) => onNavigateOut?.(e, listHref)}
              className="block text-center text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
            >
              Cancel and Return to {portalMode === "ro" ? "My Requests" : "Trip Tickets Queue"}
            </Link>
          </div>
        </div>
      </section>

      {/* Follow-Up Travel Order Card (near Travel Details below checklist) */}
      {needsFollowUpTo && (
        <FollowUpToCard
          compact
          tripRequestId={record.tripRequestId || record.id}
          currentTravelOrderNo={record.travelOrderNo}
          onSuccess={() => router.refresh()}
        />
      )}

      {/* Combined Travel & Assigned Unit Details */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <FileText className="size-4 text-primary shrink-0" />
            <span>Travel &amp; Assigned Unit</span>
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground">
            {ticketKey}
          </span>
        </div>

        <dl className="space-y-2 text-xs">
          <div className="flex justify-between gap-2 py-1 border-b border-border/60">
            <dt className="text-muted-foreground">Office</dt>
            <dd className="font-semibold text-foreground text-right">{officeShort}</dd>
          </div>
          <div className="flex justify-between gap-2 py-1 border-b border-border/60">
            <dt className="text-muted-foreground">Schedule</dt>
            <dd className="font-semibold text-foreground text-right">
              {formatDate(record.departureDate)}
              {record.returnDate && record.returnDate !== record.departureDate
                ? ` – ${formatDate(record.returnDate)}`
                : ""}
            </dd>
          </div>
          <div className="py-1 border-b border-border/60 space-y-0.5">
            <dt className="text-muted-foreground">Destination</dt>
            <dd className="font-medium text-foreground">{record.destination}</dd>
          </div>
          <div className="py-1 border-b border-border/60 space-y-0.5">
            <dt className="text-muted-foreground">Purpose</dt>
            <dd className="font-medium text-foreground leading-relaxed">
              {record.purpose}
            </dd>
          </div>
          <div className="pt-1 space-y-1.5">
            <dt className="text-muted-foreground font-medium">
              Passenger Manifest ({record.passengerCount})
            </dt>
            <dd>
              <PassengerChips
                raw={record.passengerNames}
                fallbackName={record.requesterName}
                passengerSignoffs={record.driverFieldLog?.passengerSignoffs ?? []}
                signedPassengerNames={(record.driverFieldLog?.passengerSignoffs ?? [])
                  .filter((s) => Boolean(s.signatureDataUrl || s.signedAt))
                  .map((s) => s.name)}
              />
            </dd>
          </div>
        </dl>

        {/* Vehicle Summary */}
        <div className="p-3 rounded-lg bg-muted/30 border border-border flex items-start gap-2.5">
          <div className="size-8 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
            <Car className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            {record.vehicle ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold font-mono text-foreground truncate">
                    {record.vehicle.plateNo}
                  </p>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    {record.vehicle.fuelType}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {record.vehicle.brand} {record.vehicle.model}
                </p>
                <p className="text-[11px] font-mono text-muted-foreground mt-1">
                  Odo: {record.vehicle.odometerKm.toLocaleString()} km &bull; Tank:{" "}
                  {record.vehicle.fuelBalanceLiters} L
                </p>
              </>
            ) : record.borrowedDetails ? (
              <>
                <p className="text-xs font-bold font-mono text-foreground truncate">
                  {record.borrowedDetails.plateNo || "Borrowed Unit"}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {record.borrowedDetails.model || "External Agency Vehicle"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                  {record.borrowedDetails.lendingOffice}
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">No vehicle assigned</p>
            )}
          </div>
        </div>

        {/* Driver Summary */}
        <div className="p-3 rounded-lg bg-muted/30 border border-border flex items-start gap-2.5">
          <div className="size-8 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
            <User className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            {record.driver ? (
              <>
                <p className="text-xs font-bold text-foreground truncate">
                  {record.driver.fullName}
                </p>
                <p className="text-[11px] font-mono text-muted-foreground truncate">
                  License: {record.driver.licenseNo || "Verified"}
                </p>
                {record.driver.contactNumber && (
                  <p className="text-[11px] font-mono text-muted-foreground">
                    {record.driver.contactNumber}
                  </p>
                )}
                {record.relayDriver && (
                  <p className="text-[11px] font-medium text-primary mt-0.5 truncate">
                    Relay: {record.relayDriver.fullName}
                  </p>
                )}
              </>
            ) : record.borrowedDetails?.driverName ? (
              <>
                <p className="text-xs font-bold text-foreground truncate">
                  {record.borrowedDetails.driverName}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Designated / External Driver
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">No driver assigned</p>
            )}
          </div>
        </div>

        <dl className="space-y-1.5 text-xs pt-1">
          <div className="flex justify-between py-1 border-b border-border/60">
            <dt className="text-muted-foreground">Request Ref</dt>
            <dd className="font-mono font-semibold text-foreground">{record.requestNumber}</dd>
          </div>
          <div className="flex justify-between py-1 border-b border-border/60">
            <dt className="text-muted-foreground">Office</dt>
            <dd className="font-semibold text-foreground">{officeShort}</dd>
          </div>
          <div className="flex justify-between py-1">
            <dt className="text-muted-foreground">Date Encoded</dt>
            <dd className="text-foreground">
              {record.createdAt ? formatDate(record.createdAt) : "N/A"}
            </dd>
          </div>
        </dl>
      </section>

      {/* STICKY CARD 3: TRIP ACTIVITY TIMELINE */}
      <TripActivityTimelineCard
        ticketKey={ticketKey}
        activityLogs={record.activityLogs}
        createdAt={record.createdAt}
        requesterName={record.requesterName}
        officeShort={officeShort}
        ris={record.ris}
        isClosed={record.ticketStatus === "liquidated_closed"}
        liquidation={record.liquidation}
      />
    </aside>
  );
}
