"use client";

import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import {
  Speedometer,
  GasPump,
  CheckCircle,
  Plus,
  Trash,
  Car,
  User,
  MapPin,
  CurrencyCircleDollar,
  Lock,
  LockOpen,
  WarningCircle,
  Clock,
  Sparkle,
  ArrowsClockwise,
  FileText,
} from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GeoLocationInput } from "@/components/shared/geo-location-input";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import {
  liquidateTripTicketSchema,
  type LiquidateTripTicketInput,
} from "@/schemas/trip-ticket.schema";
import { liquidateTripTicketAction } from "@/actions/trip-ticket.actions";
import { cn } from "@/lib/utils";
import type { LiquidationDueRecord } from "@/types/trip-ticket.types";

interface LiquidateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: LiquidationDueRecord | null;
  onSuccess?: () => void;
}

export function LiquidateModal({
  open,
  onOpenChange,
  record,
  onSuccess,
}: LiquidateModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingSubmitValues, setPendingSubmitValues] =
    useState<LiquidateTripTicketInput | null>(null);

  const baselineOdo = record?.odometerKm || 0;
  const initialStops =
    record?.itineraryStops && record.itineraryStops.length > 0
      ? record.itineraryStops.map((s) => ({
          fromPlace: s.fromPlace,
          toPlace: s.toPlace,
          departureTime: s.departureTime || "",
          arrivalTime: s.arrivalTime || "",
          kmsTravelled: s.kmsTravelled || 0,
          purpose: s.purpose || record.purpose || "",
        }))
      : [];
  const initialStopsTotalKm = initialStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);

  const form = useForm<LiquidateTripTicketInput>({
    resolver: zodResolver(liquidateTripTicketSchema),
    mode: "onTouched",
    defaultValues: {
      tripTicketId: record?.id || 0,
      startingOdometer: baselineOdo,
      endingOdometer: baselineOdo + initialStopsTotalKm,
      actualFuelConsumedLiters: "",
      fuelCost: "",
      excessFuelCreditedLiters: "0.0",
      actualReturnDate: new Date().toISOString().split("T")[0],
      remarks: "",
      stops: initialStops,
      hasOdometerOverride: false,
      odometerDiscrepancyRemarks: "",
    },
  });
  useSingleFormError(form);

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "stops",
  });

  useEffect(() => {
    if (record && open) {
      const stops =
        record.itineraryStops && record.itineraryStops.length > 0
          ? record.itineraryStops.map((s) => ({
              fromPlace: s.fromPlace,
              toPlace: s.toPlace,
              departureTime: s.departureTime || "",
              arrivalTime: s.arrivalTime || "",
              kmsTravelled: s.kmsTravelled || 0,
              purpose: s.purpose || record.purpose || "",
            }))
          : [];
      const totalKm = stops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);
      const odo = record.odometerKm || 0;

      form.reset({
        tripTicketId: record.id,
        startingOdometer: odo,
        endingOdometer: odo + totalKm,
        actualFuelConsumedLiters: "",
        fuelCost: "",
        excessFuelCreditedLiters: "0.0",
        actualReturnDate: new Date().toISOString().split("T")[0],
        remarks: "",
        stops,
        hasOdometerOverride: false,
        odometerDiscrepancyRemarks: "",
      });
    }
  }, [record, open, form]);

  const [calculatingLegIndex, setCalculatingLegIndex] = useState<number | null>(null);
  const [legPendingRemoval, setLegPendingRemoval] = useState<{
    index: number;
    stop: {
      fromPlace?: string;
      toPlace?: string;
      kmsTravelled?: number;
      purpose?: string;
      departureTime?: string;
      arrivalTime?: string;
    };
  } | null>(null);

  const hasOdometerOverride = form.watch("hasOdometerOverride") || false;
  const startingOdo = form.watch("startingOdometer") || 0;
  const endingOdo = form.watch("endingOdometer") || 0;
  const totalDistance = Math.max(0, endingOdo - startingOdo);

  const watchedStops = form.watch("stops") || [];
  const stopsTotalKm = watchedStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);

  // Auto-sync starting & ending odometer from vehicle baseline and itinerary stops when override is disabled
  useEffect(() => {
    if (!hasOdometerOverride && record) {
      const odo = record.odometerKm || 0;
      form.setValue("startingOdometer", odo, { shouldValidate: true });
      form.setValue("endingOdometer", odo + stopsTotalKm, { shouldValidate: true });
    }
  }, [hasOdometerOverride, record, stopsTotalKm, form]);

  if (!record) return null;

  const allocated = parseFloat(record.allocatedFuelLiters) || 0;
  const actualConsumed = parseFloat(form.watch("actualFuelConsumedLiters") || "0") || 0;
  const calculatedCredit = Math.max(0, allocated - actualConsumed).toFixed(1);

  const calculateStopDistance = async (
    idx: number,
    fromName: string,
    toName: string,
    originLat?: number,
    originLon?: number,
    destLat?: number,
    destLon?: number
  ) => {
    if (!fromName.trim() || !toName.trim()) return;
    try {
      setCalculatingLegIndex(idx);
      let queryParams = `destName=${encodeURIComponent(toName)}&originName=${encodeURIComponent(fromName)}`;
      if (destLat && destLon) {
        queryParams += `&destLat=${destLat}&destLon=${destLon}`;
      }
      if (originLat && originLon) {
        queryParams += `&originLat=${originLat}&originLon=${originLon}`;
      } else {
        queryParams += `&originLat=14.1166&originLon=122.9553`;
      }
      const res = await fetch(`/api/geo/distance?${queryParams}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && typeof data.distanceKm === "number") {
          form.setValue(`stops.${idx}.kmsTravelled` as const, data.distanceKm, { shouldValidate: true });
          toast.info("Distance Calculated", {
            description: `Auto-calculated ~${data.distanceKm} km for Leg ${idx + 1} (${data.fromDatabase ? "Local Database" : "OSRM Routing"})`,
          });
        }
      }
    } catch {
      // Non-blocking
    } finally {
      setCalculatingLegIndex(null);
    }
  };

  const promptRemoveLeg = (idx: number) => {
    const stop = form.getValues(`stops.${idx}`);
    const hasInfo = Boolean(
      stop?.fromPlace?.trim() ||
      stop?.toPlace?.trim() ||
      (Number(stop?.kmsTravelled) > 0) ||
      stop?.purpose?.trim() ||
      stop?.departureTime?.trim() ||
      stop?.arrivalTime?.trim()
    );

    if (hasInfo) {
      setLegPendingRemoval({ index: idx, stop: stop || {} });
    } else {
      remove(idx);
    }
  };

  const confirmRemoveLeg = () => {
    if (legPendingRemoval !== null) {
      remove(legPendingRemoval.index);
      toast.success("Waypoint Removed", {
        description: `Leg ${legPendingRemoval.index + 1} removed`,
      });
      setLegPendingRemoval(null);
    }
  };

  const handleAddWaypointLeg = () => {
    const lastStop = fields.length > 0 ? form.getValues(`stops.${fields.length - 1}`) : null;
    const prevTo = lastStop?.toPlace || record?.destination || "";
    append({
      fromPlace: prevTo,
      toPlace: "",
      departureTime: "",
      arrivalTime: "",
      kmsTravelled: 0,
      purpose: record?.purpose || "",
    });
  };

  const handleAddReturnLeg = () => {
    const lastStop = fields.length > 0 ? form.getValues(`stops.${fields.length - 1}`) : null;
    const prevTo = lastStop?.toPlace || record?.destination || "";
    append({
      fromPlace: prevTo || record?.destination || "Daet",
      toPlace: "Provincial Capitol Motorpool, Daet",
      departureTime: "",
      arrivalTime: "",
      kmsTravelled: 0,
      purpose: "Return to motorpool depot",
    });
  };

  function onSubmit(values: LiquidateTripTicketInput) {
    setPendingSubmitValues(values);
  }

  async function executeConfirmedLiquidation() {
    if (!pendingSubmitValues || !record) return;
    const values = pendingSubmitValues;
    try {
      setIsSubmitting(true);
      const res = await liquidateTripTicketAction({
        ...values,
        tripTicketId: record.id,
        excessFuelCreditedLiters: calculatedCredit,
      });

      setPendingSubmitValues(null);

      if (res.success) {
        toast.success("Trip Ticket Liquidated", {
          description: res.message || "Audit records verified and excess fuel recorded.",
        });
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error("Liquidation Failed", {
          description: res.error || "Failed to liquidate trip ticket",
        });
      }
    } catch (err: unknown) {
      setPendingSubmitValues(null);
      toast.error("Liquidation Error", {
        description: err instanceof Error ? err.message : "An unexpected error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Speedometer className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  Liquidate Trip Ticket
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Official Verification & COA Post-Trip Audit
                </DialogDescription>
              </div>
            </div>
            <span className="font-mono text-base font-bold text-primary">
              {record.tripTicketNumber}
            </span>
          </div>
        </DialogHeader>

        {/* Overview banner */}
        <div className="p-3 bg-muted/40 rounded-lg border border-border grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-muted-foreground block text-[11px]">Assigned Unit</span>
            <span className="font-semibold text-foreground block font-mono">{record.plateNo}</span>
            <span className="text-[11px] text-muted-foreground block truncate">{record.vehicleModel}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[11px]">Assigned Driver</span>
            <span className="font-semibold text-foreground block">{record.driverName}</span>
            <span className="text-[11px] text-muted-foreground block">{record.requestingOffice}</span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[11px]">RIS Fuel Allocation</span>
            <span className="font-semibold text-foreground block">{record.allocatedFuelLiters} L {record.fuelType}</span>
            <span className="text-[11px] text-muted-foreground font-mono block">{record.risNumber || "RIS Issued"}</span>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-1">
            {/* Odometer Section */}
            <div className="p-4 bg-muted/30 rounded-xl border border-border space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-foreground block">
                    Odometer &amp; Distance Audit
                  </span>
                  <p className="text-[11px] text-muted-foreground">
                    Auto-synced from itinerary travel and baseline odometer.
                  </p>
                </div>
                {hasOdometerOverride ? (
                  <Badge variant="outline" className="text-[10px] font-semibold border-amber-500/30 text-amber-600 bg-amber-500/10 gap-1">
                    <LockOpen className="size-3" />
                    <span>Manual Override Active</span>
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] font-semibold border-emerald-500/30 text-emerald-600 bg-emerald-500/10 gap-1">
                    <Lock className="size-3" />
                    <span>Auto-Synced to Itinerary</span>
                  </Badge>
                )}
              </div>

              {/* Override Switch */}
              <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-card">
                <div className="space-y-0.5 pr-4">
                  <label
                    htmlFor="modal-odo-override-switch"
                    className="text-xs font-semibold text-foreground flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Manual Odometer Override</span>
                  </label>
                  <p className="text-[11px] text-muted-foreground">
                    Enable if the vehicle&apos;s physical odometer is broken, stuck, or has mechanical discrepancies.
                  </p>
                </div>
                <Switch
                  id="modal-odo-override-switch"
                  checked={hasOdometerOverride}
                  onCheckedChange={(checked) => {
                    form.setValue("hasOdometerOverride", checked, { shouldValidate: true });
                    if (!checked && record) {
                      const odo = record.odometerKm || 0;
                      form.setValue("startingOdometer", odo, { shouldValidate: true });
                      form.setValue("endingOdometer", odo + stopsTotalKm, { shouldValidate: true });
                      form.setValue("odometerDiscrepancyRemarks", "", { shouldValidate: true });
                    }
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField
                  control={form.control}
                  name="startingOdometer"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="text-[11px] font-medium">
                          Starting Odometer (km) <span className="text-destructive">*</span>
                        </FormLabel>
                        {!hasOdometerOverride && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <Lock className="size-2.5" /> Baseline
                          </span>
                        )}
                      </div>
                      <FormControl>
                        <Input
                          type="number"
                          disabled={!hasOdometerOverride}
                          className={cn(
                            "h-9 text-xs font-mono font-bold bg-background",
                            !hasOdometerOverride && "bg-muted/40 cursor-not-allowed opacity-80"
                          )}
                          value={field.value}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="endingOdometer"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="text-[11px] font-medium">
                          Ending Odometer (km) <span className="text-destructive">*</span>
                        </FormLabel>
                        {!hasOdometerOverride && (
                          <span className="text-[10px] text-emerald-600 flex items-center gap-0.5">
                            <Lock className="size-2.5" /> Auto-calc
                          </span>
                        )}
                      </div>
                      <FormControl>
                        <Input
                          type="number"
                          disabled={!hasOdometerOverride}
                          className={cn(
                            "h-9 text-xs font-mono font-bold bg-background",
                            !hasOdometerOverride && "bg-muted/40 cursor-not-allowed opacity-80"
                          )}
                          value={field.value}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-muted-foreground block">Distance Traveled</span>
                  <div className="h-9 px-3 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-between font-mono font-bold text-xs text-primary">
                    <span>{totalDistance.toLocaleString()} km</span>
                    <span className="text-[10px] uppercase font-normal text-primary/80">
                      {hasOdometerOverride ? "Odometer Diff" : "Itinerary Synced"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Discrepancy Remarks Section when override is enabled */}
              {hasOdometerOverride && (
                <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/5 space-y-2.5 animate-in fade-in duration-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <WarningCircle className="size-4 text-amber-600 shrink-0" />
                      <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                        Odometer Discrepancy Reason Required
                      </span>
                    </div>
                    {totalDistance !== stopsTotalKm ? (
                      <Badge variant="outline" className="text-[10px] font-mono border-amber-500/40 text-amber-700 bg-amber-500/10">
                        Variance: {Math.abs(totalDistance - stopsTotalKm)} km diff ({totalDistance} km Odo vs {stopsTotalKm} km Itinerary)
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] font-mono border-emerald-500/40 text-emerald-700 bg-emerald-500/10">
                        Odometer matches itinerary ({totalDistance} km)
                      </Badge>
                    )}
                  </div>

                  <FormField
                    control={form.control}
                    name="odometerDiscrepancyRemarks"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-semibold text-foreground">
                          Discrepancy Remarks / Justification <span className="text-destructive">*</span>
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Explain why the odometer value differs from itinerary travel (e.g. broken odometer cable, stuck counter at 45,210 km, gauge replacement)..."
                            className="text-xs bg-background min-h-[65px] resize-none"
                            {...field}
                          />
                        </FormControl>
                        <p className="text-[10px] text-muted-foreground">
                          A documented remark is required for government COA audit compliance.
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </div>

            {/* Fuel Consumption Reconciliation (Defense Feedback Item 3) */}
            <div className="p-3.5 bg-muted/30 rounded-lg border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground block flex items-center gap-1.5">
                  <GasPump className="size-4 text-primary" />
                  <span>Fuel Consumption & Reconciliation (Defense Feedback)</span>
                </span>
                <Badge variant="outline" className="text-[10px] font-medium border-emerald-500/30 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10">
                  +{calculatedCredit} L Excess Tank Credit
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField
                  control={form.control}
                  name="actualFuelConsumedLiters"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-medium">
                        Actual Fuel Consumed (Liters) <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          className="h-9 text-xs font-mono font-bold bg-background"
                          placeholder="e.g. 18.5"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="fuelCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-medium">Fuel Cost / Amount (₱)</FormLabel>
                      <FormControl>
                        <Input
                          className="h-9 text-xs font-mono bg-background"
                          placeholder="e.g. ₱1,250.00"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="actualReturnDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-medium">Actual Return Date</FormLabel>
                      <FormControl>
                        <DatePicker
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Select actual return date"
                          className="h-9 text-xs bg-background"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Field Itinerary Stops Table */}
            <div className="space-y-3 p-3.5 bg-muted/20 rounded-xl border border-border">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <MapPin className="size-4 text-primary" />
                    <span>Field Itinerary Waypoint Legs</span>
                  </span>
                  <p className="text-[11px] text-muted-foreground">
                    Record route stops, travel times, and kilometers per official driver trip ticket.
                  </p>
                </div>
                <Badge variant="outline" className="text-xs font-mono font-bold bg-primary/5 text-primary border-primary/20">
                  {stopsTotalKm} km Itinerary Total
                </Badge>
              </div>

              <div className="space-y-3">
                {fields.map((field, idx) => {
                  const isFirst = idx === 0;
                  const currentFrom = form.watch(`stops.${idx}.fromPlace` as const);
                  const currentTo = form.watch(`stops.${idx}.toPlace` as const);
                  const currentKm = form.watch(`stops.${idx}.kmsTravelled` as const) || 0;
                  const isReturn =
                    currentTo?.toLowerCase().includes("motorpool") ||
                    form.watch(`stops.${idx}.purpose` as const)?.toLowerCase().includes("return");

                  return (
                    <div
                      key={field.id}
                      className="p-3.5 rounded-xl border border-border bg-card shadow-2xs space-y-3 transition-colors hover:border-primary/30"
                    >
                      {/* Leg Header Strip */}
                      <div className="flex items-center justify-between pb-2 border-b border-border/60">
                        <div className="flex items-center gap-2">
                          <span className="size-5 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-[11px] font-bold font-mono shrink-0 shadow-2xs">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-xs text-foreground flex items-center gap-1.5 flex-wrap">
                            <span>{isReturn ? "Return Leg" : isFirst ? "Departure Leg" : `Waypoint Leg ${idx + 1}`}</span>
                            {(currentFrom || currentTo) && (
                              <span className="text-[11px] font-normal text-muted-foreground truncate max-w-[160px] sm:max-w-xs">
                                • {currentFrom || "Origin"} → {currentTo || "Destination"}
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {/* Distance & Calc Button */}
                          <div className="flex items-center gap-1 bg-muted/40 border border-border px-2 py-0.5 rounded-md">
                            <span className="font-mono font-bold text-xs text-primary">
                              {currentKm} km
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (currentFrom && currentTo) {
                                  calculateStopDistance(idx, currentFrom, currentTo);
                                }
                              }}
                              disabled={!currentFrom || !currentTo || calculatingLegIndex === idx}
                              className="text-[10px] text-primary hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:no-underline font-medium ml-1"
                              title="Auto-calculate distance from database or routing"
                            >
                              {calculatingLegIndex === idx ? (
                                <ArrowsClockwise className="size-3 animate-spin" />
                              ) : (
                                <Sparkle className="size-3" />
                              )}
                              <span>Auto-calc</span>
                            </button>
                          </div>

                          {/* Remove Button with Confirmation */}
                          {fields.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => promptRemoveLeg(idx)}
                              className="h-6 px-1.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer gap-1"
                              title="Remove this leg"
                            >
                              <Trash className="size-3" />
                              <span className="hidden sm:inline">Remove</span>
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Tier 1: The Journey Route (Origin -> Destination) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                            <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
                            <span>From (Origin / Waypoint)</span>
                            <span className="text-destructive">*</span>
                          </label>
                          <GeoLocationInput
                            value={form.watch(`stops.${idx}.fromPlace` as const) || ""}
                            size="sm"
                            showPreloadedShortcuts={false}
                            placeholder="Starting location (e.g. PGSO Motorpool, Daet)"
                            onChange={(val) => form.setValue(`stops.${idx}.fromPlace` as const, val, { shouldValidate: true })}
                            onSelectLocation={(loc) => {
                              form.setValue(`stops.${idx}.fromPlace` as const, loc.name, { shouldValidate: true });
                              const targetTo = form.getValues(`stops.${idx}.toPlace` as const);
                              if (targetTo) {
                                calculateStopDistance(idx, loc.name, targetTo, loc.lat, loc.lon);
                              }
                            }}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                            <span className="size-2 rounded-full bg-primary shrink-0" />
                            <span>To (Destination Site)</span>
                            <span className="text-destructive">*</span>
                          </label>
                          <GeoLocationInput
                            value={form.watch(`stops.${idx}.toPlace` as const) || ""}
                            size="sm"
                            showPreloadedShortcuts={false}
                            placeholder="Destination waypoint (e.g. Paracale RHU)"
                            onChange={(val) => form.setValue(`stops.${idx}.toPlace` as const, val, { shouldValidate: true })}
                            onSelectLocation={(loc) => {
                              form.setValue(`stops.${idx}.toPlace` as const, loc.name, { shouldValidate: true });
                              const targetFrom = form.getValues(`stops.${idx}.fromPlace` as const);
                              if (targetFrom) {
                                calculateStopDistance(idx, targetFrom, loc.name, undefined, undefined, loc.lat, loc.lon);
                              }
                            }}
                          />
                        </div>
                      </div>

                      {/* Tier 2: Secondary Schedule & Distance & Purpose Bar */}
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1 text-xs">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                            <Clock className="size-3 text-muted-foreground" />
                            <span>Departure Time</span>
                          </label>
                          <Input
                            placeholder="08:00 AM"
                            className="h-8 text-xs bg-background font-mono"
                            {...form.register(`stops.${idx}.departureTime` as const)}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                            <Clock className="size-3 text-muted-foreground" />
                            <span>Arrival Time</span>
                          </label>
                          <Input
                            placeholder="09:30 AM"
                            className="h-8 text-xs bg-background font-mono"
                            {...form.register(`stops.${idx}.arrivalTime` as const)}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                            <Speedometer className="size-3 text-primary" />
                            <span>Distance (km)</span>
                            <span className="text-destructive">*</span>
                          </label>
                          <Input
                            type="number"
                            min="0"
                            step="1"
                            placeholder="35"
                            className="h-8 text-xs bg-background font-mono font-bold"
                            {...form.register(`stops.${idx}.kmsTravelled` as const, {
                              valueAsNumber: true,
                            })}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                            <FileText className="size-3 text-muted-foreground" />
                            <span>Mission Purpose</span>
                          </label>
                          <Input
                            placeholder="e.g. Vaccine turnover"
                            className="h-8 text-xs bg-background"
                            {...form.register(`stops.${idx}.purpose` as const)}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {fields.length === 0 && (
                  <div className="p-4 rounded-xl border border-dashed border-border bg-muted/10 text-center space-y-1">
                    <p className="text-xs font-semibold text-foreground">No itinerary waypoint legs recorded</p>
                    <p className="text-[11px] text-muted-foreground">
                      Click &quot;Add Waypoint Leg&quot; below to record stops and travel distances.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddWaypointLeg}
                    className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs hover:bg-muted/60"
                  >
                    <Plus className="size-3.5" />
                    <span>Add Waypoint Leg</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAddReturnLeg}
                    className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs bg-muted/80 hover:bg-muted"
                  >
                    <MapPin className="size-3.5 text-primary" />
                    <span>Add Return Leg</span>
                  </Button>
                </div>
                <span className="text-[10px] text-muted-foreground">
                  Auto-fills origin from previous leg&apos;s destination
                </span>
              </div>
            </div>

            {/* Audit Remarks */}
            <FormField
              control={form.control}
              name="remarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">Audit Remarks / Notes</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Field itinerary stops validated against official travel order."
                      className="text-xs h-9"
                      {...field}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 text-xs"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-10 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 shadow-2xs"
              >
                <CheckCircle className="size-4" />
                <span>{isSubmitting ? "Auditing..." : "Approve Liquidation & Close Audit"}</span>
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>

    <ConfirmationModal
      isOpen={legPendingRemoval !== null}
      onOpenChange={(open) => !open && setLegPendingRemoval(null)}
      title="Remove Itinerary Leg?"
      description={`Are you sure you want to remove Leg ${
        legPendingRemoval ? legPendingRemoval.index + 1 : ""
      } (${legPendingRemoval?.stop?.fromPlace || "Origin"} → ${
        legPendingRemoval?.stop?.toPlace || "Destination"
      })? This leg contains ${
        legPendingRemoval?.stop?.kmsTravelled || 0
      } km that will be deducted from your itinerary audit.`}
      confirmText="Remove Leg"
      variant="destructive"
      onConfirm={confirmRemoveLeg}
    />

    <ConfirmationModal
      isOpen={pendingSubmitValues !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen && !isSubmitting) setPendingSubmitValues(null);
      }}
      title="Approve Liquidation & Close Audit?"
      description={`Finalize Trip Ticket ${record.tripTicketNumber} (${totalDistance.toLocaleString()} km traveled, ${actualConsumed.toFixed(1)} L fuel consumed, +${calculatedCredit} L excess tank credit)?`}
      confirmText="Confirm & Close Audit"
      variant="primary"
      isLoading={isSubmitting}
      onConfirm={executeConfirmedLiquidation}
    />
  </>
  );
}
