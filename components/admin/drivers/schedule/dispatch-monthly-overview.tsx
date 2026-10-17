"use client";

import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Calendar, Clock, CheckCircle, UserCheck, CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";
import type { MonthOverviewDay } from "@/types/driver.types";

interface DispatchMonthlyOverviewProps {
  days: MonthOverviewDay[];
}

export function DispatchMonthlyOverview({ days: initialDays }: DispatchMonthlyOverviewProps) {
  const [activeMonth, setActiveMonth] = useState<Date>(new Date(2026, 2, 1)); // Default: March 2026
  const [selectedDay, setSelectedDay] = useState<{
    dayNumber: number;
    monthName: string;
    year: number;
    tripCount: number;
    isActiveToday: boolean;
  } | null>(null);

  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const handlePrevMonth = () => {
    setActiveMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setActiveMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleJumpToToday = () => {
    setActiveMonth(new Date(2026, 2, 1));
  };

  const monthData = useMemo(() => {
    const year = activeMonth.getFullYear();
    const month = activeMonth.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun
    const monthName = new Intl.DateTimeFormat("en-US", { month: "long" }).format(activeMonth);

    const isCurrentMarch2026 = year === 2026 && month === 2;

    const days = [];
    for (let d = 1; d <= totalDays; d++) {
      const isToday = isCurrentMarch2026 && d === 27;
      // If March 2026, use initialDays lookup, else default to standby pool
      const matchedInitial = isCurrentMarch2026 ? initialDays.find((item) => item.dayNumber === d) : null;
      const tripCount = matchedInitial?.tripCount || 0;

      days.push({
        dayNumber: d,
        monthName,
        year,
        tripCount,
        isActiveToday: isToday,
      });
    }

    return {
      year,
      month,
      monthName,
      monthTitle: `${monthName} ${year}`,
      firstDayOfWeek,
      days,
    };
  }, [activeMonth, initialDays]);

  return (
    <>
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        {/* Month Navigation Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrevMonth}
              aria-label="Previous Month"
              className="h-8 px-2.5 text-xs font-semibold cursor-pointer gap-1"
            >
              <CaretLeft className="size-4" />
              <span className="hidden sm:inline">Previous Month</span>
            </Button>

            <div className="flex items-center gap-2 px-3 py-1 bg-card border border-border rounded-lg shadow-2xs">
              <Calendar className="size-4 text-primary" />
              <span className="font-extrabold text-foreground text-sm tracking-tight">
                {monthData.monthTitle}
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleNextMonth}
              aria-label="Next Month"
              className="h-8 px-2.5 text-xs font-semibold cursor-pointer gap-1"
            >
              <span className="hidden sm:inline">Next Month</span>
              <CaretRight className="size-4" />
            </Button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleJumpToToday}
            className="h-8 px-3 text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer"
          >
            Jump to Current Month (March 2026)
          </Button>
        </div>

        {/* Calendar Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center font-bold text-xs text-muted-foreground py-2.5">
          {WEEKDAYS.map((day) => (
            <div key={day} className="tracking-wide">
              {day}
            </div>
          ))}
        </div>

        {/* 7-Column Days Grid with Leading Padding */}
        <div className="grid grid-cols-7 divide-x divide-y divide-border border-b border-border">
          {/* Preceding padding slots */}
          {Array.from({ length: monthData.firstDayOfWeek }).map((_, idx) => (
            <div
              key={`pad-${idx}`}
              className="min-h-[75px] sm:min-h-[85px] p-2.5 bg-muted/10 opacity-40 select-none"
            />
          ))}

          {/* Actual days */}
          {monthData.days.map((day) => {
            const isToday = day.isActiveToday;
            const hasTrips = day.tripCount > 0;

            return (
              <div
                key={day.dayNumber}
                onClick={() => setSelectedDay(day)}
                className={`min-h-[75px] sm:min-h-[85px] p-2.5 flex flex-col justify-between transition-colors cursor-pointer ${
                  isToday
                    ? "bg-primary/5 dark:bg-primary/10"
                    : "hover:bg-muted/20 bg-background/50"
                }`}
              >
                {/* Day Number */}
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold font-mono ${
                      isToday
                        ? "text-primary font-extrabold"
                        : "text-foreground"
                    }`}
                  >
                    {day.dayNumber} {isToday && <span className="text-[10px] font-sans font-semibold text-primary">(Today)</span>}
                  </span>
                </div>

                {/* Status Badge */}
                <div className="mt-1">
                  {hasTrips ? (
                    <div className="w-full py-1 px-1.5 rounded-md bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-center font-semibold text-[10px] sm:text-[11px] truncate shadow-2xs border border-emerald-500/30">
                      {day.tripCount} Dispatched
                    </div>
                  ) : (
                    <div className="w-full py-1 px-1.5 rounded-md bg-blue-500/10 text-blue-700 dark:text-blue-300 text-center font-medium text-[10px] sm:text-[11px] truncate border border-blue-500/15">
                      Standby Pool
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Modal */}
      <Dialog
        open={!!selectedDay}
        onOpenChange={(open) => !open && setSelectedDay(null)}
      >
        <DialogContent className="max-w-md p-0 overflow-hidden border border-border">
          <DialogHeader className="p-5 border-b border-border bg-muted/20">
            <div className="flex items-center gap-2 text-xs font-bold text-primary font-mono">
              <Calendar className="size-4" />
              <span>
                {selectedDay?.monthName} {selectedDay?.dayNumber}, {selectedDay?.year}
              </span>
            </div>
            <DialogTitle className="text-base font-bold text-foreground mt-1">
              Dispatch Schedule Readiness
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Fleet availability and standby personnel readiness status.
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 space-y-3.5 text-xs">
            <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Clock className="size-3.5 text-primary" />
                  <span>Trip Dispatches:</span>
                </span>
                <span className="font-mono font-bold text-foreground">
                  {selectedDay?.tripCount || 0} active missions
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <UserCheck className="size-3.5 text-primary" />
                  <span>Driver Roster Status:</span>
                </span>
                <span className="font-semibold text-primary">
                  Standby Ready Pool
                </span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              No trip ticket dispatches have been scheduled for this date. Certified provincial drivers are positioned in the Central Standby Pool, ready for dispatch assignment upon approval of official trip tickets.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
