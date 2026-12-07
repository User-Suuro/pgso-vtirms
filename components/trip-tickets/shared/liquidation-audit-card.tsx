"use client";

import Link from "next/link";
import { CheckCircle, Eye, Speedometer } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
  hasFuelRis?: boolean;
  liquidationHref?: string;
  className?: string;
}

export function LiquidationAuditCard({
  liquidation,
  itineraryStops = [],
  hasFuelRis = true,
  liquidationHref,
  className,
}: LiquidationAuditCardProps) {
  if (!liquidation) {
    return (
      <Card className={cn("border-border bg-card shadow-xs", className)}>
        <CardHeader className="px-6 pt-6 pb-4 border-b border-border">
          <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <Speedometer className="size-5 text-muted-foreground" />
            <span>Post-Trip Liquidation Audit</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Mission reconciliation pending vehicle return and odometer verification.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 py-8 text-center">
          <p className="text-xs text-muted-foreground">
            No liquidation audit has been recorded yet. Audit is performed upon mission return.
          </p>
        </CardContent>
      </Card>
    );
  }

  const showFuelDetails =
    hasFuelRis ||
    (parseFloat(liquidation.actualFuelConsumedLiters || "0") || 0) > 0 ||
    Boolean((liquidation.fuelCost || "").trim());

  const hasOdoOverride = Boolean(
    liquidation.hasOdometerOverride ||
      liquidation.odometerDiscrepancyRemarks ||
      (liquidation.remarks && liquidation.remarks.includes("[ODOMETER DISCREPANCY REASON:"))
  );

  const overrideNote =
    liquidation.odometerDiscrepancyRemarks ||
    (liquidation.remarks?.includes("[ODOMETER DISCREPANCY REASON:")
      ? liquidation.remarks.split("[ODOMETER DISCREPANCY REASON:")[1]?.split("]")[0]?.trim()
      : "Physical odometer reading was overridden due to mechanical defect.");

  const cleanRemarks = (liquidation.remarks || "")
    .replace(
      /^\[(ODOMETER DISCREPANCY REASON|RO OPTIONAL DUPLICATE HARDCOPY|PGSO AUDIT REASON|PO NUMBER|FUEL STATION|LOST FUEL RECEIPT JUSTIFICATION):[^\]]*\]\s*/gm,
      ""
    )
    .trim();

  return (
    <Card className={cn("border-border bg-card shadow-xs overflow-hidden", className)}>
      <CardHeader className="px-6 pt-6 pb-4 border-b border-border">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <CheckCircle className="size-5 text-emerald-600 shrink-0" weight="fill" />
              <span>Post-Trip Liquidation Summary</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-1">
              COA audit finalized{liquidation.liquidatedAt ? ` on ${formatDate(liquidation.liquidatedAt)}` : ""}
              {liquidation.liquidatedBy ? ` by ${liquidation.liquidatedBy}` : ""}
            </CardDescription>
          </div>

          {liquidationHref && (
            <Link
              href={liquidationHref}
              className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold transition-colors shrink-0"
            >
              <Eye className="size-4 text-muted-foreground shrink-0" />
              <span>View Final Liquidation</span>
            </Link>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-0 divide-y divide-border">
        {/* Clean Key-Value Metrics Row (No nested colorful cards) */}
        <dl
          className={cn(
            "grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border",
            showFuelDetails ? "sm:grid-cols-4" : "sm:grid-cols-3"
          )}
        >
          <div className="px-6 py-4">
            <dt className="text-[11px] font-medium text-muted-foreground">Starting Odometer</dt>
            <dd className="text-sm font-mono font-semibold text-foreground mt-1">
              {hasOdoOverride ? "—" : `${liquidation.startingOdometer.toLocaleString()} km`}
            </dd>
          </div>

          <div className="px-6 py-4">
            <dt className="text-[11px] font-medium text-muted-foreground">Ending Odometer</dt>
            <dd className="text-sm font-mono font-semibold text-foreground mt-1">
              {hasOdoOverride ? "—" : `${liquidation.endingOdometer.toLocaleString()} km`}
            </dd>
          </div>

          <div className="px-6 py-4">
            <dt className="text-[11px] font-medium text-muted-foreground">Total Distance</dt>
            <dd className="text-sm font-mono font-bold text-foreground mt-1">
              {liquidation.totalDistanceKm.toLocaleString()} km
            </dd>
          </div>

          {showFuelDetails && (
            <div className="px-6 py-4">
              <dt className="text-[11px] font-medium text-muted-foreground">Fuel Consumed</dt>
              <dd className="text-sm font-mono font-semibold text-foreground mt-1">
                {liquidation.actualFuelConsumedLiters} L
              </dd>
            </div>
          )}
        </dl>

        {/* Fuel Cost & Tank Credit (Only when RIS / Fuel applies) */}
        {showFuelDetails && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border">
            <div className="px-6 py-4">
              <dt className="text-[11px] font-medium text-muted-foreground">Total Fuel Cost</dt>
              <dd className="text-sm font-mono font-semibold text-foreground mt-1">
                <PesoAmount
                  amount={liquidation.fuelCost}
                  fallback="Chargeable to Provincial Fund"
                  iconClassName="size-3.5 shrink-0"
                />
              </dd>
            </div>
            <div className="px-6 py-4">
              <dt className="text-[11px] font-medium text-muted-foreground">Excess Fuel Credited</dt>
              <dd className="text-sm font-mono font-semibold text-foreground mt-1">
                +{liquidation.excessFuelCreditedLiters || "0.0"} L
              </dd>
            </div>
          </dl>
        )}

        {/* Itemized Itinerary Stops */}
        {itineraryStops && itineraryStops.length > 0 && (
          <div className="px-6 py-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                Itinerary Waypoints
              </span>
              <span className="text-xs text-muted-foreground">
                {itineraryStops.length} leg{itineraryStops.length > 1 ? "s" : ""}
              </span>
            </div>

            <div className="divide-y divide-border border-t border-border text-xs">
              {itineraryStops.map((stop, i) => (
                <div key={i} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">
                      {stop.fromPlace} → {stop.toPlace}
                    </p>
                    {stop.purpose && (
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {stop.purpose}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono font-semibold text-foreground block">
                      {stop.kmsTravelled || 0} km
                    </span>
                    {stop.departureTime && (
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {stop.departureTime}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Odometer Override & Remarks (Restrained neutral rows) */}
        {(hasOdoOverride || cleanRemarks) && (
          <div className="px-6 py-4 space-y-3 text-xs">
            {hasOdoOverride && (
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Odometer Override Note
                </p>
                <p className="text-foreground mt-0.5">{overrideNote}</p>
              </div>
            )}
            {cleanRemarks && (
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Auditor Remarks
                </p>
                <p className="text-foreground mt-0.5">{cleanRemarks}</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
