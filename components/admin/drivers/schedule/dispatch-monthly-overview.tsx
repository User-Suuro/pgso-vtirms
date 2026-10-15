"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Calendar, Clock, CheckCircle2, UserCheck } from "lucide-react";
import type { MonthOverviewDay } from "@/types/driver.types";

interface DispatchMonthlyOverviewProps {
  days: MonthOverviewDay[];
}

export function DispatchMonthlyOverview({ days }: DispatchMonthlyOverviewProps) {
  const [selectedDay, setSelectedDay] = useState<MonthDayWithMeta | null>(null);

  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  type MonthDayWithMeta = MonthOverviewDay;

  return (
    <>
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        {/* Calendar Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center font-bold text-xs text-muted-foreground py-2.5">
          {WEEKDAYS.map((day) => (
            <div key={day} className="tracking-wide">
              {day}
            </div>
          ))}
        </div>

        {/* 7-Column Days Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-border border-b border-border">
          {days.map((day) => {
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
              <span>March {selectedDay?.dayNumber}, 2026</span>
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
