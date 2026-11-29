"use client";

import { useRef, useState } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Compass,
  FileText,
  GasPump,
  Lock,
  Plus,
  Trash,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { DestinationSearchField } from "@/components/trip-tickets/new/destination-search-field";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import { TimeInputField } from "@/components/shared/time-input-field";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import type { RoNewRequestInput } from "@/schemas/ro-request.schema";

const MUNICIPALITY_PRESETS: Record<
  string,
  { destination: string; km: number; mins: number; fuel: number; lat: number; lon: number }
> = {
  Labo: {
    destination: "Brgy. Fundado & Poblacion, Labo, Camarines Norte",
    km: 21.0,
    mins: 38,
    fuel: 5.3,
    lat: 14.1524,
    lon: 122.8285,
  },
  Basud: {
    destination: "Basud Poblacion & Agriculture Center, Camarines Norte",
    km: 12.4,
    mins: 22,
    fuel: 3.1,
    lat: 14.0622,
    lon: 122.9628,
  },
  Capalonga: {
    destination: "Capalonga Municipal Hall & Poblacion, Camarines Norte",
    km: 72.5,
    mins: 115,
    fuel: 18.1,
    lat: 14.331,
    lon: 122.4925,
  },
  "Jose Panganiban": {
    destination: "Jose Panganiban Port & Municipal Compound, CN",
    km: 58.2,
    mins: 92,
    fuel: 14.5,
    lat: 14.2982,
    lon: 122.6953,
  },
  Mercedes: {
    destination: "Mercedes Fish Port & Processing Center, Camarines Norte",
    km: 8.5,
    mins: 16,
    fuel: 2.1,
    lat: 14.1084,
    lon: 123.0125,
  },
  Paracale: {
    destination: "Paracale Poblacion & Coastal Barangay, Camarines Norte",
    km: 48.6,
    mins: 78,
    fuel: 12.1,
    lat: 14.2801,
    lon: 122.7884,
  },
  "San Lorenzo Ruiz": {
    destination: "San Lorenzo Ruiz Municipal Hall, Camarines Norte",
    km: 14.2,
    mins: 26,
    fuel: 3.6,
    lat: 14.1166,
    lon: 122.875,
  },
  "San Vicente": {
    destination: "San Vicente Municipal Compound, Camarines Norte",
    km: 9.1,
    mins: 18,
    fuel: 2.3,
    lat: 14.1147,
    lon: 122.8683,
  },
  "Santa Elena": {
    destination: "Santa Elena Boundary & Poblacion, Camarines Norte",
    km: 94.0,
    mins: 145,
    fuel: 23.5,
    lat: 14.1732,
    lon: 122.3912,
  },
  Talisay: {
    destination: "Talisay Municipal Hall & Poblacion, Camarines Norte",
    km: 5.2,
    mins: 11,
    fuel: 1.3,
    lat: 14.1528,
    lon: 122.9589,
  },
  Vinzons: {
    destination: "Vinzons Municipal Hall & Port, Camarines Norte",
    km: 10.8,
    mins: 19,
    fuel: 2.7,
    lat: 14.1804,
    lon: 122.9082,
  },
  Daet: {
    destination: "Provincial Capital District, Daet, Camarines Norte",
    km: 4.0,
    mins: 10,
    fuel: 1.0,
    lat: 14.1122,
    lon: 122.9553,
  },
  "Naga City": {
    destination: "Bicol Medical Center / Centro, Naga City, Camarines Sur",
    km: 98.0,
    mins: 140,
    fuel: 24.5,
    lat: 13.6218,
    lon: 123.1814,
  },
  "Legazpi City": {
    destination: "Regional Government Center, Rawis, Legazpi City, Albay",
    km: 194.0,
    mins: 255,
    fuel: 48.5,
    lat: 13.1554,
    lon: 123.7438,
  },
  "Metro Manila": {
    destination: "National Government Center, Quezon City / Metro Manila",
    km: 342.0,
    mins: 450,
    fuel: 85.0,
    lat: 14.6507,
    lon: 121.0503,
  },
};

const DEPARTURE_TIME_PRESETS = [
  { time: "06:00", label: "6:00 AM" },
  { time: "07:30", label: "7:30 AM" },
  { time: "08:00", label: "8:00 AM" },
  { time: "13:00", label: "1:00 PM" },
];

const RETURN_TIME_PRESETS = [
  { time: "12:00", label: "12:00 PM" },
  { time: "17:00", label: "5:00 PM" },
  { time: "19:00", label: "7:00 PM" },
];

