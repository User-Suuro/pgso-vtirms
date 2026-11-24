"use client";

import { useMemo } from "react";
import {
  FileText,
  Eye,
  CheckCircle,
  XCircle,
  Archive,
  DownloadSimple,
} from "@phosphor-icons/react/dist/ssr";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { MasterArchiveRecord } from "@/types/trip-ticket.types";
import { getOfficeShortcut } from "@/lib/format-office";

interface MasterArchiveTableProps {
  records: MasterArchiveRecord[];
  onViewRecord: (record: MasterArchiveRecord) => void;
  isLoading?: boolean;
}

export function MasterArchiveTable({
  records,
  onViewRecord,
  isLoading = false,
}: MasterArchiveTableProps) {
  const columns: DataGridColumn<MasterArchiveRecord>[] = useMemo(
    () => [
      {
        id: "tripTicketNumber",
        header: "Trip Ticket #",
        sortValue: (r) => r.tripTicketNumber,
        sortable: true,
        className: "w-[28%] sm:w-[20%]",
        cell: (r) => (
          <div className="space-y-0.5">
            <span className="font-mono font-bold text-xs text-foreground block">
              {r.tripTicketNumber}
            </span>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-mono">
              <span>{r.requestNumber}</span>
              {r.travelOrderNo && (
                <>
                  <span>•</span>
                  <span>TO: {r.travelOrderNo}</span>
                </>
              )}
            </div>
          </div>
        ),
      },
      {
        id: "officeAndPurpose",
        header: "Office, Route & Dates",
        sortValue: (r) =>
          new Date(r.liquidatedAt || r.createdAt || 0).getTime() || 0,
        sortable: true,
        className: "w-[42%] sm:w-[36%]",
        cell: (r) => (
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="font-bold text-xs text-foreground block truncate"
                title={r.requestingOffice}
              >
                {getOfficeShortcut(r.requestingOffice)}
              </span>
              <span className="text-[10px] text-muted-foreground">•</span>
              <span className="text-[11px] text-muted-foreground block truncate">
                {r.travelDates}
              </span>
            </div>
            <span
              className="text-xs text-muted-foreground block truncate"
              title={r.purpose}
            >
              {r.purpose}
            </span>
          </div>
        ),
      },
      {
        id: "vehicleAndDriver",
        header: "Vehicle & Consumption",
        sortValue: (r) => `${r.plateNo} ${r.driverName}`,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[24%]",
        cell: (r) => (
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-bold text-xs text-foreground block truncate">
                {r.plateNo}
              </span>
              <span className="text-[10px] text-muted-foreground">•</span>
              <span className="text-[11px] text-muted-foreground block truncate">
                {r.driverName}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span>{r.fuelReleased}</span>
              {r.actualDistanceKm !== null && (
                <>
                  <span>•</span>
                  <span>{r.actualDistanceKm} km</span>
                </>
              )}
            </div>
          </div>
        ),
      },
      {
        id: "finalStatus",
        header: "Status",
        sortValue: (r) => r.finalStatus,
        headerClassName: "hidden sm:table-cell",
        className: "hidden sm:table-cell w-[10%]",
        cell: (r) => {
          if (r.status === "liquidated_closed") {
            return (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 gap-1 px-1.5 py-0"
              >
                <CheckCircle className="size-3" />
                <span>Closed</span>
              </Badge>
            );
          }

          return (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-destructive/30 bg-destructive/10 text-destructive gap-1 px-1.5 py-0"
            >
              <XCircle className="size-3" />
              <span>{r.finalStatus}</span>
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        className: "w-[30%] sm:w-[10%]",
        cell: (r) => (
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2.5 text-xs font-medium hover:bg-muted/60 gap-1 cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onViewRecord(r);
            }}
          >
            <Eye className="size-3.5" />
            <span>View</span>
          </Button>
        ),
      },
    ],
    [onViewRecord]
  );

  const rowActions: DataGridRowAction<MasterArchiveRecord>[] = useMemo(
    () => [
      {
        id: "view-audit-record",
        label: "View Archival Audit Record",
        description: "Inspect immutable COA audit ledger, odometer verification, and fuel liquidations",
        icon: Eye,
        onClick: (r) => onViewRecord(r),
      },
    ],
    [onViewRecord]
  );

  return (
    <DataGrid
      data={records}
      columns={columns}
      isLoading={isLoading}
      getRowKey={(r) => r.id}
      searchPlaceholder="Search archive by ticket #, travel order #, office, driver, or plate..."
      searchKey={(r) =>
        `${r.tripTicketNumber} ${r.travelOrderNo || ""} ${r.requestNumber} ${r.plateNo} ${r.driverName} ${r.requestingOffice} ${r.purpose} ${r.destination}`
      }
      rowActions={rowActions}
      rowActionTitle={(r) => `Archive Record #${r.tripTicketNumber}`}
      rowActionSubtitle={(r) => `${r.plateNo} — ${r.requestingOffice}`}
      emptyMessage="No historical trip ticket records found in the archive."
      defaultSortColumn="officeAndPurpose"
      defaultSortDirection="desc"
      pageSize={8}
      pageSizeOptions={[8, 16, 24]}
    />
  );
}
