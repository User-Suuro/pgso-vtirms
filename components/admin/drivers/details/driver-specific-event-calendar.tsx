"use client";

import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Clock, Warning, CaretLeft, CaretRight, Car, CalendarDots } from "@phosphor-icons/react/dist/ssr";
import { CalendarMonthYearPicker } from "@/components/shared/calendar-month-year-picker";
import type {
  DispatchViewMode,
  DriverItem,
  DispatchScheduleItem,
} from "@/types/driver.types";

interface DriverSpecificEventCalendarProps {
  driver: DriverItem;
  schedule: DispatchScheduleItem[];
}

const HOURS = [
  { label: "06:00", hour: 6 },
  { label: "07:00", hour: 7 },
  { label: "08:00", hour: 8 },
  { label: "09:00", hour: 9 },
  { label: "10:00", hour: 10 },
  { label: "11:00", hour: 11 },
  { label: "12:00", hour: 12 },
  { label: "13:00", hour: 13 },
  { label: "14:00", hour: 14 },
  { label: "15:00", hour: 15 },
  { label: "16:00", hour: 16 },
  { label: "17:00+", hour: 17 },
];

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DriverSpecificEventCalendar({
  driver,
  schedule,
}: DriverSpecificEventCalendarProps) {
  const [viewMode, setViewMode] = useState<DispatchViewMode>("month");

  // Reference date: actual today
  const defaultDate = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayJumpLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(defaultDate),
    [defaultDate]
  );
  const [selectedDate, setSelectedDate] = useState<Date>(defaultDate);
  const [activeMonth, setActiveMonth] = useState<Date>(
    () => new Date(defaultDate.getFullYear(), defaultDate.getMonth(), 1)
  );

  // Format helpers
  const formatISO = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  // Helper to resolve driver availability/status on any specific date
  const resolveDayStatus = (date: Date) => {
    const iso = formatISO(date);
    const dayOfWeek = date.getDay(); // 0 = Sun, 6 = Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    // 1. Check if date falls in driver's official leave
    if (driver.dutyStatus === "on_leave") {
      let inLeave = false;
      if (driver.leaveStartDate && driver.leaveReturnDate) {
        inLeave = iso >= driver.leaveStartDate && iso <= driver.leaveReturnDate;
      } else if (driver.leaveReturnDate) {
        inLeave = iso <= driver.leaveReturnDate;
      } else {
        inLeave = true;
      }

      if (inLeave) {
        return {
          type: "leave" as const,
          isUnavailable: true,
          label: "Unavailable (On Leave)",
          title: `On Official Leave: ${driver.leavePurpose || "Leave"}`,
          details: `Driver is authorized on official leave. Expected return to motorpool: ${driver.leaveReturnDate || "TBD"}.`,
          badgeColor: "amber",
        };
      }
    }

    // 2. Check if schedule has a travel mission or specific assignment overlapping this date
    const activeTrips = schedule.filter((s) => {
      if (s.status === "on_leave" || s.status === "off_duty" || s.status === "standby") {
        return false;
      }
      const startIso = s.date;
      const endIso = s.endDate || s.date;
      return Boolean(startIso && iso >= startIso && iso <= endIso);
    });
    const trip =
      activeTrips.find((s) => s.status === "in_transit" || s.status === "scheduled") ||
      activeTrips[0] ||
      schedule.find((s) => {
        const startIso = s.date;
        const endIso = s.endDate || s.date;
        return Boolean(startIso && iso >= startIso && iso <= endIso);
      });

    if (trip) {
      if (
        trip.status === "in_transit" ||
        trip.status === "scheduled" ||
        trip.status === "completed"
      ) {
        const isActiveBooking =
          trip.status === "in_transit" || trip.status === "scheduled";
        return {
          type: "travel" as const,
          isUnavailable: isActiveBooking,
          label: isActiveBooking
            ? trip.status === "in_transit"
              ? "Unavailable (On Trip)"
              : "Unavailable (Scheduled)"
            : "Completed Trip",
          title: `${
            trip.status === "in_transit"
              ? "On Trip"
              : trip.status === "scheduled"
                ? "Scheduled Trip"
                : "Completed"
          }: ${trip.destination}`,
          details: `${trip.notes || "Driver assigned to official provincial travel."} Ref: ${trip.tripRef} (${trip.startTime} – ${trip.endTime}).`,
          badgeColor: "orange",
          trip,
        };
      }
      if (trip.status === "on_leave") {
        return {
          type: "leave" as const,
          isUnavailable: true,
          label: "Unavailable (On Leave)",
          title: trip.destination,
          details: trip.notes || `Driver on official leave (Return: ${driver.leaveReturnDate || "TBD"}).`,
          badgeColor: "amber",
        };
      }
      if (trip.status === "off_duty") {
        return {
          type: "rest_day" as const,
          isUnavailable: false,
          label: "Rest Day",
          title: "Scheduled Rest Day",
          details: "Regular weekly off-duty rest day.",
          badgeColor: "muted",
        };
      }
    }

    // 3. Weekend rest day
    if (isWeekend) {
      return {
        type: "rest_day" as const,
        isUnavailable: false,
        label: "Rest Day",
        title: "Scheduled Rest Day",
        details: "Regular weekend off-duty rest day.",
        badgeColor: "muted",
      };
    }

    // 4. Default operating weekday -> Standby Ready
    return {
      type: "standby" as const,
      isUnavailable: false,
      label: "Standby Pool",
      title: "PGSO Central Standby Pool",
      details: "Stationed at Provincial Motorpool Daet • Available for trip ticket dispatch.",
      badgeColor: "blue",
    };
  };

  // Month navigation handlers
  const handlePrevMonth = () => {
    setActiveMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setActiveMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleJumpToToday = () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setActiveMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(today);
  };

  // Day navigation handlers
  const handlePrevDay = () => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() - 1);
      return next;
    });
  };

  const handleNextDay = () => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + 1);
      return next;
    });
  };

  // Week navigation handlers
  const handlePrevWeek = () => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() - 7);
      return next;
    });
  };

  const handleNextWeek = () => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + 7);
      return next;
    });
  };

  // Selected Day status
  const selectedDayStatus = useMemo(
    () => resolveDayStatus(selectedDate),
    [selectedDate, driver, schedule]
  );

  // Month Days calculation for activeMonth
  const monthCalendarData = useMemo(() => {
    const year = activeMonth.getFullYear();
    const month = activeMonth.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun

    const days = [];
    for (let dayNum = 1; dayNum <= totalDays; dayNum++) {
      const date = new Date(year, month, dayNum);
      const isToday = isSameDay(date, defaultDate);
      const isSelected = isSameDay(date, selectedDate);
      const status = resolveDayStatus(date);

      days.push({
        dayNumber: dayNum,
        date,
        isToday,
        isSelected,
        status,
      });
    }

    return {
      year,
      month,
      monthName: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
        activeMonth
      ),
      firstDayOfWeek,
      days,
    };
  }, [activeMonth, selectedDate, driver, schedule, defaultDate]);

  // Active Week calculation (Mon – Sun surrounding selectedDate)
  const weekCalendarData = useMemo(() => {
    const curr = new Date(selectedDate);
    const day = curr.getDay(); // 0 = Sun, 1 = Mon...
    // Calculate Monday
    const diffToMonday = curr.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(curr.setDate(diffToMonday));

    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const isToday = isSameDay(d, defaultDate);
      const isSelected = isSameDay(d, selectedDate);
      const status = resolveDayStatus(d);

      weekDays.push({
        date: d,
        dayName: WEEKDAY_NAMES[d.getDay()],
        dayLabel: new Intl.DateTimeFormat("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }).format(d).toUpperCase(),
        isToday,
        isSelected,
        status,
      });
    }

    const startLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
      weekDays[0].date
    );
    const endLabel = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(weekDays[6].date);

    return {
      title: `Week of ${startLabel} – ${endLabel}`,
      days: weekDays,
    };
  }, [selectedDate, defaultDate, driver, schedule]);

  return (
    <div className="space-y-4">
      {/* Event Calendar Mode Switcher & Navigation Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-card border border-border shadow-xs">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
            <CalendarDots className="size-4 text-primary" />
            <span>
              {viewMode === "hours" && "Daily Hourly Dispatch Timeline"}
              {viewMode === "week" && "Weekly Fleet Dispatch Matrix"}
              {viewMode === "month" && "Monthly Availability Calendar"}
            </span>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {viewMode === "hours" &&
              `Inspect hourly duty window, standby readiness, or mission travel for ${driver.fullName}.`}
            {viewMode === "week" &&
              `Weekly duty and standby status across operating days for ${driver.fullName}.`}
            {viewMode === "month" &&
              `Navigate across months to inspect long-distance travel, multi-week missions, and leave availability.`}
          </p>
        </div>

        {/* View Switcher Toggle Segment */}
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

      {/* ======================================================== */}
      {/* 1. MONTH VIEW (With Previous & Next Month Navigation)     */}
      {/* ======================================================== */}
      {viewMode === "month" && (
        <div className="space-y-4">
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

                <CalendarMonthYearPicker
                  date={activeMonth}
                  label={monthCalendarData.monthName}
                  mode="month"
                  onChange={(next) => {
                    setActiveMonth(new Date(next.getFullYear(), next.getMonth(), 1));
                    setSelectedDate(new Date(next.getFullYear(), next.getMonth(), 1));
                  }}
                />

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

              {/* Quick Jump & Legend */}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleJumpToToday}
                  className="h-8 px-3 text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer"
                >
                  Jump to Today ({todayJumpLabel})
                </Button>
              </div>
            </div>

            {/* Weekday Column Headers */}
            <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center font-bold text-xs text-muted-foreground py-2.5">
              {WEEKDAY_NAMES.map((day) => (
                <div key={day} className="tracking-wide">
                  {day}
                </div>
              ))}
            </div>

            {/* 7-Column Days Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-border border-b border-border">
              {/* Padding empty slots for preceding days */}
              {Array.from({ length: monthCalendarData.firstDayOfWeek }).map((_, idx) => (
                <div
                  key={`pad-${idx}`}
                  className="h-[132px] p-2.5 bg-muted/15 opacity-40 select-none"
                />
              ))}

              {/* Real month days */}
              {monthCalendarData.days.map((day) => {
                const isSelected = day.isSelected;
                const isToday = day.isToday;
                const st = day.status;

                return (
                  <div
                    key={day.dayNumber}
                    onClick={() => setSelectedDate(day.date)}
                    className={`h-[132px] p-2.5 flex flex-col justify-between transition-all cursor-pointer relative ${
                      isSelected
                        ? "bg-primary/10 ring-2 ring-primary ring-inset z-10 shadow-xs"
                        : isToday
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "hover:bg-muted/30 bg-card"
                    }`}
                  >
                    {/* Day Number and Today indicator */}
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold font-mono ${
                          isSelected
                            ? "text-primary font-black"
                            : isToday
                            ? "text-primary font-extrabold"
                            : "text-foreground"
                        }`}
                      >
                        {day.dayNumber}
                      </span>

                      {isToday && (
                        <span className="text-[9px] font-sans font-bold text-primary px-1.5 py-0.5 rounded bg-primary/10">
                          Today
                        </span>
                      )}
                    </div>

                    {/* Status Pill Badge */}
                    <div className="mt-1">
                      {st.type === "leave" ? (
                        <div className="w-full py-1 px-1 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-center font-semibold text-[10px] leading-tight truncate">
                          Unavailable (Leave)
                        </div>
                      ) : st.type === "travel" ? (
                        <div
                          className={`w-full py-1 px-1 rounded-md border text-center font-semibold text-[10px] leading-tight truncate ${
                            st.isUnavailable
                              ? "bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-200"
                              : "bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {st.label}
                        </div>
                      ) : st.type === "rest_day" ? (
                        <div className="w-full py-1 px-1 rounded-md bg-muted/60 text-muted-foreground text-center font-medium text-[10px] leading-tight truncate">
                          Rest Day
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Day Hourly Timeline Inspection Panel (Directly Below Month Grid) */}
          <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-foreground text-sm sm:text-base">
                    {new Intl.DateTimeFormat("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    }).format(selectedDate)}
                  </span>
                  {isSameDay(selectedDate, defaultDate) && (
                    <Badge className="bg-primary text-primary-foreground text-[10px] font-bold">
                      Today
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selectedDayStatus.details}
                </p>
              </div>

              {/* Status Badge */}
              <div className="flex items-center gap-2 shrink-0">
                {selectedDayStatus.type === "leave" ? (
                  <Badge
                    variant="outline"
                    className="border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs px-3 py-1 font-bold gap-1.5"
                  >
                    <Warning className="size-3.5 text-amber-600" />
                    <span>Unavailable: On Official Leave</span>
                  </Badge>
                ) : selectedDayStatus.type === "travel" ? (
                  <Badge
                    variant="outline"
                    className="border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs px-3 py-1 font-bold gap-1.5"
                  >
                    <Car className="size-3.5 text-amber-600" />
                    <span>Unavailable: In Mission Travel</span>
                  </Badge>
                ) : selectedDayStatus.type === "rest_day" ? (
                  <Badge variant="outline" className="text-xs px-3 py-1 text-muted-foreground">
                    Scheduled Rest Day
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-300 text-xs px-3 py-1 font-semibold gap-1.5"
                  >
                    <Clock className="size-3.5 text-blue-600" />
                    <span>Available: Standby Ready Pool</span>
                  </Badge>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setViewMode("hours")}
                  className="h-8 px-3 text-xs font-semibold cursor-pointer"
                >
                  Open Day Timeline
                </Button>
              </div>
            </div>

            {/* 12-Hour Timeline Grid for Selected Day */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                    <th className="py-2.5 px-3 text-left w-52 font-bold text-foreground">
                      HOURLY DISPATCH WINDOW
                    </th>
                    {HOURS.map((h) => (
                      <th
                        key={h.label}
                        className="py-2.5 px-1.5 text-center font-mono font-medium border-l border-border/50 text-[11px]"
                      >
                        {h.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-3 px-3 align-middle font-medium text-muted-foreground">
                      {driver.fullName}
                    </td>
                    <td colSpan={12} className="p-0 relative border-l border-border/50 h-14">
                      {/* Grid background markers */}
                      <div className="absolute inset-0 grid grid-cols-12 pointer-events-none">
                        {HOURS.map((h, i) => (
                          <div
                            key={h.label}
                            className={`h-full ${i > 0 ? "border-l border-border/40" : ""}`}
                          />
                        ))}
                      </div>

                      {/* Content representation */}
                      {selectedDayStatus.type === "leave" ? (
                        <div className="absolute inset-x-2 top-2 bottom-2 z-10 rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-900 dark:text-amber-100 flex items-center justify-center px-3 text-xs font-semibold gap-2 shadow-2xs">
                          <Warning className="size-3.5 text-amber-600" />
                          <span className="truncate">{selectedDayStatus.title}</span>
                          {driver.leaveReturnDate && (
                            <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                              (Return: {driver.leaveReturnDate})
                            </span>
                          )}
                        </div>
                      ) : selectedDayStatus.type === "travel" ? (
                        <div className="absolute inset-x-2 top-2 bottom-2 z-10 rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-900 dark:text-amber-100 flex items-center justify-center px-3 text-xs font-semibold gap-2 shadow-2xs">
                          <Car className="size-3.5 text-amber-600" />
                          <span className="truncate">{selectedDayStatus.title}</span>
                          <span className="text-[11px] font-mono opacity-80">(06:00 – 18:00)</span>
                        </div>
                      ) : selectedDayStatus.type === "rest_day" ? (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="text-[11px] text-muted-foreground italic">
                            Scheduled Rest Day • Off-Duty
                          </span>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. WEEK VIEW (Selectable Days & Week Navigation)         */}
      {/* ======================================================== */}
      {viewMode === "week" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            {/* Week Navigation Toolbar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-b border-border bg-muted/20">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePrevWeek}
                  aria-label="Previous Week"
                  className="h-8 px-2.5 text-xs font-semibold cursor-pointer gap-1"
                >
                  <CaretLeft className="size-4" />
                  <span className="hidden sm:inline">Previous Week</span>
                </Button>

                <CalendarMonthYearPicker
                  date={selectedDate}
                  label={weekCalendarData.title}
                  mode="week"
                  onChange={(next) => {
                    setSelectedDate(next);
                    setActiveMonth(new Date(next.getFullYear(), next.getMonth(), 1));
                  }}
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleNextWeek}
                  aria-label="Next Week"
                  className="h-8 px-2.5 text-xs font-semibold cursor-pointer gap-1"
                >
                  <span className="hidden sm:inline">Next Week</span>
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
                Jump to Current Week
              </Button>
            </div>

            {/* Week Days Row */}
            <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-border border-b border-border">
              {weekCalendarData.days.map((day) => {
                const isSelected = day.isSelected;
                const isToday = day.isToday;
                const st = day.status;

                return (
                  <div
                    key={day.dayLabel}
                    onClick={() => setSelectedDate(day.date)}
                    className={`p-3 flex flex-col justify-between transition-all cursor-pointer min-h-[100px] ${
                      isSelected
                        ? "bg-primary/10 ring-2 ring-primary z-10 shadow-xs"
                        : isToday
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "hover:bg-muted/30 bg-card"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground">
                          {day.dayLabel}
                        </span>
                        {isToday && (
                          <span className="text-[9px] font-bold text-primary px-1.5 py-0.5 rounded bg-primary/10">
                            Today
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                        {st.title}
                      </p>
                    </div>

                    <div className="mt-2">
                      {st.type === "leave" ? (
                        <div className="p-1.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-center font-bold text-[10px]">
                          Unavailable (Leave)
                        </div>
                      ) : st.type === "travel" ? (
                        <div className="p-1.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-center font-bold text-[10px]">
                          Unavailable (Travel)
                        </div>
                      ) : st.type === "rest_day" ? (
                        <div className="p-1.5 rounded-md bg-muted/60 text-muted-foreground text-center font-medium text-[10px]">
                          Rest Day
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Day Timeline for Week View */}
          <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-primary uppercase tracking-wide">
                  Selected Day Inspection
                </p>
                <h4 className="text-sm sm:text-base font-extrabold text-foreground">
                  {new Intl.DateTimeFormat("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  }).format(selectedDate)}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selectedDayStatus.details}
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewMode("hours")}
                className="h-8 px-3 text-xs font-semibold cursor-pointer shrink-0"
              >
                Inspect in Hours View
              </Button>
            </div>

            {/* 12-Hour Timeline Bar */}
            <div className="p-0 relative border border-border rounded-lg h-14 overflow-hidden bg-background">
              <div className="absolute inset-0 grid grid-cols-12 pointer-events-none">
                {HOURS.map((h, i) => (
                  <div
                    key={h.label}
                    className={`h-full ${i > 0 ? "border-l border-border/40" : ""}`}
                  />
                ))}
              </div>

              {selectedDayStatus.type === "leave" ? (
                <div className="absolute inset-x-2 top-2 bottom-2 z-10 rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-900 dark:text-amber-100 flex items-center justify-center px-3 text-xs font-semibold gap-2 shadow-2xs">
                  <Warning className="size-3.5 text-amber-600" />
                  <span className="truncate">{selectedDayStatus.title}</span>
                  {driver.leaveReturnDate && (
                    <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                      (Return: {driver.leaveReturnDate})
                    </span>
                  )}
                </div>
              ) : selectedDayStatus.type === "travel" ? (
                <div className="absolute inset-x-2 top-2 bottom-2 z-10 rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-900 dark:text-amber-100 flex items-center justify-center px-3 text-xs font-semibold gap-2 shadow-2xs">
                  <Car className="size-3.5 text-amber-600" />
                  <span className="truncate">{selectedDayStatus.title}</span>
                  <span className="text-[11px] font-mono opacity-80">(06:00 – 18:00)</span>
                </div>
              ) : selectedDayStatus.type === "rest_day" ? (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="text-[11px] text-muted-foreground italic">
                    Scheduled Rest Day • Off-Duty
                  </span>
                </div>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="text-[11px] text-muted-foreground/70 italic flex items-center gap-1.5">
                    <Clock className="size-3 text-primary/40" />
                    <span>
                      Standby Ready at Motorpool • Central Standby Pool (08:00 – 17:00)
                    </span>
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. HOURS (DAY) VIEW                                      */}
      {/* ======================================================== */}
      {viewMode === "hours" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            {/* Day Navigation Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-b border-border bg-muted/20">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePrevDay}
                  aria-label="Previous Day"
                  className="h-8 px-2.5 text-xs font-semibold cursor-pointer gap-1"
                >
                  <CaretLeft className="size-4" />
                  <span className="hidden sm:inline">Previous Day</span>
                </Button>

                <CalendarMonthYearPicker
                  date={selectedDate}
                  label={new Intl.DateTimeFormat("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }).format(selectedDate)}
                  mode="day"
                  onChange={(next) => {
                    setSelectedDate(next);
                    setActiveMonth(new Date(next.getFullYear(), next.getMonth(), 1));
                  }}
                  badge={
                    isSameDay(selectedDate, defaultDate) ? (
                      <Badge className="bg-primary text-primary-foreground text-[10px] font-bold">
                        Today
                      </Badge>
                    ) : undefined
                  }
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleNextDay}
                  aria-label="Next Day"
                  className="h-8 px-2.5 text-xs font-semibold cursor-pointer gap-1"
                >
                  <span className="hidden sm:inline">Next Day</span>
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
                Jump to Today ({todayJumpLabel})
              </Button>
            </div>

            {/* Status Alert Banner */}
            <div className="p-4 sm:p-5 border-b border-border bg-muted/10">
              <div className="flex items-start gap-3">
                {selectedDayStatus.type === "leave" ? (
                  <div className="p-2 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0">
                    <Warning className="size-5" />
                  </div>
                ) : selectedDayStatus.type === "travel" ? (
                  <div className="p-2 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0">
                    <Car className="size-5" />
                  </div>
                ) : (
                  <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                    <Clock className="size-5" />
                  </div>
                )}

                <div>
                  <h4 className="text-sm sm:text-base font-bold text-foreground">
                    {selectedDayStatus.title}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    {selectedDayStatus.details}
                  </p>
                </div>
              </div>
            </div>

            {/* 12-Hour Grid Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1720px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                    <th className="sticky left-0 z-20 bg-muted/95 backdrop-blur-xs py-3 px-4 text-left w-[280px] min-w-[280px] font-semibold text-foreground border-r border-border shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)]">
                      DRIVER PERSONNEL &amp; LICENSE
                    </th>
                    {HOURS.map((h) => (
                      <th
                        key={h.label}
                        className="py-3 px-2 text-center font-mono font-medium border-l border-border/50 text-[11px] min-w-[120px]"
                      >
                        {h.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="sticky left-0 z-10 bg-card py-3.5 px-4 align-middle border-r border-border shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] w-[280px] min-w-[280px]">
                      <div className="flex items-center gap-3">
                        <div className="size-8 rounded-full bg-muted text-foreground border border-border flex items-center justify-center font-semibold text-xs shrink-0">
                          {driver.fullName.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground text-xs truncate">
                            {driver.fullName}
                          </p>
                          <p className="text-[11px] text-muted-foreground font-mono truncate">
                            {driver.employeeId} • {driver.licenseType || "Codes 1, 2, 3"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td colSpan={12} className="p-0 relative border-l border-border/50 h-16">
                      <div className="absolute inset-0 grid grid-cols-12 pointer-events-none">
                        {HOURS.map((h, i) => (
                          <div
                            key={h.label}
                            className={`h-full ${i > 0 ? "border-l border-border/40" : ""}`}
                          />
                        ))}
                      </div>

                      {selectedDayStatus.type === "leave" ? (
                        <div className="absolute inset-x-2 top-2 bottom-2 z-10 rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-900 dark:text-amber-100 flex items-center justify-center px-3 text-xs font-semibold gap-2 shadow-2xs">
                          <Warning className="size-3.5 text-amber-600" />
                          <span className="truncate">{selectedDayStatus.title}</span>
                          {driver.leaveReturnDate && (
                            <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                              (Return: {driver.leaveReturnDate})
                            </span>
                          )}
                        </div>
                      ) : selectedDayStatus.type === "travel" ? (
                        <div className="absolute inset-x-2 top-2 bottom-2 z-10 rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-900 dark:text-amber-100 flex items-center justify-center px-3 text-xs font-semibold gap-2 shadow-2xs">
                          <Car className="size-3.5 text-amber-600" />
                          <span className="truncate">{selectedDayStatus.title}</span>
                          <span className="text-[11px] font-mono opacity-80">(06:00 – 18:00)</span>
                        </div>
                      ) : selectedDayStatus.type === "rest_day" ? (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="text-[11px] text-muted-foreground italic">
                            Scheduled Rest Day • Off-Duty
                          </span>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
