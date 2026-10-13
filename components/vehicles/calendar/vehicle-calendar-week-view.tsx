"use client";

import { useMemo } from "react";
import {
  FileText,
  ShieldCheck,
  Building2,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  getWeekDays,
  formatDateKey,
  isToday,
  getMonthWeeks,
  isDateInWeek,
} from "@/components/vehicles/calendar/calendar-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CalendarExpirationEvent } from "@/types/calendar.types";

interface VehicleCalendarWeekViewProps {
  currentDate: Date;
  events: CalendarExpirationEvent[];
  onSelectEvent: (event: CalendarExpirationEvent) => void;
  onSelectDate: (date: Date) => void;
}

export function VehicleCalendarWeekView({
  currentDate,
  events,
  onSelectEvent,
  onSelectDate,
}: VehicleCalendarWeekViewProps) {
  const weekDays = useMemo(() => {
    return getWeekDays(currentDate);
  }, [currentDate]);

  // Index events by dateKey
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarExpirationEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.dateString) || [];
      list.push(ev);
      map.set(ev.dateString, list);
    }
    return map;
  }, [events]);

  // Weeks in the month of currentDate
  const monthWeeks = useMemo(() => {
    return getMonthWeeks(currentDate.getFullYear(), currentDate.getMonth());
  }, [currentDate]);

  // Count events for each week in this month
  const weekCounts = useMemo(() => {
    return monthWeeks.map((w) => {
      return events.filter((ev) => isDateInWeek(ev.date, w.startDate, w.endDate)).length;
    });
  }, [monthWeeks, events]);

  // Check if current week has events
  const currentWeekEventsCount = useMemo(() => {
    return weekDays.reduce((acc, day) => {
      const key = formatDateKey(day);
      return acc + (eventsByDate.get(key)?.length || 0);
    }, 0);
  }, [weekDays, eventsByDate]);

  // Find other weeks in this month that have events if current week has none
  const firstWeekWithEvents = useMemo(() => {
    if (currentWeekEventsCount > 0) return null;
    const foundIdx = weekCounts.findIndex((c) => c > 0);
    if (foundIdx !== -1) {
      return {
        week: monthWeeks[foundIdx],
        count: weekCounts[foundIdx],
      };
    }
    return null;
  }, [currentWeekEventsCount, weekCounts, monthWeeks]);

  const monthName = currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="space-y-3">
      {/* Week Selector Bar for Current Month */}
      <div className="bg-card border border-border rounded-xl p-3 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Weeks in {monthName}
          </span>
          {firstWeekWithEvents && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-amber-600 dark:text-amber-400 font-medium">
                {firstWeekWithEvents.count} {firstWeekWithEvents.count === 1 ? "expiration" : "expirations"} in {firstWeekWithEvents.week.label} ({firstWeekWithEvents.week.dateRangeLabel})
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelectDate(firstWeekWithEvents.week.startDate)}
                className="h-6 px-2 text-[11px] font-semibold cursor-pointer border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
              >
                Jump to {firstWeekWithEvents.week.label} →
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {monthWeeks.map((w, idx) => {
            const isSelected = isDateInWeek(currentDate, w.startDate, w.endDate);
            const count = weekCounts[idx] || 0;

            return (
              <button
                key={w.weekIndex}
                type="button"
                onClick={() => onSelectDate(w.startDate)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer border shrink-0 ${
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-muted/40 text-muted-foreground border-border hover:bg-muted hover:text-foreground"
                }`}
              >
                <span>{w.label}</span>
                <span className={`text-[10px] ${isSelected ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                  {w.dateRangeLabel}
                </span>
                {count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isSelected
                        ? "bg-primary-foreground/20 text-white"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                    }`}
                  >
                    {count} {count === 1 ? "due" : "dues"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 7 Column Grid */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-border">
        {weekDays.map((day) => {
          const dateKey = formatDateKey(day);
          const dayEvents = eventsByDate.get(dateKey) || [];
          const today = isToday(day);

          const dayOfWeekName = day.toLocaleDateString("en-US", { weekday: "short" });
          const dayNumber = day.getDate();
          const monthShort = day.toLocaleDateString("en-US", { month: "short" });

          return (
            <div key={dateKey} className="flex flex-col min-h-64 bg-card/60">
              {/* Day Column Header */}
              <div
                className={`p-3 border-b border-border text-center flex md:flex-col items-center justify-between md:justify-center gap-1 ${
                  today ? "bg-primary/10" : "bg-muted/30"
                }`}
              >
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {dayOfWeekName}
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`size-7 rounded-full flex items-center justify-center text-xs font-bold ${
                      today
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-foreground font-semibold"
                    }`}
                  >
                    {dayNumber}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{monthShort}</span>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-4 md:mt-1 border-border/80"
                >
                  {dayEvents.length} {dayEvents.length === 1 ? "due" : "dues"}
                </Badge>
              </div>

              {/* Day Events Container */}
              <div className="p-2 space-y-2 flex-1 flex flex-col">
                {dayEvents.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-4 text-muted-foreground/40 text-xs">
                    <Calendar className="size-5 mb-1 stroke-1" />
                    <span>No expirations</span>
                  </div>
                ) : (
                  dayEvents.map((ev) => {
                    const isLto = ev.type === "lto";
                    const isExpired = ev.status === "expired";
                    const isSoon = ev.status === "expiring_soon";
                    const days = ev.daysRemaining ?? 0;

                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-all cursor-pointer shadow-2xs hover:shadow-xs ${
                          isExpired
                            ? "bg-destructive/5 border-destructive/20 hover:bg-destructive/10"
                            : isSoon
                            ? "bg-amber-500/5 border-amber-500/20 hover:bg-amber-500/10"
                            : "bg-card border-border hover:bg-muted/40"
                        }`}
                      >
                        {/* Header: Document Type Badge + Status Indicator */}
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 ${
                              isLto
                                ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                                : "bg-purple-500/15 text-purple-600 dark:text-purple-400"
                            }`}
                          >
                            {isLto ? (
                              <FileText className="size-2.5" />
                            ) : (
                              <ShieldCheck className="size-2.5" />
                            )}
                            <span>{isLto ? "LTO" : "GSIS"}</span>
                          </span>

                          {isExpired ? (
                            <span className="flex items-center gap-0.5 text-[10px] font-semibold text-destructive">
                              <XCircle className="size-3" />
                              <span>Expired</span>
                            </span>
                          ) : isSoon ? (
                            <span className="flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="size-3" />
                              <span>{days}d left</span>
                            </span>
                          ) : (
                            <span className="flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="size-3" />
                              <span>Active</span>
                            </span>
                          )}
                        </div>

                        {/* Plate & Model */}
                        <div className="font-bold text-xs text-foreground truncate">
                          {ev.plateNo}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {ev.brand} {ev.model}
                        </div>

                        {/* Office */}
                        <div className="mt-2 pt-1.5 border-t border-border/40 flex items-center gap-1 text-[10px] text-muted-foreground truncate">
                          <Building2 className="size-3 shrink-0" />
                          <span className="truncate">{ev.assignedOffice}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </div>
);
}
