"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  Clock,
  WarningCircle,
  CheckCircle,
  MagnifyingGlass,
  Eye,
  PaperPlaneRight,
  Printer,
  Flag,
  Calendar,
  ArrowCounterClockwise,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { TripTicketsHeader } from "@/components/trip-tickets/trip-tickets-header";
import { DeficiencyNoticeModal } from "@/components/trip-tickets/modals/deficiency-notice-modal";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  markTripPaperReturnedAction,
  cancelInvalidatedRequestAction,
} from "@/actions/trip-ticket.actions";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { formatDate, formatTime } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { useViewedQueueIds } from "@/lib/user-preferences";
import type {
  TripTicketsPageData,
  TripRequestWithDetails,
  ActiveDispatchRecord,
} from "@/types/trip-ticket.types";

interface TripTicketsPageViewProps {
  initialData: TripTicketsPageData;
  viewerKey?: string;
}

type QueueStatusTab =
  | "all"
  | "for_review"
  | "pending_docs"
  | "approved"
  | "liquidation"
  | "returned"
  | "liquidated"
  | "cancelled";

type TypeChannelFilter =
  | "all"
  | "walkin"
  | "digital"
  | "pgso_pool"
  | "own_vehicle"
  | "borrowed_unit"
  | "convoy"
  | "emergency";

type QueueSortOption = "newest" | "oldest" | "travel_soonest" | "destination_az";

const SORT_FILTER_ITEMS: { value: QueueSortOption; label: string }[] = [
  { value: "newest", label: "Sort: Newest First" },
  { value: "oldest", label: "Sort: Oldest First" },
  { value: "travel_soonest", label: "Sort: Travel Date" },
  { value: "destination_az", label: "Sort: Destination (A–Z)" },
];

interface UnifiedQueueRow {
  id: string;
  identifier: string;
  risNumber?: string | null;
  secondaryRef: string;
  groupKey: string;
  convoyBadge?: string;
  modeTag?: string;
  officeShort: string;
  officeFull: string;
  destination: string;
  purposeAndRequester: string;
  plateOrNeed: string;
  vehicleSubtext: string;
  driverAndCategory: string;
  travelDateRaw: string;
  travelDateLabel: string;
  travelTimeLabel: string;
  createdAtMs: number;
  fuelLabel: string;
  statusTab: Exclude<QueueStatusTab, "all">;
  statusLabel: string;
  statusSubtext: string;
  tone: "primary" | "amber" | "emerald" | "destructive" | "muted";
  requestType: string;
  isWalkIn: boolean;
  isEmergency: boolean;
  isNoRis?: boolean;
  isPastDueUndispatched?: boolean;
  hasTripTicket: boolean;
  actionLabel: string;
  primaryHref: string;
  detailsHref: string;
  printHref?: string;
  rawRequest?: TripRequestWithDetails;
  rawActiveDispatch?: ActiveDispatchRecord;
}

const CHANNEL_FILTER_ITEMS: { value: TypeChannelFilter; label: string }[] = [
  { value: "all", label: "All Types & Channels" },
  { value: "walkin", label: "Channel: Counter Walk-In" },
  { value: "digital", label: "Channel: Digital" },
  { value: "pgso_pool", label: "PGSO Central Pool" },
  { value: "own_vehicle", label: "Own Office Vehicle" },
  { value: "borrowed_unit", label: "Borrowed Agency Unit" },
  { value: "convoy", label: "Multi-Vehicle Convoy" },
  { value: "emergency", label: "Emergency Priority" },
];

const CATEGORY_LABELS: Record<string, string> = {
  pgso_pool: "PGSO Pool",
  own_vehicle: "Own Unit",
  borrowed_unit: "Borrowed Unit",
  convoy: "Convoy",
  emergency: "Emergency",
};

function getGroupableToKey(toRef: string): string {
  const val = (toRef || "").trim();
  const lower = val.toLowerCase();
  if (
    !val ||
    lower === "no to ref" ||
    lower === "to pending" ||
    lower === "to attached" ||
    lower === "signed to attached" ||
    lower === "attached" ||
    lower === "closed ref" ||
    lower === "emergency-dispatch-pending" ||
    lower === "follow-up to due" ||
    lower === "n/a" ||
    lower === "none"
  ) {
    return "";
  }
  return val.toUpperCase();
}

function mapQueryTab(tabParam: string | null): QueueStatusTab {
  switch (tabParam) {
    case "liquidation":
      return "liquidation";
    case "active":
    case "approved":
      return "approved";
    case "pending":
    case "walkin":
    case "for_review":
      return "for_review";
    case "pending_docs":
      return "pending_docs";
    case "returned":
      return "returned";
    case "archive":
    case "liquidated":
      return "liquidated";
    case "cancelled":
      return "cancelled";
    case "all":
      return "all";
    default:
      return "all";
  }
}

