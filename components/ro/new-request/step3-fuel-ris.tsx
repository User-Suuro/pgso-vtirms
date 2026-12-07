"use client";

import { useState } from "react";
import { useFormContext } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  GasPump,
  Info,
  PencilSimple,
  Prohibit,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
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

const SINGLE_DEST_ROUND_TRIP_KM: { key: string; label: string; km: number }[] = [
  { key: "daet", label: "Daet", km: 10 },
  { key: "talisay", label: "Talisay", km: 16 },
  { key: "mercedes", label: "Mercedes", km: 18 },
  { key: "basud", label: "Basud", km: 20 },
  { key: "vinzons", label: "Vinzons", km: 22 },
  { key: "san vicente", label: "San Vicente", km: 26 },
  { key: "san lorenzo ruiz", label: "San Lorenzo Ruiz", km: 36 },
  { key: "labo", label: "Labo", km: 40 },
  { key: "paracale", label: "Paracale", km: 90 },
  { key: "jose panganiban", label: "Jose Panganiban", km: 100 },
  { key: "capalonga", label: "Capalonga", km: 150 },
  { key: "santa elena", label: "Santa Elena", km: 180 },
  { key: "naga", label: "Naga City", km: 200 },
  { key: "legazpi", label: "Legazpi City", km: 360 },
  { key: "manila", label: "Metro Manila", km: 680 },
];

