"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  PaperPlaneRight,
  CheckCircle,
  Printer,
  ListBullets,
  WarningCircle,
  Calendar,
} from "@phosphor-icons/react/dist/ssr";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import type {
  ActiveDispatchRecord,
  LiquidationDueRecord,
  TripRequestWithDetails,
} from "@/types/trip-ticket.types";

interface WorkbenchItem {
  id: string;
  identifier: string;
  toRef: string;
  convoyBadge?: string;
  office: string;
  destination: string;
  channelLabel: string;
  requesterLabel: string;
  assetLabel: string;
  risOrFuelLabel: string;
  scheduleLabel: string;
  paxLabel: string;
  statusLabel: string;
  tone: "primary" | "amber" | "emerald" | "destructive";
  isEmergency: boolean;
  isWalkIn: boolean;
  primaryHref: string;
  primaryLabel: string;
  detailsHref: string;
  printHref?: string;
  travelDateRaw?: string;
  rawDeficiencyRequest?: TripRequestWithDetails;
}

interface TtpPriorityWorkbenchProps {
  walkInRequests: TripRequestWithDetails[];
  pendingRequests: TripRequestWithDetails[];
  activeDispatches: ActiveDispatchRecord[];
  liquidationDues: LiquidationDueRecord[];
}

export function TtpPriorityWorkbench({
  walkInRequests,
  pendingRequests,
  activeDispatches,
  liquidationDues,
}: TtpPriorityWorkbenchProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"queue" | "audit">("queue");
  const [viewDeficiencyReq, setViewDeficiencyReq] =
    useState<TripRequestWithDetails | null>(null);

  const queueItems: WorkbenchItem[] = useMemo(() => {
    const incoming = [...walkInRequests, ...pendingRequests];
    const mapped: WorkbenchItem[] = incoming.map((req) => {
      const isEmergency = Boolean(req.isEmergency);
      const isDeficiency = req.status === "deficiency_flagged";
      const typeLabelMap: Record<string, string> = {
        pgso_pool: "PGSO Pool",
        borrowed_unit: "Borrowed Unit",
        own_vehicle: "Own Unit",
        convoy: "Convoy",
        emergency: "Emergency",
      };
      const channel = `${req.isWalkIn ? "Walk-In" : "Digital"} • ${typeLabelMap[req.requestType] || "Mission"}`;
      const asset =
        req.assignedPlateNo || req.borrowedPlateNo
          ? `${req.assignedPlateNo || req.borrowedPlateNo}`
          : "Awaiting Pool";

      const dep = formatDate(req.departureDate);
      const fuel = req.estimatedFuelLiters ? `${req.estimatedFuelLiters} L` : "Fuel TBD";

      return {
        id: `req-${req.id}`,
        identifier: req.requestNumber,
        toRef: req.travelOrderNo || req.trackingSlipNo || "TO Pending",
        office: getOfficeShortcut(req.requestingOffice),
        destination: req.destination,
        channelLabel: channel,
        requesterLabel: req.requesterName || "Requesting Official",
        assetLabel: asset,
        risOrFuelLabel: `Ready • ${fuel}`,
        scheduleLabel: dep,
        paxLabel: `${req.passengerCount || 1} Pax`,
        statusLabel: isEmergency
          ? "Emergency Dispatch"
          : isDeficiency
            ? "Deficiency Hold"
            : req.status === "approved"
              ? "Approved for RIS"
              : "For PGSO Review",
        tone: isEmergency || isDeficiency ? "destructive" : "primary",
        isEmergency,
        isWalkIn: Boolean(req.isWalkIn),
        primaryHref: `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`,
        primaryLabel: "Open Dispatch & Numbering",
        detailsHref: `/trip-tickets/${encodeURIComponent(req.requestNumber)}`,
        travelDateRaw: req.departureDate,
        rawDeficiencyRequest: isDeficiency || req.deficiencyReason ? req : undefined,
      };
    });

    const getToKey = (ref: string) => {
      const v = (ref || "").trim();
      if (!v || v === "TO Pending" || v === "TO Attached") return "";
      return v.toUpperCase();
    };
    const groups = new Map<string, WorkbenchItem[]>();
    for (const item of mapped) {
      const key = getToKey(item.toRef);
      if (key) {
        const list = groups.get(key) || [];
        list.push(item);
        groups.set(key, list);
      }
    }
    const clustered: WorkbenchItem[] = [];
    const seen = new Set<string>();
    for (const item of mapped) {
      const key = getToKey(item.toRef);
      if (!key) {
        clustered.push(item);
        continue;
      }
      if (seen.has(key)) continue;
      seen.add(key);
      const grp = groups.get(key) || [item];
      if (grp.length > 1) {
        grp.forEach((g, idx) => {
          clustered.push({ ...g, convoyBadge: `Convoy ${idx + 1}/${grp.length}` });
        });
      } else {
        clustered.push(item);
      }
    }
    return clustered;
  }, [walkInRequests, pendingRequests]);

  const auditItems: WorkbenchItem[] = useMemo(() => {
    const nowStart = new Date();
    nowStart.setHours(0, 0, 0, 0);

    const overdueActive = activeDispatches
      .filter((d) => {
        const dt = d.returnDateTime || d.departureDateTime;
        if (!dt) return false;
        const parsed = new Date(dt);
        return !isNaN(parsed.getTime()) && parsed.getTime() < nowStart.getTime();
      })
      .map(
        (d): WorkbenchItem => ({
          id: `overdue-${d.id}`,
          identifier: d.tripTicketNumber,
          toRef: d.travelOrderNo || "TO Attached",
          office: getOfficeShortcut(d.requestingOffice),
          destination: d.destination,
          channelLabel: `Overdue Return • ${d.driverName}`,
          requesterLabel: d.purpose,
          assetLabel: d.plateNo,
          risOrFuelLabel: d.risNumber ? `${d.risNumber} • ${d.fuelReleasedLiters || "0"} L` : "No Fuel RIS",
          scheduleLabel: formatDate(d.returnDateTime || d.departureDateTime),
          paxLabel: `${d.passengerCount || 1} Pax`,
          statusLabel: "Overdue Return",
          tone: "amber",
          isEmergency: false,
          isWalkIn: false,
          primaryHref: `/trip-tickets/${encodeURIComponent(d.tripTicketNumber)}`,
          primaryLabel: "Inspect Overdue Dispatch",
          detailsHref: `/trip-tickets/${encodeURIComponent(d.tripTicketNumber)}`,
          printHref: `/trip-tickets/print/${encodeURIComponent(d.tripTicketNumber)}`,
          travelDateRaw: (d.departureDateTime || "").split("T")[0],
        })
      );

    const dues = liquidationDues.map(
      (liq): WorkbenchItem => ({
        id: `liq-${liq.id}`,
        identifier: liq.tripTicketNumber,
        toRef: liq.travelOrderNo || "TO Attached",
        office: getOfficeShortcut(liq.requestingOffice),
        destination: liq.destination,
        channelLabel: `Post-Trip Audit • ${liq.driverName}`,
        requesterLabel: liq.purpose,
        assetLabel: liq.plateNo,
        risOrFuelLabel: liq.risNumber ? `${liq.risNumber} • ${liq.allocatedFuelLiters} L` : `${liq.allocatedFuelLiters} L`,
        scheduleLabel: formatDate(liq.departureDateTime || liq.travelDates.split("–")[0]?.trim()) || "Returned",
        paxLabel: liq.odometerKm ? `${liq.odometerKm.toLocaleString()} km` : "Odo audit",
        statusLabel: "For Liq. Audit",
        tone: "primary",
        isEmergency: false,
        isWalkIn: false,
        primaryHref: `/trip-tickets/liquidate/${encodeURIComponent(liq.tripTicketNumber)}`,
        primaryLabel: "Open Liquidation Audit",
        detailsHref: `/trip-tickets/${encodeURIComponent(liq.tripTicketNumber)}`,
        printHref: `/trip-tickets/print/${encodeURIComponent(liq.tripTicketNumber)}`,
      })
    );

    return [...dues, ...overdueActive];
  }, [activeDispatches, liquidationDues]);

  const activeData = activeTab === "queue" ? queueItems : auditItems;

  const columns: DataGridColumn<WorkbenchItem>[] = useMemo(
    () => [
      {
        id: "identifier",
        header: "Trip Ticket & TO",
        sortValue: (row) => `${row.identifier} ${row.toRef}`,
        sortable: true,
        cellOverflowVisible: true,
        className: "relative w-[22%] sm:w-[16%]",
        cell: (row, _idx, visibleRows) => {
          const getToKey = (ref: string) => {
            const v = (ref || "").trim();
            if (!v || v === "TO Pending" || v === "TO Attached") return "";
            return v.toUpperCase();
          };
          const myTo = getToKey(row.toRef);
          const idx = visibleRows ? visibleRows.indexOf(row) : -1;
          const prevTo =
            idx > 0 && visibleRows ? getToKey(visibleRows[idx - 1].toRef) : "";
          const nextTo =
            idx >= 0 && visibleRows && idx < visibleRows.length - 1
              ? getToKey(visibleRows[idx + 1].toRef)
              : "";
          const hasAbove = Boolean(myTo && prevTo === myTo);
          const hasBelow = Boolean(myTo && nextTo === myTo);
          const isConnected = hasAbove || hasBelow;

          return (
            <>
              {isConnected && (
                <span
                  className={`absolute left-3 sm:left-4 w-0.5 bg-primary z-10 pointer-events-none ${
                    hasAbove && hasBelow
                      ? "-top-px -bottom-px"
                      : hasBelow
                        ? "top-4 -bottom-px"
                        : "-top-px bottom-4"
                  }`}
                  aria-hidden="true"
                />
              )}
              <div className={`min-w-0 space-y-1 ${isConnected ? "pl-3.5" : ""}`}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startRouteProgress();
                    router.push(row.primaryHref);
                  }}
                  className="font-bold text-xs sm:text-sm text-primary hover:underline tracking-wide text-left cursor-pointer truncate block"
                >
                  {row.identifier}
                </button>
                <p className="font-mono text-[11px] text-muted-foreground truncate max-w-full">
                  {row.toRef}
                </p>
                {(row.convoyBadge || row.isEmergency) && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                    {row.convoyBadge && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-primary border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20 whitespace-nowrap shrink-0">
                        {row.convoyBadge}
                      </span>
                    )}
                    {row.isEmergency && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20">
                        Urgent
                      </span>
                    )}
                  </div>
                )}
              </div>
            </>
          );
        },
      },
      {
        id: "destination",
        header: "Destination & Channel",
        sortValue: (row) => `${row.destination} ${row.channelLabel}`,
        sortable: true,
        className: "w-[44%] sm:w-[32%]",
        cell: (row) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-bold text-xs text-foreground truncate" title={row.destination}>
              {row.destination}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {row.channelLabel}
            </p>
          </div>
        ),
      },
      {
        id: "asset",
        header: "Unit & RIS Ref",
        sortValue: (row) => `${row.assetLabel} ${row.risOrFuelLabel}`,
        sortable: true,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[22%]",
        cell: (row) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-bold text-xs text-foreground truncate">
              {row.assetLabel}
            </p>
            <p className="text-[11px] font-mono text-muted-foreground truncate">
              {row.risOrFuelLabel}
            </p>
          </div>
        ),
      },
      {
        id: "schedule",
        header: "Schedule & Load",
        sortValue: (row) => row.scheduleLabel,
        headerClassName: "hidden lg:table-cell",
        className: "hidden lg:table-cell w-[15%]",
        cell: (row) => (
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium text-foreground truncate">
              {row.scheduleLabel}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {row.paxLabel}
            </p>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (row) => row.statusLabel,
        sortable: true,
        align: "right",
        headerClassName: "text-right",
        className: "w-[34%] sm:w-[15%] text-right",
        cell: (row) => {
          const textStyles = {
            primary: "text-primary",
            amber: "text-amber-600 dark:text-amber-400",
            emerald: "text-emerald-600 dark:text-emerald-400",
            destructive: "text-rose-600 dark:text-rose-400",
          }[row.tone];
          const dotStyles = {
            primary: "bg-primary",
            amber: "bg-amber-500",
            emerald: "bg-emerald-500",
            destructive: "bg-rose-500",
          }[row.tone];

          return (
            <span
              className={`inline-flex items-center justify-end gap-1.5 text-xs font-semibold whitespace-nowrap ${textStyles}`}
            >
              <span className={`size-1.5 rounded-full shrink-0 ${dotStyles}`} />
              <span>{row.statusLabel}</span>
            </span>
          );
        },
      },
    ],
    [router]
  );

  const rowActions: DataGridRowAction<WorkbenchItem>[] = useMemo(
    () => [
      {
        id: "primary-workbench",
        label: activeTab === "queue" ? "Open Dispatch & Numbering" : "Open Liquidation Audit",
        description:
          activeTab === "queue"
            ? "Assign pool vehicle/driver, verify Travel Order, and issue sequential RIS"
            : "Verify ending odometer, inspect trip log, and close out record",
        icon: activeTab === "queue" ? PaperPlaneRight : CheckCircle,
        onClick: (row) => {
          startRouteProgress();
          router.push(row.primaryHref);
        },
      },
      {
        id: "view-details",
        label: "View Full Record Details",
        description: "Inspect complete itinerary stops, attachments, and officer remarks",
        icon: Eye,
        onClick: (row) => {
          startRouteProgress();
          router.push(row.detailsHref);
        },
      },
      {
        id: "view-deficiency",
        label: "View Deficiency Note",
        description: "Inspect compliance reason and instructions sent to the requesting office",
        icon: WarningCircle,
        variant: "destructive",
        hidden: (row) => !row.rawDeficiencyRequest?.deficiencyReason,
        onClick: (row) => {
          if (row.rawDeficiencyRequest) {
            setViewDeficiencyReq(row.rawDeficiencyRequest);
          }
        },
      },
      {
        id: "view-schedule",
        label: "View Dispatch Schedule",
        description: "Open this Trip Ticket on the PGSO Dispatch Calendar timeline",
        icon: Calendar,
        hidden: (row) => !row.id.startsWith("overdue-"),
        onClick: (row) => {
          startRouteProgress();
          const params = new URLSearchParams();
          if (row.travelDateRaw) params.set("date", row.travelDateRaw);
          params.set("search", row.identifier);
          router.push(`/dispatch?${params.toString()}`);
        },
      },
      {
        id: "print-slips",
        label: "Print Official Trip Ticket & RIS",
        description: "Open printable Driver's Trip Ticket and COA Appendix 63 Fuel RIS",
        icon: Printer,
        hidden: (row) => !row.printHref,
        onClick: (row) => {
          if (!row.printHref) return;
          startRouteProgress();
          router.push(row.printHref);
        },
      },
      {
        id: "open-queue",
        label: "View in Full Queue",
        description: "Switch to the full Trip Tickets Management queue",
        icon: ListBullets,
        onClick: () => {
          startRouteProgress();
          router.push(activeTab === "audit" ? "/trip-tickets?tab=liquidation" : "/trip-tickets");
        },
      },
    ],
    [activeTab, router]
  );

  return (
    <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
      {/* Header matching 00-ttp-dashboard.html */}
      <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-foreground">
            Priority Dispatch &amp; Audit Workbench
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Click any row to open Review, Liquidation Audit, or Print actions.
          </p>
        </div>

        <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 shadow-2xs self-start md:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("queue")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "queue"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
              }`}
          >
            Review &amp; Pool Queue ({queueItems.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === "audit"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
              }`}
          >
            Holds &amp; Liquidation ({auditItems.length})
          </button>
        </div>
      </div>

      {/* Paginated DataGrid matching 00-ttp-dashboard.html with search + next/prev page */}
      <div className="p-4 sm:p-5">
        <DataGrid
          data={activeData}
          columns={columns}
          getRowKey={(row) => row.id}
          searchKey={(row) =>
            `${row.identifier} ${row.office} ${row.destination} ${row.channelLabel} ${row.assetLabel} ${row.risOrFuelLabel} ${row.statusLabel}`
          }
          searchPlaceholder="Search Trip Ticket, Request #, Office, Destination, Plate, or RIS..."
          rowActions={rowActions}
          rowActionTitle={(row) => `${row.identifier} (${row.office})`}
          rowActionSubtitle={(row) => `${row.destination} • ${row.assetLabel}`}
          pageSize={8}
          showPageSizeSelector={false}
          borderless
          emptyMessage={
            activeTab === "queue"
              ? "No pending requests in queue"
              : "No pending liquidation audits or overdue holds"
          }
          emptySubMessage={
            activeTab === "queue"
              ? "All walk-in and digital travel orders have been dispatched."
              : "All completed missions have been audited and closed."
          }
        />
      </div>

      <Dialog
        open={Boolean(viewDeficiencyReq)}
        onOpenChange={(open) => !open && setViewDeficiencyReq(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
                <WarningCircle className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-destructive">
                  Deficiency Notice Details
                </DialogTitle>
                <DialogDescription className="text-xs">
                  <span className="font-mono font-semibold text-foreground">
                    {viewDeficiencyReq?.requestNumber}
                  </span>{" "}
                  &bull; {viewDeficiencyReq?.requestingOffice}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {viewDeficiencyReq && (
            <div className="p-3.5 rounded-xl border border-destructive/30 bg-destructive/10 space-y-1.5 text-xs">
              <p className="font-bold text-destructive">
                {viewDeficiencyReq.deficiencyReason || "Pending Compliance"}
              </p>
              <p className="text-rose-900 dark:text-rose-200 leading-relaxed">
                {viewDeficiencyReq.deficiencyRemarks ||
                  "No additional deficiency remarks recorded."}
              </p>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViewDeficiencyReq(null)}
              className="text-xs"
            >
              Close
            </Button>
            {viewDeficiencyReq && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const reqNo = viewDeficiencyReq.requestNumber;
                  setViewDeficiencyReq(null);
                  startRouteProgress();
                  router.push(`/trip-tickets/${encodeURIComponent(reqNo)}`);
                }}
                className="text-xs font-semibold gap-1.5"
              >
                <Eye className="size-3.5" />
                <span>Open Request Review</span>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
