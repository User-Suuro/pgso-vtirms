"use client";

import { useFormContext } from "react-hook-form";
import { ArrowLeft, ArrowRight, GasPump } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { GisRouteMap } from "@/components/trip-tickets/new/gis-route-map";
import type { RoNewRequestInput } from "@/schemas/ro-request.schema";
import type { RoNewRequestOptions } from "@/types/ro.types";

interface Step3FuelRisProps {
  options: RoNewRequestOptions;
  onGoToStep: (step: number) => void;
  onProceedNext: () => void;
}

export function Step3FuelRis({
  options,
  onGoToStep,
  onProceedNext,
}: Step3FuelRisProps) {
  const { control, watch } = useFormContext<RoNewRequestInput>();

  const destination = watch("destination");
  const destLat = watch("destinationLat");
  const destLon = watch("destinationLon");
  const distanceKm = watch("distanceKm") ?? 21.0;
  const durationMinutes = watch("durationMinutes") ?? 38;
  const baselineFuel = watch("baselineFuelLiters") ?? 5.3;

  const vehicleSource = watch("vehicleSource");
  const poolProvision = watch("poolProvision");
  const ownUnits = watch("ownUnits");
  const poolUnits = watch("poolUnits");
  const borrowedUnits = watch("borrowedUnits");

  const roundTripKm = (distanceKm * 2).toFixed(1);
  const roundTripMins = durationMinutes * 2;
  const durationText =
    roundTripMins >= 60
      ? `${Math.floor(roundTripMins / 60)}h ${roundTripMins % 60}m`
      : `${roundTripMins} mins`;
  const roundTripFuel = (baselineFuel * 2).toFixed(1);

  const unitList =
    vehicleSource === "own"
      ? ownUnits.map((u, idx) => {
          const veh = options.officeVehicles.find((v) => v.id === u.vehicleId);
          const drv = options.officeDrivers.find((d) => d.id === u.driverId);
          const fuelType = veh?.fuelType || "Diesel";
          return {
            idx,
            fieldName: `ownUnits.${idx}.fuelLiters` as const,
            title: veh
              ? `${veh.plateNo} — ${veh.brand} ${veh.model}`
              : `Office Unit #${idx + 1}`,
            driverLabel: drv?.fullName || "No Certified Driver Selected",
            fuelType,
            rate: fuelType.toLowerCase().includes("gas")
              ? options.gasolineRate
              : options.dieselRate,
            litersStr: u.fuelLiters,
          };
        })
      : vehicleSource === "pool"
        ? poolUnits.map((u, idx) => {
            const veh =
              poolProvision === "driver" && u.vehicleId
                ? options.officeVehicles.find((v) => v.id === u.vehicleId)
                : null;
            const drv =
              poolProvision === "vehicle" && u.driverId
                ? options.officeDrivers.find((d) => d.id === u.driverId)
                : null;
            const fuelType = veh?.fuelType || "Diesel";
            return {
              idx,
              fieldName: `poolUnits.${idx}.fuelLiters` as const,
              title: veh
                ? `${veh.plateNo} — ${veh.brand} ${veh.model}`
                : `PGSO Central Pool (${u.preferredVehicleType || "Van"}, ${
                    u.seaterCount || 8
                  }-Seater)`,
              driverLabel: drv?.fullName || "PGSO Pool Chauffeur",
              fuelType,
              rate: fuelType.toLowerCase().includes("gas")
                ? options.gasolineRate
                : options.dieselRate,
              litersStr: u.fuelLiters,
            };
          })
        : borrowedUnits.map((u, idx) => {
            const drv =
              u.driverSource === "own" && u.driverId
                ? options.officeDrivers.find((d) => d.id === u.driverId)
                : null;
            return {
              idx,
              fieldName: `borrowedUnits.${idx}.fuelLiters` as const,
              title: `${u.plateNo ? u.plateNo.toUpperCase() : `Borrowed #${idx + 1}`} — ${
                u.model || "External Vehicle"
              }`,
              driverLabel:
                u.driverSource === "own"
                  ? drv?.fullName || "No Certified Driver Selected"
                  : u.externalDriverName || "External Chauffeur",
              fuelType: "Diesel",
              rate: options.dieselRate,
              litersStr: u.fuelLiters,
            };
          });

  const combinedLiters = unitList.reduce(
    (sum, item) => sum + (parseFloat(item.litersStr) || 0),
    0
  );
  const combinedCost = unitList.reduce(
    (sum, item) => sum + (parseFloat(item.litersStr) || 0) * item.rate,
    0
  );

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <GasPump className="size-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-foreground">
                Step 3: Requisition and Issue Slip (RIS) Details
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                Official COA Appendix 63 fuel voucher for partner gas station issuance.
              </p>
            </div>
          </div>
        </div>

        {/* Route Map & Baseline Metrics */}
        <div className="space-y-3">
          <GisRouteMap
            destinationName={destination}
            lat={destLat}
            lon={destLon}
            title="Authorized Route & Travel Distance"
            heightClassName="h-56 sm:h-64"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-card border border-border shadow-2xs">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                Calculated Distance
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-lg font-bold font-mono text-foreground">
                  {roundTripKm}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">km</span>
              </div>
              <span className="text-[10px] text-muted-foreground block mt-0.5">
                Round-Trip ({distanceKm.toFixed(1)} km each leg)
              </span>
            </div>

            <div className="p-3 rounded-lg bg-card border border-border shadow-2xs">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                Estimated Travel Time
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-lg font-bold font-mono text-foreground">
                  {durationText}
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground block mt-0.5">
                Both legs ({durationMinutes} mins each way)
              </span>
            </div>

            <div className="p-3 rounded-lg bg-primary/5 border border-primary/25 shadow-2xs">
              <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">
                Calculated Baseline Fuel
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-lg font-bold font-mono text-primary">
                  {roundTripFuel}
                </span>
                <span className="text-xs font-semibold text-primary">Liters</span>
              </div>
              <span className="text-[10px] text-muted-foreground block mt-0.5">
                Standard roundtrip reference
              </span>
            </div>
          </div>
        </div>

        {/* Fuel Requisition Cards per Unit */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between pb-1 border-b border-border">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Fuel Requisition Allocation by Vehicle
              </h3>
              <p className="text-[11px] text-muted-foreground">
                COA Appendix 63 individual vehicle fuel allocation specifications.
              </p>
            </div>
            <span className="text-[10px] font-bold text-primary bg-primary/10 border border-primary/20 px-2.5 py-0.5 rounded-full">
              {unitList.length} {unitList.length === 1 ? "Unit" : "Units"} Allocated
            </span>
          </div>

          {unitList.map((unit) => {
            const qty = parseFloat(unit.litersStr) || 0;
            const unitCost = qty * unit.rate;
            return (
              <div
                key={unit.fieldName}
                className="p-4 sm:p-5 rounded-xl border border-primary/20 bg-card shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-border/80 gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-bold">
                      Vehicle Unit #{unit.idx + 1}
                    </span>
                    <span className="text-xs font-bold text-foreground">
                      {unit.title}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded">
                    Driver: {unit.driverLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1.5">
                      Fuel Item Description <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        readOnly
                        value={`${unit.fuelType} (Partner Gas Station)`}
                        className="h-10 bg-muted/60 text-xs font-semibold pr-24 cursor-not-allowed"
                      />
                      <span className="absolute right-3 top-2.5 text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                        Auto-Locked
                      </span>
                    </div>
                  </div>

                  <FormField
                    control={control}
                    name={unit.fieldName}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-bold">
                          Requested Quantity (Liters){" "}
                          <span className="text-destructive">*</span>
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              {...field}
                              type="number"
                              min={0.1}
                              max={5000}
                              step="0.1"
                              className="h-10 pr-14 text-xs font-bold font-mono"
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-muted-foreground font-semibold pointer-events-none">
                              Ltrs.
                            </span>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-foreground block">
                      Unit #{unit.idx + 1} Estimated Requisition Value
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      Official Daet rate:{" "}
                      <strong className="font-mono text-foreground">
                        &#8369;{unit.rate.toFixed(2)} / Liter
                      </strong>
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                      Estimated Appropriation:
                    </span>
                    <span className="text-lg sm:text-xl font-bold font-mono text-primary block">
                      &#8369;
                      {unitCost.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Combined Convoy Total */}
          <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                <GasPump className="size-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-foreground block">
                  Combined Convoy Requisition Total
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Total: {combinedLiters.toFixed(1)} Liters across {unitList.length}{" "}
                  {unitList.length === 1 ? "Vehicle" : "Vehicles"}
                </span>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                Total Estimated Appropriation:
              </span>
              <span className="text-xl sm:text-2xl font-bold font-mono text-primary block">
                &#8369;
                {combinedCost.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Step 3 Bottom Bar */}
      <div className="flex items-center justify-between pt-4 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={() => onGoToStep(2)}
          className="h-10 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Step 2: Trip Ticket</span>
        </Button>
        <Button
          type="button"
          onClick={onProceedNext}
          className="h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-2 cursor-pointer"
        >
          <span>Proceed to Step 4: Review &amp; Submit</span>
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </section>
  );
}
