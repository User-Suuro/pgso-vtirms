"use client";

import { useMemo } from "react";
import {
  CalendarBlank,
  Clock,
  ClockCounterClockwise,
  WarningCircle,
  CheckCircle,
  Eye,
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
import { formatDate, formatTime } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";

interface ActiveDispatchesTableProps {
  dispatches: ActiveDispatchRecord[];
  onViewDetails: (dispatch: ActiveDispatchRecord) => void;
  onCompleteTrip: (dispatch: ActiveDispatchRecord) => void;
  isLoading?: boolean;
}

interface ReturnStatusInfo {
  formattedDate: string;
  formattedTime: string;
  isOverdue: boolean;
  isDueToday: boolean;
  daysOverdue: number;
  label: string;
}

/**
 * Calculates whether the expected return date has overlapped or passed the current date.
 */
function getReturnStatus(
  returnDateTime: string | null,
  departureDateTime: string | null
): ReturnStatusInfo {
  const dateToUse = returnDateTime || departureDateTime;
  if (!dateToUse) {
    return {
      formattedDate: "—",
      formattedTime: "",
      isOverdue: false,
      isDueToday: false,
      daysOverdue: 0,
      label: "No date set",
    };
  }

  const d = new Date(dateToUse);
  if (isNaN(d.getTime())) {
    return {
      formattedDate: "—",
      formattedTime: "",
      isOverdue: false,
      isDueToday: false,
      daysOverdue: 0,
      label: "Invalid date",
    };
  }

  const time = formatTime(d);
  const formattedTime = time !== "—" ? time : "";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  const diffDays = Math.round((targetDay - startOfToday) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const daysOverdue = Math.abs(diffDays);
    return {
      formattedDate: formatDate(d),
      formattedTime,
      isOverdue: true,
      isDueToday: false,
      daysOverdue,
      label: daysOverdue === 1 ? "1 day overdue" : `${daysOverdue} days overdue`,
    };
  }

  if (diffDays === 0) {
    return {
      formattedDate: formatDate(d),
      formattedTime,
      isOverdue: false,
      isDueToday: true,
      daysOverdue: 0,
      label: "Due today",
    };
  }

  return {
    formattedDate: formatDate(d),
    formattedTime,
    isOverdue: false,
    isDueToday: false,
    daysOverdue: 0,
    label: diffDays === 1 ? "Tomorrow" : `${diffDays} days left`,
  };
}

export function ActiveDispatchesTable({
  dispatches,
  onViewDetails,
  onCompleteTrip,
  isLoading = false,
}: ActiveDispatchesTableProps) {
  // Count how many dispatches have exceeded expected return date
  const overdueCount = useMemo(() => {
    return dispatches.filter((d) => {
      const status = getReturnStatus(d.returnDateTime, d.departureDateTime);
      return status.isOverdue;
    }).length;
  }, [dispatches]);

  const columns: DataGridColumn<ActiveDispatchRecord>[] = useMemo(
    () => [
      {
        id: "tripTicketNumber",
        header: "Trip Ticket #",
        sortValue: (d) => d.tripTicketNumber,
        sortable: true,
        className: "w-[26%] sm:w-[16%] md:w-[14%]",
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
        header: "Office & Route",
        sortValue: (d) => d.requestingOffice,
        className: "w-[44%] sm:w-[28%] md:w-[24%]",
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
                Dep: {d.departureDateTime ? formatDate(d.departureDateTime) : "Today"}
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
        className: "hidden md:table-cell md:w-[22%]",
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
        id: "returnDate",
        header: "Date of Return",
        sortValue: (d) =>
          new Date(
            d.returnDateTime || d.departureDateTime || d.createdAt || 0
          ).getTime() || 0,
        sortable: true,
        className: "w-[30%] sm:w-[22%] md:w-[18%]",
        cell: (d) => {
          const retStatus = getReturnStatus(d.returnDateTime, d.departureDateTime);

          if (retStatus.isOverdue) {
            return (
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-destructive">
                  <WarningCircle className="size-3.5 text-destructive shrink-0 animate-pulse" />
                  <span>{retStatus.formattedDate}</span>
                  {retStatus.formattedTime && (
                    <span className="text-[11px] font-normal font-mono text-destructive/80">
                      • {retStatus.formattedTime}
                    </span>
                  )}
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold border-destructive/30 bg-destructive/10 text-destructive gap-1 px-1.5 py-0"
                  title="Vehicle expected return date has passed today. Immediate liquidation or return check required."
                >
                  <ClockCounterClockwise className="size-3 shrink-0" />
                  <span>{retStatus.label}</span>
                </Badge>
              </div>
            );
          }

          if (retStatus.isDueToday) {
            return (
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                  <Clock className="size-3.5 text-amber-600 shrink-0" />
                  <span>{retStatus.formattedDate}</span>
                  {retStatus.formattedTime && (
                    <span className="text-[11px] font-normal font-mono text-amber-800/80 dark:text-amber-300/80">
                      • {retStatus.formattedTime}
                    </span>
                  )}
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 gap-1 px-1.5 py-0"
                >
                  <span>Due Today</span>
                </Badge>
              </div>
            );
          }

          return (
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <CalendarBlank className="size-3.5 text-muted-foreground shrink-0" />
                <span>{retStatus.formattedDate}</span>
                {retStatus.formattedTime && (
                  <span className="text-[11px] text-muted-foreground font-mono">
                    • {retStatus.formattedTime}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-muted-foreground block truncate">
                {retStatus.label}
              </span>
            </div>
          );
        },
      },
      {
        id: "dispatchStatus",
        header: "Status",
        headerClassName: "hidden sm:table-cell",
        className: "hidden sm:table-cell sm:w-[16%] md:w-[11%]",
        cell: (d) => {
          const retStatus = getReturnStatus(d.returnDateTime, d.departureDateTime);

          if (retStatus.isOverdue) {
            return (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold border-destructive/40 bg-destructive/10 text-destructive gap-1 px-1.5 py-0"
              >
                <WarningCircle className="size-3" />
                <span>Overdue</span>
              </Badge>
            );
          }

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
        className: "sm:w-[18%] md:w-[11%]",
        cell: (d) =>
          isSinglePassLiquidation(d) ? (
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
          ) : (
            <div className="flex items-center justify-end">
              <span
                className="text-[11px] font-medium text-muted-foreground"
                title="The requesting office RO marks this trip returned together with the initial liquidation."
              >
                Awaiting RO
              </span>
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
        description: "Mark this PGSO or civilian trip returned and open liquidation",
        icon: CheckCircle,
        hidden: (d) => !isSinglePassLiquidation(d),
        onClick: (d) => onCompleteTrip(d),
      },
    ],
    [onViewDetails, onCompleteTrip]
  );

  return (
    <div className="space-y-4">
      {/* Officer Overdue Return Schedule Alert Banner */}
      {overdueCount > 0 && (
        <div className="p-3 sm:p-3.5 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <WarningCircle className="size-4 shrink-0 text-destructive mt-0.5 sm:mt-0" />
            <div>
              <p className="font-bold text-foreground">
                Return Schedule Alert: {overdueCount}{" "}
                {overdueCount === 1
                  ? "Active Dispatch Has"
                  : "Active Dispatches Have"}{" "}
                Overlapped Expected Return Date
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                The current date has overlapped or exceeded the expected date of
                return without liquidation. Please verify the vehicle whereabouts and
                confirm mission status with the assigned driver.
              </p>
            </div>
          </div>
          <Badge
            variant="destructive"
            className="text-[10px] font-mono shrink-0 font-bold self-start sm:self-center"
          >
            {overdueCount} Overdue
          </Badge>
        </div>
      )}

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
        rowActionSubtitle={(d) => {
          const retStatus = getReturnStatus(d.returnDateTime, d.departureDateTime);
          const overdueNote = retStatus.isOverdue
            ? ` • ⚠️ ${retStatus.label}`
            : "";
          return `${d.plateNo} (${d.driverName}) — ${d.requestingOffice}${overdueNote}`;
        }}
        emptyMessage="No active vehicles currently dispatched on official travel."
        defaultSortColumn="returnDate"
        defaultSortDirection="asc"
        pageSize={8}
        pageSizeOptions={[8, 16, 24]}
      />
    </div>
  );
}
