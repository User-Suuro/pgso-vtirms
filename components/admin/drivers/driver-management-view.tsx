"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Users, Calendar } from "@phosphor-icons/react/dist/ssr";
import { DriverHeader } from "./driver-header";
import { DriverKpis } from "./driver-kpis";
import { DriverTable } from "./driver-table";
import { DispatchEventCalendar } from "./schedule/dispatch-event-calendar";
import type {
  DriverItem,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DriverManagementViewProps {
  initialDrivers: DriverItem[];
  scheduleData: {
    timelineItems: DriverScheduleTimelineItem[];
    monthOverview: MonthOverviewDay[];
  };
  isLoading?: boolean;
  isReadOnly?: boolean;
}

export function DriverManagementView({
  initialDrivers,
  scheduleData,
  isLoading = false,
  isReadOnly = false,
}: DriverManagementViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<"directory" | "schedule">(
    tabParam === "schedule" ? "schedule" : "directory"
  );
  const [prevTabParam, setPrevTabParam] = useState(tabParam);

  if (prevTabParam !== tabParam) {
    setPrevTabParam(tabParam);
    if (tabParam === "schedule" || tabParam === "directory") {
      setActiveTab(tabParam);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <DriverHeader isReadOnly={isReadOnly} />

      {/* 2. Sub-tab View Switcher (Moved below header for un-cramped spacing) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 shadow-2xs">
          <button
            type="button"
            aria-label="View Driver Directory"
            onClick={() => setActiveTab("directory")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "directory"
                ? "bg-card text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="size-4 text-primary" />
            <span>Driver Directory</span>
            <span className="ml-1 text-[10px] font-mono py-0.5 px-2 rounded-full bg-muted text-muted-foreground">
              {initialDrivers.length}
            </span>
          </button>

          <button
            type="button"
            aria-label="View Dispatch Schedule"
            onClick={() => setActiveTab("schedule")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "schedule"
                ? "bg-card text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Calendar className="size-4 text-primary" />
            <span>Driver Schedule (Event Calendar)</span>
          </button>
        </div>

        <p className="text-xs text-muted-foreground font-medium hidden md:block">
          {activeTab === "directory"
            ? "Provincial motorpool chauffeurs & certified heavy equipment operators"
            : "Hourly, weekly, and monthly availability schedule for dispatch"}
        </p>
      </div>

      {/* 3. Main Content Area */}
      {activeTab === "directory" ? (
        <div className="space-y-6">
          <DriverKpis drivers={initialDrivers} isLoading={isLoading} />
          <DriverTable
            drivers={initialDrivers}
            isLoading={isLoading}
            onRefresh={() => router.refresh()}
            onViewDetails={(driver) =>
              router.push(`/drivers/${encodeURIComponent(driver.employeeId)}`)
            }
          />
        </div>
      ) : (
        <DispatchEventCalendar
          timelineItems={scheduleData.timelineItems}
          monthOverview={scheduleData.monthOverview}
        />
      )}
    </div>
  );
}
