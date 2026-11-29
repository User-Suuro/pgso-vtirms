import { GasPump } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface RisFuelIssuanceCardProps {
  ris?: {
    id: number;
    risNumber: string;
    fuelType: string;
    allocatedLiters: string;
    depotSource: string;
    tankDeductionLiters: string;
    netIssuedLiters: string;
    issuedAt: string;
    remarks?: string | null;
  } | null;
  className?: string;
}

export function RisFuelIssuanceCard({ ris, className }: RisFuelIssuanceCardProps) {
  if (!ris) {
    return (
      <Card className={cn("border-border bg-card shadow-xs", className)}>
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <GasPump className="size-5 text-muted-foreground" />
            <span>Requisition &amp; Issue Slip (RIS)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 text-xs text-muted-foreground space-y-2">
          <p>Official fuel requisition slip not yet generated.</p>
          <p className="text-[11px] text-muted-foreground/80">
            Will be authorized and recorded upon numbering and dispatch.
          </p>
        </CardContent>
      </Card>
    );
  }

  const deduction = Number(ris.tankDeductionLiters) || 0;

  return (
    <Card className={cn("border-border bg-card shadow-xs", className)}>
      <CardHeader className="pb-3 border-b border-border">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <GasPump className="size-5 text-primary" />
            <span>Requisition &amp; Issue Slip (RIS)</span>
          </CardTitle>
          <Badge variant="outline" className="font-mono text-xs font-bold border-primary/30 text-primary bg-primary/5">
            {ris.risNumber}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-3">
        {/* Highlight Banner */}
        <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-muted-foreground font-medium">Net Fuel Issued</p>
            <p className="text-base font-bold font-mono text-primary">
              {ris.netIssuedLiters} Liters
            </p>
          </div>
          <Badge variant="outline" className="text-[10px] bg-background font-mono font-semibold">
            {ris.fuelType}
          </Badge>
        </div>

        {/* Itemized Specification Rows */}
        <div className="space-y-2 text-xs pt-1">
          <div className="flex justify-between py-1 border-b border-border">
            <span className="text-muted-foreground">Allocated Fuel</span>
            <span className="font-mono font-semibold text-foreground">
              {ris.allocatedLiters} Liters
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-border">
            <span className="text-muted-foreground">Prior Tank Deduction</span>
            <span className="font-mono text-foreground">
              {deduction > 0 ? `-${ris.tankDeductionLiters} L` : "0.0 L (None)"}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-border">
            <span className="text-muted-foreground">Fuel Source</span>
            <span className="font-medium text-foreground">
              {/motorpool.*depot/i.test(ris.depotSource)
                ? "Partner Gas Station"
                : ris.depotSource}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">Issuance Status</span>
            <span className="font-semibold text-emerald-600">Authorized &amp; Verified</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
