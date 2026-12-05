"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  Copy,
  Eye,
  FileText,
  PencilSimple,
  Plus,
  Printer,
  UserCheck,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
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
import {
  RoHeadApproveModal,
  RoHeadReturnModal,
  type RoHeadActionTarget,
} from "@/components/ro/head/ro-head-decision-modals";
import { RoCancelRequestModal } from "@/components/ro/requests/ro-cancel-request-modal";
import {
  clusterByTravelOrder,
  getGroupableTravelOrderKey,
  type WithConvoyGroupMeta,
} from "@/lib/convoy-grouping";
import { useViewedQueueIds } from "@/lib/user-preferences";
import type {
  RoApprovalQueueItem,
  RoApprovalsPageData,
} from "@/types/ro.types";

interface RoHeadApprovalsViewProps {
  data: RoApprovalsPageData;
}

type ApprovalBucketTab = "pending" | "endorsed" | "returned";
type ChannelFilter = "all" | "digital" | "urgent";
type HeadSortOption = "newest" | "oldest" | "travel_soonest" | "destination_az";

const HEAD_SORT_ITEMS: { value: HeadSortOption; label: string }[] = [
  { value: "newest", label: "Sort: Newest First" },
  { value: "oldest", label: "Sort: Oldest First" },
  { value: "travel_soonest", label: "Sort: Travel Date" },
  { value: "destination_az", label: "Sort: Destination (A–Z)" },
];

