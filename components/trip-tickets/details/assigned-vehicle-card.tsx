import { Car } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface AssignedVehicleCardProps {
  vehicle?: {
    id: number;
    plateNo: string;
    brand: string;
    model: string;
    vehicleType: string;
    fuelType: string;
    odometerKm: number;
    fuelBalanceLiters: string;
    assignedOffice: string;
    status: string;
  } | null;
  borrowedDetails?: {
    lendingOffice?: string | null;
    plateNo?: string | null;
    model?: string | null;
    driverName?: string | null;
  } | null;
  className?: string;
}

export function AssignedVehicleCard({
  vehicle,
  borrowedDetails,
  className,
}: AssignedVehicleCardProps) {
  return (
    <Card className={cn("border-border bg-card shadow-xs", className)}>
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
          <Car className="size-5 text-primary" />
          <span>Assigned Vehicle</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-3">
        {vehicle ? (
          <>
            <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold font-mono text-primary">{vehicle.plateNo}</p>
                <p className="text-xs text-muted-foreground">
                  {vehicle.brand} {vehicle.model}
                </p>
              </div>
              <Badge variant="outline" className="text-[10px] bg-background">
                {vehicle.vehicleType}
              </Badge>
            </div>

            <div className="space-y-2 text-xs pt-1">
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">Fuel Classification</span>
                <span className="font-semibold text-foreground">{vehicle.fuelType}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">Permanent Depot Tank Balance</span>
                <span className="font-bold text-primary font-mono">
                  {vehicle.fuelBalanceLiters} L
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">Odometer Baseline</span>
                <span className="font-mono text-foreground">
                  {vehicle.odometerKm.toLocaleString()} km
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Permanent Assignment</span>
                <span className="font-medium text-foreground">{vehicle.assignedOffice}</span>
              </div>
            </div>
          </>
        ) : borrowedDetails ? (
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-sm font-bold font-mono text-foreground">
                {borrowedDetails.plateNo || "Borrowed Unit"}
              </p>
              <p className="text-xs text-muted-foreground">
                {borrowedDetails.model || "External Vehicle"}
              </p>
            </div>
            <div className="flex justify-between py-1 border-b border-border">
              <span className="text-muted-foreground">Lending Office</span>
              <span className="font-semibold text-foreground">
                {borrowedDetails.lendingOffice}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">External Driver</span>
              <span className="font-medium text-foreground">
                {borrowedDetails.driverName || "Designated"}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No vehicle assigned yet.</p>
        )}
      </CardContent>
    </Card>
  );
}
