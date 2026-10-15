"use client";

import { useState } from "react";
import { DispatchHourlyTimeline } from "@/components/admin/drivers/schedule/dispatch-hourly-timeline";
import { DispatchWeeklyMatrix } from "@/components/admin/drivers/schedule/dispatch-weekly-matrix";
import { DispatchMonthlyOverview } from "@/components/admin/drivers/schedule/dispatch-monthly-overview";
import type {
  DispatchViewMode,
  DriverItem,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DriverSpecificEventCalendarProps {
  driver: DriverItem;
  timelineItem: DriverScheduleTimelineItem;
  monthOverview: MonthOverviewDay[];
}

export function DriverSpecificEventCalendar({
  driver,
  timelineItem,
  monthOverview,
}: DriverSpecificEventCalendarProps) {
  const [viewMode, setViewMode] = useState<DispatchViewMode>("hours");

  return (
    <div className="space-y-4">
      {/* Event Calendar Mode Switcher & Description */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-card border border-border shadow-xs">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
            {viewMode === "hours" && "Daily Hourly Dispatch Timeline"}
            {viewMode === "week" && "Weekly Fleet Dispatch Matrix"}
            {viewMode === "month" && "Monthly Availability Overview (March 2026)"}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {viewMode === "hours" &&
              `Hourly shift window and duty readiness for ${driver.fullName} from 06:00 AM to 08:00 PM.`}
            {viewMode === "week" &&
              `Weekly duty and standby status across the current operating week.`}
            {viewMode === "month" &&
              `Monthly calendar showing standby readiness, official leave dates, and active duty.`}
          </p>
        </div>

        {/* View Switcher Toggle Segment (Matching Figma / Outside Calendar) */}
        <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1 shrink-0 self-start sm:self-auto shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode("hours")}
            className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "hours"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Hours (Day)
          </button>

          <button
            type="button"
            onClick={() => setViewMode("week")}
            className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "week"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Week
          </button>

          <button
            type="button"
            onClick={() => setViewMode("month")}
            className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
              viewMode === "month"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Month
          </button>
        </div>
      </div>

      {/* Render Selected View specifically for this driver */}
      {viewMode === "hours" && (
        <DispatchHourlyTimeline items={[timelineItem]} />
      )}
      {viewMode === "week" && (
        <DispatchWeeklyMatrix items={[timelineItem]} />
      )}
      {viewMode === "month" && (
        <DispatchMonthlyOverview days={monthOverview} />
      )}
    </div>
  );
}
