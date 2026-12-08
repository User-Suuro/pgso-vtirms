"use client";

import { useState } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import {
  ArrowRight,
  Car,
  Check,
  FileText,
  Lock,
  Plus,
  Trash,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
  SelectValue,
} from "@/components/ui/select";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import { TimeInputField } from "@/components/shared/time-input-field";
import { SearchableSelect } from "@/components/shared/searchable-select";
import { DatePicker } from "@/components/ui/date-picker";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import type { BorrowedFileMap } from "@/components/ro/new-request/step2-trip-ticket";
import type { RoNewRequestInput } from "@/schemas/ro-request.schema";
import type { RoNewRequestOptions } from "@/types/ro.types";

const FREQUENT_LOCATIONS = [
  "Provincewide (Camarines Norte)",
  "Daet, Camarines Norte",
  "Basud, Camarines Norte",
  "Labo, Camarines Norte",
  "Mercedes, Camarines Norte",
  "Talisay, Camarines Norte",
  "Vinzons, Camarines Norte",
  "San Vicente, Camarines Norte",
  "San Lorenzo Ruiz, Camarines Norte",
  "Paracale, Camarines Norte",
  "Jose Panganiban, Camarines Norte",
  "Capalonga, Camarines Norte",
  "Santa Elena, Camarines Norte",
  "Naga City, Camarines Sur",
  "Legazpi City, Albay",
  "Metro Manila",
];

const APPROVING_AUTHORITIES = [
  "Don Eduardo S. Padilla (Provincial Administrator / By Authority)",
  "Ricarte R. Padilla (Provincial Governor)",
  "Other",
];

const DOCUMENT_TYPES = [
  { value: "travel_order" as const, label: "Travel Order" },
  { value: "project_proposal" as const, label: "Project Proposal" },
  { value: "request_letter" as const, label: "Request Letter" },
];

interface Step1TravelOrderProps {
  options: RoNewRequestOptions;
  toScan: UploadedScanMeta | null;
  onToScanChange: (meta: UploadedScanMeta | null) => void;
  extraDocScans?: Record<string, UploadedScanMeta | null>;
  onExtraDocScanChange?: (docKey: string, meta: UploadedScanMeta | null) => void;
  borrowedFiles: Record<number, BorrowedFileMap>;
  onBorrowedFileChange: (index: number, patch: Partial<BorrowedFileMap>) => void;
  busyVehicleIds: number[];
  busyDriverIds: number[];
  isSameToLocked: boolean;
  onProceedNext: () => void;
}

