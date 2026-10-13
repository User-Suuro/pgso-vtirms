"use client";

import { Car } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleSpecsCardProps {
  vehicle: VehicleWithDetails;
}

export function VehicleSpecsCard({ vehicle }: VehicleSpecsCardProps) {
  const formattedOdometer = vehicle.odometerKm
    ? `${vehicle.odometerKm.toLocaleString()} km`
    : "0 km";

  const fuelDisplay = vehicle.fuelType
    ? vehicle.fuelType.toLowerCase().includes("euro")
      ? vehicle.fuelType
      : `${vehicle.fuelType} (Euro 4)`
    : "Diesel (Euro 4)";

  const balanceDisplay = vehicle.fuelBalanceLiters
    ? `${vehicle.fuelBalanceLiters} Liters ${vehicle.fuelType || "Diesel"}`
    : `0.0 Liters ${vehicle.fuelType || "Diesel"}`;

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden flex flex-col h-full">
      {/* Card Header */}
      <CardHeader className="p-4 sm:p-5 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Car className="size-4 text-primary shrink-0" />
          <CardTitle className="text-sm sm:text-base font-bold text-foreground">
            Vehicle Specifications
          </CardTitle>
        </div>
        <Badge
          variant="outline"
          className="text-[11px] font-semibold border-border bg-background text-muted-foreground"
        >
          {vehicle.yearModel || "2022"} Model
        </Badge>
      </CardHeader>

      {/* Card Body: Specification Rows */}
      <CardContent className="p-4 sm:p-5 flex-1 flex flex-col justify-between text-xs divide-y divide-border/60">
        <div className="flex items-center justify-between py-2.5 first:pt-0">
          <span className="text-muted-foreground font-medium">Engine Number:</span>
          <span className="font-mono font-bold text-foreground">
            {vehicle.engineNo || "2GD-FTV-839102"}
          </span>
        </div>

        <div className="flex items-center justify-between py-2.5">
          <span className="text-muted-foreground font-medium">Chassis / VIN:</span>
          <span className="font-mono font-bold text-foreground">
            {vehicle.chassisNo || "MR0BA3CD109283"}
          </span>
        </div>

        <div className="flex items-center justify-between py-2.5">
          <span className="text-muted-foreground font-medium">Fuel Classification:</span>
          <span className="font-bold text-foreground">{fuelDisplay}</span>
        </div>

        <div className="flex items-center justify-between py-2.5">
          <span className="text-muted-foreground font-medium">Current Odometer:</span>
          <span className="font-bold font-mono text-blue-600 dark:text-blue-400 text-sm">
            {formattedOdometer}
          </span>
        </div>

        <div className="flex items-center justify-between py-2.5 last:pb-0">
          <span className="text-muted-foreground font-medium">Persistent Balance:</span>
          <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {balanceDisplay}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
