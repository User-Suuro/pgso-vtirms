"use client";

import { useState } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  Car,
  Check,
  Info,
  PencilSimple,
  Plus,
  User,
  Users,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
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
  alreadySubmittedCount?: number;
  borrowedFiles: Record<number, BorrowedFileMap>;
  onBorrowedFileChange: (index: number, patch: Partial<BorrowedFileMap>) => void;
  onGoToStep: (step: number) => void;
  onProceedNext: () => void;
}

const TERRAIN_OPTIONS = [
  "Paved National Highway / Daet Town Center",
  "Rough Mountain / Unpaved Interior (Capalonga / Labo)",
  "Coastal / Sandy Access Road (Mercedes Fish Port / Paracale)",
  "Severe Weather / Flood-Prone Terrain",
];

const POOL_VEHICLE_TYPES = [
  "Passenger Van (12-15 Seaters • HiAce)",
  "Multi-Purpose Vehicle (MPV 7-Seater • Innova)",
  "Utility Pick-up 4x4 (Hilux / D-Max)",
  "Cargo Truck / Stake Truck (Isuzu Heavy Transport)",
];

const BORROWED_VEHICLE_TYPES = [
  "15-Seater Passenger Van",
  "4x4 Utility Pick-up",
  "Multi-Purpose Vehicle (MPV)",
  "Cargo Truck / Stake Bed",
  "Emergency / Tactical Patrol",
];

function inferVehicleSeatCapacity(vehicleType?: string | null): number {
  const t = (vehicleType || "").toLowerCase();
  if (t.includes("15") || t.includes("van") || t.includes("hiace") || t.includes("commuter")) {
    return 15;
  }
  if (t.includes("mpv") || t.includes("innova") || t.includes("suv") || t.includes("7")) {
    return 7;
  }
  if (t.includes("truck") || t.includes("stake")) {
    return 3;
  }
  return 5;
}

