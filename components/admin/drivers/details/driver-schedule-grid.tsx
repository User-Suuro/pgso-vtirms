"use client";

import { useState } from "react";
import { DataGrid, type DataGridColumn, type DataGridRowAction } from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Clock, Calendar, Warning, Eye, MapPin, ShieldCheck, CheckCircle, Car, User } from "@phosphor-icons/react/dist/ssr";
import type { DispatchScheduleItem, DriverItem } from "@/types/driver.types";
import { formatDate } from "@/lib/format-date";

interface DriverScheduleGridProps {
  schedule: DispatchScheduleItem[];
  driver: DriverItem;
  isLoading?: boolean;
}

export function DriverScheduleGrid({
  schedule,
  driver,
  isLoading = false,
}: DriverScheduleGridProps) {
  const [selectedShift, setSelectedShift] = useState<DispatchScheduleItem | null>(null);

  const columns: DataGridColumn<DispatchScheduleItem>[] = [
    {
      id: "dayLabel",
      header: "Date & Shift Day",
      sortable: true,
      className: "w-[34%] sm:w-[24%]",
      cell: (row) => (
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-foreground text-xs sm:text-sm">
              {row.dayLabel}
            </span>
            {row.isToday && (
              <Badge className="bg-primary text-primary-foreground text-[10px] px-1.5 py-0 font-bold">
                Today
              </Badge>
            )}
          </div>
          <p className="text-[11px] font-mono text-muted-foreground flex items-center gap-1 truncate">
            <Clock className="size-3 text-primary/70 shrink-0" />
            <span>
              {row.startTime} – {row.endTime}
            </span>
          </p>
        </div>
      ),
    },
    {
      id: "destination",
      header: "Assignment & Notes",
      sortable: true,
      className: "w-[42%] sm:w-[38%]",
      cell: (row) => (
        <div className="space-y-0.5 min-w-0">
          <p className="font-semibold text-foreground text-xs sm:text-sm truncate">
            {row.destination}
          </p>
          <p className="text-[11px] font-mono text-muted-foreground truncate">
            Ref: <span className="text-foreground font-semibold">{row.tripRef}</span> • Unit: {row.vehicleModel}
          </p>
          {row.notes && (
            <p className="text-[10px] text-muted-foreground/80 truncate">
              {row.notes}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "status",
      header: "Duty Status",
      sortable: true,
      headerClassName: "hidden sm:table-cell",
      className: "hidden sm:table-cell w-[22%]",
      cell: (row) => {
        if (row.status === "on_leave") {
          return (
            <Badge
              variant="outline"
              className="text-[10px] sm:text-[11px] font-semibold text-amber-700 dark:text-amber-300 border-amber-500/30 bg-amber-500/10 gap-1 px-2 py-0.5"
            >
              <Warning className="size-3 text-amber-600" />
              <span>On Leave</span>
            </Badge>
          );
        }

        if (row.status === "in_transit" || row.status === "scheduled") {
          return (
            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] sm:text-[11px] font-semibold gap-1 px-2 py-0.5">
              <span className="size-1.5 rounded-full bg-white animate-pulse" />
              <span>On Duty</span>
            </Badge>
          );
        }

        if (row.status === "completed") {
          return (
            <Badge variant="secondary" className="text-[10px] sm:text-[11px] font-medium px-2 py-0.5 text-muted-foreground">
              <CheckCircle className="size-3 mr-1 text-muted-foreground" />
              Completed
            </Badge>
          );
        }

        if (row.status === "off_duty") {
          return (
            <Badge variant="outline" className="text-[10px] sm:text-[11px] text-muted-foreground px-2 py-0.5">
              Rest Day
            </Badge>
          );
        }

        return (
          <Badge
            variant="outline"
            className="text-[10px] sm:text-[11px] font-medium text-blue-700 dark:text-blue-300 border-blue-500/20 bg-blue-500/5 px-2 py-0.5"
          >
            <Clock className="size-3 mr-1 text-blue-600" />
            Standby
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: "Details",
      align: "right",
      headerClassName: "text-right w-[24%] sm:w-[16%]",
      className: "text-right w-[24%] sm:w-[16%]",
      cell: (row) => (
        <div className="flex items-center justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedShift(row);
            }}
            className="h-7 px-2.5 text-xs font-semibold gap-1 cursor-pointer hover:bg-primary/10 hover:text-primary"
          >
            <Eye className="size-3.5" />
            <span>Details</span>
          </Button>
        </div>
      ),
    },
  ];

  const rowActions: DataGridRowAction<DispatchScheduleItem>[] = [
    {
      id: "view-shift-details",
      label: "View Shift Details",
      description: "Inspect official dispatch shift parameters, duty window, and station notes.",
      icon: Eye,
      onClick: (item) => setSelectedShift(item),
    },
  ];

  return (
    <>
      <DataGrid<DispatchScheduleItem>
        data={schedule}
        columns={columns}
        isLoading={isLoading}
        searchKey={(row) =>
          `${row.dayLabel} ${row.destination} ${row.tripRef} ${row.status} ${row.notes || ""}`
        }
        searchPlaceholder="Search schedule by date, shift, status..."
        pageSize={5}
        pageSizeOptions={[5, 10, 20]}
        preferenceKey="driver_profile_schedule"
        rowActions={rowActions}
        rowActionTitle={(row) => `${row.dayLabel} — ${row.destination}`}
        rowActionSubtitle={() => "Official PGSO driver dispatch schedule record"}
        emptyMessage="No dispatch assignments recorded"
        emptySubMessage="Driver is currently in the PGSO central standby pool. Trip Ticket Officers will assign trip tickets as official travel requests are approved."
      />

      {/* Shift Details Inspection Modal (Read-Only) */}
      <Dialog
        open={!!selectedShift}
        onOpenChange={(open) => !open && setSelectedShift(null)}
      >
        <DialogContent className="max-w-md p-0 overflow-hidden border border-border">
          <DialogHeader className="p-5 border-b border-border bg-muted/20">
            <div className="flex items-center gap-2 text-xs font-bold text-primary font-mono">
              <Calendar className="size-4" />
              <span>{selectedShift?.dayLabel}</span>
            </div>
            <DialogTitle className="text-base font-bold text-foreground mt-1">
              {selectedShift?.destination}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Official PGSO driver dispatch assignment record.
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-muted/30 border border-border space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Clock className="size-3.5 text-primary" />
                  <span>Shift Window:</span>
                </span>
                <span className="font-mono font-bold text-foreground">
                  {selectedShift?.startTime} – {selectedShift?.endTime}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <User className="size-3.5 text-primary" />
                  <span>Assigned Personnel:</span>
                </span>
                <span className="font-bold text-foreground">
                  {driver.fullName} ({driver.employeeId})
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Car className="size-3.5 text-primary" />
                  <span>Designated Pool:</span>
                </span>
                <span className="font-medium text-foreground">
                  {selectedShift?.vehicleModel} ({selectedShift?.vehiclePlate})
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-primary" />
                  <span>Dispatch Station:</span>
                </span>
                <span className="font-medium text-foreground">
                  Provincial Motorpool Daet
                </span>
              </div>
            </div>

            {selectedShift?.notes && (
              <div className="p-3 rounded-xl bg-muted/20 border border-border">
                <p className="text-[11px] font-bold text-foreground mb-1">Station Notes:</p>
                <p className="text-xs text-muted-foreground">{selectedShift.notes}</p>
              </div>
            )}

            {/* Read-Only Notice regarding Trip Ticket Officer authority */}
            <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/15 flex items-start gap-2.5">
              <ShieldCheck className="size-4 text-primary shrink-0 mt-0.5" />
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Trip ticket creation and fleet unit dispatch assignments are handled exclusively by the{" "}
                <strong className="text-foreground">Trip Ticket Officer (TTP)</strong>. Administrators and Insurance Officers have view-only access.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
