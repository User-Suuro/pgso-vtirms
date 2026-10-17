"use client";

import { useMemo } from "react";
import {
  Car,
  User,
  ArrowRight,
  Clock,
  CheckCircle,
  Eye,
  GasPump,
  MapPin,
} from "@phosphor-icons/react/dist/ssr";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ActiveDispatchRecord } from "@/types/trip-ticket.types";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";

interface ActiveDispatchesTableProps {
  dispatches: ActiveDispatchRecord[];
  onViewDetails: (dispatch: ActiveDispatchRecord) => void;
  onCompleteTrip: (dispatch: ActiveDispatchRecord) => void;
  isLoading?: boolean;
}

export function ActiveDispatchesTable({
  dispatches,
  onViewDetails,
  onCompleteTrip,
  isLoading = false,
}: ActiveDispatchesTableProps) {
  const columns: DataGridColumn<ActiveDispatchRecord>[] = useMemo(
    () => [
      {
        id: "tripTicketNumber",
        header: "Trip Ticket #",
        sortValue: (d) => d.tripTicketNumber,
        className: "w-[30%] sm:w-[18%]",
        cell: (d) => (
          <div className="space-y-0.5">
            <span className="font-mono font-bold text-xs text-foreground block">
              {d.tripTicketNumber}
            </span>
            <span className="text-[10px] text-muted-foreground font-mono block">
              {d.requestNumber}
            </span>
          </div>
        ),
      },
      {
        id: "officeAndDestination",
        header: "Office, Route & Date",
        sortValue: (d) => d.requestingOffice,
        className: "w-[30%] sm:w-[35%]",
        cell: (d) => (
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="font-bold text-xs text-foreground block truncate"
                title={d.requestingOffice}
              >
                {getOfficeShortcut(d.requestingOffice)}
              </span>
              <span className="text-[10px] text-muted-foreground">•</span>
              <span className="text-[11px] text-muted-foreground block truncate">
                {d.departureDateTime ? formatDate(d.departureDateTime) : "Today"}
              </span>
            </div>
            <span
              className="text-xs text-muted-foreground block truncate"
              title={d.destination}
            >
              {d.destination}
            </span>
          </div>
        ),
      },
      {
        id: "unitAndDriver",
        header: "Vehicle & Driver",
        sortValue: (d) => `${d.plateNo} ${d.driverName}`,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[25%]",
        cell: (d) => (
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-bold text-xs text-foreground block truncate">
                {d.plateNo}
              </span>
              <span className="text-[10px] text-muted-foreground">•</span>
              <span className="text-[11px] text-muted-foreground block truncate">
                {d.vehicleModel}
              </span>
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              <span className="font-semibold text-xs text-foreground block truncate">
                {d.driverName}
              </span>
              {d.relayDriverName ? (
                <span className="text-[10px] text-purple-700 dark:text-purple-400 font-medium block truncate">
                  (Relay: {d.relayDriverName})
                </span>
              ) : null}
            </div>
          </div>
        ),
      },
      {
        id: "dispatchStatus",
        header: "Status",
        headerClassName: "hidden sm:table-cell",
        className: "hidden sm:table-cell w-[12%]",
        cell: (d) => {
          if (d.relayDriverName) {
            return (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-400 px-1.5 py-0"
              >
                <span>Relay</span>
              </Badge>
            );
          }

          return (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400 px-1.5 py-0"
            >
              <span>On Road</span>
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        className: "w-[12%]",
        cell: (d) => (
          <div className="flex items-center justify-end">
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs font-semibold hover:bg-muted/60 gap-1 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onCompleteTrip(d);
              }}
            >
              <CheckCircle className="size-3.5 text-emerald-600" />
              <span>Complete</span>
            </Button>
          </div>
        ),
      },
    ],
    [onCompleteTrip]
  );

  const rowActions: DataGridRowAction<ActiveDispatchRecord>[] = useMemo(
    () => [
      {
        id: "view-details",
        label: "View Trip Ticket & Routing",
        description: "Inspect official trip ticket details, approved fuel allocation, and mission itinerary",
        icon: Eye,
        onClick: (d) => onViewDetails(d),
      },
      {
        id: "update-itinerary",
        label: "Update Field Itinerary & Kilometers",
        description: "Record en-route waypoints, destination stops, and distance (km) logged per trip ticket",
        icon: MapPin,
        onClick: (d) => onViewDetails(d),
      },
      {
        id: "mark-returned",
        label: "Mark Returned to Motorpool",
        description: "Mark vehicle returned from mission, moving ticket to Liquidation Audits Due",
        icon: CheckCircle,
        onClick: (d) => onCompleteTrip(d),
      },
    ],
    [onViewDetails, onCompleteTrip]
  );

  return (
    <DataGrid
      data={dispatches}
      columns={columns}
      isLoading={isLoading}
      getRowKey={(d) => d.id}
      searchPlaceholder="Search active dispatches by ticket #, plate, office, driver, or destination..."
      searchKey={(d) =>
        `${d.tripTicketNumber} ${d.plateNo} ${d.vehicleModel} ${d.driverName} ${d.requestingOffice} ${d.destination}`
      }
      rowActions={rowActions}
      rowActionTitle={(d) => `Trip Ticket #${d.tripTicketNumber} Actions`}
      rowActionSubtitle={(d) => `${d.plateNo} (${d.driverName}) — ${d.requestingOffice}`}
      emptyMessage="No active vehicles currently dispatched on official travel."
      pageSize={8}
      pageSizeOptions={[8, 16, 24]}
    />
  );
}
