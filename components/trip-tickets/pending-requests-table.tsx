"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarBlank,
  Clock,
  WarningCircle,
  CheckCircle,
  ShieldCheck,
  Eye,
  PaperPlaneRight,
  Globe,
} from "@phosphor-icons/react/dist/ssr";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TripRequestWithDetails } from "@/types/trip-ticket.types";
import { formatDate, formatTime } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";

interface PendingRequestsTableProps {
  requests: TripRequestWithDetails[];
  onDispatch?: (request: TripRequestWithDetails) => void;
  onReturnDeficiency: (request: TripRequestWithDetails) => void;
  onViewDetails: (request: TripRequestWithDetails) => void;
  isLoading?: boolean;
}

const emptySubscribe = () => () => {};

function getLocalTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function isRequestPastDue(r: TripRequestWithDetails, todayIso: string): boolean {
  if (!todayIso || r.isEmergency) return false;
  const endIso = (r.returnDate || r.departureDate || "").slice(0, 10);
  return Boolean(endIso && endIso < todayIso);
}

export function PendingRequestsTable({
  requests,
  onDispatch,
  onReturnDeficiency,
  onViewDetails,
  isLoading = false,
}: PendingRequestsTableProps) {
  const router = useRouter();
  const todayIso = useSyncExternalStore(emptySubscribe, getLocalTodayIso, () => "");
  const columns: DataGridColumn<TripRequestWithDetails>[] = useMemo(
    () => [
      {
        id: "requestRef",
        header: "Request #",
        sortValue: (r) => r.requestNumber,
        sortable: true,
        className: "w-[26%] sm:w-[16%] md:w-[14%]",
        cell: (r) => (
          <span className="font-mono font-bold text-xs text-foreground block truncate">
            {r.requestNumber}
          </span>
        ),
      },
      {
        id: "category",
        header: "Category",
        sortValue: (r) => r.requestType,
        sortable: true,
        className: "w-[24%] sm:w-[14%] md:w-[12%]",
        cell: (r) => {
          const typeBadgeMap: Record<string, { label: string; className: string }> = {
            pgso_pool: {
              label: "Pool",
              className: "border-primary/30 bg-primary/10 text-primary",
            },
            borrowed_unit: {
              label: "Borrowed",
              className: "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
            },
            own_vehicle: {
              label: "Own",
              className: "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
            },
            convoy: {
              label: "Convoy",
              className: "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-400",
            },
            emergency: {
              label: "Emergency",
              className: "border-destructive/30 bg-destructive/10 text-destructive font-semibold",
            },
          };

          const typeBadge = typeBadgeMap[r.requestType] || typeBadgeMap.pgso_pool;

          return (
            <div className="flex items-center gap-1 flex-wrap">
              <Badge
                variant="outline"
                className={`text-[10px] font-medium px-1.5 py-0 ${typeBadge.className}`}
              >
                {typeBadge.label}
              </Badge>
              {r.isWalkIn && (
                <Badge
                  variant="secondary"
                  className="text-[9px] font-semibold px-1 py-0 uppercase bg-muted text-muted-foreground"
                >
                  Walk-In
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        id: "officeAndDestination",
        header: "Office & Destination",
        sortValue: (r) => r.requestingOffice,
        sortable: true,
        className: "w-[50%] sm:w-[32%] md:w-[28%]",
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
              <span className="text-[11px] text-muted-foreground block truncate" title={r.requesterName}>
                {r.requesterName}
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
        id: "dateRequested",
        header: "Date Requested",
        sortValue: (r) =>
          new Date(r.createdAt || r.departureDate || 0).getTime() || 0,
        sortable: true,
        className: "hidden md:table-cell md:w-[22%]",
        headerClassName: "hidden md:table-cell",
        cell: (r) => {
          const isDifferentDate =
            Boolean(r.departureDate && r.createdAt) &&
            formatDate(r.departureDate) !== formatDate(r.createdAt);

          return (
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <CalendarBlank className="size-3.5 text-primary shrink-0" />
                <span>{formatDate(r.createdAt || r.departureDate)}</span>
              </div>
              <div
                className="flex items-center gap-1 text-[11px] text-muted-foreground truncate"
                title={
                  isDifferentDate
                    ? `Travel: ${formatDate(r.departureDate)}${r.departureTime ? ` at ${formatTime(r.departureTime)}` : ""}`
                    : r.departureTime
                    ? `Time: ${formatTime(r.departureTime)}${r.returnTime ? ` – ${formatTime(r.returnTime)}` : ""}`
                    : "No time set"
                }
              >
                <Clock className="size-3 text-muted-foreground/80 shrink-0" />
                <span className="truncate">
                  {isDifferentDate
                    ? `${formatDate(r.departureDate)}${r.departureTime ? ` • ${formatTime(r.departureTime)}` : ""}`
                    : r.departureTime
                    ? `${formatTime(r.departureTime)}${r.returnTime ? ` – ${formatTime(r.returnTime)}` : ""}`
                    : "No time set"}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: "complianceCheck",
        header: "Status",
        sortValue: (r) => r.status,
        sortable: true,
        className: "w-[25%] sm:w-[20%] md:w-[13%]",
        cell: (r) => {
          if (isRequestPastDue(r, todayIso)) {
            return (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold border-destructive/30 bg-destructive/10 text-destructive gap-1 px-1.5 py-0"
              >
                <WarningCircle className="size-3" />
                <span>Invalidated</span>
              </Badge>
            );
          }

          if (r.status === "deficiency_flagged") {
            return (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold border-destructive/30 bg-destructive/10 text-destructive gap-1 px-1.5 py-0"
              >
                <WarningCircle className="size-3" />
                <span>Deficient</span>
              </Badge>
            );
          }

          if (r.isEmergency) {
            return (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 gap-1 px-1.5 py-0"
              >
                <WarningCircle className="size-3" />
                <span>Emergency</span>
              </Badge>
            );
          }

          if (r.requestType === "borrowed_unit") {
            return (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 gap-1 px-1.5 py-0"
              >
                <ShieldCheck className="size-3" />
                <span>Approved</span>
              </Badge>
            );
          }

          return (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 gap-1 px-1.5 py-0"
            >
              <CheckCircle className="size-3" />
              <span>Verified</span>
            </Badge>
          );
        },
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        className: "hidden sm:table-cell sm:w-[20%] md:w-[12%]",
        headerClassName: "hidden sm:table-cell",
        cell: (r) => {
          if (isRequestPastDue(r, todayIso)) {
            return (
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs font-semibold border-destructive/30 text-destructive hover:bg-destructive/10 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/trip-tickets/dispatch/${encodeURIComponent(r.requestNumber)}`);
                }}
              >
                <span>View</span>
              </Button>
            );
          }

          if (r.status === "deficiency_flagged") {
            return (
              <Button
                size="sm"
                variant="destructive"
                className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onReturnDeficiency(r);
                }}
              >
                <span>Review</span>
              </Button>
            );
          }

          if (r.isEmergency) {
            return (
              <Button
                size="sm"
                className="h-7 px-2.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/trip-tickets/dispatch/${encodeURIComponent(r.requestNumber)}`);
                }}
              >
                <span>Authorize</span>
              </Button>
            );
          }

          return (
            <Button
              size="sm"
              className="h-7 px-2.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/trip-tickets/dispatch/${encodeURIComponent(r.requestNumber)}`);
              }}
            >
              <PaperPlaneRight className="size-3.5" />
              <span>Dispatch</span>
            </Button>
          );
        },
      },
    ],
    [router, onReturnDeficiency, todayIso]
  );

  const rowActions: DataGridRowAction<TripRequestWithDetails>[] = useMemo(
    () => [
      {
        id: "dispatch-request",
        label: "Dispatch & Number Trip Ticket",
        description: "Review travel order, assign pool vehicle and driver, allocate RIS fuel on dedicated page",
        icon: PaperPlaneRight,
        onClick: (r) => router.push(`/trip-tickets/dispatch/${encodeURIComponent(r.requestNumber)}`),
      },
      {
        id: "view-details",
        label: "View Request Details",
        description: "Inspect mission narrative, travel order scan, and passenger roster",
        icon: Eye,
        onClick: (r) => onViewDetails(r),
      },
      {
        id: "return-deficiency",
        label: "Return with Deficiency Notice",
        description: "Flag unreadable scans, missing signatures, or schedule conflicts back to requesting office",
        icon: WarningCircle,
        variant: "destructive",
        onClick: (r) => onReturnDeficiency(r),
      },
    ],
    [onDispatch, onViewDetails, onReturnDeficiency]
  );

  return (
    <div className="space-y-4">
      {/* Information Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-border bg-muted/20">
        <div className="flex items-center gap-2.5">
          <span className="p-1.5 rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0">
            <Globe className="size-4" />
          </span>
          <div>
            <p className="text-xs font-bold text-foreground">
              In-System Requests Pending Officer Approval
            </p>
            <p className="text-[11px] text-muted-foreground">
              Online travel requests generated by departmental offices (requesters) requiring Trip Ticket Officer review and approval prior to vehicle release.
            </p>
          </div>
        </div>
      </div>

      <DataGrid
        data={requests}
        columns={columns}
        isLoading={isLoading}
        getRowKey={(r) => r.id}
        searchPlaceholder="Search online requests by ref, office, destination, driver, or plate..."
        searchKey={(r) =>
          `${r.requestNumber} ${r.requestingOffice} ${r.purpose} ${r.destination} ${r.assignedPlateNo || ""} ${r.assignedDriverName || ""} ${r.borrowedPlateNo || ""}`
        }
        rowActions={rowActions}
        rowActionTitle={(r) => `Request #${r.requestNumber} Actions`}
        rowActionSubtitle={(r) => `${r.requestingOffice} — ${r.destination}`}
        emptyMessage="No online travel requests pending approval from departmental requesters."
        defaultSortColumn="dateRequested"
        defaultSortDirection="desc"
        pageSize={8}
        pageSizeOptions={[8, 16, 24]}
      />
    </div>
  );
}