interface Step1TravelOrderProps {
  toScan: UploadedScanMeta | null;
  onToScanChange: (meta: UploadedScanMeta | null) => void;
  isSameToLocked: boolean;
  onProceedNext: () => void;
}

export function Step1TravelOrder({
  toScan,
  onToScanChange,
  isSameToLocked,
  onProceedNext,
}: Step1TravelOrderProps) {
  const { control, watch, setValue, getValues, clearErrors } = useFormContext<RoNewRequestInput>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: "officials",
  });

  const approvingAuthority = watch("approvingAuthority");
  const isEmergency = watch("isEmergency");
  const destination = watch("destination");
  const [selectedPreset, setSelectedPreset] = useState("");
  const distanceKm = watch("distanceKm") ?? 21.0;
  const durationMinutes = watch("durationMinutes") ?? 38;
  const baselineFuel = watch("baselineFuelLiters") ?? 5.3;
  const lastAutoFuelRef = useRef<string>("40");

  const roundTripKm = (distanceKm * 2).toFixed(1);
  const roundTripMins = durationMinutes * 2;
  const durationText =
    roundTripMins >= 60
      ? `${Math.floor(roundTripMins / 60)}h ${roundTripMins % 60}m`
      : `${roundTripMins} mins`;
  const roundTripFuel = (baselineFuel * 2).toFixed(1);

  const syncUnitFuelFromBaseline = (oneWayFuel: number) => {
    const roundTripStr = Math.max(0.5, Number((oneWayFuel * 2).toFixed(1))).toFixed(1);
    const prevAuto = lastAutoFuelRef.current;
    const isUntouchedFuel = (val?: string | null) => {
      const clean = (val || "").trim();
      return !clean || clean === "40" || clean === "10.6" || clean === prevAuto;
    };

    (["ownUnits", "poolUnits", "borrowedUnits"] as const).forEach((listKey) => {
      const unitsList = getValues(listKey);
      unitsList.forEach((unit, idx) => {
        if (isUntouchedFuel(unit.fuelLiters)) {
          setValue(`${listKey}.${idx}.fuelLiters`, roundTripStr, {
            shouldValidate: false,
          });
        }
      });
    });

    lastAutoFuelRef.current = roundTripStr;
  };

  const applyPreset = (key: string) => {
    const preset = MUNICIPALITY_PRESETS[key];
    if (!preset) return;
    clearErrors("destination");
    setValue("destination", preset.destination.slice(0, 200), {
      shouldValidate: false,
      shouldTouch: true,
    });
    setValue("destinationLat", preset.lat);
    setValue("destinationLon", preset.lon);
    setValue("distanceKm", preset.km);
    setValue("durationMinutes", preset.mins);
    setValue("baselineFuelLiters", preset.fuel);
    syncUnitFuelFromBaseline(preset.fuel);
  };

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-border gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <FileText className="size-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-foreground">Step 1: Approved TO</h2>
              <p className="text-xs text-muted-foreground truncate">
                Encode approved travel order details exactly as signed, and attach official document scan.
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-muted text-muted-foreground shrink-0">
            {isSameToLocked ? "Shared Convoy TO" : "Reference Anchor"}
          </span>
        </div>

        {isSameToLocked && (
          <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/5 flex items-center gap-3 text-xs">
            <Lock className="size-4 text-primary shrink-0" />
            <p className="text-foreground">
              <strong>Shared Travel Order Mode:</strong> TO details, schedule, destination, and manifest are copied from your previous submission so PGSO sees both units together.
            </p>
          </div>
        )}

        {/* Urgent / Emergency Skip-TO Option */}
        <div
          className={`rounded-xl border p-4 space-y-3 transition-colors ${
            isEmergency
              ? "border-amber-500/40 bg-amber-500/10"
              : "border-border bg-muted/30"
          }`}
        >
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={isEmergency}
              disabled={isSameToLocked}
              onChange={(e) => {
                const checked = e.target.checked;
                clearErrors([
                  "urgentReason",
                  "travelOrderNo",
                  "travelOrderDateIssued",
                  "approvingAuthority",
                ]);
                setValue("isEmergency", checked);
                if (checked && !watch("travelOrderNo")) {
                  setValue("travelOrderNo", "FOLLOW-UP TO DUE");
                } else if (!checked && watch("travelOrderNo") === "FOLLOW-UP TO DUE") {
                  setValue("travelOrderNo", "");
                }
              }}
              className="mt-0.5 size-4 rounded border-border accent-amber-600 cursor-pointer shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-foreground">
                  Urgent / Emergency Request — Follow-Up Travel Order Later
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-800 border border-amber-500/30">
                  Skip TO First
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                Enable only for urgent or disaster response trips when a signed Travel Order cannot be routed beforehand. Office Head and Governor / PA approval on the Trip Ticket &amp; RIS is still required before PGSO releases fuel.
              </p>
            </div>
          </label>

          {isEmergency && (
            <div className="pt-2 border-t border-amber-500/25">
              <FormField
                control={control}
                name="urgentReason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                      <Warning className="size-3.5" />
                      <span>
                        Emergency Justification (Why Travel Order Will Follow){" "}
                        <span className="text-destructive">*</span>
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={2}
                        disabled={isSameToLocked}
                        placeholder="e.g., Immediate flood inspection & relief coordination; signed Travel Order being routed for follow-up submission tomorrow."
                        className="bg-card text-xs"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </div>

        {/* Row 1: TO Number, Date Issued, Approver */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField
            control={control}
            name="travelOrderNo"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-bold">
                  Travel Order No.{" "}
                  {!isEmergency && <span className="text-destructive">*</span>}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    disabled={isSameToLocked}
                    placeholder="e.g. TO-2026-0418"
                    className="h-10 font-mono font-semibold text-xs"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name="travelOrderDateIssued"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-bold">
                  Date of Issuance{" "}
                  {!isEmergency && <span className="text-destructive">*</span>}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="date"
                    disabled={isSameToLocked}
                    className="h-10 text-xs"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name="approvingAuthority"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-bold">
                  Approving Authority{" "}
                  {!isEmergency && <span className="text-destructive">*</span>}
                </FormLabel>
                <Select
                  value={field.value}
                  onValueChange={(val) => {
                    field.onChange(val);
                    clearErrors("approvingAuthority");
                  }}
                  disabled={isSameToLocked}
                >
                  <FormControl>
                    <SelectTrigger className="h-10 text-xs">
                      <span data-slot="select-value" className="flex flex-1 text-left truncate">
                        {approvingAuthority || "Select approving official"}
                      </span>
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="Gov. Ricarte R. Padilla (Governor)">
                      Gov. Ricarte R. Padilla (Governor)
                    </SelectItem>
                    <SelectItem value="Don Eduardo S. Padilla (Provincial Administrator / By Authority)">
                      Don Eduardo S. Padilla (By Authority)
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Row 2: Official(s) Directed to Travel */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-foreground">
              Official(s) Directed to Travel (TO Addressee){" "}
              <span className="text-destructive">*</span>
            </label>
            <span className="text-[11px] text-muted-foreground">
              Department personnel authorized to leave station
            </span>
          </div>

          <div className="space-y-2.5">
            {fields.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-start gap-2 p-2.5 rounded-lg border border-border bg-muted/20"
              >
                <div
                  className={`size-6 mt-1.5 rounded flex items-center justify-center font-bold text-xs shrink-0 ${
                    idx === 0
                      ? "bg-primary/10 text-primary"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {idx + 1}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                  <FormField
                    control={control}
                    name={`officials.${idx}.name`}
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            {...field}
                            disabled={isSameToLocked}
                            placeholder="Full Name (e.g. Divine Mae S. Ponciano)"
                            className="h-9 text-xs bg-card"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={control}
                    name={`officials.${idx}.designation`}
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            {...field}
                            disabled={isSameToLocked}
                            placeholder="Designation / Position"
                            className="h-9 text-xs bg-card"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                {idx === 0 ? (
                  <span className="text-[11px] font-semibold text-primary px-2 py-1 mt-1 rounded bg-primary/10 border border-primary/20 shrink-0 hidden sm:inline-block">
                    Head of Party
                  </span>
                ) : (
                  !isSameToLocked && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => remove(idx)}
                      title="Remove official"
                      className="size-9 p-0 text-muted-foreground hover:text-destructive shrink-0 cursor-pointer"
                    >
                      <Trash className="size-4" />
                    </Button>
                  )
                )}
              </div>
            ))}
          </div>

          {!isSameToLocked && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ name: "", designation: "" })}
              className="border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-semibold gap-2 cursor-pointer"
            >
              <Plus className="size-4" />
              <span>Add Another Personnel Directed to Travel</span>
            </Button>
          )}
        </div>

        {/* Row 3: Destination + Quick Select + GIS Route Matrix */}
        <div className="space-y-4 pt-5 border-t border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <FormLabel className="text-xs font-bold text-foreground">
              Official Place of Destination(s) <span className="text-destructive">*</span>
            </FormLabel>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">
                Quick Select:
              </span>
              <Select
                value={selectedPreset}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedPreset(val);
                    applyPreset(val);
                  }
                }}
                disabled={isSameToLocked}
              >
                <SelectTrigger className="h-8 text-xs w-52">
                  <span data-slot="select-value" className="flex flex-1 text-left truncate">
                    {MUNICIPALITY_PRESETS[selectedPreset]
                      ? `${selectedPreset} (${MUNICIPALITY_PRESETS[selectedPreset].km.toFixed(1)} km)`
                      : "Choose Municipality"}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(MUNICIPALITY_PRESETS).map((mun) => (
                    <SelectItem key={mun} value={mun}>
                      {mun} ({MUNICIPALITY_PRESETS[mun].km.toFixed(1)} km)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <FormField
            control={control}
            name="destination"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormControl>
                  <DestinationSearchField
                    value={field.value}
                    error={Boolean(fieldState.error)}
                    onChange={(val) => {
                      if (!isSameToLocked) {
                        field.onChange(val.slice(0, 200));
                        clearErrors("destination");
                        const matchedKey =
                          Object.entries(MUNICIPALITY_PRESETS).find(
                            ([, preset]) =>
                              preset.destination.toLowerCase() === val.trim().toLowerCase()
                          )?.[0] || "";
                        setSelectedPreset(matchedKey);
                      }
                    }}
                    onCoordinatesChange={(lat, lon) => {
                      setValue("destinationLat", lat);
                      setValue("destinationLon", lon);
                    }}
                    onDistanceCalculated={(info) => {
                      setValue("distanceKm", info.distanceKm);
                      setValue("durationMinutes", info.durationMinutes);
                      setValue("baselineFuelLiters", info.estimatedFuelLiters.oneWay);
                      syncUnitFuelFromBaseline(info.estimatedFuelLiters.oneWay);
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* 3 Route Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-muted/20 border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Compass className="size-3.5 text-primary" />
                <span>Calculated Distance</span>
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-lg font-bold font-mono text-foreground">
                  {roundTripKm}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">km</span>
              </div>
              <span className="text-[10px] text-muted-foreground block">
                Round-Trip ({distanceKm.toFixed(1)} km each leg)
              </span>
            </div>

            <div className="p-3 rounded-lg bg-muted/20 border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Clock className="size-3.5 text-primary" />
                <span>Estimated Travel Time</span>
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-lg font-bold font-mono text-foreground">
                  ~{durationText}
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground block">
                Both legs ({durationMinutes} mins each way)
              </span>
            </div>

            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
              <span className="text-[10px] font-bold text-primary uppercase tracking-wider flex items-center gap-1">
                <GasPump className="size-3.5" />
                <span>Fuel Consumption Anchor</span>
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-lg font-bold font-mono text-primary">
                  ~{roundTripFuel}
                </span>
                <span className="text-xs font-semibold text-primary font-mono">Liters</span>
              </div>
              <span className="text-[10px] text-muted-foreground block">
                {destination ? "Auto-feeds Step 3 RIS Requisition" : "Select destination"}
              </span>
            </div>
          </div>
        </div>

        {/* Row 4: Authorized Purpose of Travel */}
        <FormField
          control={control}
          name="purpose"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-bold">
                Authorized Purpose of Travel <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  rows={2}
                  disabled={isSameToLocked}
                  placeholder="State official mandate, inspection agenda, or inter-agency mission"
                  className="text-xs leading-relaxed"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Row 5: Authorized Departure & Arrival Dates/Times */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-foreground">
              Authorized Date of Departure &amp; Start Time{" "}
              <span className="text-destructive">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-start">
              <FormField
                control={control}
                name="departureDate"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        {...field}
                        type="date"
                        disabled={isSameToLocked}
                        onChange={(e) => {
                          const prevDep = field.value;
                          const nextDep = e.target.value;
                          field.onChange(nextDep);
                          if (nextDep) {
                            const curRet = getValues("returnDate");
                            if (!curRet || curRet === prevDep || curRet < nextDep) {
                              setValue("returnDate", nextDep, {
                                shouldDirty: true,
                                shouldValidate: true,
                              });
                            }
                          }
                          clearErrors(["departureDate", "returnDate"]);
                        }}
                        className="h-10 text-xs"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={control}
                name="departureTime"
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormControl>
                      <TimeInputField
                        value={field.value}
                        disabled={isSameToLocked}
                        error={Boolean(fieldState.error)}
                        ariaLabel="Authorized departure start time"
                        presets={DEPARTURE_TIME_PRESETS}
                        onChange={(nextTime) => {
                          field.onChange(nextTime);
                          clearErrors(["departureTime", "returnTime"]);
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-foreground">
              Authorized Date of Arrival &amp; Expected Return Time{" "}
              <span className="text-destructive">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-start">
              <FormField
                control={control}
                name="returnDate"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input {...field} type="date" disabled={isSameToLocked} className="h-10 text-xs" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={control}
                name="returnTime"
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormControl>
                      <TimeInputField
                        value={field.value}
                        disabled={isSameToLocked}
                        error={Boolean(fieldState.error)}
                        ariaLabel="Authorized expected return time"
                        presets={RETURN_TIME_PRESETS}
                        onChange={(nextTime) => {
                          field.onChange(nextTime);
                          clearErrors("returnTime");
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>
        </div>

        {/* Row 6: Travel Allowance Basis */}
        <FormField
          control={control}
          name="allowanceBasis"
          render={({ field }) => (
            <FormItem className="pt-3 border-t border-border">
              <FormLabel className="text-xs font-bold">
                Travel Allowance Basis <span className="text-destructive">*</span>
              </FormLabel>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                    field.value === "official_time"
                      ? "border-primary bg-primary/5"
                      : "border-border bg-muted/30 hover:bg-muted/60"
                  }`}
                >
                  <input
                    type="radio"
                    checked={field.value === "official_time"}
                    disabled={isSameToLocked}
                    onChange={() => {
                      field.onChange("official_time");
                      clearErrors("allowanceBasis");
                    }}
                    className="size-4 text-primary mt-0.5 accent-primary"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-foreground block">Official Time Only</span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Local travel within Camarines Norte; vehicle/fuel provided, no cash per diem claimed.
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                    field.value === "per_diems"
                      ? "border-primary bg-primary/5"
                      : "border-border bg-muted/30 hover:bg-muted/60"
                  }`}
                >
                  <input
                    type="radio"
                    checked={field.value === "per_diems"}
                    disabled={isSameToLocked}
                    onChange={() => {
                      field.onChange("per_diems");
                      clearErrors("allowanceBasis");
                    }}
                    className="size-4 text-primary mt-0.5 accent-primary"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-foreground block">
                      Entitled to Per Diems / Allowances
                    </span>
                    <span className="text-muted-foreground text-[11px] block mt-0.5">
                      Authorized for meals/lodging reimbursements per COA Memo #021220-02 &amp; EO 77.
                    </span>
                  </div>
                </label>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Row 7: Physical Upload Scan */}
        <FormField
          control={control}
          name="travelOrderFileId"
          render={() => (
            <FormItem className="pt-3 border-t border-border">
              <FormControl>
                <WalkinFileUploadBox
                  label={
                    isEmergency
                      ? "Signed Travel Order Scan (Optional at Dispatch — Follow-Up Due Next Working Day)"
                      : "Upload Signed Physical Travel Order Scan (PDF, JPG, PNG)"
                  }
                  placeholder={
                    isEmergency
                      ? "No Travel Order uploaded yet — follow-up copy due next working day"
                      : "Attach Governor / PA signed Travel Order scan"
                  }
                  required={!isEmergency}
                  value={toScan}
                  onUploaded={(meta) => {
                    onToScanChange(meta);
                    setValue("travelOrderFileId", meta.fileId);
                    clearErrors("travelOrderFileId");
                  }}
                  onClear={() => {
                    onToScanChange(null);
                    setValue("travelOrderFileId", null);
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Step 1 Bottom Bar */}
      <div className="flex items-center justify-between pt-4 border-t border-border">
        <Link
          href="/dashboard"
          className="h-10 px-4 rounded-lg border border-border bg-card text-foreground text-xs font-semibold hover:bg-muted transition-colors inline-flex items-center gap-1.5"
        >
          <span>Cancel &amp; Return to Dashboard</span>
        </Link>
        <Button
          type="button"
          onClick={onProceedNext}
          className="h-10 px-6 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 gap-2 cursor-pointer"
        >
          <span>Proceed to Step 2: Trip Ticket</span>
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </section>
  );
}
