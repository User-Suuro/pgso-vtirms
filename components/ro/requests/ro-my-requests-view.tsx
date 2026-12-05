"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarBlank,
  CheckCircle,
  ClipboardText,
  Clock,
  Copy,
  Eye,
  FileText,
  NavigationArrow,
  PencilSimple,
  Plus,
  Printer,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RoRequestCategoryBadges,
  RoRequestStatusPill,
} from "@/components/ro/shared/ro-request-badges";
import { RoCancelRequestModal } from "@/components/ro/requests/ro-cancel-request-modal";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { formatTime } from "@/lib/format-date";
import {
  clusterByTravelOrder,
  getGroupableTravelOrderKey,
  type WithConvoyGroupMeta,
} from "@/lib/convoy-grouping";
import { useViewedQueueIds } from "@/lib/user-preferences";
import type {
  RoMyRequestsPageData,
  RoRequestFilterBucket,
  RoRequestRecord,
} from "@/types/ro.types";

interface RoMyRequestsViewProps {
  data: RoMyRequestsPageData;
}

type StatusTabKey = "all" | RoRequestFilterBucket;
type RoSortOption = "newest" | "oldest" | "travel_soonest" | "destination_az";

const RO_SORT_ITEMS: { value: RoSortOption; label: string }[] = [
  { value: "newest", label: "Sort: Newest First" },
  { value: "oldest", label: "Sort: Oldest First" },
  { value: "travel_soonest", label: "Sort: Travel Date" },
  { value: "destination_az", label: "Sort: Destination (A–Z)" },
];

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

