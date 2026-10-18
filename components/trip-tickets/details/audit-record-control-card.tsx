import { ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface AuditRecordControlCardProps {
  requestNumber: string;
  tripTicketNumber?: string | null;
  createdAt: string;
  liquidatedBy?: string | null;
  requestingOffice?: string | null;
  submissionMode?: string | null;
  className?: string;
}

export function AuditRecordControlCard({
  requestNumber,
  tripTicketNumber,
  createdAt,
  liquidatedBy,
  requestingOffice,
  submissionMode,
  className,
}: AuditRecordControlCardProps) {
  const formattedDate = createdAt ? createdAt.split("T")[0] : "N/A";

  return (
    <Card className={cn("border-border bg-card shadow-xs", className)}>
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <ShieldCheck className="size-4 text-primary" />
          <span>Audit &amp; Record Control</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-3 space-y-2 text-xs">
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Request Reference</span>
          <span className="font-mono font-semibold text-foreground">{requestNumber}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Trip Ticket Number</span>
          <span className="font-mono font-bold text-primary">
            {tripTicketNumber || "Unassigned"}
          </span>
        </div>
        {requestingOffice && (
          <div className="flex justify-between py-1 border-b border-border">
            <span className="text-muted-foreground">Requesting Office</span>
            <span className="text-foreground">{requestingOffice}</span>
          </div>
        )}
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Date Encoded</span>
          <span className="text-foreground">{formattedDate}</span>
        </div>
        {submissionMode && (
          <div className="flex justify-between py-1 border-b border-border">
            <span className="text-muted-foreground">Submission Mode</span>
            <span className="text-foreground">{submissionMode}</span>
          </div>
        )}
        {liquidatedBy && (
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">Audited &amp; Liquidated By</span>
            <span className="font-semibold text-foreground">{liquidatedBy}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
