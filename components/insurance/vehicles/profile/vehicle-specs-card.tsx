"use client";

import { Car } from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleSpecsCardProps {
  vehicle: VehicleWithDetails;
  onViewDetails: () => void;
}

export function VehicleSpecsCard({ vehicle, onViewDetails }: VehicleSpecsCardProps) {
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
      <CardHeader className="p-4 sm:p-6 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <Car className="size-4 text-primary shrink-0" />
          <CardTitle className="text-sm sm:text-base font-bold text-foreground">
            Vehicle Specifications
          </CardTitle>
        </div>
        <Badge
          variant="outline"
          className="text-xs font-semibold border-border bg-background text-muted-foreground"
        >
          {vehicle.yearModel || "2022"} Model
        </Badge>
      </CardHeader>

      {/* Card Body: Specification Rows */}
      <CardContent className="p-4 sm:p-6 flex-1 flex flex-col justify-between text-xs divide-y divide-border/60">
        <div className="space-y-0 divide-y divide-border/60">
          <div className="flex items-center justify-between py-2 first:pt-0">
            <span className="text-muted-foreground font-medium">Engine Number:</span>
            <span className="font-mono font-bold text-foreground">
              {vehicle.engineNo || "2GD-FTV-839102"}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Chassis / VIN:</span>
            <span className="font-mono font-bold text-foreground">
              {vehicle.chassisNo || "MR0BA3CD109283"}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Fuel Classification:</span>
            <span className="font-bold text-foreground">{fuelDisplay}</span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Current Odometer:</span>
            <span className="font-bold font-mono text-foreground text-sm">
              {formattedOdometer}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Persistent Balance:</span>
            <span className="font-bold font-mono text-foreground">
              {balanceDisplay}
            </span>
          </div>
        </div>

        {/* Bottom Action Button */}
        <div className="pt-4 mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onViewDetails}
            className="w-full h-8 text-xs font-semibold cursor-pointer border-border hover:bg-muted/60 transition-colors"
          >
            View More Details
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
