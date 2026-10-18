"use client";

import { useState, useMemo } from "react";
import {
  Calendar as CalendarIcon,
  Clock,
  CaretLeft,
  CaretRight,
  Sun,
  Moon,
  ArrowRight,
  CheckCircle,
  CalendarCheck,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

interface TripScheduleCalendarProps {
  departureDate: string; // YYYY-MM-DD
  departureTime: string; // HH:mm
  returnDate: string; // YYYY-MM-DD
  returnTime: string; // HH:mm
  onDepartureDateChange: (date: string) => void;
  onDepartureTimeChange: (time: string) => void;
  onReturnDateChange: (date: string) => void;
  onReturnTimeChange: (time: string) => void;
  className?: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_NAMES = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseISODate(isoStr: string): Date {
  if (!isoStr) return new Date();
  const [y, m, d] = isoStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

function formatISODate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatHumanDate(isoStr: string): string {
  if (!isoStr) return "Select date";
  const d = parseISODate(isoStr);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function format12HourTime(time24: string): string {
  if (!time24) return "08:00 AM";
  const [h, m] = time24.split(":").map(Number);
  const hour = h || 0;
  const minute = String(m || 0).padStart(2, "0");
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minute} ${period}`;
}

export function TripScheduleCalendar({
  departureDate,
  departureTime,
  returnDate,
  returnTime,
  onDepartureDateChange,
  onDepartureTimeChange,
  onReturnDateChange,
  onReturnTimeChange,
  className,
}: TripScheduleCalendarProps) {
  // Calendar month viewing state
  const initialDate = departureDate ? parseISODate(departureDate) : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  // Interactive hover preview state while dragging / selecting range
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [isSelectingEnd, setIsSelectingEnd] = useState(false);

  // Month grid computation
  const { daysInMonth, firstDayOfWeek, totalCells } = useMemo(() => {
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sun
    const cells = Math.ceil((firstDay + totalDays) / 7) * 7;
    return { daysInMonth: totalDays, firstDayOfWeek: firstDay, totalCells: cells };
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  // Range Day Click Handler
  const handleDateClick = (clickedIso: string) => {
    if (!isSelectingEnd) {
      // Step 1: Set Departure Date ("Day From")
      onDepartureDateChange(clickedIso);
      // If previous returnDate was earlier than new departureDate, push returnDate to same day
      if (returnDate && clickedIso > returnDate) {
        onReturnDateChange(clickedIso);
      }
      setIsSelectingEnd(true);
    } else {
      // Step 2: Set Return Date ("Day To")
      if (clickedIso < departureDate) {
        // If clicked earlier, reset departureDate to the clicked date
        onDepartureDateChange(clickedIso);
        setIsSelectingEnd(true);
      } else {
        onReturnDateChange(clickedIso);
        setIsSelectingEnd(false);
      }
    }
  };

  // Quick Preset Handlers
  const handlePreset = (type: "today" | "tomorrow" | "2days" | "3days" | "week") => {
    const base = new Date();
    let start = new Date(base);
    let end = new Date(base);

    if (type === "today") {
      // Same day
      start = new Date(base);
      end = new Date(base);
    } else if (type === "tomorrow") {
      start.setDate(base.getDate() + 1);
      end.setDate(base.getDate() + 1);
    } else if (type === "2days") {
      start = new Date(base);
      end.setDate(base.getDate() + 1);
    } else if (type === "3days") {
      start = new Date(base);
      end.setDate(base.getDate() + 2);
    } else if (type === "week") {
      // Find upcoming Monday
      const day = base.getDay();
      const diff = base.getDate() + (day === 0 ? 1 : 8 - day);
      start = new Date(base.setDate(diff));
      end = new Date(start);
      end.setDate(start.getDate() + 4);
    }

    const startIso = formatISODate(start);
    const endIso = formatISODate(end);

    onDepartureDateChange(startIso);
    onReturnDateChange(endIso);
    setIsSelectingEnd(false);

    // Sync view to selected month
    setViewYear(start.getFullYear());
    setViewMonth(start.getMonth());
  };

  // Duration calculation
  const durationInfo = useMemo(() => {
    if (!departureDate || !returnDate) return { days: 1, hours: 9, label: "1 Day Mission" };
    const dStart = new Date(`${departureDate}T${departureTime || "08:00"}:00`);
    const dEnd = new Date(`${returnDate}T${returnTime || "17:00"}:00`);

    const diffMs = dEnd.getTime() - dStart.getTime();
    const diffHours = Math.max(1, Math.round(diffMs / (1000 * 60 * 60)));
    const startDay = parseISODate(departureDate);
    const endDay = parseISODate(returnDate);
    const days = Math.max(
      1,
      Math.round((endDay.getTime() - startDay.getTime()) / (1000 * 60 * 60 * 24)) + 1
    );

    let label = `${days} Day${days > 1 ? "s" : ""} (${diffHours} hrs window)`;
    if (days === 1) {
      label = "1 Day (Same-Day Mission)";
    } else if (days === 2) {
      label = "2-Day Mission (Overnight)";
    }

    return { days, hours: diffHours, label };
  }, [departureDate, departureTime, returnDate, returnTime]);

  const todayIso = formatISODate(new Date());

  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs space-y-4",
        className
      )}
    >
      {/* Header and Quick Presets */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0">
              <CalendarIcon className="size-4" />
            </span>
            <span className="text-sm font-bold text-foreground">
              Mission Travel Schedule (Day &amp; Time From / To)
            </span>
            <Badge
              variant="outline"
              className="text-[11px] font-bold bg-primary/5 text-primary border-primary/20"
            >
              {durationInfo.label}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 ml-8">
            Click Departure Date (From) then Return Date (To) on the calendar. Adjust dispatch &amp; return times.
          </p>
        </div>

        {/* Quick Presets */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handlePreset("today")}
            className="text-[11px] h-7 px-2.5 font-medium cursor-pointer"
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handlePreset("tomorrow")}
            className="text-[11px] h-7 px-2.5 font-medium cursor-pointer"
          >
            Tomorrow
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handlePreset("2days")}
            className="text-[11px] h-7 px-2.5 font-medium cursor-pointer"
          >
            2 Days
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handlePreset("3days")}
            className="text-[11px] h-7 px-2.5 font-medium cursor-pointer"
          >
            3 Days
          </Button>
        </div>
      </div>

      {/* Main Grid: Visual Calendar (Left) & Time Controls (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Calendar Grid Section (7 Columns) */}
        <div className="lg:col-span-7 space-y-3">
          {/* Month Navigation */}
          <div className="flex items-center justify-between bg-muted/30 p-2 rounded-xl border border-border">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handlePrevMonth}
              className="size-7 p-0 cursor-pointer text-muted-foreground hover:text-foreground"
              aria-label="Previous month"
            >
              <CaretLeft className="size-4" />
            </Button>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground tracking-tight">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={handleJumpToToday}
                className="text-[10px] font-semibold text-primary hover:underline cursor-pointer"
              >
                Today
              </button>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleNextMonth}
              className="size-7 p-0 cursor-pointer text-muted-foreground hover:text-foreground"
              aria-label="Next month"
            >
              <CaretRight className="size-4" />
            </Button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_NAMES.map((w, i) => (
              <span
                key={w}
                className={cn(
                  "text-[11px] font-bold py-1",
                  i === 0 || i === 6 ? "text-destructive/80" : "text-muted-foreground"
                )}
              >
                {w}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1" onMouseLeave={() => setHoverDate(null)}>
            {Array.from({ length: totalCells }).map((_, idx) => {
              const dayNum = idx - firstDayOfWeek + 1;
              const isCurrentMonth = dayNum > 0 && dayNum <= daysInMonth;

              if (!isCurrentMonth) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="h-9 rounded-lg opacity-20 pointer-events-none"
                  />
                );
              }

              const cellDate = new Date(viewYear, viewMonth, dayNum, 12, 0, 0);
              const cellIso = formatISODate(cellDate);

              const isStart = cellIso === departureDate;
              const isEnd = cellIso === returnDate;
              const isBetween =
                departureDate && returnDate && cellIso > departureDate && cellIso < returnDate;
              const isHoveredRange =
                isSelectingEnd &&
                hoverDate &&
                departureDate &&
                cellIso > departureDate &&
                cellIso <= hoverDate;

              const isToday = cellIso === todayIso;

              return (
                <button
                  key={cellIso}
                  type="button"
                  onClick={() => handleDateClick(cellIso)}
                  onMouseEnter={() => setHoverDate(cellIso)}
                  className={cn(
                    "h-9 text-xs font-semibold rounded-lg transition-all relative flex flex-col items-center justify-center cursor-pointer",
                    // Today ring
                    isToday && !isStart && !isEnd && "ring-1 ring-primary/40 font-bold",
                    // Start date
                    isStart &&
                      "bg-primary text-primary-foreground font-bold shadow-xs scale-105 z-10",
                    // End date
                    isEnd &&
                      !isStart &&
                      "bg-primary text-primary-foreground font-bold shadow-xs scale-105 z-10",
                    // In between selected range
                    isBetween && "bg-primary/15 text-primary rounded-none font-medium",
                    // In between hover range
                    isHoveredRange &&
                      !isBetween &&
                      !isStart &&
                      "bg-primary/10 text-primary rounded-none",
                    // Regular unselected day
                    !isStart &&
                      !isEnd &&
                      !isBetween &&
                      !isHoveredRange &&
                      "text-foreground hover:bg-muted/70"
                  )}
                >
                  <span>{dayNum}</span>
                  {isStart && (
                    <span className="text-[8px] font-mono uppercase tracking-tighter -mt-0.5 leading-none opacity-90">
                      From
                    </span>
                  )}
                  {isEnd && !isStart && (
                    <span className="text-[8px] font-mono uppercase tracking-tighter -mt-0.5 leading-none opacity-90">
                      To
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1 pt-1">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary inline-block" />
                <span>Selected Day</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary/20 inline-block" />
                <span>Trip Duration</span>
              </span>
            </div>
            <span>
              {isSelectingEnd ? "👉 Now select Return Date (To)" : "Tap any day to change From date"}
            </span>
          </div>
        </div>

        {/* Time Selection & Travel Window Summary (5 Columns) */}
        <div className="lg:col-span-5 space-y-4 bg-muted/20 p-4 rounded-xl border border-border">
          {/* Day & Time From (Departure) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Sun className="size-4 text-amber-500" />
                <span>Day &amp; Time From (Departure)</span>
              </label>
              <Badge variant="secondary" className="text-[10px] font-mono">
                {formatHumanDate(departureDate)}
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { time: "06:00", label: "06:00 AM (Early)" },
                { time: "08:00", label: "08:00 AM (Standard)" },
                { time: "13:00", label: "01:00 PM (Afternoon)" },
              ].map(({ time, label }) => (
                <button
                  key={time}
                  type="button"
                  onClick={() => onDepartureTimeChange(time)}
                  className={cn(
                    "text-[10px] py-1 px-1.5 rounded-md border font-medium text-center transition-colors cursor-pointer",
                    departureTime === time
                      ? "bg-primary text-primary-foreground border-primary font-bold shadow-2xs"
                      : "bg-background border-border text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Input
                type="time"
                value={departureTime}
                onChange={(e) => onDepartureTimeChange(e.target.value)}
                className="text-xs h-9 font-mono pl-8 bg-background"
              />
              <Clock className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-border/70" />

          {/* Day & Time To (Return) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Moon className="size-4 text-indigo-500" />
                <span>Day &amp; Time To (Return)</span>
              </label>
              <Badge variant="secondary" className="text-[10px] font-mono">
                {formatHumanDate(returnDate)}
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { time: "12:00", label: "12:00 PM (Noon)" },
                { time: "17:00", label: "05:00 PM (Office Close)" },
                { time: "20:00", label: "08:00 PM (Evening)" },
              ].map(({ time, label }) => (
                <button
                  key={time}
                  type="button"
                  onClick={() => onReturnTimeChange(time)}
                  className={cn(
                    "text-[10px] py-1 px-1.5 rounded-md border font-medium text-center transition-colors cursor-pointer",
                    returnTime === time
                      ? "bg-primary text-primary-foreground border-primary font-bold shadow-2xs"
                      : "bg-background border-border text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Input
                type="time"
                value={returnTime}
                onChange={(e) => onReturnTimeChange(e.target.value)}
                className="text-xs h-9 font-mono pl-8 bg-background"
              />
              <Clock className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          {/* Visual Route Timeline Summary Card */}
          <div className="p-3 rounded-lg bg-card border border-primary/20 shadow-2xs space-y-2">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
              Official Travel Window
            </span>

            <div className="flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-muted-foreground block">DEPARTURE</span>
                <span className="font-bold text-foreground">{formatHumanDate(departureDate)}</span>
                <span className="text-[11px] font-mono text-muted-foreground block">
                  {format12HourTime(departureTime)}
                </span>
              </div>

              <div className="flex flex-col items-center px-2">
                <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full whitespace-nowrap mb-0.5">
                  {durationInfo.hours}h ({durationInfo.days}d)
                </span>
                <ArrowRight className="size-3.5 text-primary" />
              </div>

              <div className="text-right">
                <span className="text-[10px] text-muted-foreground block">RETURN</span>
                <span className="font-bold text-foreground">{formatHumanDate(returnDate)}</span>
                <span className="text-[11px] font-mono text-muted-foreground block">
                  {format12HourTime(returnTime)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
