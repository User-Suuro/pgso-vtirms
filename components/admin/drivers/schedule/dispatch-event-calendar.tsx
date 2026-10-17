"use client";

import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MagnifyingGlass, X, CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { useStoredPageSize } from "@/lib/user-preferences";
import { DispatchHourlyTimeline } from "./dispatch-hourly-timeline";
import { DispatchWeeklyMatrix } from "./dispatch-weekly-matrix";
import { DispatchMonthlyOverview } from "./dispatch-monthly-overview";
import type {
  DispatchViewMode,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DispatchEventCalendarProps {
  timelineItems: DriverScheduleTimelineItem[];
  monthOverview: MonthOverviewDay[];
  initialMode?: DispatchViewMode;
  className?: string;
}

export function DispatchEventCalendar({
  timelineItems,
  monthOverview,
  initialMode = "hours",
  className = "",
}: DispatchEventCalendarProps) {
  const [viewMode, setViewMode] = useState<DispatchViewMode>(initialMode);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setStoredPageSize] = useStoredPageSize(
    "driver_schedule",
    10,
    [5, 10, 25, 50]
  );

  // Filter items across driver attributes
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return timelineItems;
    const q = searchQuery.toLowerCase().trim();

    return timelineItems.filter((item) => {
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
  }, [timelineItems, searchQuery]);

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
            {viewMode === "month" && "Monthly Fleet Dispatch Overview (October 2026)"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {viewMode === "hours" &&
              "Track hourly duty readiness and mission dispatches of certified provincial drivers from 06:00 AM to 08:00 PM."}
            {viewMode === "week" &&
              "Weekly duty and standby matrix of certified provincial chauffeurs across the Central Relief Pool."}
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

      {/* Schedule Search & Filter Toolbar (DGV-style) */}
      {viewMode !== "month" && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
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

          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="outline" className="h-8 px-3 text-xs font-semibold">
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
        />
      )}
      {viewMode === "week" && (
        <DispatchWeeklyMatrix
          items={paginatedItems}
          footer={paginationFooter}
          searchQuery={searchQuery}
          onClearSearch={handleClearSearch}
        />
      )}
      {viewMode === "month" && (
        <DispatchMonthlyOverview
          days={monthOverview}
          onSwitchToDayView={() => setViewMode("hours")}
        />
      )}
    </div>
  );
}
