"use client";

import { useMemo } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardAction,
  CardContent,
} from "@/components/ui/card";
import { Eye } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import type { DispatchRecord } from "@/types/dashboard.types";
import { formatDate } from "@/lib/format-date";

export type { DispatchRecord };

interface DispatchesTableProps {
  records?: DispatchRecord[];
  onViewQueue?: () => void;
  className?: string;
  isLoading?: boolean;
}

export function DispatchesTable({
  records = [],
  onViewQueue,
  className = "",
  isLoading = false,
}: DispatchesTableProps) {
  const columns: DataGridColumn<DispatchRecord>[] = useMemo(
    () => [
      {
        id: "tripTicketNumber",
        header: "Trip Ticket",
        accessorKey: "tripTicketNumber",
        sortable: true,
        className: "w-[28%] sm:w-[20%] font-mono font-semibold tabular-nums text-foreground text-xs",
      },
      {
        id: "requestingOffice",
        header: "Office & Route",
        accessorKey: "requestingOffice",
        sortable: true,
        className: "w-[42%] sm:w-[32%]",
        cell: (record) => (
          <div className="space-y-0.5 min-w-0">
            <span className="font-semibold text-foreground text-xs block truncate" title={record.requestingOffice}>
              {record.requestingOffice}
            </span>
            <span className="text-[11px] text-muted-foreground block truncate" title={record.destination}>
              {record.destination}
            </span>
          </div>
        ),
      },
      {
        id: "assignedUnit",
        header: "Vehicle & Driver",
        sortable: true,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[28%]",
        cell: (record) => (
          <div className="space-y-0.5 min-w-0">
            <span className="font-mono font-bold text-xs text-foreground block truncate">
              {record.assignedUnit}
            </span>
            <span className="text-[11px] text-muted-foreground block truncate">
              {record.driverAndShift}
            </span>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        align: "right",
        headerClassName: "text-right w-[30%] sm:w-[20%]",
        className: "text-right w-[30%] sm:w-[20%]",
        cell: (record) => (
          <Badge
            variant={record.isWarning ? "destructive" : "secondary"}
            className={
              record.isWarning
                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-semibold text-[10px] sm:text-xs"
                : "font-semibold text-[10px] sm:text-xs"
            }
          >
            {record.status}
          </Badge>
        ),
      },
    ],
    []
  );

  const rowActions: DataGridRowAction<DispatchRecord>[] = useMemo(
    () => [
      {
        id: "view-queue",
        label: "View Trip Ticket in Queue",
        description: "Open the TTP dispatch queue to inspect mission destination, driver, and approvals.",
        icon: Eye,
        onClick: () => onViewQueue?.(),
      },
    ],
    [onViewQueue]
  );

  return (
    <Card className={`border-border bg-card shadow-2xs ${className}`}>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
        <div className="space-y-0.5">
          <CardTitle className="font-bold text-sm sm:text-base text-foreground">
            Live Fleet Dispatches & Official Missions
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Active provincial vehicle deployments and in-transit field assignments.
          </p>
        </div>
        <CardAction>
          <Button
            variant="outline"
            onClick={onViewQueue}
            className="text-xs font-semibold h-10 sm:h-8 px-3 rounded-lg cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary"
          >
            View TTP Queue →
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="p-0">
        <DataGrid<DispatchRecord>
          data={records}
          columns={columns}
          pageSize={5}
          preferenceKey="dispatches-table"
          borderless
          hideToolbar
          isLoading={isLoading}
          rowActions={rowActions}
          rowActionTitle={(record) => `Trip Ticket #${record.tripTicketNumber}`}
          rowActionSubtitle={(record) =>
            `${record.requestingOffice} • Unit: ${record.assignedUnit} • Status: ${record.status}`
          }
          emptyMessage="No active fleet dispatches or missions"
          emptySubMessage="Live vehicle dispatches, in-transit convoys, and official trips will appear here once approved and dispatched from the queue."
        />
      </CardContent>
    </Card>
  );
}
