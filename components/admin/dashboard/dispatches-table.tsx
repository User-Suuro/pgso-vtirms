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
        className: "font-mono font-semibold tabular-nums text-foreground",
      },
      {
        id: "requestingOffice",
        header: "Requesting Office",
        accessorKey: "requestingOffice",
        sortable: true,
        className: "font-semibold text-foreground",
      },
      {
        id: "assignedUnit",
        header: "Assigned Unit & Plate",
        accessorKey: "assignedUnit",
        sortable: true,
        className: "text-muted-foreground",
      },
      {
        id: "driverAndShift",
        header: "Driver & Shift",
        accessorKey: "driverAndShift",
      },
      {
        id: "destination",
        header: "Destination",
        accessorKey: "destination",
      },
      {
        id: "createdAt",
        header: "Date Created",
        accessorKey: "createdAt",
        sortable: true,
        cell: (record) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDate(record.createdAt)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        align: "right",
        headerClassName: "text-right",
        className: "text-right",
        cell: (record) => (
          <Badge
            variant={record.isWarning ? "destructive" : "secondary"}
            className={
              record.isWarning
                ? "bg-amber-500/10 text-amber-600 border-amber-500/20 font-semibold text-xs"
                : "font-semibold text-xs"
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
