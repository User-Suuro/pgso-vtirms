"use client";

import { Calendar } from "@phosphor-icons/react/dist/ssr";
import { DispatchEventCalendar } from "@/components/admin/drivers/schedule/dispatch-event-calendar";
import type {
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DispatchTimelineViewProps {
  scheduleData: {
    timelineItems: DriverScheduleTimelineItem[];
    monthOverview: MonthOverviewDay[];
    selectedDate?: string;
  };
}

export function DispatchTimelineView({
  scheduleData,
}: DispatchTimelineViewProps) {
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Calendar className="size-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Daily Hourly Dispatch Timeline
            </h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Track hourly assignments of PGSO pool vehicles and drivers from 06:00 AM to 08:00 PM.
          </p>
        </div>
      </div>

      {/* Interactive Calendar Timeline */}
      <DispatchEventCalendar
        timelineItems={scheduleData.timelineItems}
        monthOverview={scheduleData.monthOverview}
        initialDate={scheduleData.selectedDate}
        initialMode="hours"
      />
    </div>
  );
}
