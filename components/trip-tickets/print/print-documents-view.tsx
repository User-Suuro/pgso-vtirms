"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Copy,
  Eye,
  GasPump,
  Lock,
  Printer,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate, formatTime } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { InteractiveTripTicketSheet } from "@/components/trip-tickets/shared/interactive-trip-ticket-sheet";
import { InteractiveRisSheet } from "@/components/trip-tickets/shared/interactive-ris-sheet";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

export interface PrintableTicketOption {
  tripTicketNumber: string;
  plateNo: string;
  requestingOffice: string;
  destination: string;
  status: string;
}

interface PrintDocumentsViewProps {
  record: TripTicketDetailRecord | null;
  convoySlides?: TripTicketDetailRecord[];
  availableTickets: PrintableTicketOption[];
  fuelPriceDiesel: string;
  fuelPriceGasoline: string;
  issuerName: string;
  portalMode?: "ttp" | "ro" | "go";
}

type CopyType = "ro_original" | "driver_copy" | "pgso_archive";

const COPY_LABELS: Record<CopyType, string> = {
  ro_original: "RO Original Copy",
  driver_copy: "Driver Duplicate Copy",
  pgso_archive: "PGSO File Copy",
};

function getSlidePlate(item: TripTicketDetailRecord): string {
  return item.vehicle?.plateNo || item.borrowedDetails?.plateNo || "PGSO Pool";
}

function getPreviewLockReason(record: TripTicketDetailRecord): string {
  if (record.requestStatus === "deficiency_flagged") {
    return "Returned for revision. Edit and resubmit before official documents can be printed.";
  }
  if (record.requestStatus === "pending_office_head") {
    return "Awaiting Office Head digital sign-off on Trip Ticket & RIS before endorsement to GO / PGSO.";
  }
  if (record.requestStatus === "pending_executive") {
    return "Awaiting Governor / Provincial Administrator (GO / PA) executive sign-off before PGSO numbering.";
  }
  if (record.requestStatus === "pending_dispatch" || !record.tripTicketNumber) {
    return "Awaiting PGSO TTP official Trip Ticket & RIS numbering and vehicle release.";
  }
  return "Official printing unlocks once PGSO TTP issues the Trip Ticket and RIS numbers.";
}

