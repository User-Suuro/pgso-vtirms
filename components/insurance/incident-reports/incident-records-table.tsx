"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { FileText, Wrench, CheckCircle, ArrowSquareOut, Receipt, Eye, Car } from "@phosphor-icons/react/dist/ssr";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { IncidentRecordWithDetails } from "@/types/incident.types";

interface IncidentRecordsTableProps {
  records: IncidentRecordWithDetails[];
  onViewDetails: (record: IncidentRecordWithDetails) => void;
  onApproveGsisFund: (record: IncidentRecordWithDetails) => void;
  onCompleteRepair: (record: IncidentRecordWithDetails) => void;
  isLoading?: boolean;
}

export function IncidentRecordsTable({
  records,
  onViewDetails,
  onApproveGsisFund,
  onCompleteRepair,
  isLoading = false,
}: IncidentRecordsTableProps) {
  const router = useRouter();

  const columns: DataGridColumn<IncidentRecordWithDetails>[] = useMemo(
    () => [
      {
        id: "incidentNumber",
        header: "Incident #",
        sortValue: (r) => r.incidentNumber,
        sortable: true,
        className: "w-[28%] sm:w-[15%]",
        cell: (r) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(r);
            }}
            className="font-bold text-xs sm:text-sm text-primary hover:underline tracking-wide text-left cursor-pointer block truncate"
          >
            {r.incidentNumber}
          </button>
        ),
      },
      {
        id: "severity",
        header: "Damage Severity",
        sortValue: (r) => r.severity,
        sortable: true,
        className: "w-[26%] sm:w-[17%]",
        cell: (r) => (
          <div className="space-y-0.5 min-w-0">
            <Badge
              variant="outline"
              className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0 ${
                r.severity === "severe"
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : r.severity === "moderate"
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400"
              }`}
            >
              {r.severity}
            </Badge>
            <span className="text-[11px] text-muted-foreground block truncate">{r.incidentType}</span>
          </div>
        ),
      },
      {
        id: "vehicle",
        header: "Vehicle Unit",
        sortValue: (r) => r.plateNo,
        className: "w-[30%] sm:w-[20%]",
        cell: (r) => (
          <div className="space-y-0.5 min-w-0">
            <span className="font-bold text-xs text-foreground block truncate">
              {r.plateNo}
            </span>
            <span className="text-[11px] text-muted-foreground block truncate">
              {r.vehicleName}
            </span>
            <span className="text-[10px] text-muted-foreground/80 block truncate">
              {r.assignedOffice}
            </span>
          </div>
        ),
      },
      {
        id: "dateLocation",
        header: "Date & Location",
        sortValue: (r) => r.incidentDate,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[20%]",
        cell: (r) => (
          <div className="space-y-0.5 min-w-0">
            <span className="text-xs font-semibold text-foreground block truncate">
              {r.incidentDate} {r.incidentTime ? `• ${r.incidentTime}` : ""}
            </span>
            <span className="text-[11px] text-muted-foreground block truncate" title={r.location}>
              {r.location}
            </span>
            <span className="text-[10px] text-muted-foreground block truncate">
              Driver: {r.driverName}
            </span>
          </div>
        ),
      },
      {
        id: "status",
        header: "Stage & Status",
        sortValue: (r) => r.status,
        headerClassName: "hidden sm:table-cell",
        className: "hidden sm:table-cell w-[18%]",
        cell: (r) => {
          if (r.status === "for_gsis_approval") {
            return (
              <div className="space-y-0.5">
                <Badge
                  variant="outline"
                  className="text-xs font-semibold border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 gap-1"
                >
                  <FileText className="size-3" />
                  <span>In GSIS Auditing</span>
                </Badge>
                <span className="text-[10px] text-muted-foreground block truncate">
                  Awaiting insurance fund
                </span>
              </div>
            );
          }
          if (r.status === "under_repair") {
            return (
              <div className="space-y-0.5">
                <Badge
                  variant="outline"
                  className="text-xs font-semibold border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 gap-1"
                >
                  <Wrench className="size-3" />
                  <span>Under Repair</span>
                </Badge>
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium block truncate">
                  Fund {r.gsisFundAmount || "Approved"}
                </span>
              </div>
            );
          }
          return (
            <div className="space-y-0.5">
              <Badge
                variant="outline"
                className="text-xs font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1"
              >
                <CheckCircle className="size-3" />
                <span>Restored</span>
              </Badge>
              {r.repairedDate && (
                <span className="text-[10px] text-muted-foreground block truncate">
                  {r.repairedDate}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        headerClassName: "text-right w-[16%] sm:w-[10%]",
        className: "text-right w-[16%] sm:w-[10%]",
        cell: (r) => (
          <div className="flex items-center justify-end">
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs font-medium hover:bg-muted/50 gap-1 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onViewDetails(r);
              }}
            >
              <Eye className="size-3.5" />
              <span>Inspect</span>
            </Button>
          </div>
        ),
      },
    ],
    [onViewDetails]
  );

  const rowActions: DataGridRowAction<IncidentRecordWithDetails>[] = useMemo(
    () => [
      {
        id: "view-details",
        label: "View Incident Report & Official Receipts",
        description: "Inspect narrative, damage photos, police blotter, and both GSIS/Shop ORs",
        icon: Eye,
        onClick: (r) => onViewDetails(r),
      },
      {
        id: "approve-gsis-fund",
        label: "Record GSIS Fund Approval (Official Receipt)",
        description: "Submit GSIS disbursement OR/voucher, approved repair amount, and mark Under Repair",
        icon: Receipt,
        onClick: (r) => onApproveGsisFund(r),
        hidden: (r) => r.status !== "for_gsis_approval",
      },
      {
        id: "complete-repair",
        label: "Submit Shop Repair Official Receipt & Restore Vehicle",
        description: "Upload Shop/Place OR, repair costs, and mark vehicle repaired & usable",
        icon: Wrench,
        onClick: (r) => onCompleteRepair(r),
        hidden: (r) => r.status !== "under_repair",
      },
      {
        id: "view-vehicle",
        label: "View Vehicle Profile",
        description: "Navigate to vehicle details and photographic record",
        icon: ArrowSquareOut,
        onClick: (r) => router.push(`/vehicles/${r.chassisNo}`),
      },
    ],
    [onViewDetails, onApproveGsisFund, onCompleteRepair, router]
  );

  return (
    <DataGrid
      data={records}
      columns={columns}
      isLoading={isLoading}
      getRowKey={(r) => r.id}
      searchPlaceholder="Search incident records by number, plate, type, location, or driver..."
      searchKey={(r) =>
        `${r.incidentNumber} ${r.plateNo} ${r.vehicleName} ${r.incidentType} ${r.location} ${r.driverName} ${r.description}`
      }
      rowActions={rowActions}
      rowActionTitle={(r) => `Incident #${r.incidentNumber} Actions`}
      rowActionSubtitle={(r) => `${r.plateNo} — ${r.vehicleName}`}
      renderActionItemSummary={(r) => (
        <div className="p-3 rounded-xl border border-primary/20 bg-primary/5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-background border border-primary/30 text-primary">
                {r.incidentNumber}
              </span>
              <span className="font-mono font-bold text-xs text-foreground truncate">
                {r.plateNo}
              </span>
            </div>
            <Badge
              variant="outline"
              className={`text-[10px] font-semibold py-0.5 px-2 capitalize ${
                r.status === "for_gsis_approval"
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                  : r.status === "under_repair"
                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
              }`}
            >
              {r.status === "for_gsis_approval"
                ? "For GSIS Approval"
                : r.status === "under_repair"
                ? "Under Repair"
                : r.status === "repaired"
                ? "Repaired"
                : "Closed"}
            </Badge>
          </div>

          <div className="text-foreground/90 font-medium truncate flex items-center gap-1.5">
            <Car className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{r.vehicleName}</span>
            {r.assignedOffice && (
              <span className="text-muted-foreground text-[11px] truncate">
                • {r.assignedOffice}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
            <span className="text-foreground font-medium">{r.incidentType}</span>
            <span>•</span>
            <span>Date: {r.incidentDate}</span>
            {r.driverName && (
              <>
                <span>•</span>
                <span>Driver: {r.driverName}</span>
              </>
            )}
          </div>
        </div>
      )}
      pageSize={10}
      pageSizeOptions={[10, 20, 50]}
    />
  );
}
