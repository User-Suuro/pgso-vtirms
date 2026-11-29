"use client";

import type { UseFormReturn } from "react-hook-form";
import {
  Eye,
  GasPump,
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
import { Button } from "@/components/ui/button";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import { InlineResetButton } from "./inline-reset-button";
import { cn } from "@/lib/utils";
import type { LiquidateTripTicketInput } from "@/schemas/trip-ticket.schema";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";
import type { LiquidationDocKey } from "./liquidation-mission-reference";

interface LiquidationFuelCardProps {
  form: UseFormReturn<LiquidateTripTicketInput>;
  record: TripTicketDetailRecord;
  portalMode: "ttp" | "ro";
  priorBalance: number;
  risIssued: number;
  totalInTank: number;
  actualConsumed: number;
  endingTankBalance: number;
  totalDistance: number;
  fuelTypeLabel: string;
  activeFuelRate: number;
  fuelVariancePct: number;
  isFuelVarianceExceeded: boolean;
  initialFuelConsumed: string;
  initialFuelCost: string;
  initialFuelReceiptNo: string;
  fuelReceiptScan: UploadedScanMeta | null;
  onFuelReceiptUploaded: (meta: UploadedScanMeta) => void;
  onFuelReceiptCleared: () => void;
  onOpenDoc: (key: LiquidationDocKey) => void;
}

/**
 * Sanitizes peso input to allow only digits and up to 2 decimal places,
 * formatting thousands with commas (e.g., 1,234.56).
 */
function formatPesoInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  if (!cleaned) return "";

  const dotIdx = cleaned.indexOf(".");
  let intPart = dotIdx >= 0 ? cleaned.slice(0, dotIdx) : cleaned;
  const decPart = dotIdx >= 0 ? cleaned.slice(dotIdx + 1).replace(/\./g, "").slice(0, 2) : null;

  intPart = intPart.replace(/^0+(?=\d)/, "");
  const formattedInt = (intPart || (decPart !== null ? "0" : "")).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ","
  );

  return decPart !== null ? `${formattedInt}.${decPart}` : formattedInt;
}

/**
 * Card 4: Separate Fuel & Tank Consumption Balance card with View RIS, View Receipt Photo,
 * compact Tank Balance Summary, Fuel Consumed, Total Fuel Amount Paid, Gas Station OR Number(s), and Fuel Receipt Attachment.
 */
