"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { FileText, Image as ImageIcon, Wrench, CheckCircle, ArrowSquareOut, Receipt, Eye, Car } from "@phosphor-icons/react/dist/ssr";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { IncidentRecordWithDetails } from "@/types/incident.types";
import { formatDate } from "@/lib/format-date";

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
        header: "Incident No.",
        sortValue: (r) => r.incidentNumber,
        cell: (r) => (
          <div className="space-y-1">
            <span className="font-mono font-bold text-sm text-foreground block">
              {r.incidentNumber}
            </span>
            <div className="flex items-center gap-1.5">
              <Badge
                variant="outline"
                className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 ${
                  r.severity === "severe"
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                    : r.severity === "moderate"
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    : "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                }`}
              >
                {r.severity}
              </Badge>
              <span className="text-xs text-muted-foreground">{r.incidentType}</span>
            </div>
          </div>
        ),
      },
      {
        id: "vehicle",
        header: "Vehicle Unit",
        sortValue: (r) => r.plateNo,
        cell: (r) => (
          <div>
            <span className="font-mono font-bold text-xs text-foreground block">
              {r.plateNo}
            </span>
            <span className="text-[11px] text-muted-foreground block truncate max-w-[170px]">
              {r.vehicleName}
            </span>
            <span className="text-[10px] text-muted-foreground/80 block truncate max-w-[170px]">
              {r.assignedOffice}
            </span>
          </div>
        ),
      },
      {
        id: "dateLocation",
        header: "Date, Drivers & Session",
        sortValue: (r) => r.incidentDate,
        cell: (r) => (
          <div>
            <span className="text-xs font-semibold text-foreground block">
              {r.incidentDate} {r.incidentTime ? `• ${r.incidentTime}` : ""}
            </span>
            <span className="text-[11px] text-muted-foreground block truncate max-w-[200px]">
              {r.location}
            </span>
            <span className="text-[10px] text-muted-foreground/80 block">
              Drivers: <span className="font-medium text-foreground">{r.driverName}</span>
            </span>
            <span className="text-[9px] text-muted-foreground/60 block">
              Reported by: {r.reportedBy}
            </span>
          </div>
        ),
      },
      {
        id: "backingFiles",
        header: "Official Documents & ORs",
        cell: (r) => (
          <div className="flex flex-wrap gap-1.5 max-w-[220px]">
            {r.reportFileUrl && (
              <a
                href={r.reportFileUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-muted/50 border border-border text-foreground hover:bg-muted transition-colors"
                title="View Police Blotter / Affidavit"
              >
                <FileText className="size-3 text-primary" />
                <span>Blotter/Report</span>
              </a>
            )}
            {r.damageImageUrl && (
              <a
                href={r.damageImageUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-muted/50 border border-border text-foreground hover:bg-muted transition-colors"
                title="View Damage Photograph"
              >
                <ImageIcon className="size-3 text-amber-500" />
                <span>Damage Photo</span>
              </a>
            )}
            {r.gsisReceiptFileUrl && (
              <a
                href={r.gsisReceiptFileUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors"
                title={`GSIS OR / Disbursement: ${r.gsisFundAmount || "Verified"}`}
              >
                <Receipt className="size-3" />
                <span>GSIS OR</span>
              </a>
            )}
            {r.repairReceiptFileUrl && (
              <a
                href={r.repairReceiptFileUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                title={`Shop OR: ${r.repairCost || "Verified"}`}
              >
                <Receipt className="size-3" />
                <span>Shop OR</span>
              </a>
            )}
          </div>
        ),
      },
      {
        id: "status",
        header: "Progressive Stage & Status",
        sortValue: (r) => r.status,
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
                <span className="text-[10px] text-muted-foreground block">
                  Stage 1: Awaiting insurance fund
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
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium block">
                  Stage 2: Fund {r.gsisFundAmount || "Approved"}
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
                <span>Repaired & Restored</span>
              </Badge>
              {r.repairedDate && (
                <span className="text-[10px] text-muted-foreground block">
                  Stage 3: Restored {r.repairedDate}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "createdAt",
        header: "Date Created",
        accessorKey: "createdAt",
        sortValue: (r) => (r.createdAt ? new Date(r.createdAt).getTime() : 0),
        sortable: true,
        cell: (r) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDate(r.createdAt)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        cell: (r) => (
          <div className="flex items-center justify-end gap-1.5">
            {r.status === "for_gsis_approval" && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs font-medium border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 gap-1"
                onClick={(e) => {
                  e.stopPropagation();
                  onApproveGsisFund(r);
                }}
              >
                <Receipt className="size-3" />
                <span>Record GSIS Fund</span>
              </Button>
            )}
            {r.status === "under_repair" && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs font-medium border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 gap-1"
                onClick={(e) => {
                  e.stopPropagation();
                  onCompleteRepair(r);
                }}
              >
                <Wrench className="size-3" />
                <span>Submit Shop OR</span>
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="h-8 text-xs font-medium hover:bg-muted/50 gap-1"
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
    [onViewDetails, onApproveGsisFund, onCompleteRepair]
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
