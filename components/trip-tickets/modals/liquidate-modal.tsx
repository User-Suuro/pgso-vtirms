"use client";

import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  liquidateTripTicketSchema,
  type LiquidateTripTicketInput,
} from "@/schemas/trip-ticket.schema";
import { liquidateTripTicketAction } from "@/actions/trip-ticket.actions";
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

  const form = useForm<LiquidateTripTicketInput>({
    resolver: zodResolver(liquidateTripTicketSchema),
    mode: "onTouched",
    defaultValues: {
      tripTicketId: record?.id || 0,
      startingOdometer: 0,
      endingOdometer: 0,
      actualFuelConsumedLiters: "",
      fuelCost: "",
      excessFuelCreditedLiters: "0.0",
      actualReturnDate: new Date().toISOString().split("T")[0],
      remarks: "",
      stops: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "stops",
  });

  useEffect(() => {
    if (record && open) {
      form.reset({
        tripTicketId: record.id,
        startingOdometer: 0,
        endingOdometer: 0,
        actualFuelConsumedLiters: "",
        fuelCost: "",
        excessFuelCreditedLiters: "0.0",
        actualReturnDate: new Date().toISOString().split("T")[0],
        remarks: "",
        stops: [],
      });
    }
  }, [record, open, form]);

  if (!record) return null;

  const startingOdo = form.watch("startingOdometer") || 0;
  const endingOdo = form.watch("endingOdometer") || 0;
  const totalDistance = Math.max(0, endingOdo - startingOdo);

  const allocated = parseFloat(record.allocatedFuelLiters) || 0;
  const actualConsumed = parseFloat(form.watch("actualFuelConsumedLiters") || "0") || 0;
  const calculatedCredit = Math.max(0, allocated - actualConsumed).toFixed(1);

  async function onSubmit(values: LiquidateTripTicketInput) {
    try {
      setIsSubmitting(true);
      const res = await liquidateTripTicketAction({
        ...values,
        tripTicketId: record!.id,
        excessFuelCreditedLiters: calculatedCredit,
      });

      if (res.success) {
        toast.success(res.message);
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error(res.error || "Failed to liquidate trip ticket");
      }
    } catch (err: any) {
      toast.error(err?.message || "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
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
            <div className="p-3.5 bg-muted/30 rounded-lg border border-border space-y-3">
              <span className="text-xs font-semibold text-foreground block">
                Odometer & Distance Audit
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField
                  control={form.control}
                  name="startingOdometer"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-medium">Starting Odometer (km)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          className="h-9 text-xs font-mono font-bold bg-background"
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
                      <FormLabel className="text-[11px] font-medium">Ending Odometer (km)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          className="h-9 text-xs font-mono font-bold bg-background"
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
                    <span className="text-[10px] uppercase font-normal text-primary/80">Auto</span>
                  </div>
                </div>
              </div>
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
                        <Input
                          type="date"
                          className="h-9 text-xs bg-background"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Field Itinerary Stops Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1">
                  <MapPin className="size-3.5 text-primary" />
                  <span>Field Itinerary Stops</span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-[11px] gap-1 cursor-pointer"
                  onClick={() =>
                    append({
                      fromPlace: "",
                      toPlace: "",
                      departureTime: "",
                      arrivalTime: "",
                      kmsTravelled: 0,
                      purpose: "",
                    })
                  }
                >
                  <Plus className="size-3" />
                  <span>Add Stop</span>
                </Button>
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {fields.map((field, idx) => (
                  <div
                    key={field.id}
                    className="p-2.5 bg-muted/40 rounded-md border border-border flex items-center gap-2 text-xs"
                  >
                    <span className="font-mono text-[10px] text-muted-foreground w-4 text-center">
                      {idx + 1}
                    </span>
                    <Input
                      placeholder="From place"
                      className="h-8 text-xs bg-background flex-1"
                      {...form.register(`stops.${idx}.fromPlace` as const)}
                    />
                    <span className="text-muted-foreground">→</span>
                    <Input
                      placeholder="To place"
                      className="h-8 text-xs bg-background flex-1"
                      {...form.register(`stops.${idx}.toPlace` as const)}
                    />
                    <Input
                      placeholder="km"
                      type="number"
                      className="h-8 text-xs bg-background w-16 font-mono text-center"
                      {...form.register(`stops.${idx}.kmsTravelled` as const, {
                        valueAsNumber: true,
                      })}
                    />
                    {fields.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove stop"
                        className="text-muted-foreground hover:text-destructive p-1 rounded transition-colors"
                        onClick={() => remove(idx)}
                      >
                        <Trash className="size-3.5" />
                      </button>
                    )}
                  </div>
                ))}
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
  );
}
