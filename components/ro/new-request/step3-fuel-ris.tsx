"use client";

import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { ArrowLeft, ArrowRight, PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { DocumentCoverCarousel } from "@/components/shared/document-cover-carousel";
import {
  InteractiveRisSheet,
  type RisSlipUnitItem,
} from "@/components/trip-tickets/shared/interactive-ris-sheet";
import { formatDate } from "@/lib/format-date";
import type { RoNewRequestInput } from "@/schemas/ro-request.schema";
import type { RoNewRequestOptions } from "@/types/ro.types";

interface Step3FuelRisProps {
  options: RoNewRequestOptions;
  onGoToStep: (step: number) => void;
  onProceedNext: () => void;
}

export function Step3FuelRis({
  options,
  onGoToStep,
  onProceedNext,
}: Step3FuelRisProps) {
  const {
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<RoNewRequestInput>();
  const [activeSlide, setActiveSlide] = useState(0);

  const values = watch();
  const allVehicles = [...options.officeVehicles, ...(options.poolVehicles || [])];
  const allDrivers = [...options.officeDrivers, ...(options.poolDrivers || [])];

  const unitList: RisSlipUnitItem[] =
    values.vehicleSource === "own"
      ? values.ownUnits.map((u, idx) => {
          const veh = allVehicles.find((v) => v.id === u.vehicleId);
          const drv = allDrivers.find((d) => d.id === u.driverId);
          const fieldName = `ownUnits.${idx}.fuelLiters` as const;
          return {
            id: `own-ris-${idx}`,
            inputId: fieldName,
            risNoLabel: "Pending PGSO",
            plateNo: veh?.plateNo || `Unit #${idx + 1}`,
            vehicleModel: veh ? `${veh.brand} ${veh.model}` : "Office Vehicle",
            driverName: drv?.fullName || "Assigned Driver",
            fuelType: veh?.fuelType || "Diesel",
            fuelLiters: u.fuelLiters,
            onFuelLitersChange: (val) => {
              setValue(fieldName, val, { shouldValidate: false });
              clearErrors(fieldName);
            },
            fuelError: errors.ownUnits?.[idx]?.fuelLiters?.message,
          };
        })
      : values.vehicleSource === "pool"
        ? values.poolUnits.map((u, idx) => {
            const veh = u.vehicleId ? allVehicles.find((v) => v.id === u.vehicleId) : null;
            const drv = u.driverId ? allDrivers.find((d) => d.id === u.driverId) : null;
            const fieldName = `poolUnits.${idx}.fuelLiters` as const;
            return {
              id: `pool-ris-${idx}`,
              inputId: fieldName,
              risNoLabel: "Pending PGSO",
              plateNo: veh?.plateNo || `PGSO Pool #${idx + 1}`,
              vehicleModel: veh ? `${veh.brand} ${veh.model}` : "PGSO Pool Vehicle",
              driverName: drv?.fullName || "PGSO Pool Driver",
              fuelType: veh?.fuelType || "Diesel",
              fuelLiters: u.fuelLiters,
              onFuelLitersChange: (val) => {
                setValue(fieldName, val, { shouldValidate: false });
                clearErrors(fieldName);
              },
              fuelError: errors.poolUnits?.[idx]?.fuelLiters?.message,
            };
          })
        : values.borrowedUnits.map((u, idx) => {
            const fieldName = `borrowedUnits.${idx}.fuelLiters` as const;
            return {
              id: `borrowed-ris-${idx}`,
              inputId: fieldName,
              risNoLabel: "Pending PGSO",
              plateNo: u.plateNo ? u.plateNo.toUpperCase() : `Borrowed #${idx + 1}`,
              vehicleModel: u.model || "External Vehicle",
              driverName: u.externalDriverName || "External Driver",
              fuelType: "Diesel",
              fuelLiters: u.fuelLiters,
              onFuelLitersChange: (val) => {
                setValue(fieldName, val, { shouldValidate: false });
                clearErrors(fieldName);
              },
              fuelError: errors.borrowedUnits?.[idx]?.fuelLiters?.message,
            };
          });

  const dateLabel = values.travelOrderDateIssued
    ? formatDate(values.travelOrderDateIssued)
    : values.departureDate
      ? formatDate(values.departureDate)
      : "";

  // Fit 2 RIS slips vertically per A4 bond paper
  const pageChunks: RisSlipUnitItem[][] = [];
  for (let i = 0; i < unitList.length; i += 2) {
    pageChunks.push(unitList.slice(i, i + 2));
  }

  const slides = pageChunks.map((chunk, pageIdx) => {
    const platesLabel = chunk.map((u) => u.plateNo).join(" & ");
    return {
      id: `ris-page-${pageIdx}`,
      badgeLabel: `RIS Sheet ${pageIdx + 1} of ${pageChunks.length} • ${platesLabel}`,
      content: (
        <InteractiveRisSheet
          officeName={options.officeName}
          officeCode={options.officeShort || "PGSO"}
          dateLabel={dateLabel}
          destination={values.destination?.trim() || "As Authorized (Confidential)"}
          purpose={values.purpose?.trim() || ""}
          chargeTo={values.chargeTo?.trim() || options.officeShort || "PGSO"}
          remarks={values.remarks || ""}
          units={chunk}
        />
      ),
    };
  });

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap max-w-[860px] mx-auto pb-6 mb-2">
        <p className="text-sm font-medium text-foreground">
          Enter the <strong>Fuel Quantity (Liters)</strong> directly on each slip. Up to 2 RIS slips fit on one A4 bond paper.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onGoToStep(2)}
          className="text-xs cursor-pointer"
        >
          <PencilSimple className="size-3.5 mr-1" />
          Edit Trip Ticket
        </Button>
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
          onClick={() => onGoToStep(2)}
          className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
        >
          <ArrowLeft className="size-4 mr-1.5" />
          Back
        </Button>
        <Button
          type="button"
          onClick={onProceedNext}
          className="h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer"
        >
          Review &amp; Preview Documents
          <ArrowRight className="size-4 ml-1.5" />
        </Button>
      </div>
    </section>
  );
}
