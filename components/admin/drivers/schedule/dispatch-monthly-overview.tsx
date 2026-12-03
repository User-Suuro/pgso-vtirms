"use client";

import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Calendar,
  Clock,
  UserCheck,
  CaretLeft,
  CaretRight,
  Car,
  User,
  Warning,
  ArrowRight,
} from "@phosphor-icons/react/dist/ssr";
import { MonthDayScrollViewport } from "@/components/shared/month-day-scroll-viewport";
import { CalendarMonthYearPicker } from "@/components/shared/calendar-month-year-picker";
import type {
  MonthOverviewDay,
  DayMissionDetail,
  StandbyDriverSummary,
} from "@/types/driver.types";

interface DispatchMonthlyOverviewProps {
  days: MonthOverviewDay[];
  currentDate?: string;
  onMonthDateChange?: (isoDate: string) => void;
  onSwitchToDayView?: (dayNumber: number) => void;
}

export function DispatchMonthlyOverview({
  days: initialDays,
  currentDate,
  onMonthDateChange,
  onSwitchToDayView,
}: DispatchMonthlyOverviewProps) {
  const todayDate = useMemo(() => new Date(), []);
  const parsedCurrentMonth = useMemo(() => {
    if (currentDate && /^\d{4}-\d{2}-\d{2}$/.test(currentDate)) {
      const [y, m] = currentDate.split("-").map(Number);
      return new Date(y, m - 1, 1);
    }
    return new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
  }, [currentDate, todayDate]);

  const [localActiveMonth, setLocalActiveMonth] = useState<Date>(() => parsedCurrentMonth);
  const activeMonth = onMonthDateChange ? parsedCurrentMonth : localActiveMonth;

  const updateActiveMonth = (nextMonth: Date) => {
    const normalized = new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 1);
    setLocalActiveMonth(normalized);
    if (onMonthDateChange) {
      const iso = `${normalized.getFullYear()}-${String(normalized.getMonth() + 1).padStart(2, "0")}-01`;
      onMonthDateChange(iso);
    }
  };
  const [selectedDay, setSelectedDay] = useState<{
    dayNumber: number;
    monthName: string;
    year: number;
    tripCount: number;
    isActiveToday: boolean;
    dateISO: string;
    dayOfWeekName: string;
    missions?: DayMissionDetail[];
    standbyDrivers?: StandbyDriverSummary[];
    activeDriversCount?: number;
    standbyDriversCount?: number;
    onLeaveDriversCount?: number;
  } | null>(null);

  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const handlePrevMonth = () => {
    updateActiveMonth(new Date(activeMonth.getFullYear(), activeMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    updateActiveMonth(new Date(activeMonth.getFullYear(), activeMonth.getMonth() + 1, 1));
  };

  const handleJumpToToday = () => {
    const now = new Date();
    updateActiveMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const monthData = useMemo(() => {
    const year = activeMonth.getFullYear();
    const month = activeMonth.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun
    const monthName = new Intl.DateTimeFormat("en-US", { month: "long" }).format(activeMonth);

    const isCurrentMonth =
      year === todayDate.getFullYear() && month === todayDate.getMonth();

    const days = [];
    for (let d = 1; d <= totalDays; d++) {
      const isToday = isCurrentMonth && d === todayDate.getDate();
      const matchedInitial = initialDays.find((item) => item.dayNumber === d);
      const tripCount = matchedInitial?.tripCount || 0;
      const missions = matchedInitial?.missions || [];
      const standbyDrivers = matchedInitial?.standbyDrivers || [];
      const activeDriversCount = matchedInitial?.activeDriversCount;
      const standbyDriversCount = matchedInitial?.standbyDriversCount;
      const onLeaveDriversCount = matchedInitial?.onLeaveDriversCount;

      const dateObj = new Date(year, month, d);
      const dayOfWeekName = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(dateObj);
      const dateISO = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

      days.push({
        dayNumber: d,
        monthName,
        year,
        tripCount,
        isActiveToday: isToday,
        dateISO,
        dayOfWeekName,
        missions,
        standbyDrivers,
        activeDriversCount,
        standbyDriversCount,
        onLeaveDriversCount,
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
  }, [activeMonth, initialDays, todayDate]);

  const activeMissionsForSelected = useMemo(() => {
    if (!selectedDay) return [];
    return selectedDay.missions || [];
  }, [selectedDay]);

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

            <CalendarMonthYearPicker
              date={activeMonth}
              label={monthData.monthTitle}
              mode="month"
              onChange={(next) => updateActiveMonth(next)}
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

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleJumpToToday}
            className="h-8 px-3 text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer"
          >
            Jump to Current Month (
            {new Intl.DateTimeFormat("en-US", {
              month: "long",
              year: "numeric",
            }).format(todayDate)}
            )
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
              className="h-[132px] p-2.5 bg-muted/15 opacity-40 select-none"
            />
          ))}

          {/* Actual days */}
          {monthData.days.map((day) => {
            const isToday = day.isActiveToday;
            const hasTrips = day.tripCount > 0;
            const isSelected = selectedDay?.dayNumber === day.dayNumber;
            const hasOverflow = (day.missions?.length || 0) > 2;

            return (
              <div
                key={day.dayNumber}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedDay(day)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedDay(day);
                  }
                }}
                className={`h-[132px] p-2.5 flex flex-col justify-start text-left transition-colors cursor-pointer select-none ${
                  isSelected
                    ? "ring-2 ring-primary ring-inset bg-primary/10"
                    : isToday
                    ? "bg-primary/5 dark:bg-primary/10 hover:bg-primary/15"
                    : "hover:bg-muted/30 bg-card"
                }`}
              >
                <div className="flex items-center justify-between w-full shrink-0">
                  <span
                    className={`text-xs font-bold font-mono ${
                      isToday || isSelected ? "text-primary" : "text-foreground"
                    }`}
                  >
                    {day.dayNumber}{" "}
                    {isToday && (
                      <span className="text-[10px] font-sans font-semibold text-primary">
                        (Today)
                      </span>
                    )}
                  </span>

                  {hasOverflow && (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 leading-none">
                      {day.tripCount}
                    </span>
                  )}
                </div>

                {/* Mission Chips with TTP-matched scrollable viewport & top/bottom fade gradients */}
                {day.missions && day.missions.length > 0 ? (
                  <MonthDayScrollViewport hasOverflow={hasOverflow}>
                    {day.missions.map((m) => {
                      const shortName = m.driverName ? m.driverName.split(" ")[0] : "Driver";
                      const chipStyle =
                        m.status === "completed" || m.status === "in_transit"
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/25"
                          : "bg-blue-500/15 border-blue-500/30 text-blue-800 dark:text-blue-200 hover:bg-blue-500/25";
                      return (
                        <button
                          key={`${m.tripRef}-${m.driverName}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDay(day);
                          }}
                          className={`w-full h-6 px-2 rounded-md border text-left font-mono font-semibold text-[10px] leading-none flex items-center truncate cursor-pointer transition-colors shrink-0 ${chipStyle}`}
                          title={`${m.driverName} • ${m.tripRef} — ${m.destination}`}
                        >
                          <span className="truncate">
                            {shortName} • {m.tripRef}
                          </span>
                        </button>
                      );
                    })}
                  </MonthDayScrollViewport>
                ) : hasTrips ? (
                  <div className="mt-2 w-full">
                    <div className="w-full py-1 px-1.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-center font-semibold text-[10px] truncate border border-emerald-500/30">
                      {day.tripCount} Dispatched
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Day Details Side Sheet (Drawer) */}
      <Sheet open={!!selectedDay} onOpenChange={(open) => !open && setSelectedDay(null)}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col h-full bg-card border-l border-border shadow-2xl">
          {selectedDay && (
            <>
              {/* Header */}
              <SheetHeader className="p-5 border-b border-border bg-muted/20 shrink-0">
                <div className="flex items-center gap-2 text-xs font-bold text-primary font-mono">
                  <Calendar className="size-4" />
                  <span>
                    {selectedDay.dayOfWeekName}, {selectedDay.monthName} {selectedDay.dayNumber}, {selectedDay.year}
                  </span>
                  {selectedDay.isActiveToday && (
                    <Badge variant="secondary" className="text-[10px] bg-primary/10 text-primary border border-primary/20">
                      Today
                    </Badge>
                  )}
                </div>
                <SheetTitle className="text-lg font-bold text-foreground mt-1">
                  Daily Dispatch Operations &amp; Readiness
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Official trip ticket assignments, vehicle deployments, and driver standby readiness for this date.
                </SheetDescription>
              </SheetHeader>

              {/* Scrollable Body Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Metrics Overview Cards */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-lg border border-border bg-card shadow-2xs text-center space-y-1">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase">Dispatches</p>
                    <p className="text-base font-extrabold text-foreground font-mono">
                      {selectedDay.tripCount}
                    </p>
                    <p className="text-[9px] text-emerald-600 font-medium">Missions</p>
                  </div>

                  <div className="p-3 rounded-lg border border-border bg-card shadow-2xs text-center space-y-1">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase">Standby</p>
                    <p className="text-base font-extrabold text-primary font-mono">
                      {selectedDay.standbyDriversCount ?? selectedDay.standbyDrivers?.length ?? 0}
                    </p>
                    <p className="text-[9px] text-primary font-medium">Chauffeurs</p>
                  </div>

                  <div className="p-3 rounded-lg border border-border bg-card shadow-2xs text-center space-y-1">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase">On Leave</p>
                    <p className="text-base font-extrabold text-amber-600 font-mono">
                      {selectedDay.onLeaveDriversCount ?? 0}
                    </p>
                    <p className="text-[9px] text-amber-600 font-medium">Approved Leave</p>
                  </div>
                </div>

                {/* Scheduled / Active Dispatches List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Clock className="size-3.5 text-primary" />
                      <span>Scheduled Dispatches ({activeMissionsForSelected.length})</span>
                    </h3>
                  </div>

                  {activeMissionsForSelected.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-border bg-muted/10 text-center space-y-1">
                      <p className="text-xs font-semibold text-foreground">No active dispatches scheduled</p>
                      <p className="text-[11px] text-muted-foreground">
                        All certified provincial motorpool chauffeurs are on standby in the Central Pool, ready for immediate deployment.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeMissionsForSelected.map((mission) => (
                        <div
                          key={mission.tripRef}
                          className="p-3.5 rounded-xl border border-border bg-card shadow-2xs space-y-2 hover:border-primary/40 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-xs text-primary">
                              {mission.tripRef}
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold px-1.5 py-0 uppercase ${
                                mission.status === "in_transit"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                  : mission.status === "completed"
                                  ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                                  : "border-slate-500/30 bg-slate-500/10 text-slate-700"
                              }`}
                            >
                              {mission.status === "in_transit" ? "In Transit" : mission.status === "completed" ? "Completed" : "Scheduled"}
                            </Badge>
                          </div>

                          <div className="space-y-1">
                            <p className="font-bold text-xs text-foreground leading-snug">
                              {mission.destination}
                            </p>
                            <p className="text-[11px] text-muted-foreground font-medium">
                              {mission.office}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-border/60 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                            <div className="flex items-center gap-1.5 truncate">
                              <User className="size-3 text-primary shrink-0" />
                              <span className="truncate">{mission.driverName}</span>
                            </div>
                            <div className="flex items-center gap-1.5 truncate">
                              <Car className="size-3 text-primary shrink-0" />
                              <span className="truncate font-mono">{mission.vehicle}</span>
                            </div>
                            <div className="col-span-2 flex items-center gap-1.5 text-[10px] text-muted-foreground font-mono">
                              <Clock className="size-3 text-muted-foreground shrink-0" />
                              <span>{mission.timeSlot}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Standby Chauffeurs Roster */}
                <div className="space-y-2.5">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <UserCheck className="size-3.5 text-primary" />
                    <span>Central Standby Pool Roster</span>
                  </h3>

                  {(selectedDay.standbyDrivers && selectedDay.standbyDrivers.length > 0) ? (
                    <div className="divide-y divide-border rounded-xl border border-border bg-card overflow-hidden">
                      {selectedDay.standbyDrivers.map((driver) => (
                        <div key={driver.id} className="p-2.5 flex items-center justify-between text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">{driver.name}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">{driver.id} • {driver.license}</p>
                          </div>
                          <Badge variant="outline" className="text-[10px] text-primary border-primary/20 bg-primary/5">
                            Standby Ready
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl border border-dashed border-border bg-muted/10 text-center">
                      <p className="text-xs text-muted-foreground">No drivers currently in standby reserve.</p>
                    </div>
                  )}
                </div>

                {/* Personnel on Leave */}
                {Boolean(selectedDay.onLeaveDriversCount && selectedDay.onLeaveDriversCount > 0) && (
                  <div className="p-3 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                      <Warning className="size-3.5 text-amber-600" />
                      <span>Personnel on Leave Notice</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {selectedDay.onLeaveDriversCount} driver(s) currently on approved official leave.
                    </p>
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <SheetFooter className="p-4 border-t border-border bg-muted/20 flex flex-col gap-2 shrink-0">
                {onSwitchToDayView && (
                  <Button
                    type="button"
                    onClick={() => {
                      onSwitchToDayView(selectedDay.dayNumber);
                      setSelectedDay(null);
                    }}
                    className="w-full h-9 font-semibold text-xs gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    <Clock className="size-4" />
                    <span>View in Daily Hourly Timeline</span>
                    <ArrowRight className="size-3.5 ml-auto" />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedDay(null)}
                  className="w-full h-8 text-xs font-medium cursor-pointer"
                >
                  Close Drawer
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
