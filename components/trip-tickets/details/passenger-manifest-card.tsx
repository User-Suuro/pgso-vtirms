import { Users, User } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface PassengerManifestCardProps {
  requesterName: string;
  requestingOffice: string;
  passengerNames?: string | null;
  passengerCount?: number;
  className?: string;
}

export function PassengerManifestCard({
  requesterName,
  requestingOffice,
  passengerNames,
  passengerCount = 1,
  className,
}: PassengerManifestCardProps) {
  const passengers = passengerNames
    ? passengerNames
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const displayCount = Math.max(passengerCount, passengers.length > 0 ? passengers.length : 1);

  return (
    <Card className={cn("border-border bg-card shadow-xs", className)}>
      <CardHeader className="pb-3 border-b border-border">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <Users className="size-5 text-primary" />
            <span>Passenger Manifest</span>
          </CardTitle>
          <Badge
            variant="outline"
            className="text-xs font-bold bg-primary/10 text-primary border-primary/20"
          >
            {displayCount} Passenger{displayCount > 1 ? "s" : ""}
          </Badge>
        </div>
        <CardDescription className="text-xs">
          Authorized provincial personnel and traveling passengers on official mission.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        {/* Requester / Chief of Mission */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Requester / Chief of Mission
          </div>
          <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-center gap-3">
            <div className="size-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
              {requesterName ? requesterName[0].toUpperCase() : <User className="size-4" />}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-xs text-foreground truncate">{requesterName}</p>
              <p className="text-[11px] text-muted-foreground truncate">{requestingOffice}</p>
            </div>
          </div>
        </div>

        {/* Authorized Passengers on Board */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Authorized Traveling Passengers
          </div>
          {passengers.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {passengers.map((name, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-lg bg-muted/20 border border-border flex items-center gap-2.5 text-xs"
                >
                  <span className="size-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-[10px] font-bold shrink-0">
                    {i + 1}
                  </span>
                  <span className="text-foreground font-medium truncate">{name}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-muted/20 border border-border text-xs text-muted-foreground text-center">
              No additional passengers listed.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
