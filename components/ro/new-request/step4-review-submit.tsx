"use client";

import { useState } from "react";
import { useFormContext } from "react-hook-form";
import {
  ArrowLeft,
  Check,
  Eye,
  FileText,
  GasPump,
  PencilSimple,
  Ticket,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentCoverCarousel } from "@/components/shared/document-cover-carousel";
import { TravelOrderPreviewSheet } from "@/components/trip-tickets/print/travel-order-preview-sheet";
import { InteractiveTripTicketSheet } from "@/components/trip-tickets/shared/interactive-trip-ticket-sheet";
import {
  InteractiveRisSheet,
  type RisSlipUnitItem,
} from "@/components/trip-tickets/shared/interactive-ris-sheet";
import { formatDate, formatTime } from "@/lib/format-date";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import type { RoNewRequestInput } from "@/schemas/ro-request.schema";
import type { RoNewRequestOptions } from "@/types/ro.types";

interface Step4ReviewSubmitProps {
  options: RoNewRequestOptions;
  hasToScan: boolean;
  toScan?: UploadedScanMeta | null;
  extraDocScans?: Record<string, UploadedScanMeta | null>;
  isSameToLocked: boolean;
  isSubmitting: boolean;
  isEditing?: boolean;
  onGoToStep: (step: number) => void;
}

const DOC_TYPE_LABELS: Record<string, string> = {
  travel_order: "Travel Order",
  project_proposal: "Project Proposal",
  request_letter: "Request Letter",
};