export function Step2TripTicket({
  options,
  isSameToLocked,
  alreadySubmittedCount = 0,
  borrowedFiles,
  onBorrowedFileChange,
  onGoToStep,
  onProceedNext,
}: Step2TripTicketProps) {
  const { control, watch, setValue, clearErrors } = useFormContext<RoNewRequestInput>();
  const [reliefOpen, setReliefOpen] = useState<Record<string, boolean>>({});
  const [isConvoyGuideOpen, setIsConvoyGuideOpen] = useState(false);

  const ownArray = useFieldArray({ control, name: "ownUnits" });
  const poolArray = useFieldArray({ control, name: "poolUnits" });
  const borrowedArray = useFieldArray({ control, name: "borrowedUnits" });

  const officials = watch("officials");
  const isEmergency = watch("isEmergency");
  const travelOrderNo = watch("travelOrderNo");
  const destination = watch("destination");
  const departureDate = watch("departureDate");
  const departureTime = watch("departureTime");
  const returnTime = watch("returnTime");
  const vehicleSource = watch("vehicleSource");
  const poolProvision = watch("poolProvision");
  const ownUnits = watch("ownUnits");
  const poolUnits = watch("poolUnits");
  const borrowedUnits = watch("borrowedUnits");

  const nextSerialPreview = `${options.officeShort}-${options.yearShort}-${String(
    options.nextSequenceNumber
  ).padStart(4, "0")}`;

  const defaultDriverId = options.officeDrivers[0]?.id ?? 0;

  const maxCap = options.maxConvoyUnitsCap ?? 5;
  const remainingCap = Math.max(1, maxCap - alreadySubmittedCount);
  const availPoolVehicles = options.availablePoolVehiclesCount ?? maxCap;
  const availPoolDrivers = options.availablePoolDriversCount ?? maxCap;
  const eligibleOfficeDriversCount = options.officeDrivers.filter(
    (d) => !d.isLicenseExpired
  ).length;

  const maxPoolUnits = Math.max(
    1,
    poolProvision === "driver"
      ? Math.min(remainingCap, Math.max(1, options.officeVehicles.length))
      : remainingCap
  );
  const maxOwnUnits = Math.max(
    1,
    Math.min(remainingCap, options.officeVehicles.length)
  );
  const maxBorrowedUnits = remainingCap;

  const unitCountForSeats =
    vehicleSource === "own"
      ? ownUnits.length
      : vehicleSource === "pool"
        ? poolUnits.length
        : borrowedUnits.length;

  const seatBadgeInfo = (() => {
    const paxCount = officials.length;
    const paxWord = paxCount === 1 ? "Official" : "Officials";
    if (unitCountForSeats > 1) {
      return {
        tone: "primary" as const,
        label: `Convoy Active (${unitCountForSeats} Units • ${paxCount} ${paxWord})`,
      };
    }
    if (vehicleSource === "own") {
      const selectedVeh = options.officeVehicles.find(
        (v) => v.id === ownUnits[0]?.vehicleId && (ownUnits[0]?.vehicleId ?? 0) > 0
      );
      if (!selectedVeh) {
        return {
          tone: "neutral" as const,
          label: `${paxCount} ${paxWord} Listed • Select Vehicle`,
        };
      }
      const cap = inferVehicleSeatCapacity(selectedVeh.vehicleType);
      return {
        tone: paxCount <= cap ? ("emerald" as const) : ("destructive" as const),
        label: `${paxCount} of ${cap} Seats Occupied`,
      };
    }
    if (vehicleSource === "pool") {
      if (poolProvision === "driver") {
        const selectedVeh = options.officeVehicles.find(
          (v) => v.id === poolUnits[0]?.vehicleId && (poolUnits[0]?.vehicleId ?? 0) > 0
        );
        if (!selectedVeh) {
          return {
            tone: "neutral" as const,
            label: `${paxCount} ${paxWord} Listed • Select Vehicle`,
          };
        }
        const cap = inferVehicleSeatCapacity(selectedVeh.vehicleType);
        return {
          tone: paxCount <= cap ? ("emerald" as const) : ("destructive" as const),
          label: `${paxCount} of ${cap} Seats Occupied`,
        };
      }
      const reqSeats = poolUnits[0]?.seaterCount;
      if (!reqSeats || reqSeats <= 0) {
        return {
          tone: "neutral" as const,
          label: `${paxCount} ${paxWord} Listed • Enter Seating Capacity`,
        };
      }
      return {
        tone: paxCount <= reqSeats ? ("primary" as const) : ("destructive" as const),
        label: `${paxCount} ${paxWord} • Requesting ${reqSeats}-Seater Pool Unit`,
      };
    }
    const borrowedPlate = borrowedUnits[0]?.plateNo?.trim();
    if (!borrowedPlate) {
      return {
        tone: "neutral" as const,
        label: `${paxCount} ${paxWord} Listed • Enter Borrowed Vehicle`,
      };
    }
    const cap = inferVehicleSeatCapacity(borrowedUnits[0]?.vehicleType);
    return {
      tone: paxCount <= cap ? ("emerald" as const) : ("destructive" as const),
      label: `${paxCount} of ${cap} Seats Occupied`,
    };
  })();

  const toggleRelief = (key: string) =>
    setReliefOpen((prev) => ({ ...prev, [key]: !prev[key] }));

  const baselineRoundTripStr = Math.max(
    0.5,
    Number((((watch("baselineFuelLiters") ?? 5.3) * 2)).toFixed(1))
  ).toFixed(1);

  const formatDriverOptionLabel = (d: {
    fullName: string;
    dutyStatus: string;
    isLicenseExpired?: boolean;
  }) => {
    const statusText = d.isLicenseExpired
      ? "Expired License"
      : d.dutyStatus === "on_duty"
        ? "On-Duty"
        : d.dutyStatus === "standby"
          ? "Standby"
          : d.dutyStatus === "on_leave"
            ? "On Leave"
            : d.dutyStatus;
    return `${d.fullName} (${statusText})`;
  };

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Car className="size-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-foreground">
                Step 2: Driver&apos;s Trip Ticket Configuration
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                Vehicle assignment, driver roster, and independent office trip control numbering.
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
              Office Control No.
            </span>
            <span className="text-xs font-mono font-bold text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-md inline-block">
              {nextSerialPreview}
            </span>
          </div>
        </div>

        {/* Linked TO Anchor Banner */}
        <div className="p-3.5 rounded-lg bg-primary/5 border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="font-bold text-foreground">Linked to Travel Order:</span>
            <span className="font-mono text-primary font-bold">
              {isEmergency ? "FOLLOW-UP TO DUE" : travelOrderNo || "Pending TO"}
            </span>
            <span className="text-muted-foreground hidden sm:inline">
              ({departureDate} &bull; {departureTime} to {returnTime} &bull;{" "}
              {destination || "Camarines Norte"})
            </span>
          </div>
          {!isSameToLocked && (
            <button
              type="button"
              onClick={() => onGoToStep(1)}
              title="Edit Travel Order Details"
              className="p-1.5 rounded-md hover:bg-primary/10 text-primary transition-colors cursor-pointer self-start sm:self-auto"
            >
              <PencilSimple className="size-4" />
            </button>
          )}
        </div>

        {/* Authorized Passengers & Traveling Manifest */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold text-foreground">
              Authorized Passengers &amp; Traveling Manifest{" "}
              <span className="text-destructive">*</span>
            </label>
            <span
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 border ${
                seatBadgeInfo.tone === "primary"
                  ? "bg-primary/10 text-primary border-primary/20"
                  : seatBadgeInfo.tone === "emerald"
                    ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20"
                    : seatBadgeInfo.tone === "destructive"
                      ? "bg-destructive/10 text-destructive border-destructive/20"
                      : "bg-muted text-muted-foreground border-border"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  seatBadgeInfo.tone === "primary"
                    ? "bg-primary"
                    : seatBadgeInfo.tone === "emerald"
                      ? "bg-emerald-500"
                      : seatBadgeInfo.tone === "destructive"
                        ? "bg-destructive"
                        : "bg-muted-foreground"
                }`}
              />
              <span>{seatBadgeInfo.label}</span>
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              {officials.map((person, idx) => (
                <span
                  key={`${person.name}-${idx}`}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                    idx === 0
                      ? "border-primary/25 bg-primary/10 text-primary"
                      : "border-border bg-card text-foreground"
                  }`}
                >
                  <User className="size-3.5" />
                  <span>
                    {person.name || `Passenger ${idx + 1}`}{" "}
                    {person.designation ? `(${person.designation})` : ""}
                  </span>
                  {idx === 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-bold">
                      Lead
                    </span>
                  )}
                </span>
              ))}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-t border-border/60 text-[11px] text-muted-foreground">
              <span>
                All names automatically generate signature lines on the official COA Driver&apos;s Trip Ticket.
              </span>
              {!isSameToLocked && (
                <button
                  type="button"
                  onClick={() => onGoToStep(1)}
                  className="text-[11px] font-bold text-primary hover:underline cursor-pointer self-start sm:self-auto"
                >
                  Manage Roster in Step 1
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Vehicle Sourcing Method (Unnumbered Cards per defense-feedback.md) */}
        <div className="space-y-3">
          <div>
            <label className="text-xs font-bold text-foreground">
              Vehicle Sourcing Method <span className="text-destructive">*</span>
            </label>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Select how your office will fulfill the transport requirement for this travel mission.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                key: "own" as const,
                badge: "Permanent",
                title: "Office's Own Assigned Vehicle",
                desc: `Units permanently allocated to the ${options.officeShort} motorpool inventory.`,
              },
              {
                key: "pool" as const,
                badge: "Central Pool",
                title: "Request PGSO Central Pool",
                desc: "Request central motorpool dispatch when office units or drivers are occupied.",
              },
              {
                key: "borrowed" as const,
                badge: "Inter-Agency",
                title: "Borrowed / External Agency",
                desc: "Units borrowed from external entities outside capitol (e.g. PNP, DPWH) via MOA.",
              },
            ].map((item) => {
              const active = vehicleSource === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    clearErrors([
                      "poolReason",
                      "poolTerrain",
                      "ownUnits",
                      "poolUnits",
                      "borrowedUnits",
                    ]);
                    setValue("vehicleSource", item.key, { shouldValidate: false });
                  }}
                  className={`text-left relative rounded-xl p-4 cursor-pointer transition-all flex flex-col justify-between ${
                    active
                      ? "border-2 border-primary bg-primary/5 shadow-xs"
                      : "border border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                          active
                            ? "text-primary bg-primary/15"
                            : "text-muted-foreground bg-muted"
                        }`}
                      >
                        {item.badge}
                      </span>
                      <span
                        className={`size-4 rounded-full border-2 flex items-center justify-center ${
                          active
                            ? "border-primary bg-primary"
                            : "border-border bg-card"
                        }`}
                      >
                        {active && <span className="size-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-foreground mt-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* DETAIL A: Office's Own Assigned Vehicle */}
        {vehicleSource === "own" && (
          <div className="space-y-4">
            {options.officeVehicles.length === 0 ? (
              <div className="p-5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs space-y-2">
                <p className="font-bold text-foreground">
                  No dedicated vehicles currently assigned to {options.officeShort}.
                </p>
                <p className="text-muted-foreground">
                  Select <strong>Request PGSO Central Pool</strong> or{" "}
                  <strong>Borrowed / External Agency</strong> above to dispatch transport for this mission.
                </p>
              </div>
            ) : (
              <>
                {ownArray.fields.map((fieldItem, idx) => {
                  const selectedVeh = options.officeVehicles.find(
                    (v) => v.id === ownUnits[idx]?.vehicleId
                  );
                  const isHold =
                    selectedVeh?.ltoExpiryLabel === "Compliance Hold" ||
                    selectedVeh?.status === "unserviceable" ||
                    selectedVeh?.status === "under_repair" ||
                    selectedVeh?.status === "condemned" ||
                    selectedVeh?.status === "inactive";
                  const selectedDrv = options.officeDrivers.find(
                    (d) => d.id === ownUnits[idx]?.driverId
                  );
                  const reliefKey = `own-${idx}`;
                  const seqNo = `${options.officeShort}-${options.yearShort}-${String(
                    options.nextSequenceNumber + idx
                  ).padStart(4, "0")}`;

                  return (
                    <div
                      key={fieldItem.id}
                      className="p-4 sm:p-5 rounded-xl border border-primary/20 bg-card space-y-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between pb-2.5 border-b border-border">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-bold">
                            Vehicle Unit #{idx + 1}
                          </span>
                          <span className="text-xs font-bold text-foreground">
                            {idx === 0
                              ? "Lead / Primary Vehicle"
                              : idx === 1
                                ? "Companion Vehicle"
                                : "Support / Cargo Vehicle"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded">
                            {seqNo}
                          </span>
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => ownArray.remove(idx)}
                              className="text-[10px] font-semibold text-destructive hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <FormField
                            control={control}
                            name={`ownUnits.${idx}.vehicleId`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs font-bold flex items-center gap-1.5">
                                  <Car className="size-4 text-primary" />
                                  <span>Select {options.officeShort} Assigned Vehicle</span>
                                  <span className="text-destructive">*</span>
                                </FormLabel>
                                <Select
                                  value={field.value ? String(field.value) : ""}
                                  onValueChange={(val) => {
                                    const num = val ? parseInt(val, 10) || 0 : 0;
                                    field.onChange(num);
                                    clearErrors(`ownUnits.${idx}.vehicleId`);
                                    const matched = options.officeVehicles.find(
                                      (v) => v.id === num
                                    );
                                    if (matched && !ownUnits[idx]?.fuelLiters) {
                                      setValue(`ownUnits.${idx}.fuelLiters`, baselineRoundTripStr);
                                    }
                                  }}
                                >
                                  <FormControl>
                                    <SelectTrigger className="h-10 text-xs font-medium">
                                      <span data-slot="select-value" className="flex flex-1 text-left truncate">
                                        {selectedVeh
                                          ? `${selectedVeh.plateNo} — ${selectedVeh.brand} ${selectedVeh.model} (${selectedVeh.vehicleType})`
                                          : "-- Select Office Vehicle --"}
                                      </span>
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {options.officeVehicles
                                      .filter((v) => {
                                        const usedElsewhere = ownUnits.some(
                                          (other, otherIdx) =>
                                            otherIdx !== idx && other.vehicleId === v.id
                                        );
                                        return !usedElsewhere;
                                      })
                                      .map((v) => {
                                        const vHold =
                                          v.ltoExpiryLabel === "Compliance Hold" ||
                                          v.status === "unserviceable" ||
                                          v.status === "under_repair" ||
                                          v.status === "condemned" ||
                                          v.status === "inactive";
                                        return (
                                          <SelectItem key={v.id} value={String(v.id)}>
                                            {v.plateNo} &mdash; {v.brand} {v.model} ({v.vehicleType})
                                            {vHold ? " • Compliance Hold" : ""}
                                          </SelectItem>
                                        );
                                      })}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {selectedVeh && (
                            <div className="space-y-1.5 pt-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                                    isHold
                                      ? "bg-rose-500/10 text-rose-700 border-rose-500/25"
                                      : selectedVeh.ltoExpiryLabel === "Expiring Soon"
                                        ? "bg-amber-500/10 text-amber-800 border-amber-500/25"
                                        : "bg-emerald-500/10 text-emerald-700 border-emerald-500/20"
                                  }`}
                                >
                                  <span
                                    className={`size-1.5 rounded-full ${
                                      isHold
                                        ? "bg-rose-600"
                                        : selectedVeh.ltoExpiryLabel === "Expiring Soon"
                                          ? "bg-amber-500"
                                          : "bg-emerald-500"
                                    }`}
                                  />
                                  <span>{selectedVeh.ltoExpiryLabel}</span>
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-card text-muted-foreground border border-border">
                                  {selectedVeh.fuelType} &bull; {selectedVeh.vehicleType}
                                </span>
                              </div>
                              {isHold && (
                                <p className="text-[11px] text-rose-600 font-medium">
                                  On Compliance Hold / Unserviceable. Select a compliant unit or choose Request PGSO Central Pool above.
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          <FormField
                            control={control}
                            name={`ownUnits.${idx}.driverId`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs font-bold flex items-center gap-1.5">
                                  <User className="size-4 text-primary" />
                                  <span>Designated Office Driver</span>
                                  <span className="text-destructive">*</span>
                                </FormLabel>
                                {options.officeDrivers.length === 0 ? (
                                  <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                                    No certified driver is assigned to <strong>{options.officeShort}</strong>. Choose{" "}
                                    <strong>Request PGSO Central Pool &rarr; Driver Only</strong> above to pair your office vehicle with a PGSO chauffeur, or ask Admin to register an office driver.
                                  </div>
                                ) : (
                                  <Select
                                    value={field.value ? String(field.value) : ""}
                                    onValueChange={(val) => {
                                      const nextId = val ? parseInt(val, 10) || 0 : 0;
                                      field.onChange(nextId);
                                      if (ownUnits[idx]?.relayDriverId === nextId) {
                                        setValue(`ownUnits.${idx}.relayDriverId`, null);
                                      }
                                      clearErrors(`ownUnits.${idx}.driverId`);
                                    }}
                                  >
                                    <FormControl>
                                      <SelectTrigger className="h-10 text-xs font-medium">
                                        <span data-slot="select-value" className="flex flex-1 text-left truncate">
                                          {selectedDrv
                                            ? `${selectedDrv.fullName} (${
                                                selectedDrv.dutyStatus === "on_duty"
                                                  ? "On-Duty"
                                                  : selectedDrv.dutyStatus === "standby"
                                                    ? "Standby"
                                                    : selectedDrv.dutyStatus
                                              })`
                                            : "-- Select Office Driver --"}
                                        </span>
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      {options.officeDrivers
                                        .filter(
                                          (d) =>
                                            !ownUnits.some(
                                              (other, otherIdx) =>
                                                otherIdx !== idx &&
                                                (other.driverId === d.id || other.relayDriverId === d.id)
                                            )
                                        )
                                        .map((d) => (
                                        <SelectItem
                                          key={d.id}
                                          value={String(d.id)}
                                          disabled={Boolean(d.isLicenseExpired)}
                                        >
                                          {d.fullName} (
                                          {d.isLicenseExpired
                                            ? "Expired License"
                                            : d.dutyStatus === "on_duty"
                                              ? "On-Duty"
                                              : d.dutyStatus}
                                          )
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {selectedDrv && (
                            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                <span>Cleared &amp; Eligible</span>
                              </span>
                              {selectedDrv.licenseNo && (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-card text-foreground border border-border">
                                  License {selectedDrv.licenseNo}
                                </span>
                              )}
                            </div>
                          )}

                          {options.officeDrivers.length > 1 && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => toggleRelief(reliefKey)}
                                className="text-xs text-primary font-bold hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Plus className="size-3.5" />
                                <span>
                                  {reliefOpen[reliefKey]
                                    ? "Hide Alternate / Relief Driver"
                                    : "Add Alternate / Relief Driver"}
                                </span>
                              </button>

                              {reliefOpen[reliefKey] && (
                                <div className="p-3 rounded-lg bg-primary/5 space-y-2 mt-2 border border-primary/15">
                                  <FormField
                                    control={control}
                                    name={`ownUnits.${idx}.relayDriverId`}
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel className="text-xs font-bold">
                                          Alternate / Relief Driver
                                        </FormLabel>
                                        <Select
                                          value={field.value ? String(field.value) : "none"}
                                          onValueChange={(val) => {
                                            field.onChange(
                                              !val || val === "none" ? null : parseInt(val, 10)
                                            );
                                            clearErrors(`ownUnits.${idx}.relayDriverId`);
                                          }}
                                        >
                                          <FormControl>
                                            <SelectTrigger className="h-9 text-xs bg-card">
                                              <span data-slot="select-value" className="flex flex-1 text-left truncate">
                                                {(() => {
                                                  const rel = options.officeDrivers.find(
                                                    (d) => d.id === field.value
                                                  );
                                                  return rel
                                                    ? formatDriverOptionLabel(rel)
                                                    : "None (Single Driver)";
                                                })()}
                                              </span>
                                            </SelectTrigger>
                                          </FormControl>
                                          <SelectContent>
                                            <SelectItem value="none">None (Single Driver)</SelectItem>
                                            {options.officeDrivers
                                              .filter((d) => d.id !== ownUnits[idx]?.driverId)
                                              .map((d) => (
                                                <SelectItem
                                                  key={d.id}
                                                  value={String(d.id)}
                                                  disabled={Boolean(d.isLicenseExpired)}
                                                >
                                                  {formatDriverOptionLabel(d)}
                                                </SelectItem>
                                              ))}
                                          </SelectContent>
                                        </Select>
                                      </FormItem>
                                    )}
                                  />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Vehicle Live Status Strip */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-[11px]">
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border">
                          <span className="text-muted-foreground block">Current Odometer:</span>
                          <span className="font-mono font-bold text-foreground text-xs">
                            {selectedVeh ? `${selectedVeh.odometerKm.toLocaleString()} km` : "-- km"}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border">
                          <span className="text-muted-foreground block">Tank Balance:</span>
                          <span className="font-mono font-bold text-emerald-700 text-xs">
                            {selectedVeh
                              ? `${selectedVeh.fuelBalanceLiters} Liters (${selectedVeh.fuelType})`
                              : "-- Liters"}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border">
                          <span className="text-muted-foreground block">Compliance Status:</span>
                          <span
                            className={`font-bold text-xs flex items-center gap-1 ${
                              isHold
                                ? "text-rose-700"
                                : selectedVeh?.ltoExpiryLabel === "Expiring Soon"
                                  ? "text-amber-700"
                                  : "text-emerald-700"
                            }`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${
                                isHold
                                  ? "bg-rose-600"
                                  : selectedVeh?.ltoExpiryLabel === "Expiring Soon"
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                              }`}
                            />
                            <span>
                              {selectedVeh ? selectedVeh.ltoExpiryLabel : "Awaiting vehicle"}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {ownArray.fields.length < maxOwnUnits ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      ownArray.append({
                        vehicleId: 0,
                        driverId: 0,
                        relayDriverId: null,
                        fuelLiters: baselineRoundTripStr,
                      })
                    }
                    className="h-9 border-dashed border-primary/50 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold gap-2 cursor-pointer"
                  >
                    <Plus className="size-4" />
                    <span>Add Office Vehicle Unit ({ownArray.fields.length}/{maxOwnUnits})</span>
                  </Button>
                ) : (
                  remainingCap > 1 && (
                    <p className="text-[11px] text-muted-foreground">
                      All {options.officeVehicles.length} assigned {options.officeShort} vehicle{options.officeVehicles.length === 1 ? " is" : "s are"} listed. To add more convoy units under this Travel Order, switch to <strong>Request PGSO Central Pool</strong> or <strong>Borrowed</strong> above.
                    </p>
                  )
                )}
              </>
            )}
          </div>
        )}

        {/* DETAIL B: PGSO Central Pool */}
        {vehicleSource === "pool" && (
          <div className="p-4 sm:p-5 rounded-xl border border-border bg-muted/20 space-y-4">
            <div className="p-3 rounded-lg bg-card border border-border text-foreground text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <Info className="size-4 text-primary shrink-0 mt-0.5" />
                <span>
                  <strong>Central Pool Dispatch Protocol:</strong> PGSO Motorpool allocates compliant pool units and standby chauffeurs matching your seating capacity and terrain (up to {maxPoolUnits} unit{maxPoolUnits === 1 ? "" : "s"} here, TO limit {maxCap}{alreadySubmittedCount > 0 ? `, ${alreadySubmittedCount} already submitted` : ""}).
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/20 font-mono text-[11px] font-bold shrink-0 self-start sm:self-center">
                Pool Ready: {availPoolVehicles} Veh • {availPoolDrivers} Drv
              </span>
            </div>

            {/* Dispatch Provision Toggle */}
            <div className="p-3.5 rounded-xl border border-border bg-card space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Users className="size-4 text-primary" />
                  <span>
                    Dispatch Provision / Sourcing Requirement{" "}
                    <span className="text-destructive">*</span>
                  </span>
                </label>
                <div className="flex items-center gap-1 bg-muted p-1 rounded-lg border border-border text-[11px] font-semibold flex-wrap">
                  {[
                    { key: "both" as const, label: "Both Vehicle & Driver" },
                    { key: "vehicle" as const, label: "Vehicle Only" },
                    { key: "driver" as const, label: "Driver Only" },
                  ].map((mode) => (
                    <button
                      key={mode.key}
                      type="button"
                      onClick={() => {
                        clearErrors(["poolUnits", "poolReason", "poolTerrain"]);
                        setValue("poolProvision", mode.key, { shouldValidate: false });
                      }}
                      className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                        poolProvision === mode.key
                          ? "bg-primary text-primary-foreground shadow-xs font-bold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
              {poolProvision !== "both" && (
                <p className="text-[11px] text-muted-foreground">
                  {poolProvision === "vehicle"
                    ? "PGSO Motorpool will allocate an active pool vehicle. Office will deploy own designated chauffeur."
                    : "PGSO Motorpool will deploy an accredited Provincial Chauffeur to operate the designated office vehicle."}
                </p>
              )}
            </div>

            {/* Shared Reason + Terrain */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={control}
                name="poolReason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-bold">
                      Reason for Central Pool Request <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={
                          poolProvision === "driver"
                            ? "e.g. Regular plantilla driver on authorized leave"
                            : "e.g. Office vehicles deployed or high passenger count"
                        }
                        className="h-10 text-xs bg-card"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={control}
                name="poolTerrain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-bold">
                      Terrain / Road Condition <span className="text-destructive">*</span>
                    </FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(val) => {
                        field.onChange(val);
                        clearErrors("poolTerrain");
                      }}
                    >
                      <FormControl>
                        <SelectTrigger className="h-10 text-xs bg-card">
                          <span data-slot="select-value" className="flex flex-1 text-left truncate">
                            {field.value || "Select terrain condition"}
                          </span>
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TERRAIN_OPTIONS.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Pool Unit Cards */}
            {poolArray.fields.map((item, idx) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 rounded-xl border border-primary/20 bg-card space-y-4 shadow-xs"
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-bold">
                      Pool Unit #{idx + 1}
                    </span>
                    <span className="text-xs font-bold text-foreground">
                      {poolProvision === "driver"
                        ? "Designated Office Unit (Requires Pool Chauffeur)"
                        : "Requested Vehicle Specifications"}
                    </span>
                  </div>
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => poolArray.remove(idx)}
                      className="text-[10px] font-semibold text-destructive hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {poolProvision === "driver" ? (
                  <FormField
                    control={control}
                    name={`poolUnits.${idx}.vehicleId`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-bold">
                          Select {options.officeShort} Assigned Vehicle{" "}
                          <span className="text-destructive">*</span>
                        </FormLabel>
                        <Select
                          value={field.value ? String(field.value) : ""}
                          onValueChange={(val) => {
                            field.onChange(val ? parseInt(val, 10) || 0 : 0);
                            clearErrors(`poolUnits.${idx}.vehicleId`);
                          }}
                        >
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <span data-slot="select-value" className="flex flex-1 text-left truncate">
                                {(() => {
                                  const match = options.officeVehicles.find(
                                    (v) => v.id === field.value
                                  );
                                  return match
                                    ? `${match.plateNo} — ${match.brand} ${match.model}`
                                    : "-- Select Office Vehicle --";
                                })()}
                              </span>
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {options.officeVehicles
                              .filter(
                                (v) =>
                                  !poolUnits.some(
                                    (other, otherIdx) =>
                                      otherIdx !== idx && other.vehicleId === v.id
                                  )
                              )
                              .map((v) => (
                                <SelectItem key={v.id} value={String(v.id)}>
                                  {v.plateNo} &mdash; {v.brand} {v.model}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        control={control}
                        name={`poolUnits.${idx}.seaterCount`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold">
                              Passenger Count / Seating Capacity Needed{" "}
                              <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min={1}
                                max={60}
                                value={
                                  field.value === undefined ||
                                  field.value === null ||
                                  Number.isNaN(field.value)
                                    ? ""
                                    : String(field.value)
                                }
                                onChange={(e) => {
                                  const raw = e.target.value.trim();
                                  if (raw === "") {
                                    field.onChange(undefined);
                                    return;
                                  }
                                  const parsedNum = parseInt(raw, 10);
                                  if (!Number.isNaN(parsedNum)) {
                                    field.onChange(Math.min(60, Math.max(0, parsedNum)));
                                    clearErrors(`poolUnits.${idx}.seaterCount`);
                                  }
                                }}
                                onBlur={field.onBlur}
                                placeholder="e.g. 8"
                                className="h-10 text-xs font-semibold"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={control}
                        name={`poolUnits.${idx}.preferredVehicleType`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold">
                              Preferred Vehicle Type{" "}
                              <span className="text-destructive">*</span>
                            </FormLabel>
                            <Select
                              value={field.value || POOL_VEHICLE_TYPES[0]}
                              onValueChange={(val) => {
                                field.onChange(val);
                                clearErrors(`poolUnits.${idx}.preferredVehicleType`);
                              }}
                            >
                              <FormControl>
                                <SelectTrigger className="h-10 text-xs">
                                  <span data-slot="select-value" className="flex flex-1 text-left truncate">
                                    {field.value || POOL_VEHICLE_TYPES[0]}
                                  </span>
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {POOL_VEHICLE_TYPES.map((vt) => (
                                  <SelectItem key={vt} value={vt}>
                                    {vt}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={control}
                      name={`poolUnits.${idx}.cargoSpecs`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold">
                            Specify Cargo &amp; Equipment Load{" "}
                            <span className="text-muted-foreground font-normal">
                              (Optional)
                            </span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="e.g. Survey gear, transit total station, relief goods"
                              className="h-10 text-xs"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {poolProvision === "vehicle" && (
                      <div className="pt-3 border-t border-border/60">
                        <FormField
                          control={control}
                          name={`poolUnits.${idx}.driverId`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Designated Office Driver{" "}
                                <span className="text-destructive">*</span>
                              </FormLabel>
                              {eligibleOfficeDriversCount === 0 ? (
                                <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                                  No certified driver is assigned to <strong>{options.officeShort}</strong>. Choose{" "}
                                  <strong>Both Vehicle &amp; Driver</strong> above so PGSO Motorpool provides both the vehicle and chauffeur.
                                </div>
                              ) : (
                                <Select
                                  value={field.value ? String(field.value) : ""}
                                  onValueChange={(val) => {
                                    field.onChange(val ? parseInt(val, 10) || 0 : 0);
                                    clearErrors(`poolUnits.${idx}.driverId`);
                                  }}
                                >
                                  <FormControl>
                                    <SelectTrigger className="h-10 text-xs">
                                      <span data-slot="select-value" className="flex flex-1 text-left truncate">
                                        {(() => {
                                          const drv = options.officeDrivers.find(
                                            (d) => d.id === field.value
                                          );
                                          return drv
                                            ? formatDriverOptionLabel(drv)
                                            : "-- Select Office Driver --";
                                        })()}
                                      </span>
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {options.officeDrivers
                                      .filter(
                                        (d) =>
                                          !poolUnits.some(
                                            (other, otherIdx) =>
                                              otherIdx !== idx && other.driverId === d.id
                                          )
                                      )
                                      .map((d) => (
                                      <SelectItem
                                        key={d.id}
                                        value={String(d.id)}
                                        disabled={Boolean(d.isLicenseExpired)}
                                      >
                                        {formatDriverOptionLabel(d)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}

            {((poolProvision !== "driver" && poolArray.fields.length > availPoolVehicles) ||
              (poolProvision !== "vehicle" && poolArray.fields.length > availPoolDrivers)) && (
              <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
                Note: Requested pool units ({poolArray.fields.length}) exceed today&apos;s ready pool count ({availPoolVehicles} Veh &bull; {availPoolDrivers} Drv). PGSO Motorpool will confirm unit availability for your travel dates upon review.
              </p>
            )}

            {poolArray.fields.length < maxPoolUnits ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  poolArray.append({
                    seaterCount: 6,
                    preferredVehicleType: POOL_VEHICLE_TYPES[1],
                    cargoSpecs: "",
                    vehicleId: null,
                    driverId: null,
                    fuelLiters: baselineRoundTripStr,
                  })
                }
                className="h-9 border-dashed border-primary/50 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold gap-2 cursor-pointer"
              >
                <Plus className="size-4" />
                <span>
                  Add PGSO Pool Unit ({poolArray.fields.length}/{maxPoolUnits})
                </span>
              </Button>
            ) : (
              poolProvision === "driver" &&
              remainingCap > 1 && (
                <p className="text-[11px] text-muted-foreground">
                  Driver-only pool requests match your {options.officeVehicles.length} assigned office vehicle{options.officeVehicles.length === 1 ? "" : "s"}. Switch to <strong>Both Vehicle &amp; Driver</strong> above to request additional pool vehicles.
                </p>
              )
            )}
          </div>
        )}

        {/* DETAIL C: Borrowed / External Agency */}
        {vehicleSource === "borrowed" && (
          <div className="space-y-4">
            {borrowedArray.fields.map((item, idx) => {
              const unitState = borrowedUnits[idx];
              const filesForUnit = borrowedFiles[idx] || {};

              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 rounded-xl border border-primary/20 bg-card space-y-4 shadow-xs"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-border">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-bold">
                        Vehicle Unit #{idx + 1}
                      </span>
                      <span className="text-xs font-bold text-foreground">
                        External Borrowed Vehicle
                      </span>
                    </div>
                    {idx > 0 ? (
                      <button
                        type="button"
                        onClick={() => borrowedArray.remove(idx)}
                        className="text-[10px] font-semibold text-destructive hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">
                        Outside Capitol
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <FormField
                      control={control}
                      name={`borrowedUnits.${idx}.lendingOffice`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold">
                            Lending Office <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              maxLength={120}
                              onChange={(e) => {
                                field.onChange(e.target.value);
                                clearErrors(`borrowedUnits.${idx}.lendingOffice`);
                              }}
                              placeholder="e.g. DPWH Camarines Norte"
                              className="h-10 text-xs"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={control}
                      name={`borrowedUnits.${idx}.plateNo`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold">
                            Plate Number <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              maxLength={15}
                              onChange={(e) => {
                                field.onChange(e.target.value.toUpperCase());
                                clearErrors(`borrowedUnits.${idx}.plateNo`);
                              }}
                              placeholder="e.g. SAA-1021"
                              className="h-10 font-mono uppercase text-xs"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={control}
                      name={`borrowedUnits.${idx}.model`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold">
                            Vehicle Make &amp; Model <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              maxLength={100}
                              onChange={(e) => {
                                field.onChange(e.target.value);
                                clearErrors(`borrowedUnits.${idx}.model`);
                              }}
                              placeholder="e.g. Toyota HiAce GL"
                              className="h-10 text-xs"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={control}
                      name={`borrowedUnits.${idx}.vehicleType`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-bold">
                            Vehicle Type <span className="text-destructive">*</span>
                          </FormLabel>
                          <Select
                            value={field.value || BORROWED_VEHICLE_TYPES[0]}
                            onValueChange={(val) => {
                              field.onChange(val);
                              clearErrors(`borrowedUnits.${idx}.vehicleType`);
                            }}
                          >
                            <FormControl>
                              <SelectTrigger className="h-10 text-xs">
                                <span data-slot="select-value" className="flex flex-1 text-left truncate">
                                  {field.value || BORROWED_VEHICLE_TYPES[0]}
                                </span>
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {BORROWED_VEHICLE_TYPES.map((t) => (
                                <SelectItem key={t} value={t}>
                                  {t}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Driver Option Toggle */}
                  <div className="pt-3.5 border-t border-border space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/60">
                      <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                        <User className="size-4 text-primary" />
                        <span>Driver Option &amp; Details</span>
                      </h4>
                      <div className="flex items-center gap-1 bg-muted p-0.5 rounded-lg border border-border text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() =>
                            setValue(`borrowedUnits.${idx}.driverSource`, "own")
                          }
                          className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                            unitState?.driverSource === "own"
                              ? "bg-primary text-primary-foreground shadow-xs font-bold"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          Office&apos;s Own Driver
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setValue(`borrowedUnits.${idx}.driverSource`, "external")
                          }
                          className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                            unitState?.driverSource === "external"
                              ? "bg-primary text-primary-foreground shadow-xs font-bold"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          External Driver (Lending Agency)
                        </button>
                      </div>
                    </div>

                    {unitState?.driverSource === "own" ? (
                      <FormField
                        control={control}
                        name={`borrowedUnits.${idx}.driverId`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold">
                              Select Office Chauffeur{" "}
                              <span className="text-destructive">*</span>
                            </FormLabel>
                            {options.officeDrivers.length === 0 ? (
                              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                                No certified driver is assigned to <strong>{options.officeShort}</strong>. Switch to{" "}
                                <strong>External Driver (Lending Agency)</strong> above to encode the lending driver&apos;s details.
                              </div>
                            ) : (
                              <Select
                                value={field.value ? String(field.value) : ""}
                                onValueChange={(val) => {
                                  field.onChange(val ? parseInt(val, 10) || 0 : 0);
                                  clearErrors(`borrowedUnits.${idx}.driverId`);
                                }}
                              >
                                <FormControl>
                                  <SelectTrigger className="h-10 text-xs">
                                    <span data-slot="select-value" className="flex flex-1 text-left truncate">
                                      {(() => {
                                        const drv = options.officeDrivers.find(
                                          (d) => d.id === field.value
                                        );
                                        return drv
                                          ? formatDriverOptionLabel(drv)
                                          : "-- Select Office Driver --";
                                      })()}
                                    </span>
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {options.officeDrivers
                                    .filter(
                                      (d) =>
                                        !borrowedUnits.some(
                                          (other, otherIdx) =>
                                            otherIdx !== idx &&
                                            other.driverSource === "own" &&
                                            other.driverId === d.id
                                        )
                                    )
                                    .map((d) => (
                                    <SelectItem
                                      key={d.id}
                                      value={String(d.id)}
                                      disabled={Boolean(d.isLicenseExpired)}
                                    >
                                      {formatDriverOptionLabel(d)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <FormField
                          control={control}
                          name={`borrowedUnits.${idx}.externalDriverName`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                External Driver Name{" "}
                                <span className="text-destructive">*</span>
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  maxLength={100}
                                  onChange={(e) => {
                                    field.onChange(e.target.value);
                                    clearErrors(`borrowedUnits.${idx}.externalDriverName`);
                                  }}
                                  placeholder="e.g. Danilo Ramos"
                                  className="h-10 text-xs"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={control}
                          name={`borrowedUnits.${idx}.externalDriverLicense`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Driver&apos;s License No. &amp; Codes{" "}
                                <span className="text-destructive">*</span>
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  maxLength={40}
                                  onChange={(e) => {
                                    field.onChange(e.target.value.toUpperCase());
                                    clearErrors(`borrowedUnits.${idx}.externalDriverLicense`);
                                  }}
                                  placeholder="e.g. D02-14-089123 (DL Codes)"
                                  className="h-10 font-mono text-xs uppercase"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                  </div>

                  {/* Statutory Compliance Attachments */}
                  <div className="pt-3.5 border-t border-border space-y-3">
                    <p className="text-xs font-bold text-foreground">
                      Attached Documents for IRP &amp; TTP Verification{" "}
                      <span className="text-destructive">*</span>
                    </p>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <WalkinFileUploadBox
                        compact
                        required
                        label="1. Lending Authorization / MOA"
                        placeholder="Attach signed MOA or lending endorsement"
                        value={filesForUnit.agreement || null}
                        onUploaded={(meta) => {
                          onBorrowedFileChange(idx, { agreement: meta });
                          setValue(`borrowedUnits.${idx}.agreementFileId`, meta.fileId);
                          clearErrors(`borrowedUnits.${idx}.agreementFileId`);
                        }}
                        onClear={() => {
                          onBorrowedFileChange(idx, { agreement: null });
                          setValue(`borrowedUnits.${idx}.agreementFileId`, null);
                        }}
                      />
                      <WalkinFileUploadBox
                        compact
                        required
                        label="2. LTO OR/CR &amp; Insurance"
                        placeholder="Attach valid LTO OR/CR & insurance scan"
                        value={filesForUnit.orcr || null}
                        onUploaded={(meta) => {
                          onBorrowedFileChange(idx, { orcr: meta });
                          setValue(`borrowedUnits.${idx}.orcrFileId`, meta.fileId);
                          clearErrors(`borrowedUnits.${idx}.orcrFileId`);
                        }}
                        onClear={() => {
                          onBorrowedFileChange(idx, { orcr: null });
                          setValue(`borrowedUnits.${idx}.orcrFileId`, null);
                        }}
                      />
                      {unitState?.driverSource === "external" && (
                        <WalkinFileUploadBox
                          compact
                          required
                          label="3. External Driver's License"
                          placeholder="Attach valid professional driver license"
                          value={filesForUnit.license || null}
                          onUploaded={(meta) => {
                            onBorrowedFileChange(idx, { license: meta });
                            setValue(`borrowedUnits.${idx}.driverLicenseFileId`, meta.fileId);
                            clearErrors(`borrowedUnits.${idx}.driverLicenseFileId`);
                          }}
                          onClear={() => {
                            onBorrowedFileChange(idx, { license: null });
                            setValue(`borrowedUnits.${idx}.driverLicenseFileId`, null);
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {borrowedArray.fields.length < maxBorrowedUnits && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  borrowedArray.append({
                    lendingOffice: "",
                    plateNo: "",
                    model: "",
                    vehicleType: BORROWED_VEHICLE_TYPES[0],
                    driverSource: "external",
                    driverId: null,
                    externalDriverName: "",
                    externalDriverLicense: "",
                    fuelLiters: baselineRoundTripStr,
                  })
                }
                className="h-9 border-dashed border-primary/50 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold gap-2 cursor-pointer"
              >
                <Plus className="size-4" />
                <span>
                  Add Borrowed Vehicle Unit ({borrowedArray.fields.length}/{maxBorrowedUnits})
                </span>
              </Button>
            )}
          </div>
        )}

        {/* Mixed Request / Convoy Explainer Banner */}
        {maxCap > 1 && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="size-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <Car className="size-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-xs sm:text-sm font-bold text-foreground">
                    Need a mixed request / convoy?
                  </h4>
                  <span className="text-[10px] font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                    Unified TO • Max {maxCap} Units
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  Planning to request one vehicle from your office and another from PGSO Central Pool (or borrowed), both authorized under this same Travel Order?
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsConvoyGuideOpen(true)}
              title="View Mixed Request Procedure"
              className="size-9 p-0 border-primary/25 text-primary hover:bg-primary hover:text-primary-foreground shrink-0 self-end sm:self-center cursor-pointer"
            >
              <Info className="size-5" />
            </Button>
          </div>
        )}
      </div>

      {/* Step 2 Bottom Bar */}
      <div className="flex items-center justify-between pt-4 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={() => onGoToStep(1)}
          className="h-10 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Step 1: Approved TO</span>
        </Button>
        <Button
          type="button"
          onClick={onProceedNext}
          className="h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-2 cursor-pointer"
        >
          <span>Proceed to Step 3: Fuel Requisition (RIS)</span>
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {/* Mixed Convoy Guide Dialog */}
      <Dialog open={isConvoyGuideOpen} onOpenChange={setIsConvoyGuideOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Mixed Convoy Guide</DialogTitle>
            <DialogDescription className="text-xs">
              Using an office vehicle plus an extra borrowed or pool unit under the same Travel Order.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 text-xs">
            {[
              {
                num: 1,
                title: "Submit this request first",
                body: "Complete and submit this first unit request.",
              },
              {
                num: 2,
                title: 'Click "Request with Same TO"',
                body: 'Right after submitting, click "Request with Same TO" on the confirmation screen.',
              },
              {
                num: 3,
                title: "Choose your second vehicle",
                body: "Dates, destination, purpose, and roster are auto-filled so PGSO sees both requests together once you return to My Requests.",
              },
            ].map((s) => (
              <div
                key={s.num}
                className="p-3 rounded-xl border border-border bg-muted/20 flex items-start gap-3"
              >
                <span className="size-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-[11px] shrink-0">
                  {s.num}
                </span>
                <div>
                  <p className="font-bold text-foreground">{s.title}</p>
                  <p className="text-muted-foreground text-[11px] mt-0.5">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsConvoyGuideOpen(false)}
              className="text-xs font-bold gap-1.5 cursor-pointer"
            >
              <Check className="size-4" />
              <span>Understood, Continue Request</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