export function LiquidationFuelCard({
  form,
  record,
  portalMode,
  priorBalance,
  risIssued,
  totalInTank,
  actualConsumed,
  endingTankBalance,
  totalDistance,
  fuelTypeLabel,
  activeFuelRate,
  fuelVariancePct,
  isFuelVarianceExceeded,
  initialFuelConsumed,
  initialFuelCost,
  initialFuelReceiptNo,
  fuelReceiptScan,
  onFuelReceiptUploaded,
  onFuelReceiptCleared,
  onOpenDoc,
}: LiquidationFuelCardProps) {
  const watchedFuel = form.watch("actualFuelConsumedLiters") ?? "";
  const watchedFuelCost = form.watch("fuelCost") ?? "";
  const watchedReceiptNo = form.watch("fuelReceiptNo") ?? "";
  const watchedCostNum =
    parseFloat(watchedFuelCost.replace(/[₱,\s]/g, "")) || 0;

  const isReceiptRequiredForRo =
    portalMode === "ro" &&
    (risIssued > 0 || watchedCostNum > 0 || Boolean(watchedReceiptNo.trim()));
  const isOverTank = totalInTank > 0 && actualConsumed > totalInTank + 0.05;
  const roOriginalFuel = record.liquidation?.actualFuelConsumedLiters
    ? parseFloat(record.liquidation.actualFuelConsumedLiters)
    : null;

  const estimatedFromDistance =
    totalDistance > 0 ? Math.max(0.1, Number((totalDistance / 8).toFixed(1))) : 0;
  const estimatedFromDistanceStr =
    estimatedFromDistance > 0 ? estimatedFromDistance.toFixed(1) : "";

  const isFuelEdited = watchedFuel !== initialFuelConsumed;
  const isCostEdited = watchedFuelCost !== initialFuelCost;
  const isReceiptNoEdited = watchedReceiptNo !== initialFuelReceiptNo;

  return (
    <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <GasPump className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              4. Fuel &amp; Tank Consumption Balance
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Tank balance from previous trip and RIS, fuel burned on this trip, gas paid, and receipt proof
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenDoc("ris")}
            className="h-8 px-3 text-xs font-semibold gap-2 cursor-pointer"
          >
            <Eye className="size-4 text-muted-foreground" />
            <span>View RIS</span>
          </Button>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {/* Compact Tank Ledger Summary Strip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Tank Balance Summary ({fuelTypeLabel})
            </h3>
            <span className="text-[11px] font-mono text-muted-foreground">
              Ref Rate: ₱{activeFuelRate.toFixed(2)} / L
            </span>
          </div>

          <div className="rounded-xl border border-border bg-muted/30 p-3 sm:p-4 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                Prior in Tank
              </span>
              <div className="font-mono font-bold text-base text-foreground">
                {priorBalance.toFixed(1)} L
              </div>
              <p className="text-[11px] text-muted-foreground">
                Left from last trip
              </p>
            </div>

            <div className="space-y-1 lg:border-l lg:border-border lg:pl-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                + Issued on RIS
              </span>
              <div className="font-mono font-bold text-base text-foreground">
                {risIssued.toFixed(1)} L
              </div>
              <p className="text-[11px] text-muted-foreground truncate">
                {record.ris?.risNumber || "RIS"} • ₱
                {(risIssued * activeFuelRate).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
            </div>

            <div className="space-y-1 lg:border-l lg:border-border lg:pl-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                = Available in Tank
              </span>
              <div className="font-mono font-bold text-base text-primary">
                {totalInTank.toFixed(1)} L
              </div>
              <p className="text-[11px] text-muted-foreground">
                Prior + RIS fuel
              </p>
            </div>

            <div className="space-y-1 lg:border-l lg:border-border lg:pl-4">
              <span
                className={cn(
                  "text-[10px] font-bold uppercase tracking-wider block",
                  isOverTank
                    ? "text-rose-700 dark:text-rose-300"
                    : "text-emerald-700 dark:text-emerald-300"
                )}
              >
                → Left After Trip
              </span>
              <div
                className={cn(
                  "font-mono font-bold text-base",
                  isOverTank
                    ? "text-rose-700 dark:text-rose-300"
                    : "text-emerald-700 dark:text-emerald-300"
                )}
              >
                {endingTankBalance.toFixed(1)} L
              </div>
              <p className="text-[11px] text-muted-foreground">
                Carries over • ₱
                {(endingTankBalance * activeFuelRate).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
            </div>
          </div>

          {isOverTank && (
            <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
              <WarningCircle className="size-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="space-y-1">
                <p className="font-bold">
                  Fuel consumed ({actualConsumed.toFixed(1)} L) exceeds available fuel in tank ({totalInTank.toFixed(1)} L)
                </p>
                <p className="text-[11px]">
                  Close-out is blocked until consumed liters fit within the available tank + RIS supply.
                </p>
              </div>
            </div>
          )}

          {isFuelVarianceExceeded && !isOverTank && (
            <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <WarningCircle className="size-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <span className="font-bold">
                  Fuel Consumption Variance Notice ({fuelVariancePct > 0 ? "+" : ""}
                  {fuelVariancePct}%):
                </span>{" "}
                Reported fuel varies by more than 20% from the route estimate (~8 km/L). Verify the receipt or explain heavy traffic/idle factors in notes below.
              </div>
            </div>
          )}
        </div>

        {/* 3 Clean Trip Fuel Inputs: Fuel Consumed + Total Amount Paid + OR Number(s) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-border items-start">
          <FormField
            control={form.control}
            name="actualFuelConsumedLiters"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <div className="flex items-center justify-between gap-2 min-h-5">
                  <FormLabel className="text-xs font-semibold text-foreground">
                    {portalMode === "ttp" ? "Audited Fuel Consumed (L)" : "Fuel Consumed (L)"}{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  {estimatedFromDistance > 0 &&
                    watchedFuel !== estimatedFromDistanceStr && (
                      <button
                        type="button"
                        onClick={() =>
                          form.setValue(
                            "actualFuelConsumedLiters",
                            estimatedFromDistanceStr,
                            { shouldValidate: true }
                          )
                        }
                        className="text-[11px] font-semibold text-primary hover:underline cursor-pointer shrink-0"
                        title={`Estimate based on ${totalDistance} km ÷ 8 km/L`}
                      >
                        Use est. ({estimatedFromDistanceStr} L)
                      </button>
                    )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <FormControl>
                      <Input
                        type="number"
                        step="0.1"
                        min={0}
                        max={5000}
                        placeholder="0.0"
                        className={cn(
                          "h-9 text-xs font-mono font-bold bg-card",
                          isOverTank && "border-destructive focus-visible:ring-destructive",
                          isFuelEdited && "pr-8"
                        )}
                        {...field}
                      />
                    </FormControl>
                    {isFuelEdited && (
                      <InlineResetButton
                        visible
                        title="Reset fuel consumed"
                        className="absolute right-1 top-1/2 -translate-y-1/2"
                        onClick={() =>
                          form.setValue(
                            "actualFuelConsumedLiters",
                            initialFuelConsumed,
                            { shouldValidate: true }
                          )
                        }
                      />
                    )}
                  </div>
                  <span className="text-xs font-bold text-muted-foreground shrink-0">
                    L
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="font-mono">
                    Est. ₱
                    {(actualConsumed * activeFuelRate).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                  {roOriginalFuel !== null && !Number.isNaN(roOriginalFuel) ? (
                    <span className="font-mono">
                      RO: {roOriginalFuel.toFixed(1)} L
                    </span>
                  ) : record.driverFieldLog?.fuelConsumedLiters ? (
                    <span className="font-mono">
                      Driver: {record.driverFieldLog.fuelConsumedLiters} L
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {totalDistance > 0
                    ? `From driver log, full-tank refill OR, or ~${estimatedFromDistanceStr} L est. for ${totalDistance} km.`
                    : "From driver log, full-tank refill OR, or handwritten Trip Ticket."}
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="fuelCost"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <div className="flex items-center justify-between gap-2 min-h-5">
                  <FormLabel className="text-xs font-semibold text-foreground">
                    Total Fuel Amount Paid (₱)
                  </FormLabel>
                </div>
                <div className="relative">
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.00"
                      className={cn("h-9 text-xs font-mono", isCostEdited && "pr-8")}
                      value={field.value ?? ""}
                      onChange={(e) => {
                        field.onChange(formatPesoInput(e.target.value));
                      }}
                    />
                  </FormControl>
                  {isCostEdited && (
                    <InlineResetButton
                      visible
                      title="Reset fuel amount paid"
                      className="absolute right-1 top-1/2 -translate-y-1/2"
                      onClick={() =>
                        form.setValue("fuelCost", initialFuelCost, {
                          shouldValidate: true,
                        })
                      }
                    />
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Exact peso total printed on the gas station receipt.
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="fuelReceiptNo"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <div className="flex items-center justify-between gap-2 min-h-5">
                  <FormLabel className="text-xs font-semibold text-foreground">
                    Gas Station OR Number(s)
                  </FormLabel>
                </div>
                <div className="relative">
                  <FormControl>
                    <Input
                      maxLength={100}
                      placeholder="OR-101, OR-102"
                      className={cn(
                        "h-9 text-xs font-mono",
                        isReceiptNoEdited && "pr-8"
                      )}
                      {...field}
                    />
                  </FormControl>
                  {isReceiptNoEdited && (
                    <InlineResetButton
                      visible
                      title="Reset OR number(s)"
                      className="absolute right-1 top-1/2 -translate-y-1/2"
                      onClick={() =>
                        form.setValue("fuelReceiptNo", initialFuelReceiptNo, {
                          shouldValidate: true,
                        })
                      }
                    />
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Separate multiple receipt numbers with commas.
                </p>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Fuel Receipt / Gas Station OR Photo */}
        <div className="space-y-1">
          <WalkinFileUploadBox
            label={
              isReceiptRequiredForRo
                ? "Fuel Receipt / Gas Station OR Photo (Required)"
                : "Fuel Receipt / Gas Station OR Photo"
            }
            placeholder={
              record.driverFieldLog?.fuelReceiptUrl
                ? "Pre-filled from Driver Portal log — review or replace if needed."
                : "Attach photo or PDF of the gas station official receipt or RIS fuel stub."
            }
            required={isReceiptRequiredForRo}
            uploadButtonLabel="Attach"
            value={fuelReceiptScan}
            onUploaded={onFuelReceiptUploaded}
            onClear={onFuelReceiptCleared}
          />
          {form.formState.errors.fuelReceiptFileId?.message && (
            <p className="text-xs font-medium text-destructive">
              {form.formState.errors.fuelReceiptFileId.message}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
