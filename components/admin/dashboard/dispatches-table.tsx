"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardHeader,
  CardTitle,
  CardAction,
  CardContent,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Eye,
  Car,
  User,
  Copy,
  ListChecks,
  MapPin,
  Calendar,
} from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { toast } from "@/lib/toast";
import type { DispatchRecord } from "@/types/dashboard.types";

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
  const router = useRouter();
  const [selectedDispatch, setSelectedDispatch] = useState<DispatchRecord | null>(null);

  const columns: DataGridColumn<DispatchRecord>[] = useMemo(
    () => [
      {
        id: "tripTicketNumber",
        header: "Trip Ticket",
        accessorKey: "tripTicketNumber",
        sortable: true,
        className: "w-[28%] sm:w-[20%]",
        cell: (record) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedDispatch(record);
            }}
            className="font-bold text-xs sm:text-sm text-primary hover:underline tracking-wide text-left cursor-pointer truncate block"
          >
            {record.tripTicketNumber}
          </button>
        ),
      },
      {
        id: "requestingOffice",
        header: "Route & Office",
        accessorKey: "destination",
        sortable: true,
        className: "w-[42%] sm:w-[32%]",
        cell: (record) => (
          <div className="space-y-0.5 min-w-0">
            <span className="font-bold text-xs text-foreground block truncate" title={record.destination}>
              {record.destination}
            </span>
            <span className="text-[11px] text-muted-foreground block truncate" title={record.requestingOffice}>
              {record.requestingOffice}
            </span>
          </div>
        ),
      },
      {
        id: "assignedUnit",
        header: "Vehicle & Driver",
        sortable: true,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[30%]",
        cell: (record) => {
          const match = record.assignedUnit.match(/^([^\s(]+)\s*\(([^)]+)\)$/);
          const plate = match ? match[1] : record.assignedUnit;
          const model = match ? match[2] : "";
          return (
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="font-bold text-xs text-foreground shrink-0">
                  {plate}
                </span>
                {model && (
                  <span className="text-[11px] text-muted-foreground font-normal truncate" title={model}>
                    ({model})
                  </span>
                )}
              </div>
              <span className="text-[11px] text-muted-foreground block truncate">
                {record.driverAndShift}
              </span>
            </div>
          );
        },
      },
      {
        id: "status",
        header: "Status",
        align: "right",
        headerClassName: "text-right w-[30%] sm:w-[18%]",
        className: "text-right w-[30%] sm:w-[18%]",
        cell: (record) => {
          const lowerStatus = record.status.toLowerCase();
          const pillCls = record.isWarning
            ? "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
            : lowerStatus.includes("transit") || lowerStatus.includes("active")
            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
            : "bg-blue-50 text-primary border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/25";
          const dotCls = record.isWarning
            ? "bg-amber-500"
            : lowerStatus.includes("transit") || lowerStatus.includes("active")
            ? "bg-emerald-500"
            : "bg-primary";
          return (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold text-[11px] border whitespace-nowrap ${pillCls}`}
            >
              <span className={`size-1.5 rounded-full shrink-0 ${dotCls}`} />
              <span>{record.status}</span>
            </span>
          );
        },
      },
    ],
    []
  );

  const rowActions: DataGridRowAction<DispatchRecord>[] = useMemo(
    () => [
      {
        id: "open-trip-ticket",
        label: "Open Trip Ticket Details",
        description:
          "View full trip ticket details, dispatch assignment, printable forms, or liquidation audit.",
        icon: ListChecks,
        onClick: (record) => {
          router.push(`/trip-tickets/${encodeURIComponent(record.tripTicketNumber)}`);
        },
      },
      {
        id: "inspect-summary",
        label: "Inspect Dispatch Summary",
        description:
          "Review mission route, requesting office, assigned unit, driver shift, and dispatch status.",
        icon: Eye,
        onClick: (record) => setSelectedDispatch(record),
      },
      {
        id: "open-vehicle",
        label: "Open Vehicle Profile & Compliance",
        description:
          "Check LTO OR/MVUC validity, GSIS policy status, and maintenance readiness for this plate.",
        icon: Car,
        onClick: (record) => {
          const plate = record.assignedUnit.split(" (")[0]?.trim() || record.assignedUnit;
          router.push(`/vehicles?search=${encodeURIComponent(plate)}`);
        },
      },
      {
        id: "open-driver",
        label: "Locate Driver in Roster",
        description:
          "Inspect assigned driver readiness, LTO restriction codes, and mission calendar.",
        icon: User,
        onClick: (record) => {
          const driverName = record.driverAndShift.split(" (")[0]?.trim() || record.driverAndShift;
          router.push(`/drivers?search=${encodeURIComponent(driverName)}`);
        },
      },
      {
        id: "view-queue",
        label: "Open Audit Trail & Fuel Reports",
        description:
          "Inspect corresponding trip ticket ledger, COA compliance reports, and historical logs.",
        icon: ListChecks,
        onClick: () => {
          if (onViewQueue) {
            onViewQueue();
          } else {
            router.push("/audit-reports");
          }
        },
      },
      {
        id: "copy-ref",
        label: "Copy Trip Ticket & Plate Ref",
        description: "Copy mission identifiers to clipboard for dispatch verification or audit notes.",
        icon: Copy,
        onClick: async (record) => {
          const plate = record.assignedUnit.split(" (")[0]?.trim() || record.assignedUnit;
          const refText = `${record.tripTicketNumber} • ${plate}`;
          try {
            await navigator.clipboard.writeText(refText);
            toast.success("Copied Reference", {
              description: `${refText} copied to clipboard.`,
            });
          } catch {
            toast.info("Dispatch Reference", { description: refText });
          }
        },
      },
    ],
    [onViewQueue, router]
  );

  return (
    <>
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
              onClick={() => (onViewQueue ? onViewQueue() : router.push("/audit-reports"))}
              className="text-xs font-semibold h-10 sm:h-8 px-3 rounded-lg cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary"
            >
              View Audit Reports →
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
            rowActionTitle={(record) => `Trip Ticket ${record.tripTicketNumber}`}
            rowActionSubtitle={(record) =>
              `${record.requestingOffice} • Unit: ${record.assignedUnit} • Status: ${record.status}`
            }
            emptyMessage="No active fleet dispatches or missions"
            emptySubMessage="Live vehicle dispatches, in-transit convoys, and official trips will appear here once approved and dispatched from the queue."
          />
        </CardContent>
      </Card>

      {/* Dispatch Summary Modal */}
      <Dialog
        open={Boolean(selectedDispatch)}
        onOpenChange={(open) => {
          if (!open) setSelectedDispatch(null);
        }}
      >
        <DialogContent className="max-w-md p-0 overflow-hidden border border-border">
          <DialogHeader className="p-5 border-b border-border bg-muted/20">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold text-primary">
                {selectedDispatch?.tripTicketNumber}
              </span>
              <Badge
                variant="outline"
                className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 border-emerald-500/25"
              >
                {selectedDispatch?.status}
              </Badge>
            </div>
            <DialogTitle className="text-base font-bold text-foreground mt-1 break-words">
              {selectedDispatch?.destination}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground break-words">
              {selectedDispatch?.requestingOffice}
            </DialogDescription>
          </DialogHeader>

          {selectedDispatch && (
            <div className="p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-muted/30 border border-border space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
                    <Car className="size-3.5 text-primary" />
                    <span>Assigned Unit</span>
                  </span>
                  <span className="font-mono font-semibold text-foreground text-right">
                    {selectedDispatch.assignedUnit}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
                    <User className="size-3.5 text-primary" />
                    <span>Driver &amp; Shift</span>
                  </span>
                  <span className="font-semibold text-foreground text-right">
                    {selectedDispatch.driverAndShift}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
                    <MapPin className="size-3.5 text-primary" />
                    <span>Destination</span>
                  </span>
                  <span className="font-medium text-foreground text-right">
                    {selectedDispatch.destination}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
                    <Calendar className="size-3.5 text-primary" />
                    <span>Logged Timestamp</span>
                  </span>
                  <span className="font-mono font-medium text-foreground text-right">
                    {selectedDispatch.createdAt
                      ? new Date(selectedDispatch.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })
                      : "Active Mission"}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const plate =
                      selectedDispatch.assignedUnit.split(" (")[0]?.trim() ||
                      selectedDispatch.assignedUnit;
                    setSelectedDispatch(null);
                    router.push(`/vehicles?search=${encodeURIComponent(plate)}`);
                  }}
                  className="h-9 px-3.5 text-xs font-semibold cursor-pointer"
                >
                  Open Vehicle Dossier
                </Button>
                <Button
                  type="button"
                  onClick={() => setSelectedDispatch(null)}
                  className="h-9 px-4 text-xs font-semibold cursor-pointer"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