function toManilaISODate(val: string | null | undefined): string {
  if (!val) return "";
  const trimmed = val.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (trimmed.includes("T") || trimmed.endsWith("Z")) {
    const dt = new Date(trimmed);
    if (!Number.isNaN(dt.getTime())) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(dt);
      const map: Record<string, string> = {};
      for (const p of parts) map[p.type] = p.value;
      if (map.year && map.month && map.day) {
        return `${map.year}-${map.month}-${map.day}`;
      }
    }
  }
  const match = trimmed.match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
}

export function TripTicketsPageView({
  initialData,
  viewerKey = "ttp",
}: TripTicketsPageViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState<QueueStatusTab>(() => mapQueryTab(tabParam));
  const [prevTabParam, setPrevTabParam] = useState<string | null>(tabParam);
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState<TypeChannelFilter>("all");
  const [sortOption, setSortOption] = useState<QueueSortOption>("newest");
  const [travelDateFilter, setTravelDateFilter] = useState("");
  const [deficiencyRequest, setDeficiencyRequest] = useState<TripRequestWithDetails | null>(null);
  const [cancelInvalidRow, setCancelInvalidRow] = useState<TripRequestWithDetails | null>(null);
  const [isCancellingInvalid, setIsCancellingInvalid] = useState(false);
  const [viewDeficiencyRow, setViewDeficiencyRow] = useState<TripRequestWithDetails | null>(null);
  const [viewedQueueIds, markQueueViewed] = useViewedQueueIds(viewerKey);
  const viewedSet = useMemo(() => new Set(viewedQueueIds), [viewedQueueIds]);

  const isRowUnread = useCallback(
    (row: UnifiedQueueRow) =>
      (row.statusTab === "for_review" || row.statusTab === "pending_docs") &&
      !viewedSet.has(row.id),
    [viewedSet]
  );

  if (prevTabParam !== tabParam) {
    setPrevTabParam(tabParam);
    setActiveTab(mapQueryTab(tabParam));
  }

  // Build unified queue list across incoming requests, active dispatches, liquidations, and archive
  const allRows: UnifiedQueueRow[] = useMemo(() => {
    const todayManilaIso = toManilaISODate(new Date().toISOString());
    const reqRows: UnifiedQueueRow[] = [
      ...initialData.walkInRequests,
      ...initialData.pendingRequests,
    ].map((req) => {
      const isReturned = req.status === "deficiency_flagged";
      const isEarlyPreview = req.status === "pending_executive";
      const isMissingUrgentTo = Boolean(
        req.isEmergency &&
          (!req.travelOrderNo || req.travelOrderNo === "EMERGENCY-DISPATCH-PENDING")
      );
      const isUrgentOrDocs = Boolean(req.isEmergency || isReturned);
      const officeShort = getOfficeShortcut(req.requestingOffice);
      const plate = req.assignedPlateNo || req.borrowedPlateNo;
      const model = req.assignedVehicleModel || req.borrowedModel;
      const driver = req.assignedDriverName || req.borrowedDriverName;
      const modeTag = req.isEmergency
        ? "Emergency"
        : req.isCivilianLending
          ? "Civilian"
          : req.isWalkIn
            ? "Walk-In"
            : req.approvalMode === "paper"
              ? "Paper"
              : "Digital";

      const sourcingLabel =
        req.requestType === "borrowed_unit"
          ? "External / Borrowed"
          : req.requestType === "own_vehicle"
            ? `${officeShort} Pool`
            : "PGSO Pool";
      const reqTimeLabel = req.departureTime
        ? `${formatTime(req.departureTime)}${req.returnTime ? ` – ${formatTime(req.returnTime)}` : ""}`
        : "Scheduled";

      return {
        id: `req-${req.id}`,
        identifier: req.requestNumber,
        risNumber: null,
        secondaryRef: req.travelOrderNo || req.trackingSlipNo || "No TO Ref",
        groupKey: req.travelOrderGroupId || req.travelOrderNo || "",
        modeTag,
        officeShort,
        officeFull: req.requestingOffice,
        destination: req.destination,
        purposeAndRequester: `${req.purpose} • ${req.requesterName}`,
        plateOrNeed: plate || "Awaiting Pool Asset",
        vehicleSubtext: model || (req.requestType === "pgso_pool" ? "PGSO Pool Requested" : "Vehicle TBD"),
        driverAndCategory: `${sourcingLabel} • ${driver || "Driver TBD"}`,
        travelDateRaw: req.departureDate,
        travelDateLabel: formatDate(req.departureDate),
        travelTimeLabel: reqTimeLabel,
        createdAtMs: new Date(req.createdAt || req.updatedAt || req.departureDate || 0).getTime() || 0,
        fuelLabel:
          req.estimatedFuelLiters && parseFloat(req.estimatedFuelLiters) > 0
            ? `${req.estimatedFuelLiters} L • ${officeShort}`
            : `No Fuel • ${officeShort}`,
        statusTab: isReturned
          ? "returned"
          : isMissingUrgentTo || req.isEmergency
            ? "pending_docs"
            : "for_review",
        statusLabel: isReturned
          ? "Deficiency Hold"
          : isEarlyPreview
            ? "Waiting GO / PA"
            : isMissingUrgentTo
              ? "Pending Docs / Urgent"
              : isUrgentOrDocs
                ? "Emergency Hold"
                : !req.estimatedFuelLiters || parseFloat(req.estimatedFuelLiters) <= 0
                  ? "Ready to Dispatch"
                  : "Ready for RIS",
        statusSubtext: isReturned
          ? req.deficiencyReason || "Missing compliance documents"
          : isEarlyPreview
            ? "Early preview (awaiting executive sign)"
            : isMissingUrgentTo
              ? "Follow-Up Travel Order due"
              : "Assign asset & stamp RIS",
        tone: isReturned ? "destructive" : isEarlyPreview ? "primary" : "amber",
        requestType: req.requestType,
        isWalkIn: Boolean(req.isWalkIn),
        isEmergency: Boolean(req.isEmergency),
        isNoRis: !req.estimatedFuelLiters || parseFloat(req.estimatedFuelLiters) <= 0,
        isPastDueUndispatched: Boolean(
          req.departureDate && req.departureDate < todayManilaIso && !isReturned
        ),
        hasTripTicket: false,
        actionLabel: "Assign & RIS",
        primaryHref: `/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`,
        detailsHref: `/trip-tickets/${encodeURIComponent(req.requestNumber)}`,
        rawRequest: req,
      };
    });

    const activeRows: UnifiedQueueRow[] = initialData.activeDispatches.map((d) => {
      const depTimeStr = d.departureDateTime
        ? formatTime(
            new Date(d.departureDateTime).toTimeString().slice(0, 5)
          )
        : "";
      const retTimeStr = d.returnDateTime
        ? formatTime(new Date(d.returnDateTime).toTimeString().slice(0, 5))
        : "";
      return {
        id: `act-${d.id}`,
        identifier: d.tripTicketNumber,
        risNumber: d.risNumber || null,
        secondaryRef: d.travelOrderNo || "",
        groupKey: d.travelOrderGroupId || d.travelOrderNo || "",
        modeTag: "",
        officeShort: getOfficeShortcut(d.requestingOffice),
        officeFull: d.requestingOffice,
        destination: d.destination,
        purposeAndRequester: d.purpose,
        plateOrNeed: d.plateNo,
        vehicleSubtext: d.vehicleModel,
        driverAndCategory: `PGSO Pool • ${d.driverName}`,
        travelDateRaw: toManilaISODate(d.departureDateTime),
        travelDateLabel: formatDate(d.departureDateTime),
        travelTimeLabel: depTimeStr
          ? `${depTimeStr}${retTimeStr ? ` – ${retTimeStr}` : ""}`
          : "Scheduled",
        createdAtMs: new Date(d.createdAt || d.departureDateTime || 0).getTime() || 0,
        fuelLabel: d.fuelReleasedLiters
          ? `${d.fuelReleasedLiters} L`
          : "No Fuel",
        statusTab: "approved",
        statusLabel: d.status === "scheduled" ? "Scheduled" : "In Transit",
        statusSubtext: "",
        tone: "emerald",
        requestType: "pgso_pool",
        isWalkIn: false,
        isEmergency: false,
        isNoRis:
          !d.risNumber &&
          (!d.fuelReleasedLiters || parseFloat(d.fuelReleasedLiters) <= 0),
        hasTripTicket: true,
        actionLabel: "View Trip",
        primaryHref: `/trip-tickets/${encodeURIComponent(d.tripTicketNumber)}`,
        detailsHref: `/trip-tickets/${encodeURIComponent(d.tripTicketNumber)}`,
        printHref: `/trip-tickets/print/${encodeURIComponent(d.tripTicketNumber)}`,
        rawActiveDispatch: d,
      };
    });

    const liqRows: UnifiedQueueRow[] = initialData.liquidationDues.map((l) => {
      const depTimeStr = l.departureDateTime
        ? formatTime(new Date(l.departureDateTime).toTimeString().slice(0, 5))
        : "";
      const retTimeStr = l.returnDateTime
        ? formatTime(new Date(l.returnDateTime).toTimeString().slice(0, 5))
        : "";
      return {
        id: `liq-${l.id}`,
        identifier: l.tripTicketNumber,
        risNumber: l.risNumber || null,
        secondaryRef: l.travelOrderNo || "",
        groupKey: l.travelOrderGroupId || l.travelOrderNo || "",
        modeTag: "",
        officeShort: getOfficeShortcut(l.requestingOffice),
        officeFull: l.requestingOffice,
        destination: l.destination,
        purposeAndRequester: l.purpose,
        plateOrNeed: l.plateNo,
        vehicleSubtext: l.vehicleModel,
        driverAndCategory: `PGSO Pool • ${l.driverName}`,
        travelDateRaw: toManilaISODate(l.departureDateTime),
        travelDateLabel: formatDate(l.departureDateTime || l.travelDates.split("–")[0]?.trim()),
        travelTimeLabel: depTimeStr
          ? `${depTimeStr}${retTimeStr ? ` – ${retTimeStr}` : ""}`
          : "Returned",
        createdAtMs: new Date(l.returnDateTime || l.departureDateTime || 0).getTime() || 0,
        fuelLabel: `${l.allocatedFuelLiters} L`,
        statusTab: "liquidation",
        statusLabel: "For Liquidation",
        statusSubtext: "",
        tone: "primary",
        requestType: "pgso_pool",
        isWalkIn: false,
        isEmergency: false,
        isNoRis:
          !l.risNumber &&
          (!l.allocatedFuelLiters || parseFloat(l.allocatedFuelLiters) <= 0),
        hasTripTicket: true,
        actionLabel: "Audit & Close",
        primaryHref: `/trip-tickets/liquidate/${encodeURIComponent(l.tripTicketNumber)}`,
        detailsHref: `/trip-tickets/${encodeURIComponent(l.tripTicketNumber)}`,
        printHref: `/trip-tickets/print/${encodeURIComponent(l.tripTicketNumber)}`,
      };
    });

    const archRows: UnifiedQueueRow[] = initialData.masterArchives.map((a) => {
      const isCancelled =
        a.status === "cancelled_pre_issuance" || a.status === "voided_post_issuance";
      const archOfficeShort = getOfficeShortcut(a.requestingOffice);
      const archSourcing =
        a.requestType === "borrowed_unit"
          ? "External / Borrowed"
          : a.requestType === "own_vehicle"
            ? `${archOfficeShort} Pool`
            : "PGSO Pool";
      const extractedRisMatch = a.fuelReleased.match(/\(([^)]+)\)/);
      const extractedRis =
        extractedRisMatch && extractedRisMatch[1] !== "Not Issued"
          ? extractedRisMatch[1]
          : null;
      return {
        id: `arch-${a.id}`,
        identifier: a.tripTicketNumber,
        risNumber: extractedRis,
        secondaryRef: a.travelOrderNo || "",
        groupKey: a.travelOrderGroupId || a.travelOrderNo || "",
        modeTag: "",
        officeShort: archOfficeShort,
        officeFull: a.requestingOffice,
        destination: a.destination,
        purposeAndRequester: a.purpose,
        plateOrNeed: a.plateNo,
        vehicleSubtext: a.vehicleModel,
        driverAndCategory: `${archSourcing} • ${a.driverName}`,
        travelDateRaw: a.createdAt ? a.createdAt.split("T")[0] : "",
        travelDateLabel: formatDate(a.travelDates ? a.travelDates.split("–")[0]?.trim() : a.createdAt),
        travelTimeLabel: isCancelled ? "Cancelled" : "Completed",
        createdAtMs: new Date(a.liquidatedAt || a.createdAt || 0).getTime() || 0,
        fuelLabel: a.fuelReleased.split(" (")[0],
        statusTab: isCancelled ? "cancelled" : "liquidated",
        statusLabel: isCancelled ? "Cancelled" : "Liquidated",
        statusSubtext: a.actualDistanceKm ? `${a.actualDistanceKm} km logged` : "",
        tone: isCancelled ? "muted" : "emerald",
        requestType: a.requestType,
        isWalkIn: false,
        isEmergency: false,
        isNoRis: !a.fuelReleased || a.fuelReleased.startsWith("0 L"),
        hasTripTicket: true,
        actionLabel: "View & Print",
        primaryHref: `/trip-tickets/${encodeURIComponent(a.tripTicketNumber)}`,
        detailsHref: `/trip-tickets/${encodeURIComponent(a.tripTicketNumber)}`,
        printHref: `/trip-tickets/print/${encodeURIComponent(a.tripTicketNumber)}`,
      };
    });

    const combined = [...reqRows, ...activeRows, ...liqRows, ...archRows].sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
    const groups = new Map<string, UnifiedQueueRow[]>();
    for (const row of combined) {
      const key = getGroupableToKey(row.groupKey);
      if (key) {
        const list = groups.get(key) || [];
        list.push(row);
        groups.set(key, list);
      }
    }

    const clustered: UnifiedQueueRow[] = [];
    const emittedKeys = new Set<string>();
    for (const row of combined) {
      const key = getGroupableToKey(row.groupKey);
      if (!key) {
        clustered.push(row);
        continue;
      }
      if (emittedKeys.has(key)) continue;
      emittedKeys.add(key);
      const groupRows = groups.get(key) || [row];
      if (groupRows.length > 1) {
        groupRows.forEach((gRow, idx) => {
          clustered.push({
            ...gRow,
            convoyBadge: `Convoy ${idx + 1}/${groupRows.length}`,
          });
        });
      } else {
        clustered.push(row);
      }
    }

    return clustered;
  }, [initialData]);

  // Tab Counts
  const tabCounts = useMemo(() => {
    const counts: Record<QueueStatusTab, number> = {
      all: allRows.length,
      for_review: 0,
      pending_docs: 0,
      approved: 0,
      liquidation: 0,
      returned: 0,
      liquidated: 0,
      cancelled: 0,
    };
    for (const row of allRows) {
      counts[row.statusTab] += 1;
    }
    return counts;
  }, [allRows]);

  const unseenPendingIds = useMemo(
    () => allRows.filter((row) => isRowUnread(row)).map((row) => row.id),
    [allRows, isRowUnread]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = allRows.filter((r) => {
      if (activeTab !== "all" && r.statusTab !== activeTab) return false;

      if (channelFilter !== "all") {
        if (channelFilter === "walkin" && !r.isWalkIn) return false;
        if (channelFilter === "digital" && r.isWalkIn) return false;
        if (channelFilter === "emergency" && !r.isEmergency && r.requestType !== "emergency") {
          return false;
        }
        if (
          channelFilter !== "walkin" &&
          channelFilter !== "digital" &&
          channelFilter !== "emergency" &&
          r.requestType !== channelFilter
        ) {
          return false;
        }
      }

      if (travelDateFilter && r.travelDateRaw !== travelDateFilter) {
        return false;
      }

      if (q) {
        const hay = `${r.identifier} ${r.secondaryRef} ${r.officeShort} ${r.officeFull} ${r.destination} ${r.purposeAndRequester} ${r.plateOrNeed} ${r.vehicleSubtext} ${r.driverAndCategory} ${r.fuelLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortOption === "oldest") {
      return [...matched].sort((a, b) => a.createdAtMs - b.createdAtMs);
    }
    if (sortOption === "travel_soonest") {
      return [...matched].sort((a, b) =>
        (a.travelDateRaw || "9999-12-31").localeCompare(b.travelDateRaw || "9999-12-31")
      );
    }
    if (sortOption === "destination_az") {
      return [...matched].sort((a, b) =>
        a.destination.localeCompare(b.destination, undefined, { sensitivity: "base" })
      );
    }
    // Default ("newest"): newest submitted/created at the very top
    return matched;
  }, [allRows, activeTab, channelFilter, travelDateFilter, searchQuery, sortOption]);

  // 4 Clickable Summary KPI Cards
  const kpis: KpiItem[] = useMemo(
    () => [
      {
        label: "Total Trips",
        value: String(allRows.length),
        description: "All trip requests and active trips",
        icon: FileText,
        hasIconBox: true,
        href: "/trip-tickets?tab=all",
      },
      {
        label: "For PGSO Review",
        value: String(tabCounts.for_review + tabCounts.pending_docs),
        description: "Needs vehicle confirmation or RIS",
        icon: Clock,
        hasIconBox: true,
        href: "/trip-tickets?tab=for_review",
      },
      {
        label: "Urgent / Pending Docs",
        value: String(tabCounts.pending_docs + tabCounts.returned),
        description: "Urgent trips and returned requests",
        icon: WarningCircle,
        hasIconBox: true,
        href: "/trip-tickets?tab=pending_docs",
      },
      {
        label: "For Liquidation",
        value: String(tabCounts.liquidation),
        description: "Returned trips ready to close",
        icon: CheckCircle,
        hasIconBox: true,
        href: "/trip-tickets?tab=liquidation",
      },
    ],
    [allRows.length, tabCounts]
  );

  const handleCompleteTrip = useCallback(
    async (dispatch: ActiveDispatchRecord) => {
      try {
        const res = await markTripPaperReturnedAction(dispatch.id);
        if (res.success) {
          toast.success("Vehicle & Driver Marked Returned", {
            description:
              res.message ||
              `${dispatch.tripTicketNumber} returned. Vehicle & driver are now free for new trips.`,
          });
          router.refresh();
        } else {
          toast.error("Could Not Mark Returned", {
            description: res.error || "Please try again.",
          });
        }
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : "An error occurred";
        toast.error("Error", { description: errorMsg });
      }
    },
    [router]
  );

  const columns: DataGridColumn<UnifiedQueueRow>[] = useMemo(
    () => [
      {
        id: "ticket",
        header: "Destination & Date",
        sortValue: (r) => r.destination,
        sortable: true,
        cellOverflowVisible: true,
        className: "relative w-[36%] sm:w-[25%]",
        cell: (r, _index, visibleRows) => {
          const modePillCls =
            r.modeTag === "Digital"
              ? "bg-blue-50 text-primary border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20"
              : r.modeTag === "Emergency"
                ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                : r.modeTag === "Dispatched"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                  : r.modeTag === "Returned"
                    ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20"
                    : "bg-muted text-muted-foreground border-border";

          const myTo = getGroupableToKey(r.groupKey);
          const idx = visibleRows ? visibleRows.indexOf(r) : -1;
          const prevTo =
            idx > 0 && visibleRows
              ? getGroupableToKey(visibleRows[idx - 1].groupKey)
              : "";
          const nextTo =
            idx >= 0 && visibleRows && idx < visibleRows.length - 1
              ? getGroupableToKey(visibleRows[idx + 1].groupKey)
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
              <div className="min-w-0 space-y-1">
                <div className={isConnected ? "pl-3.5 min-w-0 space-y-1" : "min-w-0 space-y-1"}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    {r.isPastDueUndispatched ? (
                      <span
                        className="size-2 rounded-full bg-rose-600 shrink-0 animate-pulse"
                        title="Past travel date — RIS / Dispatch not yet approved"
                        aria-label="Past travel date — not yet dispatched"
                      />
                    ) : isRowUnread(r) ? (
                      <span
                        className="size-2 rounded-full bg-primary shrink-0 animate-pulse"
                        title="New / Untouched Request"
                        aria-label="New unread request"
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        markQueueViewed([r.id]);
                        startRouteProgress();
                        router.push(r.primaryHref);
                      }}
                      className="font-bold text-xs sm:text-sm text-primary hover:underline text-left cursor-pointer truncate block max-w-full"
                      title={r.destination}
                    >
                      {r.destination || "Official Travel"}
                    </button>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate max-w-full">
                    {r.travelDateLabel} &bull; {r.officeShort}
                  </p>
                  {(r.modeTag || r.convoyBadge) && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      {r.modeTag && (
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap ${modePillCls}`}
                        >
                          {r.modeTag}
                        </span>
                      )}
                      {r.convoyBadge && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-primary border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20 whitespace-nowrap shrink-0">
                          {r.convoyBadge}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          );
        },
      },
      {
        id: "ris",
        header: "RIS Number & Fuel",
        sortValue: (r) => r.risNumber || "",
        sortable: true,
        className: "w-[22%] sm:w-[13%]",
        cell: (r) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold italic text-xs text-foreground truncate">
              {r.risNumber || (r.isNoRis ? "No RIS" : "Pending RIS")}
            </p>
            <p className="text-[11px] text-muted-foreground truncate" title={r.fuelLabel}>
              {r.fuelLabel}
            </p>
          </div>
        ),
      },
      {
        id: "sourcing",
        header: "Sourcing, Vehicle & Driver",
        sortValue: (r) => `${r.plateOrNeed} ${r.driverAndCategory}`,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[21%]",
        cell: (r) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-medium text-xs text-foreground truncate">
              {r.plateOrNeed}{" "}
              <span className="font-normal text-muted-foreground text-[11px]">
                ({r.vehicleSubtext})
              </span>
            </p>
            <p className="text-[11px] text-muted-foreground truncate">{r.driverAndCategory}</p>
          </div>
        ),
      },
      {
        id: "travel",
        header: "Travel Date",
        sortValue: (r) => r.travelDateRaw,
        sortable: true,
        headerClassName: "hidden lg:table-cell",
        className: "hidden lg:table-cell w-[13%]",
        cell: (r) => (
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium text-foreground truncate">{r.travelDateLabel}</p>
            <p className="text-[11px] text-muted-foreground truncate">{r.travelTimeLabel}</p>
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        sortValue: (r) => r.statusLabel,
        className: "w-[24%] sm:w-[16%]",
        cell: (r) => {
          const pillCls = {
            primary:
              "bg-blue-50 text-primary border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20",
            amber:
              "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20",
            emerald:
              "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20",
            destructive:
              "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20",
            muted:
              "bg-muted text-muted-foreground border-border",
          }[r.tone];
          const dotCls = {
            primary: "bg-primary",
            amber: "bg-amber-500",
            emerald: "bg-emerald-500",
            destructive: "bg-rose-500",
            muted: "bg-muted-foreground",
          }[r.tone];

          const effectivePillCls = r.isPastDueUndispatched
            ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
            : pillCls;

          return (
            <div className="min-w-0">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${effectivePillCls}`}
              >
                <span
                  className={`size-1.5 rounded-full shrink-0 ${
                    r.isPastDueUndispatched
                      ? "bg-rose-600 animate-pulse"
                      : dotCls
                  }`}
                />
                <span className="truncate">
                  {r.isPastDueUndispatched ? "Invalid" : r.statusLabel}
                </span>
              </span>
            </div>
          );
        },
      },
      {
        id: "action",
        header: "Action",
        align: "right",
        headerClassName: "text-right",
        className: "w-[12%] text-right",
        cell: (r) => (
          <div className="flex justify-end w-full" onClick={(e) => e.stopPropagation()}>
            {r.isPastDueUndispatched && r.rawRequest ? (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => setCancelInvalidRow(r.rawRequest!)}
                className="w-full h-9 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Cancel
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant={r.statusTab === "for_review" || r.statusTab === "pending_docs" || r.statusTab === "liquidation" ? "default" : "outline"}
                onClick={() => {
                  markQueueViewed([r.id]);
                  startRouteProgress();
                  router.push(r.primaryHref);
                }}
                className="w-full h-9 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {r.actionLabel}
              </Button>
            )}
          </div>
        ),
      },
    ],
    [router, isRowUnread, markQueueViewed]
  );

  const rowActions: DataGridRowAction<UnifiedQueueRow>[] = useMemo(
    () => [
      {
        id: "primary",
        label: "Open Primary Action",
        description: "Open the recommended Dispatch, Audit, or Review handler",
        icon: PaperPlaneRight,
        onClick: (r) => {
          markQueueViewed([r.id]);
          startRouteProgress();
          router.push(r.primaryHref);
        },
      },
      {
        id: "details",
        label: "Inspect Complete Record Details",
        description: "View full travel purpose, attachments, itinerary stops, and audit trail",
        icon: Eye,
        onClick: (r) => {
          markQueueViewed([r.id]);
          startRouteProgress();
          router.push(r.detailsHref);
        },
      },
      {
        id: "view-deficiency",
        label: "View Deficiency Note",
        description: "Inspect compliance reason and instructions sent to the requesting office",
        icon: WarningCircle,
        variant: "destructive",
        hidden: (r) => !r.rawRequest?.deficiencyReason,
        onClick: (r) => {
          if (r.rawRequest) {
            setViewDeficiencyRow(r.rawRequest);
          }
        },
      },
      {
        id: "view-schedule",
        label: "View Dispatch Schedule",
        description: "Open this Trip Ticket on the PGSO Dispatch Calendar timeline",
        icon: Calendar,
        hidden: (r) => r.statusTab !== "approved",
        onClick: (r) => {
          startRouteProgress();
          const params = new URLSearchParams();
          if (r.travelDateRaw) params.set("date", r.travelDateRaw);
          params.set("search", r.identifier);
          router.push(`/dispatch?${params.toString()}`);
        },
      },
      {
        id: "mark-completed",
        label: "Mark Returned (Paper Received)",
        description: "Immediately free vehicle & driver for new trips and move to liquidation",
        icon: CheckCircle,
        hidden: (r) => !r.rawActiveDispatch || !r.rawActiveDispatch.isPgsoPoolAsset,
        onClick: (r) => {
          if (r.rawActiveDispatch) {
            void handleCompleteTrip(r.rawActiveDispatch);
          }
        },
      },
      {
        id: "print-slips",
        label: "Print Driver's Trip Ticket & Fuel RIS",
        description: "Generate printable official triplicate slips and COA Appendix 63 RIS",
        icon: Printer,
        hidden: (r) => !r.printHref,
        onClick: (r) => {
          if (!r.printHref) return;
          startRouteProgress();
          router.push(r.printHref);
        },
      },
      {
        id: "move-invalid-cancelled",
        label: "Move to Cancelled",
        description: "Archive this expired past-due request (and any convoy units under the same TO) to Cancelled",
        icon: XCircle,
        variant: "destructive",
        hidden: (r) => !r.rawRequest || !r.isPastDueUndispatched,
        onClick: (r) => {
          if (r.rawRequest) {
            setCancelInvalidRow(r.rawRequest);
          }
        },
      },
      {
        id: "flag-deficiency",
        label: "Return with Deficiency Notice",
        description: "Flag missing Travel Order, signature, or borrowed unit agreement",
        icon: Flag,
        variant: "destructive",
        hidden: (r) => !r.rawRequest || Boolean(r.isPastDueUndispatched),
        onClick: (r) => {
          if (r.rawRequest) {
            setDeficiencyRequest(r.rawRequest);
          }
        },
      },
    ],
    [router, handleCompleteTrip, markQueueViewed]
  );

  const STATUS_TABS: { id: QueueStatusTab; label: string; count: number }[] = [
    { id: "all", label: "All", count: tabCounts.all },
    { id: "for_review", label: "For Review", count: tabCounts.for_review },
    { id: "pending_docs", label: "Pending Docs", count: tabCounts.pending_docs },
    { id: "approved", label: "Approved / In Transit", count: tabCounts.approved },
    { id: "liquidation", label: "For Liquidation", count: tabCounts.liquidation },
    { id: "returned", label: "Returned / Deficiency", count: tabCounts.returned },
    { id: "liquidated", label: "Liquidated", count: tabCounts.liquidated },
    { id: "cancelled", label: "Cancelled", count: tabCounts.cancelled },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Page Header matching 01-ttp-requests-queue.html */}
      <TripTicketsHeader />

      {/* 2. Summary KPI Metric Cards matching 01-ttp-requests-queue.html */}
      <KpiGrid items={kpis} />

      {/* 3. Unified PGSO Requests DataGrid Card (matching 01-ttp-requests-queue.html) */}
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-border bg-card space-y-3">
          {/* Row 1: Full-Width Solid-Blue Pill Status Tabs */}
          <div className="w-full flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1 shadow-2xs overflow-x-auto no-scrollbar">
            {STATUS_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 justify-center px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] font-mono py-0.5 px-2 rounded-full ${isActive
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

          {/* Row 2: Full-Width Flex Search Bar + Type/Channel Filter + Travel Date Filter */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 w-full">
            <div className="relative flex-1 min-w-[240px]">
              <MagnifyingGlass className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search TT #, RIS #, Office, Driver, Plate, or Destination..."
                className="h-9 w-full pl-10 text-xs bg-background"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <div className="w-48">
                <Select
                  value={channelFilter}
                  items={CHANNEL_FILTER_ITEMS}
                  onValueChange={(val) => {
                    if (val) setChannelFilter(val as TypeChannelFilter);
                  }}
                >
                  <SelectTrigger className="h-9 text-xs bg-background">
                    <SelectValue placeholder="All Types & Channels" />
                  </SelectTrigger>
                  <SelectContent>
                    {CHANNEL_FILTER_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value} className="text-xs">
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-44">
                <Select
                  value={sortOption}
                  items={SORT_FILTER_ITEMS}
                  onValueChange={(val) => {
                    if (val) setSortOption(val as QueueSortOption);
                  }}
                >
                  <SelectTrigger className="h-9 text-xs bg-background">
                    <SelectValue placeholder="Sort: Newest First" />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_FILTER_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value} className="text-xs">
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-40">
                <DatePicker
                  value={travelDateFilter}
                  onChange={setTravelDateFilter}
                  placeholder="Travel Date"
                  className="h-9 text-xs bg-background"
                />
              </div>

              {(searchQuery || channelFilter !== "all" || travelDateFilter || sortOption !== "newest") && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  title="Reset filters"
                  aria-label="Reset filters"
                  onClick={() => {
                    setSearchQuery("");
                    setChannelFilter("all");
                    setTravelDateFilter("");
                    setSortOption("newest");
                  }}
                  className="size-9 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                >
                  <ArrowCounterClockwise className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </div>

        <DataGrid
          data={filteredRows}
          columns={columns}
          getRowKey={(r) => r.id}
          getRowClassName={(r) =>
            isRowUnread(r)
              ? "bg-blue-50/85 dark:bg-primary/15 hover:bg-blue-100/70 dark:hover:bg-primary/20 shadow-[inset_3px_0_0_0_hsl(var(--primary))]"
              : ""
          }
          onRowClick={(r) => {
            if (isRowUnread(r)) markQueueViewed([r.id]);
          }}
          hideToolbar
          borderless
          pageSize={25}
          showPageSizeSelector={false}
          rowActions={rowActions}
          rowActionTitle={(r) => `${r.identifier} • ${r.officeShort}`}
          rowActionSubtitle={(r) => `${r.destination} • ${r.plateOrNeed}`}
          emptyMessage="No requests match your current filter"
          emptySubMessage="Try switching status tabs or clearing your search and date filters."
        />
      </div>

      <DeficiencyNoticeModal
        open={Boolean(deficiencyRequest)}
        onOpenChange={(open) => !open && setDeficiencyRequest(null)}
        request={deficiencyRequest}
        onSuccess={() => router.refresh()}
      />

      {/* Read-Only Deficiency Note Viewer Modal */}
      <Dialog
        open={Boolean(viewDeficiencyRow)}
        onOpenChange={(open) => !open && setViewDeficiencyRow(null)}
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
                    {viewDeficiencyRow?.requestNumber}
                  </span>{" "}
                  &bull; {viewDeficiencyRow?.requestingOffice}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {viewDeficiencyRow && (
            <div className="space-y-3 py-1 text-xs">
              <div className="p-3.5 rounded-xl border border-destructive/30 bg-destructive/10 space-y-1.5">
                <p className="font-bold text-destructive">
                  {viewDeficiencyRow.deficiencyReason || "Pending Compliance"}
                </p>
                <p className="text-rose-900 dark:text-rose-200 leading-relaxed">
                  {viewDeficiencyRow.deficiencyRemarks ||
                    "No additional deficiency remarks recorded."}
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViewDeficiencyRow(null)}
              className="text-xs"
            >
              Close
            </Button>
            {viewDeficiencyRow && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const reqNo = viewDeficiencyRow.requestNumber;
                  setViewDeficiencyRow(null);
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

      <ConfirmationModal
        isOpen={cancelInvalidRow !== null}
        onOpenChange={(open) => {
          if (!open && !isCancellingInvalid) setCancelInvalidRow(null);
        }}
        title="Move Invalidated Request to Cancelled?"
        description={
          cancelInvalidRow
            ? `The travel date (${formatDate(cancelInvalidRow.departureDate)}) for ${cancelInvalidRow.requestNumber} passed without dispatch. Confirming will move it — and any other pending convoy units under the same Travel Order — to Cancelled with a permanent audit log.`
            : ""
        }
        confirmText="Move to Cancelled"
        variant="destructive"
        isLoading={isCancellingInvalid}
        onConfirm={async () => {
          if (!cancelInvalidRow) return;
          try {
            setIsCancellingInvalid(true);
            const res = await cancelInvalidatedRequestAction(cancelInvalidRow.id);
            if (res.success) {
              toast.success("Moved to Cancelled", { description: res.message });
              setCancelInvalidRow(null);
              router.refresh();
            } else {
              toast.error("Action Failed", {
                description: res.error || "Could not move invalidated request to Cancelled.",
              });
            }
          } finally {
            setIsCancellingInvalid(false);
          }
        }}
      />
    </div>
  );
}
