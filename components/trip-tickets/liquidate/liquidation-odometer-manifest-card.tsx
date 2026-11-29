"use client";

import type { UseFormReturn } from "react-hook-form";
import {
  Eye,
  Gauge,
  Star,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import {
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
import { InlineResetButton } from "./inline-reset-button";
import { cn } from "@/lib/utils";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";
import type { LiquidateTripTicketInput } from "@/schemas/trip-ticket.schema";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";
import type { LiquidationDocKey } from "./liquidation-mission-reference";

interface LiquidationOdometerManifestCardProps {
  form: UseFormReturn<LiquidateTripTicketInput>;
  record: TripTicketDetailRecord;
  portalMode: "ttp" | "ro";
  baselineOdo: number;
  initialEndingOdo: number;
  initialDiscrepancyRemarks: string;
  totalDistance: number;
  stopsTotalKm: number;
  actualConsumed: number;
  onOpenDoc: (key: LiquidationDocKey) => void;
}

/**
 * Card 3: Separate Odometer Verification card (with Working vs Damaged toggle,
 * View Odometer button, inline reset buttons on every edited input, and read-only RO Driver Rating in TTP mode).
 */
export function LiquidationOdometerManifestCard({
  form,
  record,
  portalMode,
  baselineOdo,
  initialEndingOdo,
  initialDiscrepancyRemarks,
  totalDistance,
  stopsTotalKm,
  actualConsumed,
  onOpenDoc,
}: LiquidationOdometerManifestCardProps) {
  const hasOdometerOverride = Boolean(form.watch("hasOdometerOverride"));
  const watchedStartOdo = form.watch("startingOdometer") ?? baselineOdo;
  const watchedEndOdo = form.watch("endingOdometer") ?? initialEndingOdo;
  const watchedDiscrepancy = form.watch("odometerDiscrepancyRemarks") ?? "";

  const isStartEdited = watchedStartOdo !== baselineOdo;
  const isEndEdited = watchedEndOdo !== initialEndingOdo;
  const isDiscrepancyEdited = watchedDiscrepancy !== initialDiscrepancyRemarks;

  const hasOdoPhoto = Boolean(record.driverFieldLog?.odometerPhotoUrl);
  const kmPerLiter =
    actualConsumed > 0 && totalDistance > 0
      ? (totalDistance / actualConsumed).toFixed(1)
      : "—";
  const odoVsItineraryDiff = totalDistance - stopsTotalKm;

  const roRating = record.liquidation?.driverRatingOverall ?? null;

  return (
    <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <Gauge className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              3. Odometer Verification
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Verify starting and ending odometer readings against total itinerary distance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {/* Working Odometer vs No Odometer (Damaged) Toggle */}
          <div
            role="group"
            aria-label="Odometer condition mode"
            className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => {
                form.setValue("hasOdometerOverride", false, { shouldValidate: true });
                form.setValue("startingOdometer", baselineOdo, { shouldValidate: true });
                form.setValue("endingOdometer", baselineOdo + stopsTotalKm, {
                  shouldValidate: true,
                });
                form.clearErrors("odometerDiscrepancyRemarks");
              }}
              className={cn(
                "px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer",
                !hasOdometerOverride
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Working Odometer
            </button>
            <button
              type="button"
              onClick={() =>
                form.setValue("hasOdometerOverride", true, { shouldValidate: true })
              }
              className={cn(
                "px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer",
                hasOdometerOverride
                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              No Odometer (Damaged)
            </button>
          </div>

          {hasOdoPhoto && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenDoc("odo_photo")}
              className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Eye className="size-3.5 text-muted-foreground shrink-0" />
              <span>View Odometer</span>
            </Button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-6">
        {/* 3-Column Odometer Block */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="startingOdometer"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold text-foreground">
                    Starting Odometer (km)
                  </FormLabel>
                  <div className="relative">
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        readOnly={!hasOdometerOverride}
                        className={cn(
                          "h-10 font-mono font-semibold text-sm",
                          !hasOdometerOverride && "bg-muted/40 text-muted-foreground",
                          isStartEdited && "pr-8"
                        )}
                        value={(field.value as unknown) === "" ? "" : (field.value ?? 0)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          field.onChange(
                            raw === "" ? ("" as unknown as number) : Number(raw)
                          );
                        }}
                        onBlur={(e) => {
                          if (e.target.value === "") {
                            field.onChange(0);
                          }
                          field.onBlur();
                        }}
                      />
                    </FormControl>
                    {isStartEdited && hasOdometerOverride && (
                      <InlineResetButton
                        visible
                        title="Reset starting odometer"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2"
                        onClick={() =>
                          form.setValue("startingOdometer", baselineOdo, {
                            shouldValidate: true,
                          })
                        }
                      />
                    )}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="endingOdometer"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold text-foreground">
                    Ending Odometer (km) <span className="text-destructive">*</span>
                  </FormLabel>
                  <div className="relative">
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
                        className={cn(
                          "h-10 font-mono font-bold text-sm",
                          isEndEdited && "pr-8"
                        )}
                        value={(field.value as unknown) === "" ? "" : (field.value ?? 0)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          field.onChange(
                            raw === "" ? ("" as unknown as number) : Number(raw)
                          );
                        }}
                        onBlur={(e) => {
                          if (e.target.value === "") {
                            field.onChange(0);
                          }
                          field.onBlur();
                        }}
                      />
                    </FormControl>
                    {isEndEdited && (
                      <InlineResetButton
                        visible
                        title="Reset ending odometer"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2"
                        onClick={() =>
                          form.setValue("endingOdometer", initialEndingOdo, {
                            shouldValidate: true,
                          })
                        }
                      />
                    )}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="p-3 rounded-lg border border-primary/25 bg-primary/5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  Verified Trip Distance
                </span>
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[10px] font-semibold px-1.5 py-0",
                    odoVsItineraryDiff === 0
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                  )}
                >
                  {odoVsItineraryDiff === 0
                    ? "Matches Itinerary"
                    : `${odoVsItineraryDiff > 0 ? "+" : ""}${odoVsItineraryDiff} km vs Itinerary`}
                </Badge>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-mono font-bold text-lg text-primary">
                  {totalDistance.toLocaleString("en-US")} km
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  Efficiency: {kmPerLiter} km/L
                </span>
              </div>
            </div>
          </div>

          {hasOdometerOverride && (
            <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/10 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <WarningCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    No Odometer / Override Mode Enabled
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Explain why odometer readings were overridden or estimated (e.g., broken odometer cable, calibration gap). Recorded permanently in PGSO audit log.
                  </p>
                </div>
              </div>
              <FormField
                control={form.control}
                name="odometerDiscrepancyRemarks"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between gap-2">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Odometer Discrepancy / Calibration Reason{" "}
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <InlineResetButton
                        visible={isDiscrepancyEdited}
                        title="Reset discrepancy remarks"
                        onClick={() =>
                          form.setValue(
                            "odometerDiscrepancyRemarks",
                            initialDiscrepancyRemarks,
                            { shouldValidate: true }
                          )
                        }
                      />
                    </div>
                    <FormControl>
                      <Textarea
                        rows={2}
                        placeholder="e.g., Vehicle odometer cluster unresponsive; distance audited against verified Field Itinerary stops."
                        className="text-xs bg-card"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </div>

        {/* Read-Only Submitted Driver Rating in TTP Audit Mode (RO only rates drivers) */}
        {portalMode === "ttp" && Boolean(record.liquidation) && !isSinglePassLiquidation(record) && (
          <div className="pt-4 border-t border-border">
            <div className="p-4 rounded-lg border border-border bg-muted/20 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Star className="size-4 text-amber-500" weight="fill" />
                  <span className="text-xs font-bold text-foreground">
                    Submitted Driver Rating (Requesting Office Feedback)
                  </span>
                </div>
                <Badge variant="outline" className="text-[10px] font-semibold">
                  Read-Only (Submitted by RO)
                </Badge>
              </div>

              {roRating ? (
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400">
                      {"★".repeat(roRating)}
                      {"☆".repeat(Math.max(0, 5 - roRating))} {roRating} / 5
                    </span>
                    <span className="text-muted-foreground">
                      Punctuality:{" "}
                      <strong className="text-foreground">
                        {record.liquidation?.driverRatingPunctuality ?? roRating}/5
                      </strong>{" "}
                      • Road Safety:{" "}
                      <strong className="text-foreground">
                        {record.liquidation?.driverRatingSafety ?? roRating}/5
                      </strong>{" "}
                      • Conduct:{" "}
                      <strong className="text-foreground">
                        {record.liquidation?.driverRatingProfessionalism ?? roRating}/5
                      </strong>
                    </span>
                  </div>
                  {record.liquidation?.driverRatingRemarks && (
                    <p className="text-xs text-muted-foreground italic">
                      &ldquo;{record.liquidation.driverRatingRemarks}&rdquo;
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No driver rating submitted by the Requesting Office yet. TTP audit only reconciles distance, fuel, itinerary, and physical documents.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
