"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import { TripTicketsHeader } from "@/components/trip-tickets/trip-tickets-header";
import {
  TripTicketsTabBar,
  type TripTicketsTab,
} from "@/components/trip-tickets/trip-tickets-tab-bar";
import { PendingRequestsTable } from "@/components/trip-tickets/pending-requests-table";
import { WalkInRequestsTable } from "@/components/trip-tickets/walk-in-requests-table";
import { ActiveDispatchesTable } from "@/components/trip-tickets/active-dispatches-table";
import { LiquidationDueTable } from "@/components/trip-tickets/liquidation-due-table";
import { MasterArchiveTable } from "@/components/trip-tickets/master-archive-table";
import { DeficiencyNoticeModal } from "@/components/trip-tickets/modals/deficiency-notice-modal";
import { completeTripAction } from "@/actions/trip-ticket.actions";
import type {
  TripTicketsPageData,
  TripRequestWithDetails,
  ActiveDispatchRecord,
  LiquidationDueRecord,
} from "@/types/trip-ticket.types";

interface TripTicketsPageViewProps {
  initialData: TripTicketsPageData;
}

export function TripTicketsPageView({ initialData }: TripTicketsPageViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TripTicketsTab>("pending");

  // Action modals state
  const [deficiencyRequest, setDeficiencyRequest] = useState<TripRequestWithDetails | null>(null);

  // Compute overdue active dispatches count for officer alert
  const overdueActiveCount = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return (initialData.activeDispatches || []).filter((d) => {
      const dateToUse = d.returnDateTime || d.departureDateTime;
      if (!dateToUse) return false;
      const targetDate = new Date(dateToUse);
      if (isNaN(targetDate.getTime())) return false;
      const targetDay = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth(),
        targetDate.getDate()
      ).getTime();
      return targetDay < startOfToday;
    }).length;
  }, [initialData.activeDispatches]);

  const handleRefresh = () => {
    router.refresh();
  };

  const handleCompleteTrip = async (dispatch: ActiveDispatchRecord) => {
    try {
      const res = await completeTripAction(dispatch.id);
      if (res.success) {
        toast.success("Trip Mission Completed", {
          description: res.message || `Mission completed for ${dispatch.tripTicketNumber || "trip ticket"}.`,
        });
        router.refresh();
      } else {
        toast.error("Trip Completion Failed", {
          description: res.error || "Failed to complete trip",
        });
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "An error occurred";
      toast.error("Trip Completion Error", {
        description: errorMsg,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header (with single + New Trip Ticket CTA linking to dedicated page) */}
      <TripTicketsHeader />

      {/* Tabs */}
      <TripTicketsTabBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        pendingCount={initialData.stats.pendingCount}
        walkInCount={initialData.stats.walkInCount}
        activeCount={initialData.stats.activeCount}
        overdueActiveCount={overdueActiveCount}
        liquidationCount={initialData.stats.liquidationCount}
        archiveCount={initialData.stats.archiveCount}
      />

      {/* Main Content Area based on Active Tab */}
      <div className="pt-2">
        {activeTab === "pending" && (
          <PendingRequestsTable
            requests={initialData.pendingRequests}
            onDispatch={(req) => router.push(`/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`)}
            onReturnDeficiency={(req) => setDeficiencyRequest(req)}
            onViewDetails={(req) => router.push(`/trip-tickets/${encodeURIComponent(req.requestNumber)}`)}
          />
        )}

        {activeTab === "walkin" && (
          <WalkInRequestsTable
            requests={initialData.walkInRequests}
            onDispatch={(req) => router.push(`/trip-tickets/dispatch/${encodeURIComponent(req.requestNumber)}`)}
            onReturnDeficiency={(req) => setDeficiencyRequest(req)}
            onViewDetails={(req) => router.push(`/trip-tickets/${encodeURIComponent(req.requestNumber)}`)}
          />
        )}

        {activeTab === "active" && (
          <ActiveDispatchesTable
            dispatches={initialData.activeDispatches}
            onCompleteTrip={handleCompleteTrip}
            onViewDetails={(d) => router.push(`/trip-tickets/${encodeURIComponent(d.tripTicketNumber)}`)}
          />
        )}

        {activeTab === "liquidation" && (
          <LiquidationDueTable
            records={initialData.liquidationDues}
            onLiquidate={(record) =>
              router.push(`/trip-tickets/liquidate/${encodeURIComponent(record.tripTicketNumber)}`)
            }
            onViewDetails={(r) => router.push(`/trip-tickets/${encodeURIComponent(r.tripTicketNumber)}`)}
          />
        )}

        {activeTab === "archive" && (
          <MasterArchiveTable
            records={initialData.masterArchives}
            onViewRecord={(r) => router.push(`/trip-tickets/${encodeURIComponent(r.tripTicketNumber)}`)}
          />
        )}
      </div>

      {/* Focused Action Modal: Deficiency Notice */}
      <DeficiencyNoticeModal
        open={Boolean(deficiencyRequest)}
        onOpenChange={(open) => !open && setDeficiencyRequest(null)}
        request={deficiencyRequest}
        onSuccess={handleRefresh}
      />
    </div>
  );
}
