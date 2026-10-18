import { User } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface AssignedDriverCardProps {
  driver?: {
    id: number;
    fullName: string;
    employeeId: string;
    contactNumber?: string | null;
    licenseNo?: string | null;
    licenseType?: string | null;
    dutyStatus?: string | null;
  } | null;
  relayDriver?: {
    id: number;
    fullName: string;
    employeeId: string;
  } | null;
  className?: string;
}

export function AssignedDriverCard({
  driver,
  relayDriver,
  className,
}: AssignedDriverCardProps) {
  return (
    <Card className={cn("border-border bg-card shadow-xs", className)}>
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
          <User className="size-5 text-primary" />
          <span>Assigned Chauffeur</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-3">
        {driver ? (
          <>
            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-sm font-bold text-foreground">{driver.fullName}</p>
              <p className="text-xs text-muted-foreground font-mono">
                Employee ID: {driver.employeeId}
              </p>
            </div>

            <div className="space-y-2 text-xs pt-1">
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">LTO Professional License</span>
                <span className="font-mono text-foreground font-semibold">
                  {driver.licenseNo || "Verified"}
                </span>
              </div>
              {driver.contactNumber && (
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-muted-foreground">Contact Phone</span>
                  <span className="font-mono text-foreground">{driver.contactNumber}</span>
                </div>
              )}
              {relayDriver && (
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Designated Relay Driver</span>
                  <span className="font-semibold text-primary">{relayDriver.fullName}</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">No pool driver assigned yet.</p>
        )}
      </CardContent>
    </Card>
  );
}
