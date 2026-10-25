"use client";

import { Speedometer, GasPump, Money, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { formatDate } from "@/lib/format-date";
import { PesoAmount } from "@/components/shared/peso-amount";

interface LiquidationAuditCardProps {
  liquidation?: {
    startingOdometer: number;
    endingOdometer: number;
    totalDistanceKm: number;
    actualFuelConsumedLiters: string;
    fuelCost?: string | null;
    excessFuelCreditedLiters?: string | null;
    liquidatedAt?: string | null;
    liquidatedBy?: string | null;
    remarks?: string | null;
    hasOdometerOverride?: boolean | null;
    odometerDiscrepancyRemarks?: string | null;
  } | null;
  itineraryStops?: Array<{
    id?: number;
    fromPlace: string;
    toPlace: string;
    departureTime?: string | null;
    arrivalTime?: string | null;
    kmsTravelled?: number | null;
    purpose?: string | null;
  }>;
  className?: string;
}

export function LiquidationAuditCard({
  liquidation,
  itineraryStops = [],
  className,
}: LiquidationAuditCardProps) {
  if (!liquidation) {
    return (
      <Card className={cn("border-border bg-card shadow-xs", className)}>
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <Speedometer className="size-5 text-muted-foreground" />
            <span>Post-Trip Liquidation Audit</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Mission reconciliation pending vehicle return and odometer verification.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 text-center py-8">
          <p className="text-xs text-muted-foreground">
            No liquidation audit has been recorded yet. Audit is performed upon mission return.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("border-border bg-card shadow-xs border-emerald-500/30", className)}>
      <CardHeader className="pb-3 border-b border-border bg-emerald-500/5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <Speedometer className="size-5 text-emerald-600" />
              <span>Post-Trip Liquidation Audit &amp; Ledger</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Verified odometer readings, actual fuel reconciliation, and COA travel audit.
            </CardDescription>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs font-bold px-2.5 py-1">
            ✓ COA Audit Finalized
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* Metric Cards (Odometer, Distance, Fuel) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-muted/30 border border-border">
            <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
              Starting Odometer
            </p>
            <p className="text-sm font-mono font-bold text-foreground mt-0.5">
              {liquidation.startingOdometer.toLocaleString()} km
            </p>
          </div>

          <div className="p-3 rounded-lg bg-muted/30 border border-border">
            <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
              Ending Odometer
            </p>
            <p className="text-sm font-mono font-bold text-foreground mt-0.5">
              {liquidation.endingOdometer.toLocaleString()} km
            </p>
          </div>

          <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
            <p className="text-[10px] text-primary font-semibold uppercase tracking-wider">
              Total Distance
            </p>
            <p className="text-sm font-mono font-bold text-primary mt-0.5">
              {liquidation.totalDistanceKm} km
            </p>
          </div>

          <div className="p-3 rounded-lg bg-muted/30 border border-border">
            <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
              Actual Fuel Used
            </p>
            <p className="text-sm font-mono font-bold text-foreground mt-0.5">
              {liquidation.actualFuelConsumedLiters} L
            </p>
          </div>
        </div>

        {/* Financial & Tank Credits */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-lg bg-muted/20 border border-border flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Total Fuel Cost
              </span>
              <span className="text-base font-bold font-mono text-foreground mt-0.5 block">
                <PesoAmount amount={liquidation.fuelCost} fallback="Chargeable to Provincial Fund" iconClassName="size-4 shrink-0" />
              </span>
            </div>
            <Money className="size-6 text-muted-foreground/60" />
          </div>

          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wider block">
                Excess Fuel Credited to Tank
              </span>
              <span className="text-base font-bold font-mono text-emerald-600 mt-0.5 block">
                +{liquidation.excessFuelCreditedLiters || "0.0"} Liters
              </span>
            </div>
            <GasPump className="size-6 text-emerald-600" />
          </div>
        </div>

        {/* Itemized Itinerary Stops */}
        {itineraryStops && itineraryStops.length > 0 && (
          <div className="pt-2 border-t border-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">
                Itemized Itinerary Waypoints &amp; Distances
              </span>
              <span className="text-[10px] text-muted-foreground">
                {itineraryStops.length} waypoint{itineraryStops.length > 1 ? "s" : ""}
              </span>
            </div>

            <div className="divide-y divide-border rounded-lg border border-border text-xs overflow-hidden">
              {itineraryStops.map((stop, i) => (
                <div key={i} className="p-2.5 bg-card flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="size-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold shrink-0">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">
                        {stop.fromPlace} → {stop.toPlace}
                      </p>
                      {stop.purpose && (
                        <p className="text-[10px] text-muted-foreground truncate">{stop.purpose}</p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono font-bold text-foreground block">
                      {stop.kmsTravelled || 0} km
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {stop.departureTime || "—"} - {stop.arrivalTime || "—"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Odometer Discrepancy & Override Record */}
        {(liquidation.hasOdometerOverride ||
          liquidation.odometerDiscrepancyRemarks ||
          (liquidation.remarks && liquidation.remarks.includes("[ODOMETER DISCREPANCY REASON:"))) && (
          <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                <WarningCircle className="size-4 shrink-0" />
                <span>Odometer Discrepancy / Mechanical Defect Justification</span>
              </span>
              <Badge variant="outline" className="text-[10px] font-semibold border-amber-500/40 text-amber-700 bg-amber-500/15">
                COA Override Documented
              </Badge>
            </div>
            <p className="text-foreground">
              {liquidation.odometerDiscrepancyRemarks ||
                (liquidation.remarks?.includes("[ODOMETER DISCREPANCY REASON:")
                  ? liquidation.remarks.split("[ODOMETER DISCREPANCY REASON:")[1]?.split("]")[0]?.trim()
                  : "Physical odometer reading was manually adjusted due to vehicle odometer discrepancy/defect.")}
            </p>
          </div>
        )}

        {/* Remarks and Auditor Sign-off */}
        {(() => {
          const cleanRemarks = liquidation.remarks?.includes("[ODOMETER DISCREPANCY REASON:")
            ? liquidation.remarks.replace(/\[ODOMETER DISCREPANCY REASON:[\s\S]*?\]/, "").trim()
            : liquidation.remarks;
          if (!cleanRemarks) return null;
          return (
            <div className="p-2.5 rounded-lg bg-muted/20 border border-border text-xs">
              <span className="font-semibold text-muted-foreground block text-[10px] uppercase tracking-wider">
                Auditor Remarks
              </span>
              <p className="text-foreground mt-0.5">{cleanRemarks}</p>
            </div>
          );
        })()}

        {liquidation.liquidatedAt && (
          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/60">
            <span>
              Audited by: <strong className="text-foreground">{liquidation.liquidatedBy || "Internal Audit / COA"}</strong>
            </span>
            <span>Finalized: {formatDate(liquidation.liquidatedAt)}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
