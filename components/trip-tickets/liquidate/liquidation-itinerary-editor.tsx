"use client";

import type { FieldArrayWithId, UseFormReturn } from "react-hook-form";
import {
  ArrowCounterClockwise,
  FileText,
  MapPin,
  Plus,
  WarningCircle,
  X,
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
import { formatDate } from "@/lib/format-date";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";
import { cn } from "@/lib/utils";
import type { LiquidateTripTicketInput } from "@/schemas/trip-ticket.schema";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";
import type { LiquidationDocKey } from "./liquidation-mission-reference";

interface StagedDiffItem {
  label: string;
  before: string;
  after: string;
}

interface InitialStopSnapshot {
  tripDate?: string;
  fromPlace: string;
  toPlace: string;
  departureTime?: string;
  arrivalTime?: string;
  kmsTravelled: number;
  purpose?: string;
}

interface LiquidationItineraryEditorProps {
  form: UseFormReturn<LiquidateTripTicketInput>;
  record: TripTicketDetailRecord;
  portalMode: "ttp" | "ro";
  fields: FieldArrayWithId<LiquidateTripTicketInput, "stops", "id">[];
  initialStops: InitialStopSnapshot[];
  stopsTotalKm: number;
  initialStopsTotalKm: number;
  isItineraryEdited: boolean;
  stagedDiffs: StagedDiffItem[];
  onAddLeg: () => void;
  onResetStops: () => void;
  onPromptRemoveLeg: (idx: number) => void;
  onOpenDoc: (key: LiquidationDocKey) => void;
}

/**
 * Card 2: Field Itinerary of Travel (PGSO Direct Audit Editor).
 * Matches the clean tabular HTML layout (#, Trip Date, Time, From, To, Km Audit, RO Orig, X)
 * with inline per-input reset icons and a minimal Restore icon revealed next to Add Leg when edited.
 */
export function LiquidationItineraryEditor({
  form,
  record,
  portalMode,
  fields,
  initialStops,
  stopsTotalKm,
  initialStopsTotalKm,
  isItineraryEdited,
  stagedDiffs,
  onAddLeg,
  onResetStops,
  onPromptRemoveLeg,
  onOpenDoc,
}: LiquidationItineraryEditorProps) {
  const actualReturnDate = form.watch("actualReturnDate") || "";
  const watchedStops = form.watch("stops") || [];

  const isOutOfApprovedWindow = Boolean(
    (actualReturnDate &&
      ((record.returnDate && actualReturnDate > record.returnDate) ||
        (record.departureDate && actualReturnDate < record.departureDate))) ||
      watchedStops.some((stop) => {
        const d = (stop.tripDate || "").trim();
        if (!d) return false;
        return Boolean(
          (record.returnDate && d > record.returnDate) ||
            (record.departureDate && d < record.departureDate)
        );
      })
  );

  const kmDiff = Math.abs(stopsTotalKm - initialStopsTotalKm);
  const kmDiffPct =
    initialStopsTotalKm > 0
      ? Math.round((kmDiff / initialStopsTotalKm) * 100)
      : stopsTotalKm > 0 && initialStopsTotalKm === 0
        ? 100
        : 0;
  const isSinglePass = portalMode === "ttp" && isSinglePassLiquidation(record);
  const requiresVarianceConfirmation =
    portalMode === "ttp" && !isSinglePass && kmDiff > 2 && kmDiffPct > 20;

  const defaultTripDate = record.departureDate || "";

  return (
    <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <MapPin className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-foreground">
                2. Field Itinerary of Travel
              </h2>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {portalMode === "ttp" && !isSinglePass
                ? "Edit trip legs directly. Changes over 20% and 2 km require confirmation."
                : "Encode field stops and distances from the Trip Ticket."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenDoc("tt")}
            className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <FileText className="size-3.5 text-muted-foreground" />
            <span>View TT</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onAddLeg}
            className="h-8 px-3 text-xs font-semibold gap-1 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>Add Leg</span>
          </Button>
          {isItineraryEdited && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onResetStops}
              title="Restore itinerary legs to original"
              aria-label="Restore itinerary legs to original"
              className="size-8 p-0 cursor-pointer text-muted-foreground hover:text-foreground"
            >
              <ArrowCounterClockwise className="size-4" />
            </Button>
          )}
        </div>
      </div>

      <div>
        {isOutOfApprovedWindow && (
          <div className="px-4 sm:px-6 py-4 border-b border-border bg-amber-500/5">
            <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <WarningCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Outside Approved Travel Order Window:</span>{" "}
                One or more trip dates fall outside the authorized TO schedule (
                {formatDate(record.departureDate)} – {formatDate(record.returnDate)}). Explain the extension in the audit notes.
              </div>
            </div>
          </div>
        )}

        {/* Full-Bleed Tabular Itinerary Editor */}
        {fields.length === 0 ? (
          <div className="p-4 sm:p-6">
            <div className="p-6 rounded-lg border border-dashed border-border text-center text-xs text-muted-foreground space-y-2">
              <p>No itinerary waypoint legs logged on this Trip Ticket yet.</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onAddLeg}
                className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Plus className="size-3.5 text-primary" />
                <span>Add First Waypoint Leg</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-left border-collapse text-xs min-w-[760px]">
              <thead className="bg-muted/40 border-b border-border text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-3 pl-4 pr-2 w-10">#</th>
                  <th className="py-3 px-2 w-40">Trip Date</th>
                  <th className="py-3 px-2 w-28">Time</th>
                  <th className="py-3 px-2">From</th>
                  <th className="py-3 px-2">To</th>
                  <th className="py-3 px-2 w-24 text-right">Km (Audit)</th>
                  <th className="py-3 px-2 w-20 text-right text-muted-foreground/80">
                    RO Orig
                  </th>
                  <th className="py-3 pl-2 pr-4 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {fields.map((fieldItem, idx) => {
                  const orig = initialStops[idx];
                  const origDate = orig?.tripDate ?? defaultTripDate;
                  const origTime = orig?.departureTime ?? "";
                  const origFrom = orig?.fromPlace ?? "";
                  const origTo = orig?.toPlace ?? "";
                  const origKm = orig?.kmsTravelled;

                  const curDate = form.watch(`stops.${idx}.tripDate`) ?? defaultTripDate;
                  const curTime = form.watch(`stops.${idx}.departureTime`) ?? "";
                  const curFrom = form.watch(`stops.${idx}.fromPlace`) ?? "";
                  const curTo = form.watch(`stops.${idx}.toPlace`) ?? "";
                  const curKm = form.watch(`stops.${idx}.kmsTravelled`) ?? 0;

                  const isDateEdited = Boolean(orig) && curDate !== origDate;
                  const isTimeEdited = Boolean(orig) && curTime !== origTime;
                  const isFromEdited = Boolean(orig) && curFrom !== origFrom;
                  const isToEdited = Boolean(orig) && curTo !== origTo;
                  const isKmEdited = Boolean(orig) && Number(curKm) !== Number(origKm);

                  return (
                    <tr key={fieldItem.id} className="hover:bg-muted/15">
                      <td className="py-3 pl-4 pr-2 font-mono font-bold text-muted-foreground">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2">
                        <FormField
                          control={form.control}
                          name={`stops.${idx}.tripDate`}
                          render={({ field }) => (
                            <FormItem>
                              <div className="relative flex items-center">
                                <FormControl>
                                  <Input
                                    type="date"
                                    value={field.value || defaultTripDate}
                                    onChange={field.onChange}
                                    className={cn(
                                      "h-8 w-full text-[11px] font-mono px-2 bg-background",
                                      isDateEdited && "pr-12"
                                    )}
                                  />
                                </FormControl>
                                {isDateEdited && (
                                  <InlineResetButton
                                    visible
                                    title="Reset trip date"
                                    className="absolute right-7"
                                    onClick={() =>
                                      form.setValue(`stops.${idx}.tripDate`, origDate, {
                                        shouldValidate: true,
                                      })
                                    }
                                  />
                                )}
                              </div>
                            </FormItem>
                          )}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <FormField
                          control={form.control}
                          name={`stops.${idx}.departureTime`}
                          render={({ field }) => (
                            <FormItem>
                              <div className="relative flex items-center">
                                <FormControl>
                                  <Input
                                    placeholder="08:00 AM"
                                    className={cn(
                                      "h-8 w-full text-[11px] font-mono px-2 bg-background",
                                      isTimeEdited && "pr-7"
                                    )}
                                    {...field}
                                  />
                                </FormControl>
                                {isTimeEdited && (
                                  <InlineResetButton
                                    visible
                                    title="Reset time"
                                    className="absolute right-1"
                                    onClick={() =>
                                      form.setValue(
                                        `stops.${idx}.departureTime`,
                                        origTime,
                                        { shouldValidate: true }
                                      )
                                    }
                                  />
                                )}
                              </div>
                            </FormItem>
                          )}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <FormField
                          control={form.control}
                          name={`stops.${idx}.fromPlace`}
                          render={({ field }) => (
                            <FormItem>
                              <div className="relative flex items-center">
                                <FormControl>
                                  <Input
                                    placeholder="Origin"
                                    className={cn(
                                      "h-8 w-full text-xs px-2 bg-background",
                                      isFromEdited && "pr-7"
                                    )}
                                    {...field}
                                  />
                                </FormControl>
                                {isFromEdited && (
                                  <InlineResetButton
                                    visible
                                    title="Reset origin"
                                    className="absolute right-1"
                                    onClick={() =>
                                      form.setValue(`stops.${idx}.fromPlace`, origFrom, {
                                        shouldValidate: true,
                                      })
                                    }
                                  />
                                )}
                              </div>
                              <FormMessage className="text-[11px]" />
                            </FormItem>
                          )}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <FormField
                          control={form.control}
                          name={`stops.${idx}.toPlace`}
                          render={({ field }) => (
                            <FormItem>
                              <div className="relative flex items-center">
                                <FormControl>
                                  <Input
                                    placeholder="Destination"
                                    className={cn(
                                      "h-8 w-full text-xs px-2 bg-background",
                                      isToEdited && "pr-7"
                                    )}
                                    {...field}
                                  />
                                </FormControl>
                                {isToEdited && (
                                  <InlineResetButton
                                    visible
                                    title="Reset destination"
                                    className="absolute right-1"
                                    onClick={() =>
                                      form.setValue(`stops.${idx}.toPlace`, origTo, {
                                        shouldValidate: true,
                                      })
                                    }
                                  />
                                )}
                              </div>
                              <FormMessage className="text-[11px]" />
                            </FormItem>
                          )}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <FormField
                          control={form.control}
                          name={`stops.${idx}.kmsTravelled`}
                          render={({ field }) => (
                            <FormItem>
                              <div className="relative flex items-center">
                                <FormControl>
                                  <Input
                                    type="number"
                                    min={0}
                                    step="any"
                                    className={cn(
                                      "h-8 w-full text-right font-mono font-bold text-xs px-2 bg-background",
                                      isKmEdited && "pr-7"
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
                                {isKmEdited && (
                                  <InlineResetButton
                                    visible
                                    title="Reset km"
                                    className="absolute right-1"
                                    onClick={() =>
                                      form.setValue(
                                        `stops.${idx}.kmsTravelled`,
                                        origKm ?? 0,
                                        { shouldValidate: true }
                                      )
                                    }
                                  />
                                )}
                              </div>
                            </FormItem>
                          )}
                        />
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {typeof origKm === "number" ? `${origKm.toFixed(1)} km` : "New"}
                      </td>
                      <td className="py-2 pl-2 pr-4 text-center">
                        <button
                          type="button"
                          aria-label={`Remove leg ${idx + 1}`}
                          onClick={() => onPromptRemoveLeg(idx)}
                          className="size-8 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-500/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X className="size-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-muted/30 border-t border-border font-semibold">
                <tr>
                  <td
                    colSpan={5}
                    className="py-3 px-4 text-right text-xs font-bold text-foreground"
                  >
                    Total Computed Itinerary Distance
                  </td>
                  <td className="py-3 px-2 text-right font-mono font-extrabold text-sm text-primary whitespace-nowrap">
                    {stopsTotalKm.toFixed(1)} km
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-xs text-muted-foreground whitespace-nowrap">
                    {initialStopsTotalKm > 0
                      ? `${initialStopsTotalKm.toFixed(1)} km`
                      : "—"}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {(requiresVarianceConfirmation ||
          (portalMode === "ttp" && stagedDiffs.length > 0)) && (
          <div className="p-4 sm:p-6 border-t border-border space-y-4">
            {/* Variance Alert Banner (>20% AND >2 km change) */}
            {requiresVarianceConfirmation && (
              <FormField
                control={form.control}
                name="auditVarianceConfirmed"
                render={({ field }) => (
                  <FormItem className="p-4 rounded-lg border border-amber-500/35 bg-amber-500/10 space-y-2">
                    <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                      <WarningCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          Kilometer Variance Alert (&gt;20% AND &gt;2 km threshold triggered: {kmDiff} km / {kmDiffPct}%)
                        </p>
                        <p className="text-[11px] text-amber-800 dark:text-amber-300">
                          Confirm that this audited distance change from the original itinerary ({initialStopsTotalKm} km &rarr; {stopsTotalKm} km) is verified against the signed Trip Ticket.
                        </p>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none pt-1">
                      <FormControl>
                        <input
                          type="checkbox"
                          checked={Boolean(field.value)}
                          onChange={(e) => field.onChange(e.target.checked)}
                          className="size-4 rounded border-border accent-primary cursor-pointer shrink-0"
                        />
                      </FormControl>
                      <span>
                        I confirm this kilometer change exceeds 20% and 2 km from RO&apos;s submitted leg
                      </span>
                    </label>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Staged Audit Adjustments & Audit Reason (TTP Direct Edit Audit Trail) */}
            {portalMode === "ttp" && stagedDiffs.length > 0 && (
              <div className="p-4 rounded-lg border border-primary/25 bg-primary/5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-primary">
                    Staged PGSO Audit Adjustments ({stagedDiffs.length})
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-card border-primary/25 text-primary"
                  >
                    Logged on Close-Out
                  </Badge>
                </div>
                <ul className="space-y-1 text-xs">
                  {stagedDiffs.map((diff) => (
                    <li
                      key={diff.label}
                      className="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-primary/10 last:border-b-0"
                    >
                      <span className="font-semibold text-foreground">{diff.label}</span>
                      <span className="font-mono text-[11px]">
                        <span className="text-muted-foreground line-through mr-2">
                          {diff.before}
                        </span>
                        <span className="text-primary font-bold">&rarr; {diff.after}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <FormField
                  control={form.control}
                  name="auditEditReason"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        PGSO Audit Adjustment Reason <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          rows={2}
                          placeholder="Explain why fuel, odometer, destination, purpose, or itinerary legs were adjusted during PGSO audit..."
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
        )}
      </div>
    </section>
  );
}
