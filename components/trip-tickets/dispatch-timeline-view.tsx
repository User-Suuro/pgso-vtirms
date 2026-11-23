"use client";

import Link from "next/link";
import { Calendar, Plus, ListBullets } from "@phosphor-icons/react/dist/ssr";
import { DispatchEventCalendar } from "@/components/admin/drivers/schedule/dispatch-event-calendar";
import { DispatchTicketCalendar } from "@/components/trip-tickets/dispatch/dispatch-ticket-calendar";
import type {
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";
import type { TripTicketsPageData } from "@/types/trip-ticket.types";

interface DispatchTimelineViewProps {
  scheduleData: {
    timelineItems: DriverScheduleTimelineItem[];
    monthOverview: MonthOverviewDay[];
    selectedDate?: string;
  };
  tripData?: TripTicketsPageData;
}

export function DispatchTimelineView({
  scheduleData,
  tripData,
}: DispatchTimelineViewProps) {
  return (
    <div className="space-y-6">
      {/* Header Banner matching 05-ttp-dispatch-schedule.html */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Calendar className="size-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Trip Tickets Dispatch Calendar
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Calendar view of scheduled and active Trip Tickets across Hours (Day), Week, and Month views.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <Link
            href="/trip-tickets"
            className="h-10 px-4 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors"
          >
            <ListBullets className="size-4 text-primary" />
            <span>Trip Tickets Queue</span>
          </Link>
          <Link
            href="/trip-tickets/new"
            className="h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Plus className="size-4" />
            <span>New Walk-In Request</span>
          </Link>
        </div>
      </div>

      {/* Trip Tickets Dispatch Calendar (matching 05-ttp-dispatch-schedule.html) */}
      {tripData ? (
        <DispatchTicketCalendar tripData={tripData} />
      ) : (
        <DispatchEventCalendar
          timelineItems={scheduleData.timelineItems}
          monthOverview={scheduleData.monthOverview}
          initialDate={scheduleData.selectedDate}
          initialMode="hours"
        />
      )}
    </div>
  );
}
