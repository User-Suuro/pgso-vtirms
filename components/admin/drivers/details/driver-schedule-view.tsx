"use client";

import { useState } from "react";
import { DriverScheduleGrid } from "./driver-schedule-grid";
import { DriverSpecificEventCalendar } from "./driver-specific-event-calendar";
import { Calendar, List, CalendarDots } from "@phosphor-icons/react/dist/ssr";
import type {
  DriverItem,
  DispatchScheduleItem,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DriverScheduleViewProps {
  driver: DriverItem;
  schedule: DispatchScheduleItem[];
  timelineItem?: DriverScheduleTimelineItem;
  monthOverview?: MonthOverviewDay[];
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
      {/* 1. Schedule Header Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold shrink-0">
            <Calendar className="size-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
              Driver Dispatch Schedule & Availability
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Official PGSO motorpool dispatch schedule, operational availability, and calendar logs for {driver.fullName}.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Dedicated View Switcher Row (Placed below header card for un-cramped spacing) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 shadow-2xs">
          <button
            type="button"
            aria-label="View Schedule Table"
            onClick={() => setActiveTab("dgv")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "dgv"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <List className={`size-4 ${activeTab === "dgv" ? "text-primary-foreground" : "text-muted-foreground"}`} />
            <span>Schedule Log (Table)</span>
            <span className={`ml-1 inline-flex items-center justify-center leading-none h-5 min-w-[22px] px-1.5 text-[10px] font-mono tabular-nums rounded-full shrink-0 ${activeTab === "dgv" ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {schedule.length}
            </span>
          </button>

          <button
            type="button"
            aria-label="View Event Calendar"
            onClick={() => setActiveTab("calendar")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "calendar"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CalendarDots className={`size-4 ${activeTab === "calendar" ? "text-primary-foreground" : "text-muted-foreground"}`} />
            <span>Event Calendar</span>
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          {activeTab === "dgv"
            ? "Interactive schedule log with multi-field search, paging, and shift inspection."
            : "Interactive availability timeline, weekly duty matrix, and monthly calendar."}
        </p>
      </div>

      {/* Render Active View */}
      {activeTab === "dgv" ? (
        <DriverScheduleGrid schedule={schedule} driver={driver} />
      ) : (
        <DriverSpecificEventCalendar
          driver={driver}
          schedule={schedule}
        />
      )}
    </div>
  );
}
