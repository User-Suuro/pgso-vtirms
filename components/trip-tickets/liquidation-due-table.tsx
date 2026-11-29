"use client";

import { useMemo } from "react";
import {
  FileText,
  GasPump,
  CheckCircle,
  Eye,
  Speedometer,
} from "@phosphor-icons/react/dist/ssr";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { LiquidationDueRecord } from "@/types/trip-ticket.types";
import { getOfficeShortcut } from "@/lib/format-office";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";

interface LiquidationDueTableProps {
  records: LiquidationDueRecord[];
  onLiquidate: (record: LiquidationDueRecord) => void;
  onViewDetails: (record: LiquidationDueRecord) => void;
  isLoading?: boolean;
}

export function LiquidationDueTable({
  records,
  onLiquidate,
  onViewDetails,
  isLoading = false,
}: LiquidationDueTableProps) {
  const columns: DataGridColumn<LiquidationDueRecord>[] = useMemo(
    () => [
      {
        id: "tripTicketNumber",
        header: "Trip Ticket #",
        sortValue: (r) => r.tripTicketNumber,
        sortable: true,
        className: "w-[28%] sm:w-[18%]",
        cell: (r) => (
          <div className="space-y-0.5">
            <span className="font-mono font-bold text-xs text-foreground block">
              {r.tripTicketNumber}
            </span>
            <span className="text-[10px] text-muted-foreground font-mono block">
              {r.requestNumber}
            </span>
          </div>
        ),
      },
      {
        id: "officeAndRoute",
        header: "Office, Route & Dates",
        sortValue: (r) =>
          new Date(r.returnDateTime || r.departureDateTime || 0).getTime() || 0,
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
              title={r.destination}
            >
              {r.destination}
            </span>
          </div>
        ),
      },
      {
        id: "vehicleAndDriver",
        header: "Vehicle, Driver & Fuel",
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
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <GasPump className="size-3 text-muted-foreground shrink-0" />
              <span>{r.allocatedFuelLiters} L {r.fuelType}</span>
            </div>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        headerClassName: "hidden sm:table-cell",
        className: "hidden sm:table-cell w-[12%]",
        cell: (r) =>
          r.hasRoSubmission ? (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-1.5 py-0"
            >
              <span>RO Submitted</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 px-1.5 py-0"
            >
              <span>Awaiting RO</span>
            </Badge>
          ),
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        className: "w-[30%] sm:w-[12%]",
        cell: (r) =>
          r.hasRoSubmission || isSinglePassLiquidation(r) ? (
            <Button
              size="sm"
              className="h-7 px-2.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onLiquidate(r);
              }}
            >
              <Speedometer className="size-3.5" />
              <span>Audit</span>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs font-semibold hover:bg-muted/60 gap-1 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onViewDetails(r);
              }}
            >
              <Eye className="size-3.5" />
              <span>View</span>
            </Button>
          ),
      },
    ],
    [onLiquidate, onViewDetails]
  );

  const rowActions: DataGridRowAction<LiquidationDueRecord>[] = useMemo(
    () => [
      {
        id: "liquidate-slip",
        label: "Perform Post-Trip Liquidation Audit",
        description: "Encode ending odometer, actual fuel consumption, verify itinerary stops, and credit excess fuel",
        icon: Speedometer,
        hidden: (r) => !r.hasRoSubmission && !isSinglePassLiquidation(r),
        onClick: (r) => onLiquidate(r),
      },
      {
        id: "view-details",
        label: "View Trip Details & Initial Slip",
        description: "Inspect travel order, original passenger list, and issued fuel details",
        icon: Eye,
        onClick: (r) => onViewDetails(r),
      },
    ],
    [onLiquidate, onViewDetails]
  );

  return (
    <DataGrid
      data={records}
      columns={columns}
      isLoading={isLoading}
      getRowKey={(r) => r.id}
      searchPlaceholder="Search liquidation queue by ticket #, office, route, driver, or plate..."
      searchKey={(r) =>
        `${r.tripTicketNumber} ${r.plateNo} ${r.driverName} ${r.requestingOffice} ${r.destination} ${r.risNumber || ""}`
      }
      rowActions={rowActions}
      rowActionTitle={(r) => `Trip Ticket #${r.tripTicketNumber} Liquidation`}
      rowActionSubtitle={(r) => `${r.plateNo} — ${r.requestingOffice}`}
      emptyMessage="No trips currently awaiting post-trip liquidation audit."
      defaultSortColumn="officeAndRoute"
      defaultSortDirection="desc"
      pageSize={8}
      pageSizeOptions={[8, 16, 24]}
    />
  );
}