export function RoHeadApprovalsView({ data }: RoHeadApprovalsViewProps) {
  const router = useRouter();
  const [activeBucket, setActiveBucket] = useState<ApprovalBucketTab>("pending");
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>("all");
  const [sortOption, setSortOption] = useState<HeadSortOption>("newest");
  const [approveTarget, setApproveTarget] = useState<RoHeadActionTarget | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState<RoHeadActionTarget | null>(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<RoApprovalQueueItem | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [viewedIds, markViewed] = useViewedQueueIds("ro_head");
  const viewedSet = useMemo(() => new Set(viewedIds), [viewedIds]);

  const isRowUnread = useCallback(
    (item: RoApprovalQueueItem) =>
      item.headBucket === "pending" && !viewedSet.has(`ro-head-${item.requestId}`),
    [viewedSet]
  );

  const unseenPendingKeys = useMemo(
    () =>
      data.items
        .filter((item) => isRowUnread(item))
        .map((item) => `ro-head-${item.requestId}`),
    [data.items, isRowUnread]
  );

  const filteredItems = useMemo(() => {
    const filtered = data.items.filter((item) => {
      if (item.headBucket !== activeBucket) return false;
      if (channelFilter === "digital" && item.approvalMode !== "digital") return false;
      if (channelFilter === "urgent" && !item.isEmergency) return false;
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
  }, [data.items, activeBucket, channelFilter, sortOption]);

  const columns: DataGridColumn<WithConvoyGroupMeta<RoApprovalQueueItem>>[] = [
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
                    title="New / Untouched Request"
                    aria-label="New unread request"
                  />
                )}
                <Link
                  href={`/ro/requests/${encodeURIComponent(item.identifier)}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    markViewed([`ro-head-${item.requestId}`]);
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
      className: "hidden md:table-cell md:w-[12%]",
      headerClassName: "hidden md:table-cell",
      cell: (item) => (
        <div className="text-xs font-medium text-foreground whitespace-nowrap">
          {item.departureDateLabel}
        </div>
      ),
    },
    {
      id: "destination",
      header: "Destination & Purpose",
      accessorKey: "destination",
      sortable: true,
      className: "w-[34%] sm:w-[30%]",
      cell: (item) => (
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs font-medium text-foreground truncate" title={item.destination}>
            {item.destination}
          </div>
          <div className="text-[11px] text-muted-foreground truncate">
            {item.requesterName} &bull; {item.purpose}
          </div>
        </div>
      ),
    },
    {
      id: "plateNo",
      header: "Vehicle & Driver",
      accessorKey: "plateNo",
      sortable: true,
      className: "hidden lg:table-cell lg:w-[17%]",
      headerClassName: "hidden lg:table-cell",
      cell: (item) => (
        <div className="min-w-0 space-y-0.5">
          <div className="font-mono font-semibold text-xs text-foreground truncate" title={item.vehicleLabel}>
            {item.plateNo}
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
          subtext={item.endorsedAtLabel ? `Endorsed ${item.endorsedAtLabel}` : item.statusSubtext}
          alignRight
        />
      ),
    },
  ];

  const getRowActions = (
    item: RoApprovalQueueItem
  ): DataGridRowAction<RoApprovalQueueItem>[] => {
    const actions: DataGridRowAction<RoApprovalQueueItem>[] = [
      {
        id: "review",
        label: "View Request Details",
        description: "Verify Travel Order, passengers, route, and fuel requisition",
        icon: Eye,
        onClick: (row) => {
          markViewed([`ro-head-${row.requestId}`]);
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
          : "Update trip details before PGSO issues the Trip Ticket",
        icon: PencilSimple,
        onClick: (row) => {
          router.push(`/ro/requests/new?edit=${encodeURIComponent(row.requestNumber)}`);
        },
      });
    }

    if (item.headBucket === "pending" && data.isOfficeHead) {
      actions.push(
        {
          id: "approve",
          label: "Approve & Endorse to PGSO",
          description: "Affix Office Head stamp on Trip Ticket & RIS",
          icon: CheckCircle,
          onClick: (row) => {
            setApproveTarget(row);
            setApproveOpen(true);
          },
        },
        {
          id: "return",
          label: "Return to Staff",
          description: `Return to ${item.requesterName} with required correction note`,
          icon: XCircle,
          variant: "destructive",
          onClick: (row) => {
            setReturnTarget(row);
            setReturnOpen(true);
          },
        }
      );
    }

    if (item.needsLiquidation && item.tripTicketNumber) {
      actions.push({
        id: "liquidation",
        label: "Submit Post-Trip Liquidation",
        description: "Encode mileage, fuel consumed, and post-trip driver rating",
        icon: FileText,
        onClick: (row) => {
          if (row.tripTicketNumber) {
            router.push(`/ro/liquidate/${encodeURIComponent(row.tripTicketNumber)}`);
          }
        },
      });
    }

    if (item.canPrint && item.tripTicketNumber) {
      actions.push({
        id: "print",
        label: "Print Ticket & RIS Voucher",
        description: "Generate approved Trip Ticket & RIS printout",
        icon: Printer,
        onClick: (row) => {
          if (row.tripTicketNumber) {
            router.push(`/ro/print/${encodeURIComponent(row.tripTicketNumber)}`);
          }
        },
      });
    } else if (item.requestStatus !== "cancelled") {
      actions.push({
        id: "preview-print",
        label: "Preview Printables (Locked)",
        description: "Inspect Trip Ticket & RIS layout while awaiting digital sign-off",
        icon: Printer,
        onClick: (row) => {
          router.push(`/ro/print/${encodeURIComponent(row.identifier)}`);
        },
      });
    }

    if (
      item.travelOrderNo &&
      !item.isEmergency &&
      item.travelOrderNo !== "Pending TO" &&
      item.travelOrderNo !== "Follow-Up TO Due"
    ) {
      actions.push({
        id: "same-to",
        label: "Request with Same TO",
        description: "Add another vehicle linked under the same Travel Order",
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
        description: "Withdraw this trip request or cancel with signed memo if fuel issued",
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Department Approval Queue
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Review staff-encoded Trip Tickets &amp; Travel Orders for {data.officeName}. Endorsed requests proceed to Executive / PGSO clearance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!data.actingAsOic && (
            <Link
              href="/ro/oic"
              className="h-10 px-4 rounded-lg border border-input bg-card hover:bg-muted text-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors"
            >
              <UserCheck className="size-4 text-muted-foreground" />
              <span>Appoint Acting OIC</span>
            </Link>
          )}
          <Link
            href="/ro/requests/new"
            prefetch={false}
            className="h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Plus className="size-4" />
            <span>New Request</span>
          </Link>
        </div>
      </div>

      {/* Main Queue Card */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center rounded-xl border border-border bg-muted/40 p-1 shadow-2xs self-start">
            {[
              {
                key: "pending" as const,
                label: `Pending Sign-Off (${data.counts.pending})`,
              },
              {
                key: "endorsed" as const,
                label: `Approved History (${data.counts.endorsed})`,
              },
              {
                key: "returned" as const,
                label: `Returned to Staff (${data.counts.returned})`,
              },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveBucket(tab.key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeBucket === tab.key
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "all" as const, label: "All Modes" },
              { key: "digital" as const, label: "Digital" },
              { key: "urgent" as const, label: "Urgent / Emergency" },
            ].map((flt) => (
              <button
                key={flt.key}
                type="button"
                onClick={() => setChannelFilter(flt.key)}
                className={`h-9 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  channelFilter === flt.key
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                {flt.label}
              </button>
            ))}
          </div>
        </div>

        <DataGrid
          data={filteredItems}
          columns={columns}
          getRowKey={(item) => item.id}
          getRowClassName={(item) =>
            isRowUnread(item)
              ? "bg-blue-50/85 dark:bg-primary/15 hover:bg-blue-100/70 dark:hover:bg-primary/20 shadow-[inset_3px_0_0_0_hsl(var(--primary))]"
              : ""
          }
          onRowClick={(item) => {
            if (isRowUnread(item)) markViewed([`ro-head-${item.requestId}`]);
          }}
          searchPlaceholder="Search Trip Ticket, destination, TO, or staff requester..."
          searchKey={(item) =>
            `${item.identifier} ${item.requestNumber} ${item.travelOrderNo} ${item.destination} ${item.requesterName} ${item.vehicleLabel}`
          }
          toolbarActions={
            <div className="flex items-center gap-2 flex-wrap">
              <Select
                value={sortOption}
                items={HEAD_SORT_ITEMS}
                onValueChange={(val) => {
                  if (val) setSortOption(val as HeadSortOption);
                }}
              >
                <SelectTrigger className="h-8 w-44 text-xs bg-card">
                  <SelectValue placeholder="Sort: Newest First" />
                </SelectTrigger>
                <SelectContent>
                  {HEAD_SORT_ITEMS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {unseenPendingKeys.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => markViewed(unseenPendingKeys)}
                  className="h-8 px-2.5 text-xs font-semibold border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 cursor-pointer gap-1.5"
                >
                  <span className="size-2 rounded-full bg-primary" />
                  <span>{unseenPendingKeys.length} New</span>
                  <span className="text-muted-foreground font-normal">&bull; Mark seen</span>
                </Button>
              )}
            </div>
          }
          pageSize={15}
          showPageSizeSelector={false}
          borderless
          rowActions={getRowActions}
          rowActionTitle={(item) => item.identifier}
          rowActionSubtitle={(item) => `${item.destination} • ${item.requesterName}`}
          emptyMessage="No trip requests in this queue"
          emptySubMessage="Requests submitted by department staff awaiting your signature will appear here."
        />
      </div>

      <RoHeadApproveModal
        item={approveTarget}
        userName={data.userName}
        userPosition={data.userPosition}
        officeShort={data.officeShort}
        signatureImageUrl={data.signatureImageUrl}
        open={approveOpen}
        onOpenChange={setApproveOpen}
      />

      <RoHeadReturnModal
        item={returnTarget}
        open={returnOpen}
        onOpenChange={setReturnOpen}
      />

      <RoCancelRequestModal
        request={cancelTarget}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
      />
    </div>
  );
}
