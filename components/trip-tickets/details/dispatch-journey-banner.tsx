import { Clock, Calendar, Car, User } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatDate } from "@/lib/format-date";
import { cn } from "@/lib/utils";

interface DispatchJourneyBannerProps {
  departureDate: string;
  departureTime?: string | null;
  returnDate: string;
  returnTime?: string | null;
  vehiclePlateNo?: string | null;
  vehicleModel?: string | null;
  driverName?: string | null;
  className?: string;
}

export function DispatchJourneyBanner({
  departureDate,
  departureTime,
  returnDate,
  returnTime,
  vehiclePlateNo,
  vehicleModel,
  driverName,
  className,
}: DispatchJourneyBannerProps) {
  return (
    <Card className={cn("border-border bg-card shadow-xs", className)}>
      <CardHeader className="pb-3 border-b border-border">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
            <Clock className="size-4 text-primary" />
            <span>Dispatch Operational Journey Snapshot</span>
          </CardTitle>
        </div>
        <CardDescription className="text-xs">
          Approved mission schedule window, dispatched vehicle unit, and on-duty provincial chauffeur.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Departure */}
          <div className="p-3 rounded-lg bg-muted/20 border border-border flex items-start gap-2.5">
            <span className="p-1.5 rounded-md bg-primary/10 text-primary shrink-0 mt-0.5">
              <Calendar className="size-3.5" />
            </span>
            <div className="min-w-0">
              <span className="text-muted-foreground block text-[11px]">Departure Schedule</span>
              <span className="font-bold text-foreground truncate block">
                {formatDate(departureDate)}
              </span>
              <span className="text-[11px] text-muted-foreground font-mono">
                {departureTime ? `@ ${departureTime}` : "Standard morning dispatch"}
              </span>
            </div>
          </div>

          {/* Return */}
          <div className="p-3 rounded-lg bg-muted/20 border border-border flex items-start gap-2.5">
            <span className="p-1.5 rounded-md bg-primary/10 text-primary shrink-0 mt-0.5">
              <Clock className="size-3.5" />
            </span>
            <div className="min-w-0">
              <span className="text-muted-foreground block text-[11px]">Expected Return</span>
              <span className="font-bold text-foreground truncate block">
                {formatDate(returnDate)}
              </span>
              <span className="text-[11px] text-muted-foreground font-mono">
                {returnTime ? `@ ${returnTime}` : "End of mission"}
              </span>
            </div>
          </div>

          {/* Vehicle */}
          <div className="p-3 rounded-lg bg-muted/20 border border-border flex items-start gap-2.5">
            <span className="p-1.5 rounded-md bg-primary/10 text-primary shrink-0 mt-0.5">
              <Car className="size-3.5" />
            </span>
            <div className="min-w-0">
              <span className="text-muted-foreground block text-[11px]">Assigned Vehicle</span>
              <span className="font-bold font-mono text-primary truncate block">
                {vehiclePlateNo || "Unit Pending"}
              </span>
              <span className="text-[11px] text-muted-foreground truncate block">
                {vehicleModel || "PGSO Pool Fleet"}
              </span>
            </div>
          </div>

          {/* Driver */}
          <div className="p-3 rounded-lg bg-muted/20 border border-border flex items-start gap-2.5">
            <span className="p-1.5 rounded-md bg-primary/10 text-primary shrink-0 mt-0.5">
              <User className="size-3.5" />
            </span>
            <div className="min-w-0">
              <span className="text-muted-foreground block text-[11px]">Plantilla Chauffeur</span>
              <span className="font-bold text-foreground truncate block">
                {driverName || "Designated Driver"}
              </span>
              <span className="text-[11px] text-muted-foreground block">
                Official Provincial Driver
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
