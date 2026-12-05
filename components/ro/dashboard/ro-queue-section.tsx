"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle,
  Copy,
  Eye,
  FileText,
  PencilSimple,
  Printer,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { endorseRoOfficeHeadAction } from "@/actions/ro.actions";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import {
  RoRequestCategoryBadges,
  RoRequestStatusPill,
} from "@/components/ro/shared/ro-request-badges";
import { RoCancelRequestModal } from "@/components/ro/requests/ro-cancel-request-modal";
import {
  clusterByTravelOrder,
  getGroupableTravelOrderKey,
  type WithConvoyGroupMeta,
} from "@/lib/convoy-grouping";
import type { RoQueueItem } from "@/types/ro.types";

interface RoQueueSectionProps {
  officeRequests: RoQueueItem[];
  approvalQueue: RoQueueItem[];
  isOfficeHead: boolean;
  defaultTab?: "office" | "approve";
}

export function RoQueueSection({
  officeRequests,
  approvalQueue,
  isOfficeHead,
  defaultTab = "office",
}: RoQueueSectionProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"office" | "approve">(
    isOfficeHead ? defaultTab : "office"
  );
  const [selectedItem, setSelectedItem] = useState<RoQueueItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RoQueueItem | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [isEndorsing, setIsEndorsing] = useState(false);

  const visibleRows = useMemo(
    () =>
      clusterByTravelOrder(
        activeTab === "office" ? officeRequests : approvalQueue,
        (r) => r.travelOrderGroupId || r.travelOrderNo
      ),
    [activeTab, officeRequests, approvalQueue]
  );

  const handleEndorse = async (item: RoQueueItem) => {
    try {
      setIsEndorsing(true);
      const res = await endorseRoOfficeHeadAction({ requestId: item.requestId });
      if (res.success) {
        toast.success("Request Endorsed", { description: res.message });
        setSelectedItem(null);
        router.refresh();
      } else {
        toast.error("Endorsement Failed", { description: res.error });
      }
    } catch (err: unknown) {
      toast.error("Endorsement Error", {
        description: err instanceof Error ? err.message : "Unexpected error",
      });
    } finally {
      setIsEndorsing(false);
    }
  };

  const columns: DataGridColumn<WithConvoyGroupMeta<RoQueueItem>>[] = useMemo(
    () => [
      {
        id: "ticket",
        header: "Request #",
        sortValue: (r) => r.identifier,
        sortable: true,
        cellOverflowVisible: true,
        className: "relative w-[32%] sm:w-[21%]",
        cell: (r, _index, rowsInView) => {
          const myTo = getGroupableTravelOrderKey(r.travelOrderGroupId || r.travelOrderNo);
          const idx = rowsInView ? rowsInView.indexOf(r) : -1;
          const prevTo =
            idx > 0 && rowsInView
              ? getGroupableTravelOrderKey(
                  rowsInView[idx - 1].travelOrderGroupId || rowsInView[idx - 1].travelOrderNo
                )
              : "";
          const nextTo =
            idx >= 0 && rowsInView && idx < rowsInView.length - 1
              ? getGroupableTravelOrderKey(
                  rowsInView[idx + 1].travelOrderGroupId || rowsInView[idx + 1].travelOrderNo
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
                <Link
                  href={`/ro/requests/${encodeURIComponent(r.identifier)}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    startRouteProgress();
                  }}
                  className="font-mono font-semibold text-xs sm:text-sm text-primary hover:underline block truncate"
                >
                  {r.identifier}
                </Link>
                <span className="text-[11px] text-muted-foreground font-mono block truncate">
                  TO: {r.travelOrderNo}
                </span>
                <div className="pt-0.5 flex items-center gap-1.5 flex-wrap">
                  {r.convoyBadge && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-primary border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20 whitespace-nowrap shrink-0">
                      {r.convoyBadge}
                    </span>
                  )}
                  <RoRequestCategoryBadges
                    requestType={r.convoyBadge && r.requestType === "convoy" ? "own_vehicle" : r.requestType}
                    approvalMode={r.approvalMode}
                  />
                </div>
              </div>
            </>
          );
        },
      },
      {
        id: "travelDate",
        header: "Travel Date",
        sortValue: (r) => r.departureDate,
        sortable: true,
        className: "hidden md:table-cell md:w-[12%]",
        headerClassName: "hidden md:table-cell",
        cell: (r) => (
          <div className="text-xs font-medium text-foreground whitespace-nowrap">
            {r.dateLabel}
          </div>
        ),
      },
      {
        id: "destination",
        header: "Destination & Purpose",
        sortValue: (r) => r.destination,
        sortable: true,
        className: "w-[34%] sm:w-[30%]",
        cell: (r) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-medium text-xs text-foreground truncate" title={r.destination}>
              {r.destination}
            </p>
            <p className="text-[11px] text-muted-foreground truncate" title={r.purpose}>
              {r.purpose || r.requesterName}
            </p>
          </div>
        ),
      },
      {
        id: "vehicle",
        header: "Vehicle & Driver",
        sortValue: (r) => `${r.plateNo} ${r.driverLabel}`,
        sortable: true,
        headerClassName: "hidden lg:table-cell",
        className: "hidden lg:table-cell lg:w-[17%]",
        cell: (r) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-mono font-semibold text-xs text-foreground truncate" title={r.vehicleLabel}>
              {r.plateNo}
            </p>
            <p className="text-[11px] text-muted-foreground truncate" title={r.driverLabel}>
              {r.driverLabel}
            </p>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (r) => r.statusLabel,
        sortable: true,
        align: "right",
        className: "w-[34%] sm:w-[20%] text-right",
        cell: (r) => (
          <RoRequestStatusPill
            label={r.statusLabel}
            tone={r.statusTone}
            alignRight
          />
        ),
      },
    ],
    []
  );

  const rowActions: DataGridRowAction<RoQueueItem>[] = useMemo(
    () => [
      {
        id: "view-details",
        label: "View Request Details",
        description: "Inspect Travel Order, route itinerary, and approval timeline",
        icon: Eye,
        onClick: (r) => {
          startRouteProgress();
          router.push(`/ro/requests/${encodeURIComponent(r.identifier)}`);
        },
      },
      {
        id: "edit-resubmit",
        label: "Edit & Resubmit Request",
        description:
          "Jump directly to the flagged section on the request form to fix and resubmit",
        icon: PencilSimple,
        hidden: (r) => !r.canEdit,
        onClick: (r) => {
          startRouteProgress();
          router.push(`/ro/requests/new?edit=${encodeURIComponent(r.requestNumber)}`);
        },
      },
      {
        id: "endorse",
        label: "Approve & Endorse Request",
        description: "Affix Office Head clearance and forward to executive / PGSO queue",
        icon: CheckCircle,
        hidden: (r) => !r.canEndorse || !isOfficeHead,
        onClick: (r) => setSelectedItem(r),
      },
      {
        id: "liquidation",
        label: "Submit Post-Trip Liquidation",
        description: "Encode mileage, fuel consumed, and post-trip driver rating",
        icon: FileText,
        hidden: (r) => !r.needsLiquidation,
        onClick: (r) => {
          startRouteProgress();
          router.push(`/ro/liquidate/${encodeURIComponent(r.tripTicketNumber || r.identifier)}`);
        },
      },
      {
        id: "print",
        label: "Print Ticket & RIS Voucher",
        description: "Generate approved Trip Ticket & RIS printout",
        icon: Printer,
        hidden: (r) => !r.canPrint,
        onClick: (r) => {
          startRouteProgress();
          router.push(`/ro/print/${encodeURIComponent(r.tripTicketNumber || r.identifier)}`);
        },
      },
      {
        id: "preview-print",
        label: "Preview Printables (Locked)",
        description: "Inspect Trip Ticket & RIS layout while waiting for sign-off or dispatch",
        icon: Eye,
        hidden: (r) =>
          r.canPrint || r.requestStatus === "cancelled" || r.requestStatus === "draft",
        onClick: (r) => {
          startRouteProgress();
          router.push(`/ro/print/${encodeURIComponent(r.identifier)}`);
        },
      },
      {
        id: "same-to",
        label: "Request with Same TO",
        description: "Add another vehicle linked under the same Travel Order",
        icon: Copy,
        hidden: (r) =>
          !r.travelOrderNo ||
          r.isEmergency ||
          r.travelOrderNo === "Pending TO" ||
          r.travelOrderNo === "Follow-Up TO Due",
        onClick: (r) => {
          startRouteProgress();
          router.push(`/ro/requests/new?to=${encodeURIComponent(r.travelOrderNo)}`);
        },
      },
      {
        id: "cancel",
        label: "Cancel Request",
        description: "Withdraw this trip request or cancel with signed memo if fuel issued",
        icon: XCircle,
        variant: "destructive",
        hidden: (r) => !r.canCancel,
        onClick: (r) => {
          setCancelTarget(r);
          setCancelOpen(true);
        },
      },
    ],
    [router, isOfficeHead]
  );

  return (
    <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
      <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-foreground">
            Department Request Queue &amp; Approvals
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Click any row to open quick actions (View Details, Submit Liquidation, Print Documents, or Endorse).
          </p>
        </div>

        {isOfficeHead && (
          <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 shadow-2xs self-start md:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("office")}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "office"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Office Requests ({officeRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("approve")}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "approve"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              For My Approval ({approvalQueue.length})
            </button>
          </div>
        )}
      </div>

      <DataGrid
        data={visibleRows}
        columns={columns}
        getRowKey={(r) => r.id}
        pageSize={10}
        hideToolbar
        borderless
        showPageSizeSelector={false}
        rowActions={rowActions}
        rowActionTitle={(r) => r.identifier}
        rowActionSubtitle={(r) => `${r.destination} • ${r.dateLabel}`}
        emptyMessage="No department requests yet"
        emptySubMessage="Click New Request to submit a travel order, trip ticket, and fuel requisition."
      />

      {/* Office Head Endorsement Confirmation Dialog */}
      <Dialog
        open={Boolean(selectedItem)}
        onOpenChange={(open) => !open && setSelectedItem(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Approve &amp; Endorse {selectedItem?.identifier}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Affix Office Head clearance for {selectedItem?.destination} ({selectedItem?.dateLabel}).
            </DialogDescription>
          </DialogHeader>
          <div className="p-3 rounded-lg border border-border bg-muted/30 text-xs space-y-1">
            <p className="font-medium text-foreground">
              Requester: {selectedItem?.requesterName}
            </p>
            <p className="text-muted-foreground">
              Vehicle &amp; Fuel: {selectedItem?.vehicleLabel} ({selectedItem?.fuelLabel})
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedItem(null)}
              className="text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isEndorsing}
              onClick={() => selectedItem && handleEndorse(selectedItem)}
              className="text-xs font-semibold cursor-pointer gap-1.5"
            >
              <CheckCircle className="size-4" />
              <span>
                {isEndorsing ? "Endorsing..." : "Confirm Head Endorsement"}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RoCancelRequestModal
        request={cancelTarget}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
      />
    </div>
  );
}