export function Step1TravelOrder({
  options,
  toScan,
  onToScanChange,
  extraDocScans: controlledExtraDocScans,
  onExtraDocScanChange,
  borrowedFiles,
  onBorrowedFileChange,
  busyVehicleIds,
  busyDriverIds,
  isSameToLocked,
  onProceedNext,
}: Step1TravelOrderProps) {
  const { control, watch, setValue, clearErrors } = useFormContext<RoNewRequestInput>();
  const [frequentChoice, setFrequentChoice] = useState("");

  const ownArray = useFieldArray({ control, name: "ownUnits" });
  const poolArray = useFieldArray({ control, name: "poolUnits" });
  const borrowedArray = useFieldArray({ control, name: "borrowedUnits" });

  const documentType = watch("documentType") || "travel_order";
  const watchedSelectedDocs = watch("selectedDocumentTypes");
  const [selectedDocTypes, setSelectedDocTypes] = useState<
    ("travel_order" | "project_proposal" | "request_letter")[]
  >(
    watchedSelectedDocs && watchedSelectedDocs.length > 0
      ? watchedSelectedDocs
      : [documentType]
  );
  const [localExtraDocScans, setLocalExtraDocScans] = useState<
    Record<string, UploadedScanMeta | null>
  >({});
  const extraDocScans = controlledExtraDocScans ?? localExtraDocScans;
  const setExtraDocScan = (docKey: string, meta: UploadedScanMeta | null) => {
    if (onExtraDocScanChange) {
      onExtraDocScanChange(docKey, meta);
    } else {
      setLocalExtraDocScans((prev) => ({ ...prev, [docKey]: meta }));
    }
  };
  const isEmergency = watch("isEmergency");
  const departureDate = watch("departureDate");
  const returnTimeUponCompletion = watch("returnTimeUponCompletion");
  const approvingAuthority = watch("approvingAuthority");
  const vehicleSource = watch("vehicleSource");
  const allowanceBasis = watch("allowanceBasis");

  const ownUnits = watch("ownUnits") || [];
  const poolUnits = watch("poolUnits") || [];
  const todayIso = options.todayIso || new Date().toISOString().slice(0, 10);
  const busyVehSet = new Set(busyVehicleIds);
  const busyDrvSet = new Set(busyDriverIds);
  const maxConvoy = options.maxConvoyUnitsCap ?? 5;

  const poolVehicles = options.poolVehicles ?? [];
  const poolDrivers = options.poolDrivers ?? [];

  const isDestinationOptional =
    selectedDocTypes.length === 1 && selectedDocTypes[0] === "project_proposal";
  const primaryDocType = selectedDocTypes.includes("travel_order")
    ? "travel_order"
    : selectedDocTypes[0] || documentType;
  const selectedDocLabel =
    DOCUMENT_TYPES.find((d) => d.value === primaryDocType)?.label || "Travel Order";

  const handleFrequentLocationPick = (place: string | null) => {
    if (!place) return;
    setFrequentChoice(place);
    clearErrors("destination");
    setValue("destination", place, { shouldTouch: true, shouldValidate: false });
  };

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
        {/* Header with Emergency Trip On/Off Switch across from title */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-border flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <FileText className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                Step 1: Travel Details, Vehicle &amp; Driver
              </h2>
              <p className="text-xs text-muted-foreground">
                Encode your approved supporting document and select the vehicle and driver for this trip.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isSameToLocked && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/10 border border-primary/20 px-3 py-1 rounded-full">
                <Lock className="size-3.5" />
                Linked to Same Document
              </span>
            )}
            <label className="inline-flex items-center gap-3 cursor-pointer select-none px-3 py-1.5 rounded-lg border border-border bg-muted/30">
              <span
                className={`text-sm font-bold flex items-center gap-1.5 ${
                  isEmergency ? "text-amber-700 dark:text-amber-400" : "text-foreground"
                }`}
              >
                <Warning
                  className={`size-4 shrink-0 ${
                    isEmergency ? "text-amber-600" : "text-muted-foreground"
                  }`}
                />
                Emergency Trip
              </span>
              <Switch
                checked={isEmergency}
                disabled={isSameToLocked}
                onCheckedChange={(checked) => {
                  setValue("isEmergency", Boolean(checked));
                  clearErrors();
                }}
                style={{
                  backgroundColor: isEmergency ? "#f59e0b" : "#cbd5e1",
                }}
              />
            </label>
          </div>
        </div>

        {/* Emergency Reason Card — Only shown when Emergency Trip switch is ON */}
        {isEmergency && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
            <div className="flex items-start gap-2">
              <Warning className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-900 dark:text-amber-200 font-medium">
                Emergency Trip enabled — supporting document and non-essential fields are hidden so you can submit right away.
              </p>
            </div>
            <FormField
              control={control}
              name="urgentReason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Reason for Emergency Trip <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      className="h-10 bg-background"
                      placeholder="e.g. Emergency medical transport / disaster response"
                      {...field}
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {/* Document Type Multi-Select Checkboxes */}
        <div className="space-y-2">
          <FormLabel className="text-xs font-semibold text-foreground">
            Supporting Document Type(s) <span className="text-destructive">*</span>
          </FormLabel>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {DOCUMENT_TYPES.map((dt) => {
              const active = selectedDocTypes.includes(dt.value);
              return (
                <button
                  key={dt.value}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  disabled={isSameToLocked}
                  onClick={() => {
                    const next = active
                      ? selectedDocTypes.length > 1
                        ? selectedDocTypes.filter((v) => v !== dt.value)
                        : selectedDocTypes
                      : [...selectedDocTypes, dt.value];
                    setSelectedDocTypes(next);
                    const primary = next.includes("travel_order")
                      ? "travel_order"
                      : next[0];
                    setValue("documentType", primary);
                    setValue("selectedDocumentTypes", next);
                  }}
                  className={`py-3.5 px-3.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-2.5 cursor-pointer text-left ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:bg-muted/40"
                  } ${isSameToLocked ? "opacity-60 pointer-events-none" : ""}`}
                >
                  <span
                    className={`size-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? "border-primary bg-primary text-white"
                        : "border-muted-foreground/40 bg-background"
                    }`}
                  >
                    {active && <span className="text-[10px] font-bold leading-none">✓</span>}
                  </span>
                  <span>{dt.label}</span>
                </button>
              );
            })}
          </div>
          {isDestinationOptional && (
            <p className="text-xs text-muted-foreground">
              Destination is optional for {selectedDocLabel}s (for confidential or agency fuel requests).
            </p>
          )}
        </div>

        {/* Place(s) of Destination + Subtle Frequent Locations */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
          <div className="sm:col-span-2">
            <FormField
              control={control}
              name="destination"
              render={({ field }) => (
                <FormItem className="gap-1.5">
                  <FormLabel className="text-xs font-semibold leading-4">
                    Place(s) of Destination{" "}
                    {!isDestinationOptional ? (
                      <span className="text-destructive">*</span>
                    ) : (
                      <span className="text-muted-foreground font-normal">(Optional)</span>
                    )}
                  </FormLabel>
                  <FormControl>
                    <Input
                      className="h-10"
                      disabled={isSameToLocked}
                      placeholder="e.g. Labo / Paracale, Camarines Norte or Provincewide"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        if (frequentChoice && e.target.value !== frequentChoice) {
                          setFrequentChoice("");
                        }
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid gap-1.5">
            <label className="text-xs font-medium text-muted-foreground leading-4">
              Frequent Locations
            </label>
            <Select
              value={frequentChoice}
              onValueChange={handleFrequentLocationPick}
              disabled={isSameToLocked}
            >
              <SelectTrigger className="!h-10 w-full text-xs">
                <SelectValue placeholder="Quick pick...">
                  {frequentChoice || "Quick pick..."}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {FREQUENT_LOCATIONS.map((place) => (
                  <SelectItem key={place} value={place} className="text-xs">
                    {place}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Dates & Times (Unified DatePicker matching Admin/TTP) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <FormField
            control={control}
            name="departureDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold">
                  Date of Departure <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <DatePicker
                    value={field.value}
                    minDate={isEmergency ? undefined : new Date(`${todayIso}T00:00:00`)}
                    disabled={isSameToLocked}
                    placeholder="Pick departure date"
                    onChange={(nextDep) => {
                      field.onChange(nextDep);
                      const curRet = watch("returnDate");
                      if (nextDep && (!curRet || curRet < nextDep)) {
                        setValue("returnDate", nextDep);
                      }
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name="departureTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold">
                  Departure Time <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <TimeInputField
                    value={field.value || "07:30"}
                    onChange={field.onChange}
                    disabled={isSameToLocked}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name="returnDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold">
                  Date of Arrival{" "}
                  {!isEmergency ? (
                    <span className="text-destructive">*</span>
                  ) : (
                    <span className="text-muted-foreground font-normal">(Optional)</span>
                  )}
                </FormLabel>
                <FormControl>
                  <DatePicker
                    value={field.value || ""}
                    minDate={new Date(`${departureDate || todayIso}T00:00:00`)}
                    disabled={isSameToLocked}
                    placeholder="Pick return date"
                    onChange={(nextRet) => field.onChange(nextRet)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={control}
            name="returnTime"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between gap-2">
                  <FormLabel className="text-xs font-semibold">Return Time</FormLabel>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={Boolean(returnTimeUponCompletion)}
                    disabled={isSameToLocked}
                    onClick={() => {
                      setValue("returnTimeUponCompletion", !returnTimeUponCompletion);
                      clearErrors("returnTime");
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer select-none disabled:opacity-50"
                  >
                    <span
                      style={{ borderRadius: "6px" }}
                      className={`size-4 rounded-md border flex items-center justify-center transition-colors ${
                        returnTimeUponCompletion
                          ? "bg-primary border-primary text-primary-foreground"
                          : "bg-background border-input"
                      }`}
                    >
                      {returnTimeUponCompletion && <Check className="size-3" weight="bold" />}
                    </span>
                    <span>Upon completion</span>
                  </button>
                </div>
                <FormControl>
                  <TimeInputField
                    value={field.value || "17:00"}
                    onChange={field.onChange}
                    disabled={isSameToLocked || Boolean(returnTimeUponCompletion)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Purpose of Travel */}
        <FormField
          control={control}
          name="purpose"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-semibold">
                Purpose of Travel <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Textarea
                  rows={2}
                  disabled={isSameToLocked}
                  placeholder="Describe the official purpose of this trip..."
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Vehicle & Driver Selection (Moved here from Step 2!) */}
        <div className="pt-4 border-t border-border space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Car className="size-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">
                Vehicle &amp; Driver <span className="text-destructive">*</span>
              </h3>
            </div>
            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1">
              {[
                { key: "own" as const, label: "My Office" },
                { key: "pool" as const, label: "PGSO Pool" },
                { key: "borrowed" as const, label: "Borrowed / External" },
              ].map((src) => (
                <button
                  key={src.key}
                  type="button"
                  onClick={() => setValue("vehicleSource", src.key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    vehicleSource === src.key
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>
          </div>

          {vehicleSource === "own" && (
            <div className="space-y-3">
              {options.officeVehicles.length === 0 ? (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                  No vehicles are assigned to your office yet. Select <strong>PGSO Pool</strong> or{" "}
                  <strong>Borrowed / External</strong> above.
                </div>
              ) : (
                ownArray.fields.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-muted/15 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">
                        Vehicle #{idx + 1}
                      </span>
                      {ownArray.fields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => ownArray.remove(idx)}
                          className="h-7 text-xs text-destructive hover:text-destructive"
                        >
                          <Trash className="size-3.5 mr-1" />
                          Remove
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FormField
                        control={control}
                        name={`ownUnits.${idx}.vehicleId`}
                        render={({ field }) => {
                          const takenOtherVehIds = new Set(
                            ownUnits
                              .filter((_, i) => i !== idx)
                              .map((u) => u.vehicleId)
                              .filter(Boolean)
                          );
                          const vehOpts = options.officeVehicles.map((v) => {
                            const isBusy = busyVehSet.has(v.id);
                            const isTaken = takenOtherVehIds.has(v.id);
                            return {
                              value: String(v.id),
                              label: `${v.plateNo} — ${v.brand} ${v.model}`,
                              sublabel: v.vehicleType || undefined,
                              badgeText: isBusy
                                ? "Busy"
                                : isTaken
                                  ? "Already Selected"
                                  : "Available",
                              badgeTone: (isBusy
                                ? "rose"
                                : isTaken
                                  ? "amber"
                                  : "emerald") as "rose" | "amber" | "emerald",
                              disabled: isBusy || isTaken,
                            };
                          });
                          return (
                            <FormItem>
                              <FormLabel className="text-xs font-semibold">
                                Vehicle <span className="text-destructive">*</span>
                              </FormLabel>
                              <FormControl>
                                <SearchableSelect
                                  value={field.value ? String(field.value) : ""}
                                  onChange={(val) => field.onChange(Number(val))}
                                  options={vehOpts}
                                  placeholder="Choose office vehicle..."
                                  searchPlaceholder="Search plate, brand, or model..."
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />

                      <FormField
                        control={control}
                        name={`ownUnits.${idx}.driverId`}
                        render={({ field }) => {
                          const takenOtherDrvIds = new Set(
                            ownUnits
                              .filter((_, i) => i !== idx)
                              .map((u) => u.driverId)
                              .filter(Boolean)
                          );
                          const drvOpts = options.officeDrivers.map((d) => {
                            const isBusy = busyDrvSet.has(d.id);
                            const isTaken = takenOtherDrvIds.has(d.id);
                            return {
                              value: String(d.id),
                              label: d.fullName,
                              badgeText: d.isLicenseExpired
                                ? "Expired License"
                                : isBusy
                                  ? "Busy"
                                  : isTaken
                                    ? "Already Selected"
                                    : "Available",
                              badgeTone: (d.isLicenseExpired || isBusy
                                ? "rose"
                                : isTaken
                                  ? "amber"
                                  : "emerald") as "rose" | "amber" | "emerald",
                              disabled: isBusy || isTaken || Boolean(d.isLicenseExpired),
                            };
                          });
                          return (
                            <FormItem>
                              <FormLabel className="text-xs font-semibold">
                                Driver <span className="text-destructive">*</span>
                              </FormLabel>
                              <FormControl>
                                <SearchableSelect
                                  value={field.value ? String(field.value) : ""}
                                  onChange={(val) => field.onChange(Number(val))}
                                  options={drvOpts}
                                  placeholder="Choose office driver..."
                                  searchPlaceholder="Search driver name..."
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                    </div>
                  </div>
                ))
              )}

              {options.officeVehicles.length > ownArray.fields.length &&
                ownArray.fields.length < maxConvoy && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      ownArray.append({
                        vehicleId: 0,
                        driverId: 0,
                        relayDriverId: null,
                        fuelLiters: "",
                      })
                    }
                    className="text-xs"
                  >
                    <Plus className="size-3.5 mr-1" />
                    Add Another Vehicle (Convoy)
                  </Button>
                )}
            </div>
          )}

          {vehicleSource === "pool" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Pick the PGSO vehicle and driver you coordinated with PGSO. Sir Victor will confirm or adjust the assignment before issuing the RIS.
              </p>
              {poolArray.fields.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border bg-muted/15 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      PGSO Pool Vehicle #{idx + 1}
                    </span>
                    {poolArray.fields.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => poolArray.remove(idx)}
                        className="h-7 text-xs text-destructive hover:text-destructive"
                      >
                        <Trash className="size-3.5 mr-1" />
                        Remove
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField
                      control={control}
                      name={`poolUnits.${idx}.vehicleId`}
                      render={({ field }) => {
                        const takenOtherVehIds = new Set(
                          poolUnits
                            .filter((_, i) => i !== idx)
                            .map((u) => u.vehicleId)
                            .filter(Boolean)
                        );
                        const vehOpts = poolVehicles.map((v) => {
                          const isBusy = busyVehSet.has(v.id);
                          const isTaken = takenOtherVehIds.has(v.id);
                          return {
                            value: String(v.id),
                            label: `${v.plateNo} — ${v.brand} ${v.model}`,
                            sublabel: v.vehicleType || undefined,
                            badgeText: isBusy
                              ? "Busy"
                              : isTaken
                                ? "Already Selected"
                                : "Available",
                            badgeTone: (isBusy
                              ? "rose"
                              : isTaken
                                ? "amber"
                                : "emerald") as "rose" | "amber" | "emerald",
                            disabled: isBusy || isTaken,
                          };
                        });
                        return (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">
                              PGSO Vehicle <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <SearchableSelect
                                value={field.value ? String(field.value) : ""}
                                onChange={(val) => field.onChange(val ? Number(val) : null)}
                                options={vehOpts}
                                placeholder="Choose PGSO vehicle..."
                                searchPlaceholder="Search plate, brand, or model..."
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />

                    <FormField
                      control={control}
                      name={`poolUnits.${idx}.driverId`}
                      render={({ field }) => {
                        const takenOtherDrvIds = new Set(
                          poolUnits
                            .filter((_, i) => i !== idx)
                            .map((u) => u.driverId)
                            .filter(Boolean)
                        );
                        const drvOpts = poolDrivers.map((d) => {
                          const isBusy = busyDrvSet.has(d.id);
                          const isTaken = takenOtherDrvIds.has(d.id);
                          return {
                            value: String(d.id),
                            label: d.fullName,
                            badgeText: d.isLicenseExpired
                              ? "Expired License"
                              : isBusy
                                ? "Busy"
                                : isTaken
                                  ? "Already Selected"
                                  : "Available",
                            badgeTone: (d.isLicenseExpired || isBusy
                              ? "rose"
                              : isTaken
                                ? "amber"
                                : "emerald") as "rose" | "amber" | "emerald",
                            disabled: isBusy || isTaken || Boolean(d.isLicenseExpired),
                          };
                        });
                        return (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">
                              PGSO Driver <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <SearchableSelect
                                value={field.value ? String(field.value) : ""}
                                onChange={(val) => field.onChange(val ? Number(val) : null)}
                                options={drvOpts}
                                placeholder="Choose PGSO driver..."
                                searchPlaceholder="Search driver name..."
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                  </div>
                </div>
              ))}

              {poolArray.fields.length < maxConvoy && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    poolArray.append({
                      seaterCount: 8,
                      preferredVehicleType: "Passenger Van",
                      cargoSpecs: "",
                      vehicleId: null,
                      driverId: null,
                      fuelLiters: "",
                    })
                  }
                  className="text-xs"
                >
                  <Plus className="size-3.5 mr-1" />
                  Add Another Vehicle (Convoy)
                </Button>
              )}
            </div>
          )}

          {vehicleSource === "borrowed" && (
            <div className="space-y-3">
              {borrowedArray.fields.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border bg-muted/15 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      Borrowed / External Vehicle #{idx + 1}
                    </span>
                    {borrowedArray.fields.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => borrowedArray.remove(idx)}
                        className="h-7 text-xs text-destructive"
                      >
                        <Trash className="size-3.5 mr-1" />
                        Remove
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <FormField
                      control={control}
                      name={`borrowedUnits.${idx}.lendingOffice`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">
                            Lending Office / Agency <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input className="h-10" placeholder="e.g. DPWH / PNP / Coast Guard" {...field} />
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
                          <FormLabel className="text-xs font-semibold">
                            Plate Number <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input className="h-10" placeholder="e.g. SAA-1021" {...field} />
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
                          <FormLabel className="text-xs font-semibold">
                            Vehicle Make &amp; Model <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input className="h-10" placeholder="e.g. Toyota HiAce" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField
                      control={control}
                      name={`borrowedUnits.${idx}.externalDriverName`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">
                            Driver Name <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              className="h-10"
                              placeholder="Full name of driver"
                              {...field}
                              value={field.value || ""}
                              onChange={(e) => {
                                setValue(`borrowedUnits.${idx}.driverSource`, "external");
                                field.onChange(e);
                              }}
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
                          <FormLabel className="text-xs font-semibold">
                            LTO License Number <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              className="h-10"
                              placeholder="e.g. D02-14-089123"
                              {...field}
                              value={field.value || ""}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <WalkinFileUploadBox
                      label="Lending Letter / MOA *"
                      placeholder="Upload Lending Letter / MOA"
                      required
                      compact
                      value={borrowedFiles[idx]?.agreement || null}
                      onUploaded={(meta) => {
                        onBorrowedFileChange(idx, { agreement: meta });
                        setValue(`borrowedUnits.${idx}.agreementFileId`, meta.fileId);
                      }}
                      onClear={() => {
                        onBorrowedFileChange(idx, { agreement: null });
                        setValue(`borrowedUnits.${idx}.agreementFileId`, null);
                      }}
                    />
                    <WalkinFileUploadBox
                      label="Vehicle OR/CR Scan *"
                      placeholder="Upload Vehicle OR/CR"
                      required
                      compact
                      value={borrowedFiles[idx]?.orcr || null}
                      onUploaded={(meta) => {
                        onBorrowedFileChange(idx, { orcr: meta });
                        setValue(`borrowedUnits.${idx}.orcrFileId`, meta.fileId);
                      }}
                      onClear={() => {
                        onBorrowedFileChange(idx, { orcr: null });
                        setValue(`borrowedUnits.${idx}.orcrFileId`, null);
                      }}
                    />
                    <WalkinFileUploadBox
                      label="Driver's License Scan *"
                      placeholder="Upload Driver's License"
                      required
                      compact
                      value={borrowedFiles[idx]?.license || null}
                      onUploaded={(meta) => {
                        onBorrowedFileChange(idx, { license: meta });
                        setValue(`borrowedUnits.${idx}.driverLicenseFileId`, meta.fileId);
                      }}
                      onClear={() => {
                        onBorrowedFileChange(idx, { license: null });
                        setValue(`borrowedUnits.${idx}.driverLicenseFileId`, null);
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Non-Emergency Supporting Document Details (Hidden when Urgent) */}
        {!isEmergency && (
          <div className="pt-4 border-t border-border space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-2">
                <FormField
                  control={control}
                  name="approvingAuthority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">
                        Approving Authority <span className="text-destructive">*</span>
                      </FormLabel>
                      <Select
                        value={field.value || ""}
                        onValueChange={field.onChange}
                        disabled={isSameToLocked}
                      >
                        <FormControl>
                          <SelectTrigger className="h-10 w-full text-xs">
                            <SelectValue placeholder="Select approving official...">
                              {field.value || "Select approving official..."}
                            </SelectValue>
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {APPROVING_AUTHORITIES.map((auth) => (
                            <SelectItem key={auth} value={auth} className="text-xs">
                              {auth}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {approvingAuthority === "Other" && (
                  <FormField
                    control={control}
                    name="approvingAuthorityOther"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Input
                            className="h-10 w-full"
                            placeholder="Enter name and title of approving official"
                            {...field}
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              <FormField
                control={control}
                name="travelOrderDateIssued"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Date of Issuance <span className="text-muted-foreground font-normal">(Optional)</span>
                    </FormLabel>
                    <FormControl>
                      <DatePicker
                        value={field.value || ""}
                        disabled={isSameToLocked}
                        placeholder="Optional issuance date"
                        className="h-10"
                        onChange={(val) => field.onChange(val)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Exact Capitol Allowance Blue Radio Buttons */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-foreground">
                Allowance / Travel Basis
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  role="radio"
                  aria-checked={allowanceBasis === "per_diems"}
                  disabled={isSameToLocked}
                  onClick={() => setValue("allowanceBasis", "per_diems")}
                  className={`flex items-start gap-2.5 py-3.5 px-3.5 rounded-lg border cursor-pointer text-xs text-left transition-colors ${
                    allowanceBasis === "per_diems"
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border bg-background hover:bg-muted/30 text-muted-foreground"
                  }`}
                >
                  <span
                    className={`mt-0.5 size-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      allowanceBasis === "per_diems"
                        ? "border-primary bg-primary"
                        : "border-muted-foreground/40 bg-background"
                    }`}
                  >
                    {allowanceBasis === "per_diems" && (
                      <span className="size-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <span>
                    Subject to Memorandum #021220-02 dated February 12, 2020 (Per diems / travel allowance)
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={allowanceBasis === "official_time"}
                  disabled={isSameToLocked}
                  onClick={() => setValue("allowanceBasis", "official_time")}
                  className={`flex items-start gap-2.5 py-3.5 px-3.5 rounded-lg border cursor-pointer text-xs text-left transition-colors ${
                    allowanceBasis === "official_time"
                      ? "border-primary bg-primary/5 text-foreground"
                      : "border-border bg-background hover:bg-muted/30 text-muted-foreground"
                  }`}
                >
                  <span
                    className={`mt-0.5 size-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      allowanceBasis === "official_time"
                        ? "border-primary bg-primary"
                        : "border-muted-foreground/40 bg-background"
                    }`}
                  >
                    {allowanceBasis === "official_time" && (
                      <span className="size-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <span>Official time only</span>
                </button>
              </div>
            </div>

            {/* Signed Supporting Document Scans (one per selected document type) */}
            <div className="space-y-3">
              {selectedDocTypes.map((dt) => {
                const dtLabel =
                  DOCUMENT_TYPES.find((d) => d.value === dt)?.label ||
                  "Supporting Document";
                const isPrimary = dt === primaryDocType;
                if (isPrimary) {
                  return (
                    <FormField
                      key={dt}
                      control={control}
                      name="travelOrderFileId"
                      render={() => (
                        <FormItem>
                          <WalkinFileUploadBox
                            label={`Signed ${dtLabel} Scan`}
                            placeholder={`Attach Signed ${dtLabel} Scan (PDF, JPG, PNG)`}
                            required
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
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  );
                }
                return (
                  <div key={dt}>
                    <WalkinFileUploadBox
                      label={`Signed ${dtLabel} Scan`}
                      placeholder={`Attach Signed ${dtLabel} Scan (PDF, JPG, PNG)`}
                      value={extraDocScans[dt] || null}
                      onUploaded={(meta) => {
                        setExtraDocScan(dt, meta);
                        setValue(`additionalDocumentFileIds.${dt}`, meta.fileId);
                      }}
                      onClear={() => {
                        setExtraDocScan(dt, null);
                        setValue(`additionalDocumentFileIds.${dt}`, null);
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer Action */}
        <div className="flex justify-end pt-4 border-t border-border">
          <Button
            type="button"
            onClick={onProceedNext}
            className="h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Continue to Trip Ticket
            <ArrowRight className="size-4 ml-1.5" />
          </Button>
        </div>
      </div>
    </section>
  );
}