export function RoMyRequestsView({ data }: RoMyRequestsViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<StatusTabKey>("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [sortOption, setSortOption] = useState<RoSortOption>("newest");
  const [cancelTarget, setCancelTarget] = useState<RoRequestRecord | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [viewedIds, markViewed] = useViewedQueueIds("ro_requests");
  const viewedSet = useMemo(() => new Set(viewedIds), [viewedIds]);

  const getRowSeenKey = (item: RoRequestRecord) =>
    `ro-${item.requestId}-${item.filterBucket}`;

  const isRowUnread = useCallback(
    (item: RoRequestRecord) => {
      const needsAttention =
        item.filterBucket === "for_revision" ||
        item.filterBucket === "for_liquidation" ||
        (item.filterBucket === "approved" && item.canPrint);
      return needsAttention && !viewedSet.has(`ro-${item.requestId}-${item.filterBucket}`);
    },
    [viewedSet]
  );

  const unseenAttentionKeys = useMemo(
    () =>
      data.requests
        .filter((item) => isRowUnread(item))
        .map((item) => `ro-${item.requestId}-${item.filterBucket}`),
    [data.requests, isRowUnread]
  );

  const monthOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const r of data.requests) {
      const m = r.departureDateIso.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(m)) unique.add(m);
    }
    return Array.from(unique)
      .sort((a, b) => b.localeCompare(a))
      .map((val) => ({ value: val, label: formatMonthLabel(val) }));
  }, [data.requests]);

  const kpis: KpiItem[] = useMemo(
    () => [
      {
        label: "Total Office Requests",
        value: String(data.kpis.totalCount),
        description: `All recorded ${data.officeShort} travel requests`,
        icon: FileText,
        active: activeTab === "all",
        onClick: () => setActiveTab("all"),
      },
      {
        label: "Pending Clearance",
        value: String(data.kpis.pendingCount),
        description: "Office Head, Governor / PA, or PGSO queue",
        icon: Clock,
        active: activeTab === "pending",
        onClick: () => setActiveTab("pending"),
      },
      {
        label: "Approved / In Transit",
        value: String(data.kpis.approvedTransitCount),
        description: "Scheduled & active missions on the road",
        icon: NavigationArrow,
        active: activeTab === "approved",
        onClick: () => setActiveTab("approved"),
      },
      {
        label: "For Liquidation",
        value: String(data.kpis.forLiquidationCount),
        description: `${data.kpis.forRevisionCount} flagged for revision`,
        icon: CheckCircle,
        isAlert: data.kpis.forLiquidationCount > 0 || data.kpis.forRevisionCount > 0,
        active: activeTab === "for_liquidation",
        onClick: () => setActiveTab("for_liquidation"),
      },
    ],
    [data, activeTab]
  );

  const tabs: { key: StatusTabKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: data.kpis.totalCount },
    { key: "pending", label: "Pending", count: data.kpis.pendingCount },
    { key: "approved", label: "Approved / In Transit", count: data.kpis.approvedTransitCount },
    { key: "for_liquidation", label: "For Liquidation", count: data.kpis.forLiquidationCount },
    { key: "for_revision", label: "For Revision", count: data.kpis.forRevisionCount },
    { key: "liquidated", label: "Liquidated", count: data.kpis.liquidatedCount },
    { key: "cancelled", label: "Cancelled", count: data.kpis.cancelledCount },
  ];

  const filteredRequests = useMemo(() => {
    const filtered = data.requests.filter((item) => {
      if (activeTab !== "all" && item.filterBucket !== activeTab) {
        return false;
      }
      if (monthFilter !== "all" && !item.departureDateIso.startsWith(monthFilter)) {
        return false;
      }
      return true;
    });
    const sorted = [...filtered].sort((a, b) => {
      if (sortOption === "oldest") return a.requestId - b.requestId;
      if (sortOption === "travel_soonest") {
        return (a.departureDateIso || "9999-12-31").localeCompare(
          b.departureDateIso || "9999-12-31"
        );
      }
      if (sortOption === "destination_az") {
        return a.destination.localeCompare(b.destination, undefined, {
          sensitivity: "base",
        });
      }
      return b.requestId - a.requestId;
    });
    return clusterByTravelOrder(sorted, (r) => r.travelOrderGroupId || r.travelOrderNo);
  }, [data.requests, activeTab, monthFilter, sortOption]);

  const columns: DataGridColumn<WithConvoyGroupMeta<RoRequestRecord>>[] = [
    {
      id: "identifier",
      header: "Request #",
      accessorKey: "identifier",
      sortable: true,
      cellOverflowVisible: true,
      className: "relative w-[32%] sm:w-[21%]",
      cell: (item, _index, visibleRows) => {
        const myTo = getGroupableTravelOrderKey(item.travelOrderGroupId || item.travelOrderNo);
        const idx = visibleRows ? visibleRows.indexOf(item) : -1;
        const prevTo =
          idx > 0 && visibleRows
            ? getGroupableTravelOrderKey(
                visibleRows[idx - 1].travelOrderGroupId || visibleRows[idx - 1].travelOrderNo
              )
            : "";
        const nextTo =
          idx >= 0 && visibleRows && idx < visibleRows.length - 1
            ? getGroupableTravelOrderKey(
                visibleRows[idx + 1].travelOrderGroupId || visibleRows[idx + 1].travelOrderNo
              )
            : "";
        const hasAbove = Boolean(myTo && prevTo === myTo);
        const hasBelow = Boolean(myTo && nextTo === myTo);
        const isConnected = hasAbove || hasBelow;

        return (
          <>
            {isConnected && (
              <span
                className={`absolute left-2 sm:left-3 w-0.5 bg-primary z-10 pointer-events-none ${
                  hasAbove && hasBelow
                    ? "-top-px -bottom-px"
                    : hasBelow
                      ? "top-4 -bottom-px"
                      : "-top-px bottom-4"
                }`}
                aria-hidden="true"
              />
            )}
            <div className={isConnected ? "pl-3 min-w-0 space-y-1" : "min-w-0 space-y-1"}>
              <div className="flex items-center gap-1.5 min-w-0">
                {isRowUnread(item) && (
                  <span
                    className="size-2 rounded-full bg-primary shrink-0 animate-pulse"
                    title="Updated / Action Needed"
                    aria-label="Updated request"
                  />
                )}
                <Link
                  href={`/ro/requests/${encodeURIComponent(item.identifier)}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    markViewed([getRowSeenKey(item)]);
                  }}
                  className="font-mono font-semibold text-xs sm:text-sm text-primary hover:underline block truncate"
                >
                  {item.identifier}
                </Link>
              </div>
              <div className="text-[11px] text-muted-foreground font-mono truncate">
                TO: {item.travelOrderNo}
              </div>
              <div className="pt-0.5 flex items-center gap-1.5 flex-wrap">
                {item.convoyBadge ? (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-primary border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20 whitespace-nowrap shrink-0">
                    {item.convoyBadge}
                  </span>
                ) : null}
                <RoRequestCategoryBadges
                  requestType={item.convoyBadge && item.requestType === "convoy" ? "own_vehicle" : item.requestType}
                  approvalMode={item.approvalMode}
                />
              </div>
            </div>
          </>
        );
      },
    },
    {
      id: "departureDateLabel",
      header: "Travel Date",
      accessorKey: "departureDateIso",
      sortable: true,
      className: "hidden md:table-cell md:w-[14%]",
      headerClassName: "hidden md:table-cell",
      cell: (item) => (
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs font-medium text-foreground whitespace-nowrap">
            {item.departureDateLabel}
          </div>
          <div className="text-[11px] text-muted-foreground truncate">
            {formatTime(item.departureTimeRaw)} &ndash; {formatTime(item.returnTimeRaw)}
          </div>
        </div>
      ),
    },
    {
      id: "destination",
      header: "Destination & Purpose",
      accessorKey: "destination",
      sortable: true,
      className: "w-[34%] sm:w-[27%]",
      cell: (item) => (
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs font-medium text-foreground truncate" title={item.destination}>
            {item.destination}
          </div>
          <div className="text-[11px] text-muted-foreground truncate" title={item.purpose}>
            {item.purpose}
          </div>
        </div>
      ),
    },
    {
      id: "plateNo",
      header: "Vehicle & Driver",
      accessorKey: "plateNo",
      sortable: true,
      className: "hidden lg:table-cell lg:w-[18%]",
      headerClassName: "hidden lg:table-cell",
      cell: (item) => (
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-mono font-semibold text-xs text-foreground truncate" title={item.vehicleLabel}>
              {item.plateNo}
            </span>
            {item.fuelLiters > 0 && (
              <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                &bull; {item.fuelLiters} L
              </span>
            )}
          </div>
          <div className="text-[11px] text-muted-foreground truncate" title={item.driverLabel}>
            {item.driverLabel}
          </div>
        </div>
      ),
    },
    {
      id: "statusLabel",
      header: "Status",
      accessorKey: "statusLabel",
      sortable: true,
      align: "right",
      className: "w-[34%] sm:w-[20%] text-right",
      cell: (item) => (
        <RoRequestStatusPill
          label={item.statusLabel}
          tone={item.statusTone}
          subtext={item.statusSubtext}
          alignRight
        />
      ),
    },
  ];

  const getRowActions = (item: RoRequestRecord): DataGridRowAction<RoRequestRecord>[] => {
    const actions: DataGridRowAction<RoRequestRecord>[] = [
      {
        id: "view",
        label: "View Request Details",
        description: "Inspect travel order, itinerary, vehicle, driver, and approval timeline",
        icon: Eye,
        onClick: (row) => {
          markViewed([getRowSeenKey(row)]);
          startRouteProgress();
          router.push(`/ro/requests/${encodeURIComponent(row.identifier)}`);
        },
      },
    ];

    if (item.canEdit) {
      actions.push({
        id: "edit-resubmit",
        label: item.needsRevision ? "Edit & Resubmit Request" : "Edit Request Details",
        description: item.needsRevision
          ? "Jump directly to the flagged section on the request form to fix and resubmit"
          : "Open the request form to update itinerary, vehicle, or fuel details",
        icon: PencilSimple,
        onClick: (row) => {
          router.push(`/ro/requests/new?edit=${encodeURIComponent(row.requestNumber)}`);
        },
      });
    }

    if (item.needsLiquidation && item.tripTicketNumber) {
      actions.push({
        id: "liquidate",
        label: "Submit Post-Trip Liquidation",
        description: "Encode ending odometer, fuel consumed, and driver rating",
        icon: ClipboardText,
        onClick: (row) => {
          if (row.tripTicketNumber) {
            router.push(`/ro/liquidate/${encodeURIComponent(row.tripTicketNumber)}`);
          }
        },
      });
    }

    if (item.canPrint) {
      actions.push({
        id: "print",
        label: "Print Ticket & RIS Voucher",
        description: "Open printable Driver's Trip Ticket and Fuel RIS slip",
        icon: Printer,
        onClick: (row) => {
          router.push(`/ro/print/${encodeURIComponent(row.tripTicketNumber || row.identifier)}`);
        },
      });
    } else if (item.filterBucket !== "cancelled") {
      actions.push({
        id: "preview-print",
        label: "Preview Printables (Locked)",
        description: "Inspect Trip Ticket & RIS layout while awaiting approval or release",
        icon: Printer,
        onClick: (row) => {
          router.push(`/ro/print/${encodeURIComponent(row.identifier)}`);
        },
      });
    }

    if (item.travelOrderNo && !item.isEmergency) {
      actions.push({
        id: "same-to",
        label: "Request with Same TO",
        description: `Add another vehicle linked under ${item.travelOrderNo}`,
        icon: Copy,
        onClick: (row) => {
          router.push(`/ro/requests/new?to=${encodeURIComponent(row.travelOrderNo)}`);
        },
      });
    }

    if (item.canCancel) {
      actions.push({
        id: "cancel",
        label: "Cancel Request",
        description: item.hasFuelIssued
          ? "Cancel with signed Office Head cancellation memo"
          : "Withdraw this trip request from active queue",
        icon: XCircle,
        variant: "destructive",
        onClick: (row) => {
          setCancelTarget(row);
          setCancelOpen(true);
        },
      });
    }

    return actions;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-1 min-w-0 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            My Requests
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Track, manage, and print trip ticket and fuel requests submitted by{" "}
            {data.officeName}.
          </p>
        </div>

        <Link
          href="/ro/requests/new"
          prefetch={false}
          className="h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors shrink-0 self-start sm:self-center"
        >
          <Plus className="size-4" />
          <span>New Request</span>
        </Link>
      </div>

      {/* 4 KPI Cards */}
      <KpiGrid items={kpis} />

      {/* Main Filterable Queue Card */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                {data.officeShort} Request History &amp; Tracking
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Click any row to view full details, print issued slips, or submit liquidation.
              </p>
            </div>
          </div>

          {/* 7 Status Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                    active
                      ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                      : "bg-card text-muted-foreground border-border hover:bg-muted/60 hover:text-foreground"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <DataGrid
          data={filteredRequests}
          columns={columns}
          getRowKey={(item) => item.id}
          getRowClassName={(item) =>
            isRowUnread(item)
              ? "bg-blue-50/85 dark:bg-primary/15 hover:bg-blue-100/70 dark:hover:bg-primary/20 shadow-[inset_3px_0_0_0_hsl(var(--primary))]"
              : ""
          }
          onRowClick={(item) => {
            if (isRowUnread(item)) markViewed([getRowSeenKey(item)]);
          }}
          searchPlaceholder="Search ticket, request no., TO, destination, or plate..."
          searchKey={(item) =>
            `${item.identifier} ${item.requestNumber} ${item.travelOrderNo} ${item.destination} ${item.vehicleLabel} ${item.driverLabel} ${item.requesterName}`
          }
          pageSize={10}
          showPageSizeSelector={false}
          borderless
          rowActions={getRowActions}
          rowActionTitle={(item) => `Actions for ${item.identifier}`}
          rowActionSubtitle={(item) => `${item.destination} • ${item.statusLabel}`}
          emptyMessage="No trip requests match this filter"
          emptySubMessage="Try switching status tabs above or click New Request to start a trip requisition."
          toolbarActions={
            <div className="flex items-center gap-2 flex-wrap">
              <Select
                value={sortOption}
                items={RO_SORT_ITEMS}
                onValueChange={(v) => {
                  if (v) setSortOption(v as RoSortOption);
                }}
              >
                <SelectTrigger className="h-9 w-44 text-xs bg-card">
                  <SelectValue placeholder="Sort: Newest First" />
                </SelectTrigger>
                <SelectContent>
                  {RO_SORT_ITEMS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={monthFilter} onValueChange={(v) => setMonthFilter(v || "all")}>
                <SelectTrigger className="h-9 w-40 text-xs bg-card gap-1.5">
                  <CalendarBlank className="size-3.5 text-primary shrink-0" />
                  <span data-slot="select-value" className="flex flex-1 text-left truncate">
                    {monthFilter === "all"
                      ? "All Months"
                      : monthOptions.find((m) => m.value === monthFilter)?.label || monthFilter}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Months</SelectItem>
                  {monthOptions.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {unseenAttentionKeys.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => markViewed(unseenAttentionKeys)}
                  className="h-9 px-2.5 text-xs font-semibold border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 cursor-pointer gap-1.5"
                >
                  <span className="size-2 rounded-full bg-primary" />
                  <span>{unseenAttentionKeys.length} New</span>
                  <span className="text-muted-foreground font-normal">&bull; Mark seen</span>
                </Button>
              )}
            </div>
          }
        />
      </div>

      <RoCancelRequestModal
        request={cancelTarget}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
      />
    </div>
  );
}
