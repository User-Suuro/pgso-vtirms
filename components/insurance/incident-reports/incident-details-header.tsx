import Link from "next/link";
import { ArrowLeft, FileText, Wrench, CheckCircle, Receipt, Car } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { IncidentRecordWithDetails } from "@/types/incident.types";

interface IncidentDetailsHeaderProps {
  record: IncidentRecordWithDetails;
  onApproveGsisFund?: () => void;
  onCompleteRepair?: () => void;
}

export function IncidentDetailsHeader({
  record,
  onApproveGsisFund,
  onCompleteRepair,
}: IncidentDetailsHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/80">
      <div className="space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/incident-reports">
            <Button
              variant="outline"
              size="sm"
              className="size-8 p-0 cursor-pointer"
              aria-label="Back to incident reports"
            >
              <ArrowLeft className="size-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <FileText className="size-5 text-primary" />
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight font-mono text-foreground">
              {record.incidentNumber}
            </h1>
          </div>

          {/* Severity Badge */}
          <Badge
            variant="outline"
            className={`text-xs font-semibold uppercase ${
              record.severity === "severe"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                : record.severity === "moderate"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                : "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400"
            }`}
          >
            {record.severity} Severity
          </Badge>

          {/* Progressive Stage Status Badge */}
          {record.status === "repaired" ? (
            <Badge
              variant="outline"
              className="text-xs font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1"
            >
              <CheckCircle className="size-3" />
              <span>Repaired & Certified</span>
            </Badge>
          ) : record.status === "under_repair" ? (
            <Badge
              variant="outline"
              className="text-xs font-semibold border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 gap-1"
            >
              <Wrench className="size-3" />
              <span>Stage 2: Under Active Repair</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-xs font-semibold border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 gap-1"
            >
              <FileText className="size-3" />
              <span>Stage 1: In GSIS Auditing</span>
            </Badge>
          )}
        </div>

        <p className="text-xs sm:text-sm text-muted-foreground pl-10 sm:pl-10">
          {record.incidentType} • Occurred on {record.incidentDate}{" "}
          {record.incidentTime ? `at ${record.incidentTime}` : ""}
        </p>
      </div>

      {/* Action Triggers */}
      <div className="flex items-center gap-2 pl-10 sm:pl-0 flex-wrap">
        <Link href={`/vehicles/${record.chassisNo}`}>
          <Button variant="outline" size="sm" className="text-xs gap-1.5">
            <Car className="size-3.5" />
            <span>Vehicle Profile</span>
          </Button>
        </Link>

        {record.status === "for_gsis_approval" && onApproveGsisFund && (
          <Button
            size="sm"
            onClick={onApproveGsisFund}
            className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
          >
            <Receipt className="size-3.5" />
            <span>Record GSIS Fund (OR)</span>
          </Button>
        )}

        {record.status === "under_repair" && onCompleteRepair && (
          <Button
            size="sm"
            onClick={onCompleteRepair}
            className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
          >
            <Wrench className="size-3.5" />
            <span>Submit Shop Repair OR & Restore</span>
          </Button>
        )}
      </div>
    </div>
  );
}
