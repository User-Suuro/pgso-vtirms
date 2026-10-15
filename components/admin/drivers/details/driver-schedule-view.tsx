"use client";

import { useState } from "react";
import { DriverScheduleGrid } from "./driver-schedule-grid";
import { DriverSpecificEventCalendar } from "./driver-specific-event-calendar";
import { Calendar, List, CalendarDays } from "lucide-react";
import type {
  DriverItem,
  DispatchScheduleItem,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DriverScheduleViewProps {
  driver: DriverItem;
  schedule: DispatchScheduleItem[];
  timelineItem: DriverScheduleTimelineItem;
  monthOverview: MonthOverviewDay[];
}

export function DriverScheduleView({
  driver,
  schedule,
  timelineItem,
  monthOverview,
}: DriverScheduleViewProps) {
  const [activeTab, setActiveTab] = useState<"dgv" | "calendar">("dgv");

  return (
    <div className="space-y-4">
      {/* Schedule Header & Primary View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="size-5 text-primary" />
            <h2 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
              Driver Dispatch Schedule & Availability
            </h2>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {activeTab === "dgv"
              ? `Operational shift log, standby records, and duty history for ${driver.fullName}.`
              : `Interactive event calendar timeline and monthly availability matrix for ${driver.fullName}.`}
          </p>
        </div>

        {/* View Switcher: DGV vs Event Calendar */}
        <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 shrink-0 self-start sm:self-auto shadow-2xs">
          <button
            type="button"
            aria-label="View Schedule Table"
            onClick={() => setActiveTab("dgv")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "dgv"
                ? "bg-card text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <List className="size-3.5 text-primary" />
            <span>Schedule Log (Table)</span>
          </button>

          <button
            type="button"
            aria-label="View Event Calendar"
            onClick={() => setActiveTab("calendar")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "calendar"
                ? "bg-card text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CalendarDays className="size-3.5 text-primary" />
            <span>Event Calendar</span>
          </button>
        </div>
      </div>

      {/* Render Active View */}
      {activeTab === "dgv" ? (
        <DriverScheduleGrid schedule={schedule} driver={driver} />
      ) : (
        <DriverSpecificEventCalendar
          driver={driver}
          timelineItem={timelineItem}
          monthOverview={monthOverview}
        />
      )}
    </div>
  );
}
