"use client";

import type { UseFormReturn } from "react-hook-form";
import {
  Check,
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
  isReadOnly?: boolean;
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
  isReadOnly = false,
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
  const hasLostFuelReceipt = Boolean(form.watch("hasLostFuelReceipt"));
  const watchedCostNum =
    parseFloat(watchedFuelCost.replace(/[₱,\s]/g, "")) || 0;

  const isReceiptRequired =
    !hasLostFuelReceipt &&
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
    <section
      id="fuel-receipt-section"
      className="rounded-xl border border-border bg-card shadow-xs overflow-hidden scroll-mt-24 transition-shadow"
    >
      <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <GasPump className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              Fuel and Receipt
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Gas station OR number and receipt attachment (fuel figures sync from Digital Trip Ticket above)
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

        {/* All fuel fields in one line on desktop (3 cols when receipt is marked lost, 4 cols otherwise) */}
        <div
          className={cn(
            "grid grid-cols-1 sm:grid-cols-2 gap-3 items-start",
            hasLostFuelReceipt ? "lg:grid-cols-3" : "lg:grid-cols-4"
          )}
        >
          <FormField
            control={form.control}
            name="actualFuelConsumedLiters"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <div className="flex items-center justify-between gap-2 min-h-5">
                  <FormLabel className="text-xs font-semibold text-foreground truncate">
                    {portalMode === "ttp" ? "Audited Fuel (L)" : "Fuel Consumed (L)"}{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                </div>
                <div className="flex items-center gap-1.5">
                  <div
                    aria-readonly="true"
                    className={cn(
                      "flex-1 min-w-0 h-9 px-3 rounded-lg border flex items-center text-xs font-mono font-bold bg-muted/40 text-muted-foreground select-none pointer-events-none",
                      isOverTank ? "border-destructive text-destructive" : "border-border"
                    )}
                  >
                    {field.value || "0.0"}
                  </div>
                  <span className="text-xs font-bold text-muted-foreground shrink-0">
                    L
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  {roOriginalFuel !== null && !Number.isNaN(roOriginalFuel) ? (
                    <span className="font-mono">
                      RO: {roOriginalFuel.toFixed(1)} L
                    </span>
                  ) : record.driverFieldLog?.fuelConsumedLiters ? (
                    <span className="font-mono">
                      Driver log: {record.driverFieldLog.fuelConsumedLiters} L
                    </span>
                  ) : (
                    <span>Edit in TT above</span>
                  )}
                </div>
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
                  <FormLabel className="text-xs font-semibold text-foreground truncate">
                    Total Fuel Paid (₱)
                  </FormLabel>
                </div>
                <div
                  aria-readonly="true"
                  className="h-9 px-3 rounded-lg border border-border flex items-center text-xs font-mono bg-muted/40 text-muted-foreground select-none pointer-events-none"
                >
                  {field.value ? field.value : "0.00"}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="fuelStationName"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <div className="flex items-center justify-between gap-2 min-h-5">
                  <FormLabel className="text-xs font-semibold text-foreground truncate">
                    Fuel Station / Supplier{" "}
                    {risIssued > 0 && <span className="text-destructive">*</span>}
                  </FormLabel>
                </div>
                <FormControl>
                  <Input
                    maxLength={120}
                    disabled={isReadOnly}
                    placeholder="e.g. Petron Daet"
                    className="h-9 text-xs"
                    {...field}
                    onChange={(e) => {
                      field.onChange(e);
                      form.clearErrors("fuelStationName");
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {!hasLostFuelReceipt && (
            <FormField
              control={form.control}
              name="fuelReceiptNo"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <div className="flex items-center justify-between gap-2 min-h-5">
                    <FormLabel className="text-xs font-semibold text-foreground truncate">
                      Official Receipt (OR) #{" "}
                      {isReceiptRequired && <span className="text-destructive">*</span>}
                    </FormLabel>
                  </div>
                  <div className="relative">
                    <FormControl>
                      <Input
                        maxLength={100}
                        disabled={isReadOnly}
                        placeholder="e.g. OR-2026-0142"
                        className={cn(
                          "h-9 text-xs font-mono",
                          isReceiptNoEdited && !isReadOnly && "pr-8"
                        )}
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          form.clearErrors("fuelReceiptNo");
                        }}
                      />
                    </FormControl>
                    {isReceiptNoEdited && !isReadOnly && (
                      <InlineResetButton
                        visible
                        title="Reset OR number(s)"
                        className="absolute right-1 top-1/2 -translate-y-1/2"
                        onClick={() =>
                          form.setValue("fuelReceiptNo", initialFuelReceiptNo, {
                            shouldValidate: false,
                          })
                        }
                      />
                    )}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        {/* Fuel Receipt / Gas Station OR Photo (Hidden when marked lost/unavailable) */}
        {!hasLostFuelReceipt && (
          <div className="space-y-1">
            {isReadOnly ? (
              <div className="rounded-lg border border-border bg-muted/20 px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">
                    Fuel Receipt / Gas Station OR Photo
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {fuelReceiptScan?.filename || "No fuel receipt attached"}
                  </p>
                </div>
                {fuelReceiptScan?.url && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenDoc("fuel_receipt")}
                    className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
                  >
                    <Eye className="size-3.5 text-muted-foreground" />
                    <span>View Photo</span>
                  </Button>
                )}
              </div>
            ) : (
              <>
                <WalkinFileUploadBox
                  label={
                    isReceiptRequired
                      ? "Fuel Receipt / Gas Station OR Photo (Required)"
                      : "Fuel Receipt / Gas Station OR Photo"
                  }
                  placeholder={
                    record.driverFieldLog?.fuelReceiptUrl
                      ? "Pre-filled from Driver Portal log — review or replace if needed."
                      : "Attach photo or PDF of the gas station official receipt or RIS fuel stub."
                  }
                  required={isReceiptRequired}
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
              </>
            )}
          </div>
        )}

        {/* Escape hatch for lost / unavailable physical fuel receipt */}
        <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
          <FormField
            control={form.control}
            name="hasLostFuelReceipt"
            render={({ field }) => {
              const isChecked = Boolean(field.value);
              return (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  disabled={isReadOnly}
                  onClick={() => {
                    if (isReadOnly) return;
                    const next = !isChecked;
                    field.onChange(next);
                    if (next) {
                      form.setValue("fuelReceiptNo", "", { shouldValidate: false });
                      onFuelReceiptCleared();
                      form.clearErrors(["fuelReceiptNo", "fuelReceiptFileId"]);
                    } else {
                      form.clearErrors("lostFuelReceiptRemarks");
                    }
                  }}
                  className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-medium text-foreground text-left"
                >
                  <span
                    className={cn(
                      "size-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors",
                      isChecked
                        ? "bg-primary border-primary text-primary-foreground"
                        : "border-muted-foreground/40 bg-background"
                    )}
                  >
                    {isChecked && <Check className="size-3" weight="bold" />}
                  </span>
                  <span>Fuel receipt lost or unavailable (provide written explanation)</span>
                </button>
              );
            }}
          />

          {hasLostFuelReceipt && (
            <FormField
              control={form.control}
              name="lostFuelReceiptRemarks"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <FormLabel className="text-[11px] font-semibold text-foreground">
                    Explanation / Verification Note <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      maxLength={500}
                      disabled={isReadOnly}
                      placeholder="Explain why receipt is missing and how fuel purchase was verified (e.g. station logbook, RIS stub)..."
                      className="h-9 text-xs bg-background"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        form.clearErrors("lostFuelReceiptRemarks");
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>
      </div>
    </section>
  );
}
