"use client";

import { FileX, CheckCircle, Info, MagnifyingGlass, Sparkle, Calendar, MapPin, FileText, User, Buildings, ShieldWarning, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

export type TravelOrderMode = "with_travel_order" | "no_travel_order";

interface TravelOrderSectionProps {
  mode: TravelOrderMode;
  onModeChange: (mode: TravelOrderMode) => void;
  travelOrderNo?: string;
  onTravelOrderNoChange?: (val: string) => void;
  noTravelOrderReason?: string;
  onNoTravelOrderReasonChange?: (val: string) => void;
}

const NO_TRAVEL_ORDER_REASONS = [
  "Parked in Provincial Compound / Garage",
  "Emergency / Disaster Rapid Response",
  "Maintenance / Motorpool Road Testing",
  "Official Errand (Travel Order Pending)",
  "Off-Dispatch Movement",
];

export function TravelOrderSection({
  mode,
  onModeChange,
  travelOrderNo = "",
  onTravelOrderNoChange,
  noTravelOrderReason = "",
  onNoTravelOrderReasonChange,
}: TravelOrderSectionProps) {
  return (
    <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
      {/* Section Header */}
      <div className="border-b border-border pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground">
              2. Travel Order & Dispatch Authorization
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Specify whether this incident occurred under an official provincial Travel Order / Trip Ticket or was an off-dispatch occurrence.
            </p>
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-medium py-1 px-2.5 bg-muted/30 border-border"
          >
            Filing Mode: {mode === "with_travel_order" ? "With Travel Order" : "No Travel Order"}
          </Badge>
        </div>
      </div>

      {/* Mode Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {/* Option 1: With Travel Order */}
        <button
          type="button"
          onClick={() => onModeChange("with_travel_order")}
          className={`p-4 rounded-xl border text-left transition-all relative flex flex-col justify-between gap-3 cursor-pointer ${
            mode === "with_travel_order"
              ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-xs"
              : "border-border bg-card hover:bg-muted/30 hover:border-muted-foreground/30"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`size-10 rounded-lg flex items-center justify-center shrink-0 ${
                  mode === "with_travel_order"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                <SealCheck className="size-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground">
                    With Travel Order
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 px-1.5 font-semibold text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                  >
                    Authorized Dispatch
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                  Movement was authorized under an official provincial Travel Order and Trip Ticket manifest.
                </p>
              </div>
            </div>

            <div className="shrink-0 mt-0.5">
              <div
                className={`size-5 rounded-full border flex items-center justify-center transition-colors ${
                  mode === "with_travel_order"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-muted-foreground/40 bg-background"
                }`}
              >
                {mode === "with_travel_order" && (
                  <CheckCircle className="size-3.5 stroke-[3]" />
                )}
              </div>
            </div>
          </div>
        </button>

        {/* Option 2: No Travel Order */}
        <button
          type="button"
          onClick={() => onModeChange("no_travel_order")}
          className={`p-4 rounded-xl border text-left transition-all relative flex flex-col justify-between gap-3 cursor-pointer ${
            mode === "no_travel_order"
              ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-xs"
              : "border-border bg-card hover:bg-muted/30 hover:border-muted-foreground/30"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`size-10 rounded-lg flex items-center justify-center shrink-0 ${
                  mode === "no_travel_order"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                <FileX className="size-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground">
                    No Travel Order
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 px-1.5 font-semibold text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10"
                  >
                    Direct / Off-Dispatch
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                  Vehicle was parked in compound, undergoing maintenance testing, emergency response, or off-dispatch.
                </p>
              </div>
            </div>

            <div className="shrink-0 mt-0.5">
              <div
                className={`size-5 rounded-full border flex items-center justify-center transition-colors ${
                  mode === "no_travel_order"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-muted-foreground/40 bg-background"
                }`}
              >
                {mode === "no_travel_order" && (
                  <CheckCircle className="size-3.5 stroke-[3]" />
                )}
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Mode-Specific Content */}
      {mode === "with_travel_order" ? (
        <div className="space-y-4 pt-2">
          {/* Travel Order Reference Input (Initial UI Design) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1.5">
                Travel Order / Trip Ticket Number
              </label>
              <div className="relative">
                <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <Input
                  value={travelOrderNo}
                  onChange={(e) => onTravelOrderNoChange?.(e.target.value)}
                  placeholder="e.g. TO-2026-0042 or TT-2026-0819..."
                  className="pl-9 text-xs font-mono"
                />
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Enter the approved Travel Order or Trip Ticket identifier.
              </p>
            </div>

            {/* Trip Ticket Integration Info */}
            <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 flex items-start gap-2.5">
              <Sparkle className="size-4 text-primary shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-semibold text-foreground">
                  Trip Ticket Officer Module Integration
                </span>
                <p className="text-muted-foreground text-[11px] mt-0.5 leading-relaxed">
                  Data fields below are pre-architected for automated trip ticket synchronization. As requested, initial data is left blank for upcoming Trip Ticket Officer feature implementation.
                </p>
              </div>
            </div>
          </div>

          {/* Travel Order Metadata Grid (Initial Blank UI Structure) */}
          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <FileText className="size-3.5 text-primary" />
                Dispatch & Itinerary Parameters
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                To be synced with trip ticket officer
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Field 1: Travel Order No */}
              <div className="p-2.5 rounded-lg border border-border/60 bg-background space-y-1">
                <div className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <FileText className="size-3 text-muted-foreground" />
                  Travel Order No.
                </div>
                <div className="text-xs font-mono text-foreground font-semibold">
                  {travelOrderNo.trim() ? travelOrderNo : "— (Blank / Pending Selection)"}
                </div>
              </div>

              {/* Field 2: Requisitioner / Office */}
              <div className="p-2.5 rounded-lg border border-border/60 bg-background space-y-1">
                <div className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <Buildings className="size-3 text-muted-foreground" />
                  Issuing / Requisitioning Office
                </div>
                <div className="text-xs text-muted-foreground italic">
                  — (Pending Trip Ticket sync)
                </div>
              </div>

              {/* Field 3: Authorized Driver on Record */}
              <div className="p-2.5 rounded-lg border border-border/60 bg-background space-y-1">
                <div className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <User className="size-3 text-muted-foreground" />
                  Authorized Driver on Record
                </div>
                <div className="text-xs text-muted-foreground italic">
                  — (Pending Trip Ticket sync)
                </div>
              </div>

              {/* Field 4: Destination & Official Route */}
              <div className="p-2.5 rounded-lg border border-border/60 bg-background space-y-1">
                <div className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <MapPin className="size-3 text-muted-foreground" />
                  Official Itinerary / Destination
                </div>
                <div className="text-xs text-muted-foreground italic">
                  — (Pending Trip Ticket sync)
                </div>
              </div>

              {/* Field 5: Authorization Period */}
              <div className="p-2.5 rounded-lg border border-border/60 bg-background space-y-1">
                <div className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <Calendar className="size-3 text-muted-foreground" />
                  Approved Dispatch Dates
                </div>
                <div className="text-xs text-muted-foreground italic">
                  — (Pending Trip Ticket sync)
                </div>
              </div>

              {/* Field 6: Purpose */}
              <div className="p-2.5 rounded-lg border border-border/60 bg-background space-y-1">
                <div className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <Info className="size-3 text-muted-foreground" />
                  Mission Purpose
                </div>
                <div className="text-xs text-muted-foreground italic">
                  — (Pending Trip Ticket sync)
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* No Travel Order Content */
        <div className="space-y-4 pt-2">
          {/* Informational Alert */}
          <div className="p-3.5 rounded-lg border border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs">
            <ShieldWarning className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold text-amber-800 dark:text-amber-200">
                Direct / Off-Dispatch Incident Filing Mode
              </span>
              <p className="text-amber-700 dark:text-amber-300 text-[11px] leading-relaxed">
                This report is filed directly without an active Travel Order or Trip Ticket. Please specify the operational circumstance below to provide required context for the GSIS insurance adjusters.
              </p>
            </div>
          </div>

          {/* Reason / Circumstance Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground block">
              Circumstance of Movement / Occurrence
            </label>
            <div className="flex flex-wrap gap-2">
              {NO_TRAVEL_ORDER_REASONS.map((reason) => {
                const isSelected = noTravelOrderReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => onNoTravelOrderReasonChange?.(reason)}
                    className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary font-semibold shadow-2xs"
                        : "bg-muted/30 border-border text-foreground hover:bg-muted/60"
                    }`}
                  >
                    {reason}
                  </button>
                );
              })}
            </div>

            {/* Custom Circumstance / Remarks Input */}
            <div className="pt-1">
              <Input
                placeholder="Or specify particular reason / circumstances..."
                value={noTravelOrderReason}
                onChange={(e) => onNoTravelOrderReasonChange?.(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