export function Step4ReviewSubmit({
  options,
  hasToScan,
  toScan,
  extraDocScans = {},
  isSameToLocked,
  isSubmitting,
  isEditing = false,
  onGoToStep,
}: Step4ReviewSubmitProps) {
  const { watch, setValue } = useFormContext<RoNewRequestInput>();
  const [previewModal, setPreviewModal] = useState<"to" | "tt" | "ris" | null>(null);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);

  const values = watch();
  const allVehicles = [...options.officeVehicles, ...(options.poolVehicles || [])];
  const allDrivers = [...options.officeDrivers, ...(options.poolDrivers || [])];

  const cleanOfficials = values.officials.filter((o) => o.name.trim().length > 0);
  const requestorName = cleanOfficials[0]?.name || options.userName;
  const passengerRows = cleanOfficials.slice(1).map((o) => ({
    name: o.name.trim(),
    designation: o.designation || "",
  }));

  const unitSummaries =
    values.vehicleSource === "own"
      ? values.ownUnits.map((u, idx) => {
          const veh = allVehicles.find((v) => v.id === u.vehicleId);
          const drv = allDrivers.find((d) => d.id === u.driverId);
          return {
            id: `ro-u-${idx}`,
            plateNo: veh?.plateNo || `Unit #${idx + 1}`,
            vehicleModel: veh ? `${veh.brand} ${veh.model}` : "Office Vehicle",
            driverName: drv?.fullName || "Assigned Driver",
            fuelType: veh?.fuelType || "Diesel",
            liters: parseFloat(u.fuelLiters) || 0,
            litersStr: u.fuelLiters || "",
          };
        })
      : values.vehicleSource === "pool"
        ? values.poolUnits.map((u, idx) => {
            const veh = u.vehicleId ? allVehicles.find((v) => v.id === u.vehicleId) : null;
            const drv = u.driverId ? allDrivers.find((d) => d.id === u.driverId) : null;
            return {
              id: `ro-p-${idx}`,
              plateNo: veh?.plateNo || `PGSO Pool #${idx + 1}`,
              vehicleModel: veh ? `${veh.brand} ${veh.model}` : "PGSO Pool Vehicle",
              driverName: drv?.fullName || "PGSO Pool Driver",
              fuelType: veh?.fuelType || "Diesel",
              liters: parseFloat(u.fuelLiters) || 0,
              litersStr: u.fuelLiters || "",
            };
          })
        : values.borrowedUnits.map((u, idx) => ({
            id: `ro-b-${idx}`,
            plateNo: u.plateNo ? u.plateNo.toUpperCase() : `Borrowed #${idx + 1}`,
            vehicleModel: u.model || "External Vehicle",
            driverName: u.externalDriverName || "External Driver",
            fuelType: "Diesel",
            liters: parseFloat(u.fuelLiters) || 0,
            litersStr: u.fuelLiters || "",
          }));

  const totalLiters = unitSummaries.reduce((sum, u) => sum + u.liters, 0);
  const chargeToCode = values.chargeTo?.trim() || options.officeShort || "PGSO";
  const selectedDocTypes =
    values.selectedDocumentTypes && values.selectedDocumentTypes.length > 0
      ? values.selectedDocumentTypes
      : [values.documentType || "travel_order"];
  const primaryDocType = selectedDocTypes.includes("travel_order")
    ? "travel_order"
    : selectedDocTypes[0];
  const docLabel = selectedDocTypes
    .map((dt) => DOC_TYPE_LABELS[dt] || "Supporting Document")
    .join(" + ");
  const uploadedSupportingDocs = selectedDocTypes
    .map((dt) => {
      const scan = dt === primaryDocType ? toScan || null : extraDocScans[dt] || null;
      return {
        key: dt,
        label: DOC_TYPE_LABELS[dt] || "Supporting Document",
        scan,
      };
    })
    .filter((d): d is { key: "travel_order" | "project_proposal" | "request_letter"; label: string; scan: UploadedScanMeta } => Boolean(d.scan?.url));

  const approvingAuthorityText =
    values.approvingAuthority === "Other"
      ? values.approvingAuthorityOther?.trim() || "Other"
      : values.approvingAuthority || "Provincial Administrator";

  const travelDateRange = values.departureDate
    ? `${formatDate(values.departureDate)}${
        values.returnDate && values.returnDate !== values.departureDate
          ? ` – ${formatDate(values.returnDate)}`
          : ""
      }`
    : "—";

  const timeRangeLabel = `${formatTime(values.departureTime || "07:30")} – ${
    values.returnTimeUponCompletion
      ? "Upon completion"
      : formatTime(values.returnTime || "17:00")
  }`;

  const issuanceDateLabel = values.travelOrderDateIssued
    ? formatDate(values.travelOrderDateIssued)
    : values.departureDate
      ? formatDate(values.departureDate)
      : "";

  const ttSlides = unitSummaries.map((u, idx) => ({
    id: `step4-tt-${u.id}`,
    badgeLabel: `Trip Ticket ${idx + 1} of ${unitSummaries.length} • ${u.plateNo}`,
    content: (
      <InteractiveTripTicketSheet
        readOnly
        officeName={options.officeName}
        officeShort={options.officeShort}
        issuanceDateLabel={issuanceDateLabel}
        plateNo={u.plateNo}
        vehicleModel={u.vehicleModel}
        driverName={u.driverName}
        fuelType={u.fuelType}
        fuelLiters={u.litersStr}
        destination={values.destination?.trim() || "As Authorized (Confidential)"}
        purpose={values.purpose?.trim() || ""}
        chargeTo={chargeToCode}
        requestorName={requestorName}
        passengers={passengerRows}
        remarks={values.remarks || ""}
        headSignatory={options.officeHeadName}
      />
    ),
  }));

  const fuelUnits = unitSummaries.filter((u) => u.liters > 0);
  const risSlides = fuelUnits.map((u, idx) => {
    const baseItem: RisSlipUnitItem = {
      id: `step4-ris-${u.id}-1`,
      risNoLabel: "Pending PGSO",
      plateNo: u.plateNo,
      vehicleModel: u.vehicleModel,
      driverName: u.driverName,
      fuelType: u.fuelType,
      fuelLiters: u.litersStr,
      noFuelNeeded: false,
    };
    const duplicateItem: RisSlipUnitItem = {
      ...baseItem,
      id: `step4-ris-${u.id}-2`,
    };
    return {
      id: `step4-ris-page-${idx}`,
      badgeLabel: `RIS Sheet ${idx + 1} of ${fuelUnits.length} • ${u.plateNo}`,
      content: (
        <InteractiveRisSheet
          readOnly
          officeName={options.officeName}
          officeCode={options.officeShort || "PGSO"}
          dateLabel={issuanceDateLabel}
          destination={values.destination?.trim() || "As Authorized (Confidential)"}
          purpose={values.purpose?.trim() || ""}
          chargeTo={chargeToCode}
          remarks={values.remarks || ""}
          units={[baseItem, duplicateItem]}
        />
      ),
    };
  });

  const toPreviewSlides = uploadedSupportingDocs.map((doc, idx) => {
    const isPdf = doc.scan.filename.toLowerCase().endsWith(".pdf");
    return {
      id: `step4-to-${doc.key}`,
      badgeLabel: `${doc.label} (${idx + 1} of ${uploadedSupportingDocs.length})`,
      content: isPdf ? (
        <iframe
          src={doc.scan.url}
          title={doc.scan.filename}
          className="w-full h-[72vh] rounded border border-border bg-white"
        />
      ) : (
        <div className="flex flex-col items-center gap-2 bg-card p-3 rounded-lg border border-border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={doc.scan.url}
            alt={doc.scan.filename}
            className="max-h-[72vh] w-auto rounded border border-border shadow-sm bg-white object-contain"
          />
          <p className="text-xs font-medium text-muted-foreground">
            {doc.label}: {doc.scan.filename}
          </p>
        </div>
      ),
    };
  });

  const openPreview = (kind: "to" | "tt" | "ris") => {
    setPreviewSlideIdx(0);
    setPreviewModal(kind);
  };

  return (
    <section className="space-y-6">
      {/* 1. Approval Method */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Step 4: Review Summary &amp; Submit
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Review your Travel Details, Trip Ticket, and Fuel Voucher summaries below. Click Preview Document on any card to inspect the attachment or form before submitting.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            {
              key: "paper" as const,
              title: "Paper-Based Signatures",
              badge: "Default",
              desc: "Print the Trip Ticket and RIS with signature lines for wet-ink signing.",
            },
            {
              key: "digital" as const,
              title: "Digital Approval",
              badge: "In-System",
              desc: "Route digitally to your Office Head and GO / PA for approval before printing.",
            },
          ].map((item) => {
            const active = values.approvalMode === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setValue("approvalMode", item.key)}
                className={`text-left rounded-xl p-4 cursor-pointer transition-all ${
                  active
                    ? "border-2 border-primary bg-primary/5"
                    : "border border-border bg-background hover:bg-muted/30"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs sm:text-sm font-bold text-foreground">
                    {item.title}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                      active
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {item.badge}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Three Summary Cards: TO, TT, RIS */}
      <div className="grid grid-cols-1 gap-4">
        {/* Card 1: Travel Order / Supporting Document Summary */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-blue-50 text-primary border border-blue-200 dark:bg-blue-500/15 dark:border-blue-500/30 font-bold text-xs flex items-center justify-center shrink-0">
                TO
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  1. {docLabel} Summary
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {values.isEmergency
                    ? "Emergency Trip (Scan to follow)"
                    : uploadedSupportingDocs.length > 0
                      ? `Attached (${uploadedSupportingDocs.length}): ${uploadedSupportingDocs.map((d) => `${d.label} (${d.scan.filename})`).join(" • ")}`
                      : "Supporting document details"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!isSameToLocked && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onGoToStep(1)}
                  className="h-8 text-xs cursor-pointer"
                >
                  <PencilSimple className="size-3.5 mr-1" />
                  Edit
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openPreview("to")}
                className="h-8 text-xs font-semibold cursor-pointer"
              >
                <Eye className="size-3.5 mr-1.5" />
                Preview
              </Button>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <p className="text-[11px] text-muted-foreground">Destination</p>
              <p className="font-semibold text-foreground mt-0.5">
                {values.destination?.trim() || "As Authorized (Confidential)"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Schedule</p>
              <p className="font-semibold text-foreground mt-0.5">{travelDateRange}</p>
              <p className="text-[11px] text-muted-foreground">{timeRangeLabel}</p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Approving Authority</p>
              <p className="font-semibold text-foreground mt-0.5">{approvingAuthorityText}</p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Purpose</p>
              <p className="font-semibold text-foreground mt-0.5 line-clamp-2">
                {values.purpose?.trim() || "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: Driver's Trip Ticket Summary */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shrink-0">
                TT
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  2. Trip Ticket Summary
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {unitSummaries.length} {unitSummaries.length === 1 ? "Vehicle" : "Vehicles"} &bull; Charge To: {chargeToCode}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onGoToStep(2)}
                className="h-8 text-xs cursor-pointer"
              >
                <PencilSimple className="size-3.5 mr-1" />
                Edit
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openPreview("tt")}
                className="h-8 text-xs font-semibold cursor-pointer"
              >
                <Eye className="size-3.5 mr-1.5" />
                Preview
              </Button>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-[11px] text-muted-foreground">Vehicle &amp; Driver</p>
              <div className="mt-0.5 space-y-1">
                {unitSummaries.map((u) => (
                  <p key={u.id} className="font-semibold text-foreground">
                    {u.plateNo} <span className="font-normal text-muted-foreground">• {u.driverName}</span>
                  </p>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Requestor</p>
              <p className="font-semibold text-foreground mt-0.5">{requestorName}</p>
              {values.remarks?.trim() && (
                <p className="text-[11px] text-muted-foreground mt-1">
                  Remarks: {values.remarks.trim()}
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">
                Extra Passengers ({passengerRows.length})
              </p>
              <p className="font-semibold text-foreground mt-0.5">
                {passengerRows.length > 0
                  ? passengerRows.map((p) => p.name).join(", ")
                  : "None listed"}
              </p>
            </div>
          </div>
        </div>

        {/* Card 3: Fuel Voucher (RIS) Summary */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-amber-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                RIS
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  3. Fuel Voucher (RIS) Summary
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {fuelUnits.length === 0
                    ? "No fuel RIS requested — running on existing tank balance"
                    : `Total Requested: ${totalLiters} L • ${fuelUnits.length} ${fuelUnits.length === 1 ? "RIS Slip" : "RIS Slips"}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onGoToStep(3)}
                className="h-8 text-xs cursor-pointer"
              >
                <PencilSimple className="size-3.5 mr-1" />
                Edit
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openPreview("ris")}
                className="h-8 text-xs font-semibold cursor-pointer"
              >
                <Eye className="size-3.5 mr-1.5" />
                Preview
              </Button>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {unitSummaries.map((u) => (
              <div
                key={`ris-sum-${u.id}`}
                className="rounded-lg border border-border bg-muted/15 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground truncate">{u.plateNo}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {u.fuelType} &bull; {u.driverName}
                  </p>
                </div>
                <span className="font-mono font-bold text-foreground shrink-0">
                  {u.liters > 0 ? `${u.liters} L` : "No fuel"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Action Bar */}
      <div className="rounded-xl border border-border bg-card px-5 sm:px-7 py-4 flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={() => onGoToStep(3)}
          className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
        >
          <ArrowLeft className="size-4 mr-1.5" />
          Back
        </Button>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer"
        >
          <Check className="size-4 mr-1.5" />
          {isSubmitting
            ? "Submitting..."
            : isEditing
              ? "Save & Resubmit Request"
              : "Submit Request"}
        </Button>
      </div>

      {/* Document Preview Modal */}
      <Dialog
        open={previewModal !== null}
        onOpenChange={(open) => {
          if (!open) setPreviewModal(null);
        }}
      >
        <DialogContent className="max-w-[96vw] sm:max-w-[980px] max-h-[92vh] overflow-y-auto p-0 gap-0">
          <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20">
            <DialogTitle className="text-base font-bold text-foreground">
              {previewModal === "to"
                ? `${docLabel} Preview`
                : previewModal === "tt"
                  ? "Driver's Trip Ticket Preview"
                  : "Requisition and Issue Slip (RIS) Preview"}
            </DialogTitle>
          </DialogHeader>

          <div className="p-4 sm:p-6 bg-muted/30">
            {previewModal === "to" && (
              toPreviewSlides.length > 0 ? (
                <DocumentCoverCarousel
                  slides={toPreviewSlides}
                  activeIndex={previewSlideIdx}
                  onIndexChange={setPreviewSlideIdx}
                  slideWidthPx={860}
                />
              ) : (
                <div className="py-12 px-6 text-center space-y-2 rounded-xl border border-dashed border-border bg-card">
                  <FileText className="size-8 mx-auto text-muted-foreground" />
                  <p className="text-sm font-semibold text-foreground">
                    No Uploaded Supporting Document Yet
                  </p>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    {values.isEmergency
                      ? "Emergency trip selected — the signed Travel Order scan will be uploaded to follow."
                      : "Go back to Step 1 to attach a photo or PDF of your signed supporting document."}
                  </p>
                </div>
              )
            )}

            {previewModal === "tt" && (
              <DocumentCoverCarousel
                slides={ttSlides}
                activeIndex={previewSlideIdx}
                onIndexChange={setPreviewSlideIdx}
                slideWidthPx={860}
              />
            )}

            {previewModal === "ris" && (
              <DocumentCoverCarousel
                slides={risSlides}
                activeIndex={previewSlideIdx}
                onIndexChange={setPreviewSlideIdx}
                slideWidthPx={860}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
