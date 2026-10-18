"use client";

import { useState, useMemo, useTransition, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  MagnifyingGlass,
  X,
  CaretLeft,
  CaretRight,
  Calendar,
} from "@phosphor-icons/react/dist/ssr";
import { useStoredPageSize } from "@/lib/user-preferences";
import { DispatchHourlyTimeline } from "./dispatch-hourly-timeline";
import { DispatchWeeklyMatrix } from "./dispatch-weekly-matrix";
import { DispatchMonthlyOverview } from "./dispatch-monthly-overview";
import { getDispatchScheduleAction } from "@/actions/driver.actions";
import type {
  DispatchViewMode,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DispatchEventCalendarProps {
  timelineItems: DriverScheduleTimelineItem[];
  monthOverview: MonthOverviewDay[];
  initialMode?: DispatchViewMode;
  initialDate?: string;
  className?: string;
}

function parseDateISO(isoStr: string): Date {
  const [y, m, d] = isoStr.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

function formatDateISO(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function DispatchEventCalendar({
  timelineItems,
  monthOverview,
  initialMode = "hours",
  initialDate = "2026-10-17",
  className = "",
}: DispatchEventCalendarProps) {
  const [viewMode, setViewMode] = useState<DispatchViewMode>(initialMode);
  const [currentDate, setCurrentDate] = useState<string>(initialDate);
  const [items, setItems] = useState<DriverScheduleTimelineItem[]>(timelineItems);
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setStoredPageSize] = useStoredPageSize(
    "driver_schedule",
    10,
    [5, 10, 25, 50]
  );

  // Sync items when parent updates timelineItems
  useEffect(() => {
    setItems(timelineItems);
  }, [timelineItems]);

  // Date manipulation handlers
  const handleDateChange = (newDateStr: string) => {
    setCurrentDate(newDateStr);
    setCurrentPage(1);
    startTransition(async () => {
      try {
        const data = await getDispatchScheduleAction(newDateStr);
        if (data?.timelineItems) {
          setItems(data.timelineItems);
        }
      } catch (err) {
        console.error("Failed to fetch dispatch schedule for date:", newDateStr, err);
      }
    });
  };

  const handlePrev = () => {
    const d = parseDateISO(currentDate);
    if (viewMode === "hours") {
      d.setDate(d.getDate() - 1);
    } else if (viewMode === "week") {
      d.setDate(d.getDate() - 7);
    } else {
      d.setMonth(d.getMonth() - 1);
    }
    handleDateChange(formatDateISO(d));
  };

  const handleNext = () => {
    const d = parseDateISO(currentDate);
    if (viewMode === "hours") {
      d.setDate(d.getDate() + 1);
    } else if (viewMode === "week") {
      d.setDate(d.getDate() + 7);
    } else {
      d.setMonth(d.getMonth() + 1);
    }
    handleDateChange(formatDateISO(d));
  };

  const handleToday = () => {
    const today = new Date();
    handleDateChange(formatDateISO(today));
  };

  const isToday = useMemo(() => {
    const todayStr = formatDateISO(new Date());
    return currentDate === todayStr;
  }, [currentDate]);

  const formattedDateLabel = useMemo(() => {
    const d = parseDateISO(currentDate);
    if (viewMode === "hours") {
      return d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
    if (viewMode === "week") {
      const dayOfWeek = d.getDay();
      const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const mon = new Date(d);
      mon.setDate(d.getDate() + diffToMon);
      const fri = new Date(mon);
      fri.setDate(mon.getDate() + 4);
      const monStr = mon.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const friStr = fri.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      return `${monStr} – ${friStr}`;
    }
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }, [currentDate, viewMode]);

  const formattedFullDate = useMemo(() => {
    const d = parseDateISO(currentDate);
    return d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, [currentDate]);

  // Filter items across driver attributes
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase().trim();

    return items.filter((item) => {
      // Driver name
      if (item.driverName && item.driverName.toLowerCase().includes(q)) return true;
      // Driver Employee ID (e.g. "DRV-TEST-1329", "DRV-2024-001")
      if (item.driverEmployeeId && item.driverEmployeeId.toLowerCase().includes(q)) return true;
      // License Type & Number
      if (item.licenseType && item.licenseType.toLowerCase().includes(q)) return true;
      if (item.licenseNo && item.licenseNo.toLowerCase().includes(q)) return true;
      // Duty status
      if (item.dutyStatus && item.dutyStatus.toLowerCase().includes(q)) return true;
      if (
        item.dutyStatus === "on_leave" &&
        ("leave".includes(q) || "on leave".includes(q) || "official leave".includes(q))
      ) {
        return true;
      }
      if (
        item.dutyStatus === "standby" &&
        ("standby".includes(q) || "ready".includes(q) || "pool".includes(q))
      ) {
        return true;
      }
      if (
        item.dutyStatus === "on_duty" &&
        ("duty".includes(q) || "on duty".includes(q) || "active".includes(q) || "dispatched".includes(q))
      ) {
        return true;
      }
      // Leave purpose / return date
      if (item.leavePurpose && item.leavePurpose.toLowerCase().includes(q)) return true;
      if (item.leaveReturnDate && item.leaveReturnDate.toLowerCase().includes(q)) return true;
      // Hourly assignments
      if (
        item.hourlyAssignments?.some(
          (a) => a.title.toLowerCase().includes(q) || a.tripRef.toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      // Weekly assignments
      if (item.weeklyAssignments) {
        for (const day of Object.values(item.weeklyAssignments)) {
          if (
            day?.tripRef?.toLowerCase().includes(q) ||
            day?.destination?.toLowerCase().includes(q)
          ) {
            return true;
          }
        }
      }
      return false;
    });
  }, [items, searchQuery]);

  // Pagination calculation
  const totalItems = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedItems = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * pageSize;
    return filteredItems.slice(startIndex, startIndex + pageSize);
  }, [filteredItems, safeCurrentPage, pageSize]);

  const startRecord = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord = Math.min(safeCurrentPage * pageSize, totalItems);

  // Reusable pagination footer matching DGV standards
  const paginationFooter = totalItems > 0 ? (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border bg-card text-xs text-muted-foreground">
      <div className="flex items-center gap-3">
        <div>
          Showing <span className="font-bold text-foreground">{startRecord}</span> to{" "}
          <span className="font-bold text-foreground">{endRecord}</span> of{" "}
          <span className="font-bold text-foreground">{totalItems}</span> drivers
        </div>

        <div className="hidden sm:flex items-center gap-2 ml-2 pl-3 border-l border-border">
          <span>Show</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setStoredPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="h-8 px-2 text-xs bg-muted/60 border border-border rounded cursor-pointer font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {[5, 10, 25, 50].map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <span>per page</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          disabled={safeCurrentPage <= 1}
          className="h-8 px-3 text-xs font-semibold cursor-pointer"
        >
          <CaretLeft className="size-4" />
          <span className="hidden sm:inline">Previous</span>
        </Button>

        <div className="text-xs font-semibold px-2 min-w-[72px] text-center select-none">
          Page {safeCurrentPage} of {totalPages}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          disabled={safeCurrentPage >= totalPages}
          className="h-8 px-3 text-xs font-semibold cursor-pointer"
        >
          <span className="hidden sm:inline">Next</span>
          <CaretRight className="size-4" />
        </Button>
      </div>
    </div>
  ) : null;

  const handleClearSearch = () => {
    setSearchQuery("");
    setCurrentPage(1);
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header with Title, Description, and Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
            {viewMode === "hours" && "Daily Hourly Dispatch Timeline"}
            {viewMode === "week" && "Weekly Fleet Dispatch Matrix"}
            {viewMode === "month" && `Monthly Fleet Dispatch Overview (${formattedDateLabel})`}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {viewMode === "hours" &&
              `Track hourly duty readiness and mission dispatches of certified provincial drivers for ${formattedFullDate}.`}
            {viewMode === "week" &&
              `Weekly duty and standby matrix of certified provincial chauffeurs (${formattedDateLabel}).`}
            {viewMode === "month" &&
              "Track overall provincial driver readiness, peak deployment dates, and standby availability."}
          </p>
        </div>

        {/* View Switcher Toggle Segment (Matching Figma / Screenshots) */}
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

      {/* Schedule Search & Date Filter Toolbar (DGV-style) */}
      {viewMode !== "month" && (
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Driver Search Input */}
          <div className="relative flex-1 max-w-sm">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search drivers by name, ID, license, status..."
              className="h-10 pl-9 pr-8 text-xs sm:text-sm bg-card border-input rounded-lg focus-visible:ring-primary/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground rounded cursor-pointer"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Date Navigation & Driver Counter */}
          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
            {/* Quick jump to Today */}
            <Button
              type="button"
              variant={isToday ? "secondary" : "outline"}
              size="sm"
              onClick={handleToday}
              disabled={isPending || isToday}
              className="h-9 px-3 text-xs font-semibold cursor-pointer border-border hover:bg-muted/60"
              title="Jump to today"
            >
              Today
            </Button>

            {/* Date Navigator: Previous / Date / Next */}
            <div className="inline-flex items-center rounded-lg border border-border bg-card p-1 shadow-2xs">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handlePrev}
                disabled={isPending}
                className="h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer gap-1"
                title={
                  viewMode === "hours"
                    ? "Previous Day"
                    : viewMode === "week"
                    ? "Previous Week"
                    : "Previous Month"
                }
                aria-label="Previous date"
              >
                <CaretLeft className="size-4 shrink-0" />
                <span className="hidden sm:inline">
                  {viewMode === "hours" ? "Previous" : "Prev"}
                </span>
              </Button>

              {/* Interactive Date Picker Pill */}
              <div
                className="relative flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-foreground cursor-pointer hover:bg-muted/40 rounded transition-colors select-none"
                title="Click to pick a specific date"
              >
                <Calendar className="size-3.5 text-primary shrink-0" />
                <span className="tabular-nums">{formattedDateLabel}</span>
                <input
                  type="date"
                  value={currentDate}
                  onChange={(e) => {
                    if (e.target.value) handleDateChange(e.target.value);
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  aria-label="Select date"
                />
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleNext}
                disabled={isPending}
                className="h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer gap-1"
                title={
                  viewMode === "hours"
                    ? "Next Day"
                    : viewMode === "week"
                    ? "Next Week"
                    : "Next Month"
                }
                aria-label="Next date"
              >
                <span className="hidden sm:inline">
                  {viewMode === "hours" ? "Next" : "Next"}
                </span>
                <CaretRight className="size-4 shrink-0" />
              </Button>
            </div>

            {/* Driver Count Badge */}
            <Badge variant="outline" className="h-9 px-3 text-xs font-semibold shrink-0">
              {totalItems} {totalItems === 1 ? "driver" : "drivers"}
              {searchQuery ? " found" : ""}
            </Badge>
          </div>
        </div>
      )}

      {/* Render Selected View */}
      {viewMode === "hours" && (
        <DispatchHourlyTimeline
          items={paginatedItems}
          footer={paginationFooter}
          searchQuery={searchQuery}
          onClearSearch={handleClearSearch}
          selectedDate={currentDate}
          isPending={isPending}
        />
      )}
      {viewMode === "week" && (
        <DispatchWeeklyMatrix
          items={paginatedItems}
          footer={paginationFooter}
          searchQuery={searchQuery}
          onClearSearch={handleClearSearch}
          selectedDate={currentDate}
        />
      )}
      {viewMode === "month" && (
        <DispatchMonthlyOverview
          days={monthOverview}
          onSwitchToDayView={(dayNum) => {
            const d = parseDateISO(currentDate);
            d.setDate(dayNum);
            handleDateChange(formatDateISO(d));
            setViewMode("hours");
          }}
        />
      )}
    </div>
  );
}