function estimateSingleDestinationFuel(destinationRaw: string | undefined): {
  label: string;
  liters: number;
} | null {
  const dest = (destinationRaw || "").trim();
  if (!dest || dest.includes("/")) return null;
  const lower = dest.toLowerCase();
  const match = SINGLE_DEST_ROUND_TRIP_KM.find((d) => lower.includes(d.key));
  if (!match) return null;
  return {
    label: match.label,
    liters: Math.max(1, Number((match.km / 8).toFixed(1))),
  };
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
  const [activeUnitIdx, setActiveUnitIdx] = useState(0);
  const [dismissedTankTip, setDismissedTankTip] = useState<Record<string, boolean>>({});
  const [dismissedOverflowTip, setDismissedOverflowTip] = useState<Record<string, boolean>>({});
  const [isEditingFuel, setIsEditingFuel] = useState(false);

  const values = watch();
  const allVehicles = [...options.officeVehicles, ...(options.poolVehicles || [])];
  const allDrivers = [...options.officeDrivers, ...(options.poolDrivers || [])];

  const unitEntries =
    values.vehicleSource === "own"
      ? values.ownUnits.map((u, idx) => {
          const veh = allVehicles.find((v) => v.id === u.vehicleId);
          const drv = allDrivers.find((d) => d.id === u.driverId);
          const fieldName = `ownUnits.${idx}.fuelLiters` as const;
          const noFuelFieldName = `ownUnits.${idx}.noFuelNeeded` as const;
          return {
            id: `own-ris-${idx}`,
            inputId: fieldName,
            plateNo: veh?.plateNo || `Unit #${idx + 1}`,
            vehicleModel: veh ? `${veh.brand} ${veh.model}` : "Office Vehicle",
            driverName: drv?.fullName || "Assigned Driver",
            fuelType: veh?.fuelType || "Diesel",
            fuelLiters: u.fuelLiters,
            noFuelNeeded: Boolean(u.noFuelNeeded),
            fuelBalance: parseFloat(veh?.fuelBalanceLiters || "0") || 0,
            tankCapacity: parseFloat(veh?.tankCapacityLiters || "60") || 60,
            fuelError: errors.ownUnits?.[idx]?.fuelLiters?.message,
            onFuelLitersChange: (val: string) => {
              setValue(fieldName, val, { shouldValidate: false });
              clearErrors(fieldName);
            },
            onToggleNoFuel: (checked: boolean) => {
              setValue(noFuelFieldName, checked, { shouldValidate: false });
              if (checked) {
                setValue(fieldName, "0", { shouldValidate: false });
                clearErrors(fieldName);
              } else if (!u.fuelLiters || parseFloat(u.fuelLiters) <= 0) {
                setValue(fieldName, "", { shouldValidate: false });
              }
            },
          };
        })
      : values.vehicleSource === "pool"
        ? values.poolUnits.map((u, idx) => {
            const veh = u.vehicleId ? allVehicles.find((v) => v.id === u.vehicleId) : null;
            const drv = u.driverId ? allDrivers.find((d) => d.id === u.driverId) : null;
            const fieldName = `poolUnits.${idx}.fuelLiters` as const;
            const noFuelFieldName = `poolUnits.${idx}.noFuelNeeded` as const;
            return {
              id: `pool-ris-${idx}`,
              inputId: fieldName,
              plateNo: veh?.plateNo || `PGSO Pool #${idx + 1}`,
              vehicleModel: veh ? `${veh.brand} ${veh.model}` : "PGSO Pool Vehicle",
              driverName: drv?.fullName || "PGSO Pool Driver",
              fuelType: veh?.fuelType || "Diesel",
              fuelLiters: u.fuelLiters,
              noFuelNeeded: Boolean(u.noFuelNeeded),
              fuelBalance: parseFloat(veh?.fuelBalanceLiters || "0") || 0,
              tankCapacity: parseFloat(veh?.tankCapacityLiters || "60") || 60,
              fuelError: errors.poolUnits?.[idx]?.fuelLiters?.message,
              onFuelLitersChange: (val: string) => {
                setValue(fieldName, val, { shouldValidate: false });
                clearErrors(fieldName);
              },
              onToggleNoFuel: (checked: boolean) => {
                setValue(noFuelFieldName, checked, { shouldValidate: false });
                if (checked) {
                  setValue(fieldName, "0", { shouldValidate: false });
                  clearErrors(fieldName);
                } else if (!u.fuelLiters || parseFloat(u.fuelLiters) <= 0) {
                  setValue(fieldName, "", { shouldValidate: false });
                }
              },
            };
          })
        : values.borrowedUnits.map((u, idx) => {
            const fieldName = `borrowedUnits.${idx}.fuelLiters` as const;
            const noFuelFieldName = `borrowedUnits.${idx}.noFuelNeeded` as const;
            return {
              id: `borrowed-ris-${idx}`,
              inputId: fieldName,
              plateNo: u.plateNo ? u.plateNo.toUpperCase() : `Borrowed #${idx + 1}`,
              vehicleModel: u.model || "External Vehicle",
              driverName: u.externalDriverName || "External Driver",
              fuelType: "Diesel",
              fuelLiters: u.fuelLiters,
              noFuelNeeded: Boolean(u.noFuelNeeded),
              fuelBalance: 0,
              tankCapacity: 60,
              fuelError: errors.borrowedUnits?.[idx]?.fuelLiters?.message,
              onFuelLitersChange: (val: string) => {
                setValue(fieldName, val, { shouldValidate: false });
                clearErrors(fieldName);
              },
              onToggleNoFuel: (checked: boolean) => {
                setValue(noFuelFieldName, checked, { shouldValidate: false });
                if (checked) {
                  setValue(fieldName, "0", { shouldValidate: false });
                  clearErrors(fieldName);
                } else if (!u.fuelLiters || parseFloat(u.fuelLiters) <= 0) {
                  setValue(fieldName, "", { shouldValidate: false });
                }
              },
            };
          });

  const safeIdx = Math.min(activeUnitIdx, Math.max(0, unitEntries.length - 1));
  const activeUnit = unitEntries[safeIdx];

  const dateLabel = values.travelOrderDateIssued
    ? formatDate(values.travelOrderDateIssued)
    : values.departureDate
      ? formatDate(values.departureDate)
      : "";

  const singleDestEst = estimateSingleDestinationFuel(values.destination);
  const remainingSpace = activeUnit
    ? Math.max(0, activeUnit.tankCapacity - activeUnit.fuelBalance)
    : 60;
  const requestedNum = activeUnit ? parseFloat(activeUnit.fuelLiters || "0") || 0 : 0;
  const exceedsTankSpace =
    Boolean(activeUnit) &&
    !activeUnit.noFuelNeeded &&
    requestedNum > 0 &&
    remainingSpace > 0 &&
    requestedNum > remainingSpace;

  const slipItems: RisSlipUnitItem[] = activeUnit
    ? exceedsTankSpace && !isEditingFuel
      ? [
          {
            id: `${activeUnit.id}-1`,
            inputId: activeUnit.inputId,
            risNoLabel: "Pending PGSO",
            plateNo: activeUnit.plateNo,
            vehicleModel: activeUnit.vehicleModel,
            driverName: activeUnit.driverName,
            fuelType: activeUnit.fuelType,
            fuelLiters: remainingSpace.toFixed(1),
            onFuelLitersChange: activeUnit.onFuelLitersChange,
            onFuelFocus: () => setIsEditingFuel(true),
            onFuelBlur: () => setIsEditingFuel(false),
            fuelError: activeUnit.fuelError,
          },
          {
            id: `${activeUnit.id}-2`,
            risNoLabel: "Pending PGSO",
            plateNo: activeUnit.plateNo,
            vehicleModel: activeUnit.vehicleModel,
            driverName: activeUnit.driverName,
            fuelType: activeUnit.fuelType,
            fuelLiters: Math.max(0.5, requestedNum - remainingSpace).toFixed(1),
          },
        ]
      : [
          {
            id: activeUnit.id,
            inputId: activeUnit.inputId,
            risNoLabel: "Pending PGSO",
            plateNo: activeUnit.plateNo,
            vehicleModel: activeUnit.vehicleModel,
            driverName: activeUnit.driverName,
            fuelType: activeUnit.fuelType,
            fuelLiters: activeUnit.fuelLiters,
            onFuelLitersChange: activeUnit.onFuelLitersChange,
            onFuelFocus: () => setIsEditingFuel(true),
            onFuelBlur: () => setIsEditingFuel(false),
            fuelError: activeUnit.fuelError,
          },
        ]
    : [];

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap max-w-[860px] mx-auto">
        <p className="text-sm font-medium text-foreground">
          Enter the <strong>Fuel Quantity (Liters)</strong> on the RIS slip, or toggle{" "}
          <strong>No RIS Needed</strong> if the tank already has enough fuel.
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

      {/* Vehicle Tab Switcher (centered) */}
      {unitEntries.length > 1 && (
        <div className="max-w-[860px] mx-auto flex items-center justify-center gap-2 flex-wrap">
          {unitEntries.map((u, idx) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setActiveUnitIdx(idx)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                safeIdx === idx
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              RIS {idx + 1}: {u.plateNo}
              {u.noFuelNeeded ? " (No RIS)" : u.fuelLiters ? ` (${u.fuelLiters} L)` : ""}
            </button>
          ))}
        </div>
      )}

      {/* Tank Balance, Single-Destination Soft Check, & No-RIS Toggle */}
      {activeUnit && (
        <div className="max-w-[860px] mx-auto space-y-3">
          <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <GasPump className="size-4" />
              </div>
              <div className="text-xs space-y-0.5">
                <p className="font-bold text-foreground">
                  {activeUnit.plateNo} &bull; Balance in Tank:{" "}
                  <span className="font-mono text-primary">
                    {activeUnit.fuelBalance.toFixed(1)} L
                  </span>{" "}
                  / {activeUnit.tankCapacity.toFixed(1)} L Max
                </p>
                <p className="text-muted-foreground">
                  Remaining tank space: {remainingSpace.toFixed(1)} L
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer shrink-0">
              <span className="text-xs font-semibold text-foreground">
                No RIS Needed (Use Tank Balance)
              </span>
              <Switch
                checked={activeUnit.noFuelNeeded}
                onCheckedChange={activeUnit.onToggleNoFuel}
              />
            </label>
          </div>

          {singleDestEst &&
            activeUnit.fuelBalance >= singleDestEst.liters &&
            !dismissedTankTip[activeUnit.id] && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 dark:border-primary/30 dark:bg-primary/10 px-4 py-3 text-xs text-blue-900 dark:text-blue-200 flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Info className="size-4 text-primary shrink-0 mt-0.5" />
                  <p>
                    <strong>{activeUnit.plateNo}</strong> has{" "}
                    <strong>{activeUnit.fuelBalance.toFixed(1)} L</strong> in the tank (~{singleDestEst.liters} L est. round trip to{" "}
                    <strong>{singleDestEst.label}</strong>). Turn on{" "}
                    <strong>No RIS Needed</strong> above, or keep it off to request fuel.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss tank balance notice"
                  title="Dismiss"
                  onClick={() =>
                    setDismissedTankTip((prev) => ({ ...prev, [activeUnit.id]: true }))
                  }
                  className="size-6 rounded-md text-blue-700/70 hover:text-blue-900 hover:bg-blue-200/50 inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

          {exceedsTankSpace && !dismissedOverflowTip[activeUnit.id] && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <Info className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  Requested <strong>{requestedNum.toFixed(1)} L</strong> exceeds remaining tank space (
                  <strong>{remainingSpace.toFixed(1)} L</strong>). Auto-split into 2 RIS slips (
                  {remainingSpace.toFixed(1)} L tank fill +{" "}
                  {Math.max(0.5, requestedNum - remainingSpace).toFixed(1)} L refueling slip).
                </p>
              </div>
              <button
                type="button"
                aria-label="Dismiss multi-RIS notice"
                title="Dismiss"
                onClick={() =>
                  setDismissedOverflowTip((prev) => ({ ...prev, [activeUnit.id]: true }))
                }
                className="size-6 rounded-md text-amber-800/70 hover:text-amber-950 hover:bg-amber-500/20 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* RIS Document Preview OR No-RIS Prompt */}
      {activeUnit?.noFuelNeeded ? (
        <div className="max-w-[860px] mx-auto rounded-xl bg-muted/30 py-14 px-6 text-center space-y-3">
          <div className="relative size-12 mx-auto flex items-center justify-center text-muted-foreground">
            <GasPump className="size-7" />
            <Prohibit className="size-12 absolute inset-0 text-muted-foreground/70" />
          </div>
          <h3 className="text-base font-bold text-foreground">
            No RIS Needed for {activeUnit.plateNo} — Trip Ticket Only
          </h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
            This unit will run on its existing tank balance ({activeUnit.fuelBalance.toFixed(1)} L). No RIS slip will be generated — you can proceed to the next step.
          </p>
        </div>
      ) : (
        <div className="max-w-[860px] mx-auto">
          <InteractiveRisSheet
            officeName={options.officeName}
            officeCode={options.officeShort || "PGSO"}
            dateLabel={dateLabel}
            destination={values.destination?.trim() || "As Authorized (Confidential)"}
            purpose={values.purpose?.trim() || ""}
            chargeTo={values.chargeTo?.trim() || options.officeShort || "PGSO"}
            remarks={values.remarks || ""}
            units={slipItems}
          />
        </div>
      )}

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
