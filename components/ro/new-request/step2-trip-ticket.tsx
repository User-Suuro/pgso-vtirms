"use client";

import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { ArrowLeft, ArrowRight, PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { DocumentCoverCarousel } from "@/components/shared/document-cover-carousel";
import { InteractiveTripTicketSheet } from "@/components/trip-tickets/shared/interactive-trip-ticket-sheet";
import { formatDate } from "@/lib/format-date";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import type { RoNewRequestInput } from "@/schemas/ro-request.schema";
import type { RoNewRequestOptions } from "@/types/ro.types";

export interface BorrowedFileMap {
  agreement?: UploadedScanMeta | null;
  orcr?: UploadedScanMeta | null;
  license?: UploadedScanMeta | null;
}

interface Step2TripTicketProps {
  options: RoNewRequestOptions;
  isSameToLocked: boolean;
  onGoToStep: (step: number) => void;
  onProceedNext: () => void;
}

function inferMaxSeats(vehicleType?: string | null, explicit?: number): number {
  if (explicit && explicit > 0) return explicit;
  const t = (vehicleType || "").toLowerCase();
  if (t.includes("van") || t.includes("hiace") || t.includes("urvan") || t.includes("commuter")) return 15;
  if (t.includes("l300")) return 12;
  if (t.includes("mpv") || t.includes("innova") || t.includes("suv")) return 7;
  return 5;
}

export function Step2TripTicket({
  options,
  isSameToLocked,
  onGoToStep,
  onProceedNext,
}: Step2TripTicketProps) {
  const {
    watch,
    getValues,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<RoNewRequestInput>();
  const [activeSlide, setActiveSlide] = useState(0);

  const values = watch();
  const allVehicles = [...options.officeVehicles, ...(options.poolVehicles || [])];
  const allDrivers = [...options.officeDrivers, ...(options.poolDrivers || [])];

  const unitList =
    values.vehicleSource === "own"
      ? values.ownUnits.map((u, idx) => {
          const v = allVehicles.find((item) => item.id === u.vehicleId);
          const d = allDrivers.find((item) => item.id === u.driverId);
          return {
            id: `own-${idx}`,
            plateNo: v?.plateNo || `Unit #${idx + 1}`,
            vehicleModel: v ? `${v.brand} ${v.model}` : "",
            driverName: d?.fullName || "Assigned Driver",
            fuelType: v?.fuelType || "Diesel",
            fuelLiters: u.fuelLiters || "",
            maxSeats: inferMaxSeats(v?.vehicleType, v?.seatingCapacity),
          };
        })
      : values.vehicleSource === "pool"
        ? values.poolUnits.map((u, idx) => {
            const v = u.vehicleId ? allVehicles.find((item) => item.id === u.vehicleId) : null;
            const d = u.driverId ? allDrivers.find((item) => item.id === u.driverId) : null;
            return {
              id: `pool-${idx}`,
              plateNo: v?.plateNo || `Unit #${idx + 1}`,
              vehicleModel: v ? `${v.brand} ${v.model}` : "",
              driverName: d?.fullName || "Assigned Driver",
              fuelType: v?.fuelType || "Diesel",
              fuelLiters: u.fuelLiters || "",
              maxSeats: inferMaxSeats(v?.vehicleType, v?.seatingCapacity),
            };
          })
        : values.borrowedUnits.map((u, idx) => ({
            id: `borrowed-${idx}`,
            plateNo: u.plateNo ? u.plateNo.toUpperCase() : `Unit #${idx + 1}`,
            vehicleModel: u.model || "",
            driverName: u.externalDriverName || "External Driver",
            fuelType: "Diesel",
            fuelLiters: u.fuelLiters || "",
            maxSeats: inferMaxSeats(u.vehicleType),
          }));

  // Index 0 of officials is the Requestor (bottom left); indices 1+ are Passengers
  const requestorName = values.officials[0]?.name || "";
  const passengerRows =
    values.officials.length > 1
      ? values.officials.slice(1).map((o) => ({ name: o.name, designation: o.designation || "" }))
      : [{ name: "", designation: "" }];

  const totalConvoySeats = unitList.reduce((sum, u) => sum + u.maxSeats, 0) || 5;

  const handleRequestorChange = (val: string) => {
    const cur = getValues("officials");
    if (cur.length === 0) {
      setValue("officials", [{ name: val, designation: options.userPosition }]);
    } else {
      setValue("officials.0.name", val);
    }
    clearErrors("officials.0.name");
  };

  const handlePassengerChange = (pIdx: number, nameVal: string) => {
    const cur = [...getValues("officials")];
    if (cur.length === 0) {
      cur.push({ name: options.userName, designation: options.userPosition });
    }
    while (cur.length <= pIdx + 1) {
      cur.push({ name: "", designation: "" });
    }
    cur[pIdx + 1] = { ...cur[pIdx + 1], name: nameVal };
    setValue("officials", cur, { shouldValidate: false });
  };

  const handleAddPassenger = () => {
    if (passengerRows.length >= totalConvoySeats) return;
    const cur = [...getValues("officials")];
    if (cur.length === 0) {
      cur.push({ name: options.userName, designation: options.userPosition });
    }
    if (cur.length === 1) {
      cur.push({ name: "", designation: "" });
    }
    cur.push({ name: "", designation: "" });
    setValue("officials", cur, { shouldValidate: false });
  };

  const handleRemovePassenger = (pIdx: number) => {
    const cur = [...getValues("officials")];
    if (cur.length > pIdx + 1) {
      cur.splice(pIdx + 1, 1);
      setValue("officials", cur, { shouldValidate: false });
    }
  };

  const handleNext = () => {
    const cur = getValues("officials");
    const cleaned = cur.filter((o, i) => i === 0 || o.name.trim().length > 0);
    if (cleaned.length !== cur.length) {
      setValue("officials", cleaned, { shouldValidate: false });
    }
    onProceedNext();
  };

  const requestorError = errors.officials?.[0]?.name?.message;

  const slides = unitList.map((u, idx) => ({
    id: u.id,
    badgeLabel: `Trip Ticket ${idx + 1} of ${unitList.length} • ${u.plateNo}`,
    content: (
      <InteractiveTripTicketSheet
        officeName={options.officeName}
        officeShort={options.officeShort}
        issuanceDateLabel={
          values.travelOrderDateIssued
            ? formatDate(values.travelOrderDateIssued)
            : values.departureDate
              ? formatDate(values.departureDate)
              : ""
        }
        plateNo={u.plateNo}
        vehicleModel={u.vehicleModel}
        driverName={u.driverName}
        fuelType={u.fuelType}
        fuelLiters={u.fuelLiters}
        fuelQuantityHint="Inputted in Step 3"
        destination={values.destination?.trim() || "As Authorized (Confidential)"}
        purpose={values.purpose?.trim() || ""}
        chargeTo={values.chargeTo ?? (options.officeShort || options.officeName)}
        onChargeToChange={(val) => setValue("chargeTo", val)}
        poNumber={values.poNumber || ""}
        onPoNumberChange={(val) => setValue("poNumber", val)}
        requestorName={requestorName}
        onRequestorNameChange={handleRequestorChange}
        requestorError={requestorError}
        passengers={passengerRows}
        maxPassengers={totalConvoySeats}
        onPassengerChange={(pIdx, patch) => {
          if (patch.name !== undefined) handlePassengerChange(pIdx, patch.name);
        }}
        onAddPassenger={handleAddPassenger}
        onRemovePassenger={handleRemovePassenger}
        remarks={values.remarks || ""}
        onRemarksChange={(val) => setValue("remarks", val)}
        headSignatory={options.officeHeadName}
      />
    ),
  }));

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap max-w-[860px] mx-auto pb-4">
        <p className="text-xs sm:text-sm font-medium text-foreground">
          Pre-filled from Step 1. Edit <strong>Charge To</strong>, <strong>PO Number</strong>, <strong>Passengers</strong>, and optional <strong>Remarks</strong>.
        </p>
        {!isSameToLocked && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onGoToStep(1)}
            className="h-7 px-2.5 text-xs cursor-pointer shrink-0 whitespace-nowrap"
          >
            <PencilSimple className="size-3.5 mr-1" />
            Edit Step 1
          </Button>
        )}
      </div>

      <DocumentCoverCarousel
        slides={slides}
        activeIndex={activeSlide}
        onIndexChange={setActiveSlide}
        slideWidthPx={860}
      />

      <div className="max-w-[860px] mx-auto flex items-center justify-between gap-3 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onGoToStep(1)}
          className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
        >
          <ArrowLeft className="size-4 mr-1.5" />
          Back
        </Button>
        <Button
          type="button"
          onClick={handleNext}
          className="h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer"
        >
          Continue to Fuel Voucher (RIS)
          <ArrowRight className="size-4 ml-1.5" />
        </Button>
      </div>
    </section>
  );
}
