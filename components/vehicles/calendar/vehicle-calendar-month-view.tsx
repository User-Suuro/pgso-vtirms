"use client";

import { useMemo } from "react";
import { FileText, ShieldCheck, AlertCircle } from "lucide-react";
import {
  getMonthMatrix,
  formatDateKey,
  isToday,
  isSameDay,
} from "@/components/vehicles/calendar/calendar-utils";
import type { CalendarExpirationEvent } from "@/types/calendar.types";

interface VehicleCalendarMonthViewProps {
  currentDate: Date;
  events: CalendarExpirationEvent[];
  onSelectEvent: (event: CalendarExpirationEvent) => void;
  onSelectDate?: (date: Date) => void;
  onSelectDateMore?: (date: Date, dateEvents: CalendarExpirationEvent[]) => void;
  onSwitchToWeek?: (date: Date) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function VehicleCalendarMonthView({
  currentDate,
  events,
  onSelectEvent,
  onSelectDate,
  onSelectDateMore,
  onSwitchToWeek,
}: VehicleCalendarMonthViewProps) {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Pre-index events by "YYYY-MM-DD" for instant lookup
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarExpirationEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.dateString) || [];
      list.push(ev);
      map.set(ev.dateString, list);
    }
    return map;
  }, [events]);

  const monthMatrix = useMemo(() => {
    return getMonthMatrix(year, month);
  }, [year, month]);

  return (
    <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
      {/* Weekday Header Row */}
      <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-xs font-semibold text-muted-foreground py-2.5">
        {WEEKDAYS.map((dayName, idx) => (
          <div
            key={dayName}
            className={`py-1 ${idx === 0 || idx === 6 ? "text-muted-foreground/70" : ""}`}
          >
            <span className="hidden sm:inline">{dayName}</span>
            <span className="sm:hidden">{dayName.charAt(0)}</span>
          </div>
        ))}
      </div>

      {/* 6-Week Calendar Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-border/60">
        {monthMatrix.flat().map((date, index) => {
          const dateKey = formatDateKey(date);
          const dayEvents = eventsByDate.get(dateKey) || [];
          const isCurrentMonth = date.getMonth() === month;
          const today = isToday(date);
          const isSelected = isSameDay(date, currentDate);
          const maxVisible = 2;
          const visibleEvents = dayEvents.slice(0, maxVisible);
          const remainingCount = dayEvents.length - maxVisible;

          return (
            <div
              key={`${dateKey}-${index}`}
              onClick={() => onSelectDate?.(date)}
              onDoubleClick={() => onSwitchToWeek?.(date)}
              className={`min-h-24 sm:min-h-28 p-1 sm:p-2 transition-colors flex flex-col justify-between cursor-pointer group ${
                isSelected
                  ? "bg-primary/5 ring-2 ring-primary ring-inset z-10"
                  : isCurrentMonth
                  ? "bg-card"
                  : "bg-muted/15 text-muted-foreground/50"
              } hover:bg-muted/20`}
            >
              {/* Day Cell Header: Date Number */}
              <div className="flex items-center justify-between pb-1">
                <span
                  className={`text-xs font-semibold size-6 flex items-center justify-center rounded-full transition-colors ${
                    today
                      ? "bg-primary text-primary-foreground font-bold shadow-xs"
                      : isSelected
                      ? "bg-primary/20 text-primary font-bold"
                      : isCurrentMonth
                      ? "text-foreground"
                      : "text-muted-foreground/50"
                  }`}
                >
                  {date.getDate()}
                </span>

                <div className="flex items-center gap-1">
                  {onSwitchToWeek && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSwitchToWeek(date);
                      }}
                      title="Jump to Week view for this date"
                      className="opacity-0 group-hover:opacity-100 hidden sm:inline-flex text-[10px] text-muted-foreground hover:text-primary transition-opacity cursor-pointer px-1 py-0.5 rounded hover:bg-muted/60"
                    >
                      Week →
                    </button>
                  )}

                  {dayEvents.length > 0 && (
                    <span className="text-[10px] font-mono text-muted-foreground/70 sm:hidden">
                      {dayEvents.length}
                    </span>
                  )}
                </div>
              </div>

              {/* Day Events Stack */}
              <div className="space-y-1 overflow-hidden flex-1 flex flex-col justify-start">
                {visibleEvents.map((ev) => {
                  const isLto = ev.type === "lto";
                  const isExpired = ev.status === "expired";
                  const isSoon = ev.status === "expiring_soon";

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectDate?.(date);
                        onSelectEvent(ev);
                      }}
                      title={`${ev.title} (${ev.brand} ${ev.model}) - ${ev.status.toUpperCase()}`}
                      className={`w-full text-left px-1.5 py-0.5 rounded-md text-[11px] font-medium border flex items-center gap-1 truncate transition-colors cursor-pointer ${
                        isExpired
                          ? "bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/20"
                          : isSoon
                          ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/20"
                          : isLto
                          ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 hover:bg-blue-500/20"
                          : "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20 hover:bg-purple-500/20"
                      }`}
                    >
                      {isLto ? (
                        <FileText className="size-3 shrink-0" />
                      ) : (
                        <ShieldCheck className="size-3 shrink-0" />
                      )}
                      <span className="font-semibold shrink-0">{isLto ? "LTO" : "GSIS"}</span>
                      <span className="truncate">{ev.plateNo}</span>
                      {isExpired && <AlertCircle className="size-2.5 text-destructive shrink-0 ml-auto" />}
                    </button>
                  );
                })}

                {/* Overflow Badge */}
                {remainingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onSelectDateMore) {
                        onSelectDateMore(date, dayEvents);
                      } else if (dayEvents[0]) {
                        onSelectEvent(dayEvents[0]);
                      }
                    }}
                    className="w-full text-left px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/40 rounded transition-colors cursor-pointer"
                  >
                    +{remainingCount} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