function useCarouselOffset(slideCount: number, activeIndex: number) {
  const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
  const [firstSlideEl, setFirstSlideEl] = useState<HTMLDivElement | null>(null);
  const [dims, setDims] = useState({ containerWidth: 0, slideWidth: 0 });

  useEffect(() => {
    if (slideCount <= 1 || !containerEl || !firstSlideEl) return;

    const measure = () => {
      setDims((prev) => {
        const cw = containerEl.clientWidth;
        const sw = firstSlideEl.offsetWidth;
        if (prev.containerWidth === cw && prev.slideWidth === sw) return prev;
        return { containerWidth: cw, slideWidth: sw };
      });
    };

    const observer = new ResizeObserver(() => measure());
    observer.observe(containerEl);
    observer.observe(firstSlideEl);
    const rafId = requestAnimationFrame(measure);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [slideCount, containerEl, firstSlideEl]);

  const translateX = useMemo(() => {
    if (slideCount <= 1 || dims.containerWidth <= 0 || dims.slideWidth <= 0) {
      return 0;
    }
    const gap = 32;
    const centerOffset = Math.round((dims.containerWidth - dims.slideWidth) / 2);
    return Math.round(centerOffset - activeIndex * (dims.slideWidth + gap));
  }, [slideCount, dims, activeIndex]);

  return {
    setContainerEl,
    setFirstSlideEl,
    translateX,
  };
}

export function PrintDocumentsView({
  record,
  convoySlides,
  availableTickets,
  fuelPriceDiesel,
  fuelPriceGasoline,
  issuerName,
  portalMode = "ttp",
}: PrintDocumentsViewProps) {
  const router = useRouter();
  const [copyType, setCopyType] = useState<CopyType>("ro_original");
  const [showReprintWatermark, setShowReprintWatermark] = useState(false);
  const [ttIndex, setTtIndex] = useState(0);
  const [risIndex, setRisIndex] = useState(0);

  const listHref =
    portalMode === "ro"
      ? "/ro/requests"
      : portalMode === "go"
        ? "/go/approvals"
        : "/trip-tickets";
  const detailBaseHref =
    portalMode === "ro"
      ? "/ro/requests"
      : portalMode === "go"
        ? "/go/approvals"
        : "/trip-tickets";
  const printBaseHref =
    portalMode === "ro"
      ? "/ro/print"
      : portalMode === "go"
        ? "/go/print"
        : "/trip-tickets/print";
  const listBackLabel =
    portalMode === "ro"
      ? "Back to My Requests"
      : portalMode === "go"
        ? "Back to Executive Queue"
        : "Back to Trip Tickets";
  const listCrumbLabel =
    portalMode === "ro"
      ? "My Requests"
      : portalMode === "go"
        ? "Executive Sign-Off"
        : "Trip Tickets";

  const slides = useMemo(() => {
    if (convoySlides && convoySlides.length > 0) return convoySlides;
    return record ? [record] : [];
  }, [convoySlides, record]);

  const risSlides = useMemo(() => {
    return slides.filter(
      (item) =>
        (parseFloat(item.ris?.netIssuedLiters || item.estimatedFuelLiters || "0") || 0) > 0
    );
  }, [slides]);

  const risPageChunks = useMemo(() => {
    const chunks: TripTicketDetailRecord[][] = [];
    for (let i = 0; i < risSlides.length; i += 2) {
      chunks.push(risSlides.slice(i, i + 2));
    }
    return chunks;
  }, [risSlides]);

  const safeTtIndex = Math.min(ttIndex, Math.max(0, slides.length - 1));
  const safeRisIndex = Math.min(risIndex, Math.max(0, risPageChunks.length - 1));

  const {
    setContainerEl: setTtContainerEl,
    setFirstSlideEl: setTtFirstSlideEl,
    translateX: ttTranslateX,
  } = useCarouselOffset(slides.length, safeTtIndex);
  const {
    setContainerEl: setRisContainerEl,
    setFirstSlideEl: setRisFirstSlideEl,
    translateX: risTranslateX,
  } = useCarouselOffset(risPageChunks.length, safeRisIndex);

  const ticketSelectItems = availableTickets.map((t) => ({
    value: t.tripTicketNumber,
    label: `${t.tripTicketNumber} • ${t.plateNo} (${getOfficeShortcut(t.requestingOffice)})`,
  }));

  if (!record) {
    return (
      <div className="max-w-4xl mx-auto p-6 space-y-4">
        <Link
          href={listHref}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          <span>{listBackLabel}</span>
        </Link>

        <div className="rounded-xl border border-border bg-card p-8 text-center space-y-3">
          <WarningCircle className="size-8 text-muted-foreground mx-auto" />
          <h1 className="text-lg font-bold text-foreground">
            No Trip Ticket or Request Selected
          </h1>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Select a travel request or issued Trip Ticket to preview or print the Driver&apos;s Trip Ticket and COA Appendix 63 Fuel RIS.
          </p>
          <div className="pt-2">
            <Link
              href={listHref}
              className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold"
            >
              {portalMode === "ro"
                ? "Back to My Requests"
                : portalMode === "go"
                  ? "Open Executive Queue"
                  : "Open Trip Tickets Queue"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isPaperPrintablePreDispatch =
    record.approvalMode === "paper" &&
    record.requestStatus === "pending_dispatch";

  const isPreviewOnly =
    !isPaperPrintablePreDispatch &&
    (!record.tripTicketNumber ||
      record.requestStatus === "pending_office_head" ||
      record.requestStatus === "pending_executive" ||
      record.requestStatus === "pending_dispatch" ||
      record.requestStatus === "deficiency_flagged" ||
      record.requestStatus === "draft" ||
      record.requestStatus === "cancelled");

  const activeTtSlide = slides[safeTtIndex] || record;
  const activeRisChunk = risPageChunks[safeRisIndex] || [];
  const activeRisLiters = activeRisChunk.reduce(
    (sum, item) =>
      sum + (parseFloat(item.ris?.netIssuedLiters || item.estimatedFuelLiters || "0") || 0),
    0
  );

  return (
    <div className="space-y-8 max-w-[1340px] mx-auto pb-16 print:pb-0 print:space-y-0">
      {/* Screen-only Action Toolbar */}
      <div className="print:hidden space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
            <Link href={listHref} className="font-bold text-primary hover:underline">
              {listCrumbLabel}
            </Link>
            <CaretRight className="size-4 text-muted-foreground shrink-0" />
            <Link
              href={`${detailBaseHref}/${encodeURIComponent(record.businessIdentifier)}`}
              className="font-mono font-bold text-primary hover:underline"
            >
              {record.businessIdentifier}
            </Link>
            <CaretRight className="size-4 text-muted-foreground shrink-0" />
            <span className="font-bold text-foreground truncate">
              {isPreviewOnly ? "Preview Printables" : "Print Trip Documents"}
            </span>
          </div>

          {(() => {
            const st = record.ticketStatus || record.requestStatus || "scheduled";
            const pillClass =
              st === "liquidated_closed" || st === "scheduled" || st === "liquidated"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                : st === "in_transit" || st === "pending_dispatch" || st === "dispatched"
                  ? "bg-blue-50 text-primary border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20"
                  : st === "cancelled" ||
                      st === "cancelled_pre_issuance" ||
                      st === "voided_post_issuance" ||
                      st === "deficiency_flagged"
                    ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                    : "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20";
            const dotClass =
              st === "liquidated_closed" || st === "scheduled" || st === "liquidated"
                ? "bg-emerald-500"
                : st === "in_transit" || st === "pending_dispatch" || st === "dispatched"
                  ? "bg-primary"
                  : st === "cancelled" ||
                      st === "cancelled_pre_issuance" ||
                      st === "voided_post_issuance" ||
                      st === "deficiency_flagged"
                    ? "bg-rose-500"
                    : "bg-amber-500";
            const label = st
              .replace(/_/g, " ")
              .replace(/\b\w/g, (c) => c.toUpperCase());

            return (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0 ${pillClass}`}
              >
                <span className={`size-2 rounded-full ${dotClass}`} />
                <span>{label}</span>
              </span>
            );
          })()}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={listHref}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-2xs"
            >
              <ArrowLeft className="size-3.5 text-muted-foreground" />
              <span>{listBackLabel}</span>
            </Link>
            <Link
              href={`${detailBaseHref}/${encodeURIComponent(record.businessIdentifier)}`}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-2xs"
            >
              <Eye className="size-3.5 text-muted-foreground" />
              <span>View Request Details</span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {!isPreviewOnly && (
              <button
                type="button"
                onClick={() => setShowReprintWatermark((prev) => !prev)}
                className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${showReprintWatermark
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-700"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
              >
                <Copy className="size-3.5" />
                <span>
                  {showReprintWatermark ? "Reprint Watermark: ON" : "Reprint Watermark"}
                </span>
              </button>
            )}
            {isPreviewOnly ? (
              <Button
                type="button"
                disabled
                title="Printing is locked until digital approvals and PGSO ticket issuance are complete."
                className="h-9 px-4 text-xs font-bold gap-1.5 bg-muted text-muted-foreground border border-border cursor-not-allowed shadow-none"
              >
                <Lock className="size-4" />
                <span>Print Locked (Preview Only)</span>
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-4 text-xs font-bold gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs"
              >
                <Printer className="size-4" />
                <span>Print / Export PDF</span>
              </Button>
            )}
          </div>
        </div>

        {isPreviewOnly && (
          <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200 flex items-start gap-3 text-xs">
            <Lock className="size-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">
                Preview Mode — Printing Locked Under Digital Approval Workflow
              </p>
              <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                {getPreviewLockReason(record)}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Prevent accidental browser Cmd/Ctrl+P output when locked for preview */}
      {isPreviewOnly && (
        <div className="hidden print:block p-8 text-center border border-slate-400">
          <h2 className="text-base font-bold uppercase">
            Unofficial Preview — Printing Disabled
          </h2>
          <p className="text-xs mt-2">
            {record.businessIdentifier}: {getPreviewLockReason(record)}
          </p>
        </div>
      )}

      {/* ==========================================
           SECTION 1: DRIVER'S TRIP TICKETS (COVER-FLOW CAROUSEL)
         ========================================== */}
      <section className={`space-y-4 print:space-y-0 ${isPreviewOnly ? "print:hidden" : ""}`}>
        <div className="flex items-center justify-between pb-3 border-b border-border print:hidden gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 sm:size-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold font-mono text-xs sm:text-sm shadow-xs shrink-0">
              TT
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-foreground">
                1. Driver&apos;s Trip Tickets
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Office control vouchers and trip dispatch allocations ({slides.length}{" "}
                {slides.length === 1 ? "Unit" : "Units"})
              </p>
            </div>
          </div>

          <span className="whitespace-nowrap text-[11px] font-semibold tracking-wide px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 shrink-0 shadow-2xs">
            Unit {safeTtIndex + 1} of {slides.length}: {getSlidePlate(activeTtSlide)}
          </span>
        </div>

        <div className="relative w-full max-w-[1160px] mx-auto py-2 print:max-w-full print:py-0">
          {slides.length > 1 && (
            <div className="print:hidden flex items-center gap-2 flex-wrap mb-3">
              {slides.map((s, idx) => (
                <button
                  key={`tt-tab-${s.businessIdentifier}-${idx}`}
                  type="button"
                  onClick={() => setTtIndex(idx)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    safeTtIndex === idx
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-card text-muted-foreground border-border hover:bg-muted"
                  }`}
                >
                  Unit {idx + 1}: {getSlidePlate(s)}
                </button>
              ))}
            </div>
          )}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setTtIndex((prev) => (prev - 1 + slides.length) % slides.length)
                }
                aria-label="Previous Trip Ticket"
                className="print:hidden absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-30 size-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md flex items-center justify-center cursor-pointer transition-all active:scale-95"
              >
                <CaretLeft className="size-5" weight="bold" />
              </button>
              <button
                type="button"
                onClick={() => setTtIndex((prev) => (prev + 1) % slides.length)}
                aria-label="Next Trip Ticket"
                className="print:hidden absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-30 size-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md flex items-center justify-center cursor-pointer transition-all active:scale-95"
              >
                <CaretRight className="size-5" weight="bold" />
              </button>
            </>
          )}

          <div
            ref={setTtContainerEl}
            className="overflow-hidden relative w-full px-2 sm:px-6 pt-3 pb-8 print:overflow-visible print:p-0"
          >
            <div
              className={`print-carousel-track flex transition-transform duration-500 ease-out gap-8 items-center print:block ${slides.length === 1 ? "justify-center" : ""
                }`}
              style={
                slides.length > 1
                  ? { transform: `translateX(${ttTranslateX}px)` }
                  : undefined
              }
            >
              {slides.map((slide, idx) => {
                const isActive = idx === safeTtIndex;
                const scaleStyle =
                  slides.length > 1
                    ? {
                      transform: isActive ? "scale(1)" : "scale(0.92)",
                      opacity: isActive ? 1 : 0.72,
                      zIndex: isActive ? 20 : 10,
                    }
                    : undefined;

                    const slidePlateNo =
                      slide.vehicle?.plateNo || slide.borrowedDetails?.plateNo || "TBD";
                    const slideVehicleModel = slide.vehicle
                      ? `${slide.vehicle.brand} ${slide.vehicle.model}`
                      : slide.borrowedDetails?.model || "";
                    const slideDriverName =
                      slide.driver?.fullName ||
                      slide.borrowedDetails?.driverName ||
                      "Assigned Driver";
                    const slideOfficeCode =
                      slide.requestingOfficeCode?.trim() ||
                      getOfficeShortcut(slide.requestingOffice);
                    const slideFuelLiters =
                      parseFloat(slide.ris?.netIssuedLiters || slide.estimatedFuelLiters || "0") ||
                      0;
                    const slideCleanPurpose = (slide.purpose || "")
                      .replace(/\s*(?:—|--|-)?\s*\[Urgent:\s*[^\]]+\]\s*$/i, "")
                      .trim();
                    const slidePassengers = (slide.passengerNames || "")
                      .split(/[;\n,]+/)
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .filter(
                        (p) =>
                          p.toLowerCase() !== (slide.requesterName || "").trim().toLowerCase()
                      )
                      .map((name) => ({ name }));

                    return (
                      <div
                        key={`tt-slide-${slide.businessIdentifier}-${idx}`}
                        ref={idx === 0 ? setTtFirstSlideEl : undefined}
                        onClick={() => {
                          if (!isActive && slides.length > 1) setTtIndex(idx);
                        }}
                        style={scaleStyle}
                        className={`print-carousel-slide shrink-0 transition-all duration-500 ease-out ${
                          idx === slides.length - 1 && risPageChunks.length === 0
                            ? "print:break-after-auto"
                            : "print:break-after-page"
                        } ${slides.length > 1 && !isActive ? "cursor-pointer hover:opacity-90" : ""}`}
                      >
                        <InteractiveTripTicketSheet
                          readOnly
                          fuelEditable={Boolean(slide.ris?.risNumber) || slideFuelLiters > 0}
                          officeName={slide.requestingOffice}
                          officeShort={slideOfficeCode}
                          officeLogoUrl={slide.requestingOfficeLogoUrl}
                          tripTicketNo={slide.tripTicketNumber || slide.requestNumber || undefined}
                          issuanceDateLabel={formatDate(slide.ris?.issuedAt || slide.createdAt)}
                          plateNo={slidePlateNo}
                          vehicleModel={slideVehicleModel}
                          driverName={slideDriverName}
                          itineraryStops={
                            slide.liquidation || slide.driverFieldLog
                              ? (slide.itineraryStops || []).map((s) => ({
                                  travelDateTime: [
                                    s.tripDate ? String(s.tripDate).slice(0, 10) : "",
                                    (s.departureTime || "").trim(),
                                  ]
                                    .filter(Boolean)
                                    .join(" "),
                                  origin: (s.fromPlace || "").trim(),
                                  destination: (s.toPlace || "").trim(),
                                  distanceKm: Number(s.kmsTravelled || 0),
                                }))
                              : []
                          }
                          startOdometer={
                            slide.liquidation?.startingOdometer !== undefined
                              ? String(slide.liquidation.startingOdometer)
                              : slide.driverFieldLog?.departureOdometer !== null &&
                                  slide.driverFieldLog?.departureOdometer !== undefined
                                ? String(slide.driverFieldLog.departureOdometer)
                                : ""
                          }
                          endOdometer={
                            slide.liquidation?.endingOdometer !== undefined
                              ? String(slide.liquidation.endingOdometer)
                              : slide.driverFieldLog?.arrivalOdometer !== null &&
                                  slide.driverFieldLog?.arrivalOdometer !== undefined
                                ? String(slide.driverFieldLog.arrivalOdometer)
                                : ""
                          }
                          tankPriorBalance={
                            slide.liquidation && slide.vehicle?.fuelBalanceLiters
                              ? `${slide.vehicle.fuelBalanceLiters} L`
                              : ""
                          }
                          tankIssuedOnStock={
                            slide.liquidation && slideFuelLiters > 0
                              ? `${slideFuelLiters.toFixed(1)} L`
                              : ""
                          }
                          tankTotalFuel={(() => {
                            if (!slide.liquidation) return "";
                            const prior =
                              parseFloat(slide.vehicle?.fuelBalanceLiters || "0") || 0;
                            const total = prior + slideFuelLiters;
                            return total > 0 ? `${total.toFixed(1)} L` : "";
                          })()}
                          actualFuelConsumed={(() => {
                            if (!slide.liquidation) return "";
                            const distKm = Math.max(
                              0,
                              slide.liquidation.endingOdometer -
                                slide.liquidation.startingOdometer
                            );
                            const hasFuel =
                              Boolean(slide.ris?.risNumber) || slideFuelLiters > 0;
                            const consumed =
                              parseFloat(
                                slide.liquidation.actualFuelConsumedLiters || "0"
                              ) || 0;
                            return hasFuel
                              ? `${distKm} km / ${consumed.toFixed(1)} L`
                              : `${distKm} km`;
                          })()}
                          tankEndingBalance={(() => {
                            if (!slide.liquidation) return "";
                            const prior =
                              parseFloat(slide.vehicle?.fuelBalanceLiters || "0") || 0;
                            const total = prior + slideFuelLiters;
                            const consumed =
                              parseFloat(
                                slide.liquidation.actualFuelConsumedLiters || "0"
                              ) || 0;
                            return total > 0
                              ? `${Math.max(0, total - consumed).toFixed(1)} L`
                              : "";
                          })()}
                          fuelAmount={
                            (Boolean(slide.ris?.risNumber) || slideFuelLiters > 0) &&
                            slide.liquidation?.fuelCost
                              ? `₱ ${slide.liquidation.fuelCost}`
                              : ""
                          }
                          remarks={(slide.liquidation?.remarks || "")
                            .replace(
                              /^\[(ODOMETER DISCREPANCY REASON|RO OPTIONAL DUPLICATE HARDCOPY|PGSO AUDIT REASON):[^\]]*\]\s*/gm,
                              ""
                            )
                            .trim()}
                          relayDriverName={slide.relayDriver?.fullName || null}
                          fuelType={
                            slide.ris?.fuelType ||
                            slide.fuelType ||
                            slide.vehicle?.fuelType ||
                            "Diesel"
                          }
                          fuelLiters={slideFuelLiters > 0 ? String(slideFuelLiters) : ""}
                          destination={slide.destination}
                          purpose={slideCleanPurpose}
                          chargeTo={slideOfficeCode}
                          requestorName={slide.requesterName || ""}
                          passengers={slidePassengers}
                          headSignatory={slide.officeHeadSignerName || ""}
                          headSignatureUrl={
                            slide.approvalMode === "digital"
                              ? slide.officeHeadSignatureUrl
                              : null
                          }
                          isHeadDigitallySigned={Boolean(
                            slide.officeHeadApprovedAt && slide.approvalMode === "digital"
                          )}
                          headSignedAtLabel={
                            slide.approvalMode === "digital" && slide.officeHeadApprovedAt
                              ? `${formatDate(slide.officeHeadApprovedAt)} • ${new Date(
                                  slide.officeHeadApprovedAt
                                ).toLocaleTimeString("en-US", {
                                  hour: "numeric",
                                  minute: "2-digit",
                                  hour12: true,
                                  timeZone: "Asia/Manila",
                                })}`
                              : null
                          }
                          watermarkText={
                            isPreviewOnly
                              ? "PREVIEW"
                              : showReprintWatermark
                                ? "DUPLICATE / REPRINT"
                                : ""
                          }
                        />
                      </div>
                    );
              })}
            </div>

            {slides.length > 1 && safeTtIndex > 0 && (
              <div className="print:hidden pointer-events-none absolute left-0 top-0 bottom-8 w-8 sm:w-14 bg-gradient-to-r from-background/45 via-background/15 to-transparent z-20" />
            )}
            {slides.length > 1 && safeTtIndex < slides.length - 1 && (
              <div className="print:hidden pointer-events-none absolute right-0 top-0 bottom-8 w-8 sm:w-14 bg-gradient-to-l from-background/45 via-background/15 to-transparent z-20" />
            )}
          </div>
        </div>
      </section>

      {/* ==========================================
           SECTION 2: REQUISITION AND ISSUE SLIPS (RIS) (COVER-FLOW CAROUSEL)
         ========================================== */}
      <section className={`space-y-4 print:space-y-0 ${isPreviewOnly ? "print:hidden" : ""}`}>
        <div className="flex items-center justify-between pb-3 border-b border-border print:hidden gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 sm:size-9 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold font-mono text-xs sm:text-sm shadow-xs shrink-0">
              RIS
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-foreground">
                2. Requisition and Issue Slips (RIS)
              </h2>
              <p className="text-[11px] text-muted-foreground">
                COA Appendix 63 fuel vouchers for partner gas station issuance
              </p>
            </div>
          </div>

          {risPageChunks.length > 0 && activeRisChunk.length > 0 && (
            <span className="whitespace-nowrap text-[11px] font-semibold tracking-wide px-3 py-1 rounded-full bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30 shrink-0 shadow-2xs">
              Sheet {safeRisIndex + 1} of {risPageChunks.length}:{" "}
              {activeRisChunk.map((item) => getSlidePlate(item)).join(" & ")} ({activeRisLiters.toFixed(1)}L)
            </span>
          )}
        </div>

        {risPageChunks.length > 0 ? (
          <div className="relative w-full max-w-[1160px] mx-auto py-2 print:max-w-full print:py-0">
            {risPageChunks.length > 1 && (
              <div className="print:hidden flex items-center gap-2 flex-wrap mb-3">
                {risPageChunks.map((chunk, idx) => (
                  <button
                    key={`ris-tab-${idx}`}
                    type="button"
                    onClick={() => setRisIndex(idx)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      safeRisIndex === idx
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-card text-muted-foreground border-border hover:bg-muted"
                    }`}
                  >
                    Sheet {idx + 1}: {chunk.map((item) => getSlidePlate(item)).join(" & ")}
                  </button>
                ))}
              </div>
            )}
            {risPageChunks.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setRisIndex(
                      (prev) => (prev - 1 + risPageChunks.length) % risPageChunks.length
                    )
                  }
                  aria-label="Previous RIS Sheet"
                  className="print:hidden absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-30 size-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md flex items-center justify-center cursor-pointer transition-all active:scale-95"
                >
                  <CaretLeft className="size-5" weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRisIndex((prev) => (prev + 1) % risPageChunks.length)
                  }
                  aria-label="Next RIS Sheet"
                  className="print:hidden absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-30 size-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md flex items-center justify-center cursor-pointer transition-all active:scale-95"
                >
                  <CaretRight className="size-5" weight="bold" />
                </button>
              </>
            )}

            <div
              ref={setRisContainerEl}
              className="overflow-hidden relative w-full px-2 sm:px-6 pt-3 pb-8 print:overflow-visible print:p-0"
            >
              <div
                className={`print-carousel-track flex transition-transform duration-500 ease-out gap-8 items-center print:block ${
                  risPageChunks.length === 1 ? "justify-center" : ""
                }`}
                style={
                  risPageChunks.length > 1
                    ? { transform: `translateX(${risTranslateX}px)` }
                    : undefined
                }
              >
                {risPageChunks.map((chunk, idx) => {
                  const isActive = idx === safeRisIndex;
                  const isLastOverall = idx === risPageChunks.length - 1;
                  const first = chunk[0];
                  const firstOfficeCode =
                    first.requestingOfficeCode?.trim() ||
                    getOfficeShortcut(first.requestingOffice);
                  const firstCleanPurpose = (first.purpose || "")
                    .replace(/\s*(?:—|--|-)?\s*\[Urgent:\s*[^\]]+\]\s*$/i, "")
                    .trim();
                  const scaleStyle =
                    risPageChunks.length > 1
                      ? {
                          transform: isActive ? "scale(1)" : "scale(0.92)",
                          opacity: isActive ? 1 : 0.72,
                          zIndex: isActive ? 20 : 10,
                        }
                      : undefined;

                  return (
                    <div
                      key={`ris-sheet-${idx}-${first.businessIdentifier}`}
                      ref={idx === 0 ? setRisFirstSlideEl : undefined}
                      onClick={() => {
                        if (!isActive && risPageChunks.length > 1) setRisIndex(idx);
                      }}
                      style={scaleStyle}
                      className={`print-carousel-slide shrink-0 transition-all duration-500 ease-out ${
                        isLastOverall ? "print:break-after-auto" : "print:break-after-page"
                      } ${
                        risPageChunks.length > 1 && !isActive
                          ? "cursor-pointer hover:opacity-90"
                          : ""
                      }`}
                    >
                      <InteractiveRisSheet
                        readOnly
                        officeName={first.requestingOffice}
                        officeCode={firstOfficeCode}
                        dateLabel={formatDate(first.ris?.issuedAt || first.departureDate)}
                        destination={first.destination}
                        purpose={firstCleanPurpose}
                        chargeTo={firstOfficeCode}
                        requestedByName={first.officeHeadSignerName || null}
                        requestedBySignatureUrl={
                          first.approvalMode === "digital"
                            ? first.officeHeadSignatureUrl
                            : null
                        }
                        isRequestedByDigitallySigned={Boolean(
                          first.approvalMode === "digital" && first.officeHeadApprovedAt
                        )}
                        requestedBySignedAtLabel={
                          first.approvalMode === "digital" && first.officeHeadApprovedAt
                            ? `${formatDate(first.officeHeadApprovedAt)} • ${new Date(
                                first.officeHeadApprovedAt
                              ).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                                hour12: true,
                                timeZone: "Asia/Manila",
                              })}`
                            : null
                        }
                        executiveSignatureUrl={
                          first.approvalMode === "digital"
                            ? first.executiveSignatureUrl
                            : null
                        }
                        executiveApprovedByName={
                          first.approvalMode === "digital" && first.executiveApprovedAt
                            ? first.executiveApprovedByTitle || "Governor / PA"
                            : null
                        }
                        executiveApprovedAtLabel={
                          first.approvalMode === "digital" && first.executiveApprovedAt
                            ? `${formatDate(first.executiveApprovedAt)} • ${new Date(
                                first.executiveApprovedAt
                              ).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                                hour12: true,
                                timeZone: "Asia/Manila",
                              })}`
                            : null
                        }
                        issuedBySignatureUrl={
                          first.approvalMode === "digital" && first.ris?.risNumber
                            ? first.ris.issuedBySignatureUrl
                            : null
                        }
                        isIssuedByDigitallySigned={Boolean(
                          first.approvalMode === "digital" && first.ris?.risNumber
                        )}
                        issuedBySignedAtLabel={
                          first.approvalMode === "digital" &&
                          first.ris?.risNumber &&
                          first.ris.issuedAt
                            ? `${formatDate(first.ris.issuedAt)} • ${new Date(
                                first.ris.issuedAt
                              ).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                                hour12: true,
                                timeZone: "Asia/Manila",
                              })}`
                            : null
                        }
                        watermarkText={
                          isPreviewOnly
                            ? "PREVIEW"
                            : showReprintWatermark
                              ? "DUPLICATE / REPRINT"
                              : ""
                        }
                        units={chunk.map((item, uIdx) => {
                          const litersNum =
                            parseFloat(
                              item.ris?.netIssuedLiters || item.estimatedFuelLiters || "0"
                            ) || 0;
                          return {
                            id: `print-ris-${item.businessIdentifier}-${uIdx}`,
                            risNoLabel: item.ris?.risNumber || "Pending PGSO",
                            plateNo: getSlidePlate(item),
                            vehicleModel: item.vehicle
                              ? `${item.vehicle.brand} ${item.vehicle.model}`
                              : item.borrowedDetails?.model || "",
                            driverName:
                              item.driver?.fullName ||
                              item.borrowedDetails?.driverName ||
                              "Assigned Driver",
                            fuelType:
                              item.ris?.fuelType ||
                              item.fuelType ||
                              item.vehicle?.fuelType ||
                              "Diesel",
                            fuelLiters: litersNum > 0 ? String(litersNum) : "0",
                            noFuelNeeded: litersNum <= 0,
                          };
                        })}
                      />
                    </div>
                  );
                })}
              </div>

              {risPageChunks.length > 1 && safeRisIndex > 0 && (
                <div className="print:hidden pointer-events-none absolute left-0 top-0 bottom-8 w-8 sm:w-14 bg-gradient-to-r from-background/45 via-background/15 to-transparent z-20" />
              )}
              {risPageChunks.length > 1 && safeRisIndex < risPageChunks.length - 1 && (
                <div className="print:hidden pointer-events-none absolute right-0 top-0 bottom-8 w-8 sm:w-14 bg-gradient-to-l from-background/45 via-background/15 to-transparent z-20" />
              )}
            </div>
          </div>
        ) : (
          <div className="print:hidden rounded-xl border border-border bg-card p-6 flex items-center justify-between gap-4 max-w-[880px] mx-auto">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                <GasPump className="size-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-foreground">
                  No Fuel RIS Voucher Requested
                </p>
                <p className="text-[11px] text-muted-foreground">
                  This mission uses remaining tank fuel and does not request a partner gas station RIS voucher.
                </p>
              </div>
            </div>
            <Badge variant="outline" className="text-[11px]">
              <CheckCircle className="size-3.5 mr-1 text-emerald-600" />
              Trip Ticket Only
            </Badge>
          </div>
        )}
      </section>
    </div>
  );
}

interface SheetWatermarkProps {
  isPreviewOnly: boolean;
  showReprintWatermark: boolean;
}

function SheetWatermark({ isPreviewOnly, showReprintWatermark }: SheetWatermarkProps) {
  if (!isPreviewOnly && !showReprintWatermark) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-10"
    >
      <span className="text-2xl sm:text-4xl font-black tracking-[0.22em] uppercase text-slate-900/[0.05] -rotate-24 border-2 border-slate-900/[0.06] px-6 py-2 text-center">
        {isPreviewOnly ? "PREVIEW ONLY • PENDING APPROVAL" : "DUPLICATE / REPRINT"}
      </span>
    </div>
  );
}

interface TripTicketSheetProps {
  record: TripTicketDetailRecord;
  copyType: CopyType;
  fuelPriceDiesel: string;
  fuelPriceGasoline: string;
  issuerName: string;
  isPreviewOnly: boolean;
  showReprintWatermark: boolean;
}

export function TripTicketSheet({
  record,
  copyType,
  fuelPriceDiesel,
  fuelPriceGasoline,
  issuerName,
  isPreviewOnly,
  showReprintWatermark,
}: TripTicketSheetProps) {
  const plateNo = record.vehicle?.plateNo || record.borrowedDetails?.plateNo || "TBD";
  const vehicleDesc = record.vehicle
    ? `${plateNo} — ${record.vehicle.brand} ${record.vehicle.model}`
    : `${plateNo} — ${record.borrowedDetails?.model || "PGSO Pool Assignment"}`;
  const driverName =
    record.driver?.fullName || record.borrowedDetails?.driverName || "Pending Chauffeur Assignment";
  const driverLicense = record.driver?.licenseNo || "Verified on Roster";

  const officeCode =
    record.requestingOfficeCode?.trim() || getOfficeShortcut(record.requestingOffice);
  const issueDateStr = formatDate(record.ris?.issuedAt || record.createdAt);
  const depDisplay = `${formatDate(record.departureDate)} ${formatTime(record.departureTime || "08:00")}`;
  const arrDisplay = `${formatDate(record.returnDate)} ${formatTime(record.returnTime || "17:00")}`;

  const fuelType = record.ris?.fuelType || record.fuelType || record.vehicle?.fuelType || "Diesel";
  const isGasoline = fuelType.toLowerCase().includes("gas");
  const unitPriceNum = parseFloat(isGasoline ? fuelPriceGasoline : fuelPriceDiesel) || 68.5;
  const issuedLiters =
    parseFloat(record.ris?.netIssuedLiters || record.estimatedFuelLiters || "0") || 0;
  const tankPrior = parseFloat(record.vehicle?.fuelBalanceLiters || "0") || 0;
  const totalFuelInTank = tankPrior + issuedLiters;
  const estimatedFuelAmount = (issuedLiters * unitPriceNum).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const stops = record.itineraryStops || [];
  const departureStops = stops.length > 0 ? stops.slice(0, Math.ceil(stops.length / 2)) : [];
  const returnStops = stops.length > 1 ? stops.slice(Math.ceil(stops.length / 2)) : [];
  const totalRecordedKm = stops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);

  const passengerList = (record.passengerNames || record.requesterName || "")
    .split(/[;\n,]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const displayPassengers = passengerList.length > 0 ? passengerList : [record.requesterName];

  const blankRowsForLeft = Math.max(0, 5 - departureStops.length);
  const blankRowsForRight = Math.max(0, 5 - returnStops.length);

  const headSignatory =
    record.officeHeadSignerName ||
    (record.officeHeadApprovedAt ? `${officeCode} Head` : "Pending Office Head Sign-Off");

  return (
    <section className="relative bg-white text-slate-900 border border-slate-300 rounded-sm shadow-xl print:shadow-none print:border-slate-900 print:rounded-none p-6 sm:p-8 print:p-3.5 space-y-4 print:space-y-2 text-xs print:text-[11px] overflow-hidden break-inside-avoid">
      <SheetWatermark
        isPreviewOnly={isPreviewOnly}
        showReprintWatermark={showReprintWatermark}
      />

      {/* Official Republic / Province Header */}
      <div className="flex items-start justify-between pb-3 print:pb-1.5 border-b-2 border-slate-800 text-center">
        <div className="size-14 print:size-11 rounded-full border border-slate-300 p-1 flex items-center justify-center shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt="Camarines Norte Provincial Seal"
            className="size-full object-contain"
          />
        </div>
        <div className="space-y-0.5 flex-1 px-2">
          <p className="text-[11px] font-medium tracking-wide uppercase">
            Republic of the Philippines
          </p>
          <h3 className="text-sm font-bold tracking-wider uppercase font-serif">
            Province of Camarines Norte
          </h3>
          <p className="text-[11px] font-semibold">Daet</p>
          <h4 className="text-xs font-bold uppercase tracking-wide">
            Provincial General Services Office
          </h4>
          <p className="text-[9px] text-slate-600">
            Tel. No. (054) 721-3877 / 440-2865 &bull; Telefax No. (054) 571-2737
          </p>
        </div>
        <div className="size-14 print:size-11 rounded-full border border-slate-300 p-1 flex items-center justify-center shrink-0 bg-slate-50 overflow-hidden">
          {record.requestingOfficeLogoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={record.requestingOfficeLogoUrl}
              alt={`${officeCode} Official Seal`}
              className="size-full object-contain rounded-full"
            />
          ) : (
            <span className="font-bold font-mono text-[10px] leading-tight text-slate-800 text-center px-0.5 truncate">
              {officeCode}
            </span>
          )}
        </div>
      </div>

      {/* Slip Title & Metadata Row */}
      <div className="space-y-2 print:space-y-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border border-slate-500 rounded-2xs">
            {COPY_LABELS[copyType]}
          </span>
          <h4 className="text-base print:text-sm font-extrabold uppercase tracking-widest text-slate-900 font-serif border-b-2 border-slate-900 px-4 pb-0.5">
            Driver&apos;s Trip Ticket
          </h4>
          <div className="text-right">
            <span className="text-[10px] font-bold text-slate-600 uppercase">
              Date of Issuance:
            </span>
            <span className="font-bold text-xs font-mono ml-1">{issueDateStr}</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 print:pt-0.5 font-mono text-xs">
          <div className="p-2 print:p-1.5 border border-slate-700 rounded-2xs">
            <span className="text-[9px] font-bold block text-slate-600 uppercase font-sans">
              {record.tripTicketNumber ? "Trip Ticket No." : "Request Ref No."}
            </span>
            <span className="font-bold text-slate-900 text-sm print:text-xs">
              {record.tripTicketNumber || record.businessIdentifier}
            </span>
          </div>
          <div className="p-2 print:p-1.5 border border-slate-700 rounded-2xs">
            <span className="text-[9px] font-bold block text-slate-600 uppercase font-sans">
              Plate No.
            </span>
            <span className="font-bold text-slate-900 text-sm print:text-xs">{plateNo}</span>
          </div>
          <div className="p-2 print:p-1.5 border border-slate-700 rounded-2xs">
            <span className="text-[9px] font-bold block text-slate-600 uppercase font-sans">
              Charge To
            </span>
            <span className="font-bold text-slate-900 text-xs truncate block">
              {record.requestingOffice}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 text-[10px] text-slate-700 pt-0.5 flex-wrap">
          <span>
            <strong>Travel Order Ref:</strong>{" "}
            <span className="font-mono">{record.travelOrderNo || "To Follow (Emergency)"}</span>
          </span>
          {record.trackingSlipNo && (
            <span>
              <strong>DTS Slip Ref:</strong>{" "}
              <span className="font-mono">{record.trackingSlipNo}</span>
            </span>
          )}
          <span>
            <strong>Vehicle:</strong> {vehicleDesc}
          </span>
        </div>
      </div>

      {/* Fuel Allocation Table */}
      <table className="w-full border-collapse border border-slate-700 text-center text-xs">
        <thead>
          <tr className="bg-slate-100 font-bold text-[10px] uppercase">
            <th className="border border-slate-700 p-1 w-16">Qty</th>
            <th className="border border-slate-700 p-1 w-16">Unit</th>
            <th className="border border-slate-700 p-1">Item Description</th>
            <th className="border border-slate-700 p-1 w-24">Unit Price</th>
            <th className="border border-slate-700 p-1 w-24">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-slate-700 p-1.5 print:p-1 font-mono font-bold">
              {issuedLiters.toFixed(2)}
            </td>
            <td className="border border-slate-700 p-1.5 print:p-1">
              {issuedLiters > 0 ? "Ltrs." : "---"}
            </td>
            <td className="border border-slate-700 p-1.5 print:p-1 text-left font-medium">
              {issuedLiters > 0
                ? `${fuelType} Fuel (${
                    record.ris?.depotSource &&
                    !/motorpool.*depot/i.test(record.ris.depotSource)
                      ? record.ris.depotSource
                      : "Partner Gas Station"
                  })`
                : "None Requested (Remaining Tank Fuel — Trip Ticket Only)"}
            </td>
            <td className="border border-slate-700 p-1.5 print:p-1 font-mono">
              {issuedLiters > 0 ? `₱${unitPriceNum.toFixed(2)}` : "₱0.00"}
            </td>
            <td className="border border-slate-700 p-1.5 print:p-1 font-mono font-bold">
              ₱{estimatedFuelAmount}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Mission Details */}
      <div className="space-y-1.5 print:space-y-1 text-xs print:text-[11px]">
        <div className="flex gap-2">
          <span className="font-bold w-24 shrink-0 uppercase text-[10px] text-slate-700">
            Destination:
          </span>
          <span className="border-b border-slate-600 flex-1 font-medium">
            {record.destination}
          </span>
        </div>
        <div className="flex gap-2">
          <span className="font-bold w-24 shrink-0 uppercase text-[10px] text-slate-700">
            Purpose:
          </span>
          <span className="border-b border-slate-600 flex-1 font-medium">
            {record.purpose}
          </span>
        </div>
        <div className="flex gap-2">
          <span className="font-bold w-24 shrink-0 uppercase text-[10px] text-slate-700">
            Schedule:
          </span>
          <span className="border-b border-slate-600 flex-1 font-mono text-[11px] print:text-[10px]">
            Departure: {depDisplay} &bull; Expected Return: {arrDisplay}
          </span>
        </div>
      </div>

      {/* Passengers */}
      <div className="space-y-1">
        <span className="font-bold text-[10px] uppercase text-slate-700 block">
          Authorized Passengers ({record.passengerCount}):
        </span>
        <div className="grid grid-cols-2 gap-6 print:gap-3 pt-1 print:pt-0.5 text-center">
          {displayPassengers.slice(0, 4).map((p, idx) => (
            <div key={`${p}-${idx}`}>
              <div className="border-b border-slate-800 pb-1 print:pb-0.5 font-bold text-xs print:text-[11px]">{p}</div>
              <span className="text-[9px] text-slate-500 uppercase tracking-wider block mt-0.5">
                Name &amp; Signature
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Itinerary of Travel */}
      <div className="space-y-1 pt-1 print:pt-0.5">
        <h5 className="text-center font-bold text-[10px] uppercase tracking-wider border-b border-slate-400 pb-0.5 font-serif">
          Itinerary of Travel
        </h5>
        <div className="grid grid-cols-2 gap-2 text-[10px]">
          <table className="w-full border-collapse border border-slate-700 text-center">
            <thead>
              <tr className="bg-slate-100 font-bold text-[9px]">
                <th className="border border-slate-700 p-1 w-20">Time</th>
                <th className="border border-slate-700 p-1">From</th>
                <th className="border border-slate-700 p-1">To</th>
                <th className="border border-slate-700 p-1 w-12">Kms.</th>
              </tr>
            </thead>
            <tbody>
              {departureStops.map((s, idx) => (
                <tr key={`dep-${idx}`}>
                  <td className="border border-slate-700 p-1 font-mono">
                    {s.departureTime || "08:00"}
                  </td>
                  <td className="border border-slate-700 p-1 truncate max-w-[100px]">
                    {s.fromPlace}
                  </td>
                  <td className="border border-slate-700 p-1 truncate max-w-[100px]">
                    {s.toPlace}
                  </td>
                  <td className="border border-slate-700 p-1 font-mono font-bold">
                    {s.kmsTravelled || ""}
                  </td>
                </tr>
              ))}
              {Array.from({ length: blankRowsForLeft }).map((_, idx) => (
                <tr key={`blank-l-${idx}`}>
                  <td className="border border-slate-700 p-1.5 print:p-1">&nbsp;</td>
                  <td className="border border-slate-700 p-1.5 print:p-1">&nbsp;</td>
                  <td className="border border-slate-700 p-1.5 print:p-1">&nbsp;</td>
                  <td className="border border-slate-700 p-1.5 print:p-1">&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table className="w-full border-collapse border border-slate-700 text-center">
            <thead>
              <tr className="bg-slate-100 font-bold text-[9px]">
                <th className="border border-slate-700 p-1 w-20">Time</th>
                <th className="border border-slate-700 p-1">From</th>
                <th className="border border-slate-700 p-1">To</th>
                <th className="border border-slate-700 p-1 w-12">Kms.</th>
              </tr>
            </thead>
            <tbody>
              {returnStops.map((s, idx) => (
                <tr key={`ret-${idx}`}>
                  <td className="border border-slate-700 p-1 font-mono">
                    {s.arrivalTime || s.departureTime || "17:00"}
                  </td>
                  <td className="border border-slate-700 p-1 truncate max-w-[100px]">
                    {s.fromPlace}
                  </td>
                  <td className="border border-slate-700 p-1 truncate max-w-[100px]">
                    {s.toPlace}
                  </td>
                  <td className="border border-slate-700 p-1 font-mono font-bold">
                    {s.kmsTravelled || ""}
                  </td>
                </tr>
              ))}
              {Array.from({ length: blankRowsForRight }).map((_, idx) => (
                <tr key={`blank-r-${idx}`}>
                  <td className="border border-slate-700 p-1.5 print:p-1">&nbsp;</td>
                  <td className="border border-slate-700 p-1.5 print:p-1">&nbsp;</td>
                  <td className="border border-slate-700 p-1.5 print:p-1">&nbsp;</td>
                  <td className="border border-slate-700 p-1.5 print:p-1">&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="text-right text-[10px] font-bold pr-1 pt-0.5">
          Total Recorded Distance:{" "}
          <span className="font-mono text-xs">
            {record.liquidation?.totalDistanceKm || totalRecordedKm || "____"} Kms.
          </span>
        </div>
      </div>

      {/* Odometer & Fuel Tank Reconciliation */}
      <div className="border border-slate-700 p-2.5 print:p-1.5 text-xs print:text-[11px] space-y-1.5 print:space-y-1 bg-slate-50/60">
        <div className="flex items-center justify-between text-[10px] border-b border-slate-300 pb-1 flex-wrap gap-2">
          <span className="font-bold uppercase">Odometer Readings:</span>
          <div className="flex gap-4">
            <span>
              At beginning of trip:{" "}
              <strong className="font-mono border-b border-slate-500 px-1">
                {record.liquidation?.startingOdometer?.toLocaleString() ||
                  record.vehicle?.odometerKm?.toLocaleString() ||
                  "0"}{" "}
                km
              </strong>
            </span>
            <span>
              At end of trip:{" "}
              <strong className="font-mono border-b border-slate-500 px-3">
                {record.liquidation?.endingOdometer
                  ? `${record.liquidation.endingOdometer.toLocaleString()} km`
                  : "____________"}
              </strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 text-[11px] print:text-[10px]">
          <div className="space-y-0.5 font-mono">
            <div className="flex justify-between">
              <span>Balance in Tank:</span>
              <span>{tankPrior.toFixed(2)} Ltrs.</span>
            </div>
            <div className="flex justify-between">
              <span>Issued on Stock (RIS):</span>
              <span>{issuedLiters.toFixed(2)} Ltrs.</span>
            </div>
            <div className="flex justify-between font-bold border-t border-slate-400">
              <span>Total Fuel in Tank:</span>
              <span>{totalFuelInTank.toFixed(2)} Ltrs.</span>
            </div>
          </div>
          <div className="space-y-0.5 font-mono">
            <div className="flex justify-between">
              <span>Less: Total Kms. Travelled:</span>
              <span>
                {record.liquidation?.totalDistanceKm
                  ? `${record.liquidation.totalDistanceKm} km`
                  : "________"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Fuel Consumed:</span>
              <span>
                {record.liquidation?.actualFuelConsumedLiters
                  ? `${record.liquidation.actualFuelConsumedLiters} Ltrs.`
                  : "________"}
              </span>
            </div>
            <div className="flex justify-between font-bold border-t border-slate-400">
              <span>Excess Fuel Credit:</span>
              <span>
                {record.liquidation?.excessFuelCreditedLiters
                  ? `+${record.liquidation.excessFuelCreditedLiters} Ltrs.`
                  : "________"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Certification & 3-Column Signatories */}
      <div className="space-y-3 print:space-y-1.5 pt-1 print:pt-0.5">
        <p className="text-[10px] text-center italic text-slate-700 leading-tight">
          This is to certify that the above stated vehicle/equipment is in good running condition and the record of travel/schedule pertaining thereto is correct.
        </p>
        <div className="grid grid-cols-3 gap-6 print:gap-4 pt-5 print:pt-3 text-center items-end">
          <div className="flex flex-col justify-end h-full">
            <div className="border-b border-slate-800 pb-1 print:pb-0.5 font-bold text-xs print:text-[11px] uppercase whitespace-nowrap truncate">
              {driverName}
            </div>
            <span className="text-[9px] text-slate-500 uppercase tracking-wider block mt-0.5">
              Driver (Lic. {driverLicense})
            </span>
          </div>
          <div className="flex flex-col justify-end h-full">
            {record.approvalMode !== "paper" &&
              record.ris?.issuedBySignatureUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={record.ris.issuedBySignatureUrl}
                  alt="PGSO Issuer Signature"
                  className="h-8 max-w-[140px] mx-auto object-contain -mb-1 pointer-events-none select-none"
                />
              )}
            <div className="border-b border-slate-800 pb-1 print:pb-0.5 font-bold text-xs print:text-[11px] uppercase whitespace-nowrap truncate">
              {record.ris?.issuedByName || (record.tripTicketNumber ? issuerName : "Pending PGSO Release")}
            </div>
            <span className="text-[9px] text-slate-500 uppercase tracking-wider block mt-0.5">
              Issued by (PGSO Trip Ticket Officer)
            </span>
          </div>
          <div className="flex flex-col justify-end h-full">
            {record.approvalMode !== "paper" &&
              record.officeHeadApprovedAt &&
              record.officeHeadSignatureUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={record.officeHeadSignatureUrl}
                  alt="Office Head Signature"
                  className="h-8 max-w-[140px] mx-auto object-contain -mb-1 pointer-events-none select-none"
                />
              )}
            <div className="border-b border-slate-800 pb-1 print:pb-0.5 font-bold text-xs print:text-[11px] uppercase whitespace-nowrap truncate">
              {headSignatory}
            </div>
            <span className="text-[9px] text-slate-500 uppercase tracking-wider block mt-0.5">
              Approved by / Requisitioning Officer
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

interface RisVoucherSheetProps {
  record: TripTicketDetailRecord;
  fuelPriceDiesel: string;
  fuelPriceGasoline: string;
  issuerName: string;
  isPreviewOnly: boolean;
  showReprintWatermark: boolean;
}

export function RisVoucherSheet({
  record,
  fuelPriceDiesel,
  fuelPriceGasoline,
  issuerName,
  isPreviewOnly,
  showReprintWatermark,
}: RisVoucherSheetProps) {
  const plateNo = record.vehicle?.plateNo || record.borrowedDetails?.plateNo || "TBD";
  const vehicleDesc = record.vehicle
    ? `${plateNo} — ${record.vehicle.brand} ${record.vehicle.model}`
    : `${plateNo} — ${record.borrowedDetails?.model || "PGSO Pool Assignment"}`;
  const driverName =
    record.driver?.fullName || record.borrowedDetails?.driverName || "Pending Driver";

  const officeCode =
    record.requestingOfficeCode?.trim() || getOfficeShortcut(record.requestingOffice);
  const issueDateStr = formatDate(record.ris?.issuedAt || record.createdAt);

  const fuelType = record.ris?.fuelType || record.fuelType || record.vehicle?.fuelType || "Diesel";
  const isGasoline = fuelType.toLowerCase().includes("gas");
  const unitPriceNum = parseFloat(isGasoline ? fuelPriceGasoline : fuelPriceDiesel) || 68.5;
  const allocatedLiters =
    parseFloat(record.ris?.allocatedLiters || record.estimatedFuelLiters || "0") || 0;
  const issuedLiters =
    parseFloat(record.ris?.netIssuedLiters || record.estimatedFuelLiters || "0") || 0;
  const estimatedFuelAmount = (issuedLiters * unitPriceNum).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const headSignatory =
    record.officeHeadSignerName ||
    (record.officeHeadApprovedAt ? `${officeCode} Head` : "Pending Office Head");
  const execSignatoryRaw =
    record.executiveApprovedByTitle ||
    (record.approvalMode === "paper" ? "PGSO / Prov. Admin" : "Pending GO / PA");
  const execTitleMatch = execSignatoryRaw.match(/^(.+?)\s*\(([^)]+)\)$/);
  const execSignatoryName = execTitleMatch ? execTitleMatch[1].trim() : execSignatoryRaw;
  const execSignatoryOffice = execTitleMatch ? execTitleMatch[2].trim() : null;

  return (
    <section className="relative bg-white text-slate-900 border border-slate-300 rounded-sm shadow-xl print:shadow-none print:border-slate-900 print:rounded-none p-6 sm:p-8 print:p-4 space-y-4 print:space-y-2.5 text-xs overflow-hidden break-inside-avoid">
      <SheetWatermark
        isPreviewOnly={isPreviewOnly}
        showReprintWatermark={showReprintWatermark}
      />

      <div className="text-center space-y-0.5 pb-2 border-b-2 border-slate-800">
        <h4 className="text-sm sm:text-base font-extrabold uppercase tracking-widest font-serif">
          Requisition and Issue Slip
        </h4>
        <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Provincial Government of Camarines Norte &bull; COA Appendix 63
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1.5">
          <div className="flex gap-2">
            <span className="w-24 font-bold text-[10px] text-slate-600 uppercase shrink-0">
              Fuel Station:
            </span>
            <span className="border-b border-slate-600 flex-1 font-medium">
              {record.ris?.depotSource &&
              !/motorpool.*depot/i.test(record.ris.depotSource)
                ? record.ris.depotSource
                : "Partner Gas Station"}
            </span>
          </div>
          <div className="flex gap-2">
            <span className="w-24 font-bold text-[10px] text-slate-600 uppercase shrink-0">
              Office:
            </span>
            <span className="border-b border-slate-600 flex-1 font-bold">
              {record.requestingOffice}
            </span>
          </div>
          <div className="flex gap-2">
            <span className="w-24 font-bold text-[10px] text-slate-600 uppercase shrink-0">
              Trip Ticket:
            </span>
            <span className="border-b border-slate-600 flex-1 font-mono font-bold">
              {record.tripTicketNumber || record.businessIdentifier}
            </span>
          </div>
        </div>

        <div className="space-y-1.5 font-mono text-[11px]">
          <div className="flex justify-between gap-2">
            <span className="font-bold text-[10px] text-slate-600 uppercase font-sans">
              Resp. Center Code:
            </span>
            <span className="border-b border-slate-600 px-2 font-bold">{officeCode}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="font-bold text-[10px] text-slate-600 uppercase font-sans">
              RIS Control No.:
            </span>
            <span className="border-b border-slate-600 px-2 font-bold italic text-slate-900">
              {record.ris ? (
                <>
                  {record.ris.risNumber}
                  {record.ris.risSequenceNo ? ` (#${record.ris.risSequenceNo})` : ""}
                </>
              ) : (
                <span className="text-amber-700 font-semibold">Assigned by PGSO</span>
              )}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="font-bold text-[10px] text-slate-600 uppercase font-sans">
              Date Issued:
            </span>
            <span className="border-b border-slate-600 px-2">{issueDateStr}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="font-bold text-[10px] text-slate-600 uppercase font-sans">
              Date of Travel:
            </span>
            <span className="border-b border-slate-600 px-2">
              {formatDate(record.departureDate)}
            </span>
          </div>
        </div>
      </div>

      <table className="w-full border-collapse border border-slate-700 text-center text-xs">
        <thead>
          <tr className="bg-slate-100 font-bold text-[10px] uppercase">
            <th className="border border-slate-700 p-1 w-20">Stock No.</th>
            <th className="border border-slate-700 p-1 w-16">Unit</th>
            <th className="border border-slate-700 p-1">Item Description</th>
            <th className="border border-slate-700 p-1 w-24">Quantity</th>
            <th className="border border-slate-700 p-1 w-24">Unit Price</th>
            <th className="border border-slate-700 p-1 w-24">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-slate-700 p-2 font-mono">POL-01</td>
            <td className="border border-slate-700 p-2">Ltrs.</td>
            <td className="border border-slate-700 p-2 text-left">
              <div className="font-bold">{fuelType} Fuel</div>
              <div className="text-[10px] text-slate-600">
                Vehicle: {vehicleDesc}
              </div>
            </td>
            <td className="border border-slate-700 p-2 font-mono font-bold text-sm text-slate-900">
              {record.ris ? issuedLiters.toFixed(1) : allocatedLiters.toFixed(1)}
            </td>
            <td className="border border-slate-700 p-2 font-mono text-sm">&nbsp;</td>
            <td className="border border-slate-700 p-2 font-mono text-sm">&nbsp;</td>
          </tr>
          <tr>
            <td className="border border-slate-700 p-2 font-mono text-[10px] text-slate-400">
              ---
            </td>
            <td className="border border-slate-700 p-2 text-[10px] text-slate-400">---</td>
            <td className="border border-slate-700 p-2 text-center text-[10px] tracking-widest text-slate-400 font-semibold font-mono">
              *** NOTHING FOLLOWS ***
            </td>
            <td className="border border-slate-700 p-2 font-mono text-[10px] text-slate-400">
              ---
            </td>
            <td className="border border-slate-700 p-2 font-mono text-[10px] text-slate-400">
              ---
            </td>
            <td className="border border-slate-700 p-2 text-[10px] text-slate-400 font-mono">
              ---
            </td>
          </tr>
        </tbody>
      </table>

      <div className="space-y-1 text-xs">
        <div className="flex gap-2">
          <span className="font-bold w-16 shrink-0 uppercase text-[10px] text-slate-700">
            Purpose:
          </span>
          <span className="border-b border-slate-600 flex-1 font-medium">
            Fuel allocation for {record.destination} ({record.purpose})
          </span>
        </div>
        <div className="flex gap-2">
          <span className="font-bold w-16 shrink-0 uppercase text-[10px] text-slate-700">
            Plate No.:
          </span>
          <span className="border-b border-slate-600 flex-1 font-mono font-bold">
            {vehicleDesc}
          </span>
        </div>
      </div>

      <div className="border border-slate-700 text-center text-xs">
        <div className="grid grid-cols-2 bg-slate-100 font-bold text-[10px] uppercase border-b border-slate-700 py-1">
          <div>Requested by:</div>
          <div>Approved by:</div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-slate-700 text-[10px] pt-8 print:pt-5 pb-2 print:pb-1.5 items-end">
          <div className="px-4 space-y-0.5 flex flex-col justify-end h-full">
            <div className="border-b border-slate-700 pb-0.5 font-bold uppercase text-[11px] min-h-[18px] whitespace-nowrap truncate">
              {driverName}
            </div>
            <span className="text-slate-500 block text-[9px] whitespace-nowrap truncate">
              Driver
            </span>
          </div>
          <div className="px-4 space-y-0.5 flex flex-col justify-end h-full">
            {record.approvalMode !== "paper" &&
              record.ris?.issuedBySignatureUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={record.ris.issuedBySignatureUrl}
                  alt="PGSO Signature"
                  className="h-8 max-w-[130px] mx-auto object-contain -mt-6 -mb-1 pointer-events-none select-none"
                />
              )}
            <div className="border-b border-slate-700 pb-0.5 font-bold uppercase text-[11px] min-h-[18px] whitespace-nowrap truncate">
              Head of PGSO
            </div>
            <span className="text-slate-500 block text-[9px] whitespace-nowrap truncate">
              Provincial General Services Office
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
