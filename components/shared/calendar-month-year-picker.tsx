"use client";

import * as React from "react";
import {
  Calendar as CalendarIcon,
  CaretDown,
  CaretLeft,
  CaretRight,
} from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAY_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export interface CalendarMonthYearPickerProps {
  date: Date;
  label: string;
  mode?: "month" | "week" | "day";
  onChange: (nextDate: Date) => void;
  badge?: React.ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
  fromYear?: number;
  toYear?: number;
  disabled?: boolean;
}

export function CalendarMonthYearPicker({
  date,
  label,
  mode = "month",
  onChange,
  badge,
  className,
  align = "center",
  fromYear = 2020,
  toYear,
  disabled = false,
}: CalendarMonthYearPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [draftYear, setDraftYear] = React.useState(date.getFullYear());
  const [draftMonth, setDraftMonth] = React.useState(date.getMonth());

  const today = React.useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const maxYear = toYear ?? today.getFullYear() + 10;
  const minYear = Math.min(fromYear, date.getFullYear() - 2);

  const yearsList = React.useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y--) {
      list.push(y);
    }
    return list;
  }, [minYear, maxYear]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraftYear(date.getFullYear());
      setDraftMonth(date.getMonth());
    }
    setOpen(nextOpen);
  };

  const clampDateForMonth = (year: number, month: number, preferredDay: number) => {
    const daysInTarget = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(preferredDay, daysInTarget));
  };

  const handleMonthClick = (monthIdx: number) => {
    setDraftMonth(monthIdx);
    if (mode === "month") {
      onChange(new Date(draftYear, monthIdx, 1));
      setOpen(false);
    } else {
      onChange(clampDateForMonth(draftYear, monthIdx, date.getDate()));
    }
  };

  const handleYearChange = (nextYear: number) => {
    const clampedYear = Math.max(minYear, Math.min(maxYear, nextYear));
    setDraftYear(clampedYear);
    if (mode === "month") {
      onChange(new Date(clampedYear, draftMonth, 1));
    } else {
      onChange(clampDateForMonth(clampedYear, draftMonth, date.getDate()));
    }
  };

  const handleDayClick = (dayNum: number) => {
    onChange(new Date(draftYear, draftMonth, dayNum));
    setOpen(false);
  };

  const handleJumpToday = () => {
    const now = new Date();
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setDraftYear(todayDate.getFullYear());
    setDraftMonth(todayDate.getMonth());
    onChange(
      mode === "month"
        ? new Date(todayDate.getFullYear(), todayDate.getMonth(), 1)
        : todayDate
    );
    setOpen(false);
  };

  // Compute day cells for day / week modes
  const dayCells = React.useMemo(() => {
    if (mode === "month") return [];
    const totalDays = new Date(draftYear, draftMonth + 1, 0).getDate();
    const firstDow = new Date(draftYear, draftMonth, 1).getDay();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }, [mode, draftYear, draftMonth]);

  // Compute selected week range if in week mode
  const selectedWeekBounds = React.useMemo(() => {
    if (mode !== "week") return null;
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dow = d.getDay();
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    const mon = new Date(d);
    mon.setDate(d.getDate() + diffToMon);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return { startMs: mon.getTime(), endMs: sun.getTime() };
  }, [mode, date]);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        type="button"
        disabled={disabled}
        aria-label={`Choose month and year (${label})`}
        title="Click to choose month and year"
        className={cn(
          "inline-flex items-center gap-2 h-8 px-3 bg-card border border-border rounded-lg shadow-2xs hover:bg-muted/60 hover:border-primary/40 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
          className
        )}
      >
        <CalendarIcon className="size-4 text-primary shrink-0" />
        <span className="font-extrabold text-foreground text-xs sm:text-sm tracking-tight whitespace-nowrap">
          {label}
        </span>
        {badge}
        <CaretDown className="size-3.5 text-muted-foreground shrink-0" />
      </PopoverTrigger>

      <PopoverContent
        align={align}
        sideOffset={6}
        className="w-[300px] p-0 z-50 rounded-xl border border-border bg-popover shadow-xl overflow-hidden"
      >
        {/* Year Navigation Bar */}
        <div className="p-2.5 border-b border-border bg-muted/20 flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => handleYearChange(draftYear - 1)}
            disabled={draftYear <= minYear}
            className="size-8 text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label="Previous year"
            title="Previous Year"
          >
            <CaretLeft className="size-4" />
          </Button>

          <Select
            value={String(draftYear)}
            onValueChange={(val) => {
              if (val) handleYearChange(Number(val));
            }}
          >
            <SelectTrigger
              size="sm"
              className="h-8 w-28 px-2.5 text-xs font-bold font-mono justify-center bg-card"
              aria-label="Select year"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearsList.map((y) => (
                <SelectItem key={y} value={String(y)} className="text-xs font-mono">
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => handleYearChange(draftYear + 1)}
            disabled={draftYear >= maxYear}
            className="size-8 text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label="Next year"
            title="Next Year"
          >
            <CaretRight className="size-4" />
          </Button>
        </div>

        {/* 12-Month Grid */}
        <div className="p-2.5 space-y-2.5">
          <div
            className={cn(
              "grid gap-1.5",
              mode === "month" ? "grid-cols-3" : "grid-cols-4"
            )}
          >
            {SHORT_MONTHS.map((mLabel, idx) => {
              const isSelectedMonth =
                draftYear === date.getFullYear() && idx === date.getMonth();
              const isDraftActive = idx === draftMonth;
              const isCurrentRealMonth =
                draftYear === today.getFullYear() && idx === today.getMonth();

              return (
                <button
                  key={mLabel}
                  type="button"
                  onClick={() => handleMonthClick(idx)}
                  className={cn(
                    "h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                    isSelectedMonth || isDraftActive
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : isCurrentRealMonth
                        ? "bg-primary/10 text-primary border border-primary/25 hover:bg-primary/20"
                        : "text-foreground hover:bg-muted"
                  )}
                >
                  {mLabel}
                </button>
              );
            })}
          </div>

          {/* Mini Day Grid for Week & Hours (Day) modes */}
          {mode !== "month" && (
            <div className="pt-2 border-t border-border space-y-1.5">
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {WEEKDAY_SHORT.map((w) => (
                  <span
                    key={w}
                    className="text-[10px] font-bold text-muted-foreground py-0.5"
                  >
                    {w}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {dayCells.map((dayNum, idx) => {
                  if (dayNum === null) {
                    return <div key={`empty-${idx}`} className="h-7" />;
                  }
                  const cellDate = new Date(draftYear, draftMonth, dayNum);
                  const cellMs = cellDate.getTime();
                  const isExactSelected =
                    draftYear === date.getFullYear() &&
                    draftMonth === date.getMonth() &&
                    dayNum === date.getDate();
                  const isTodayCell = cellMs === today.getTime();
                  const isInSelectedWeek =
                    selectedWeekBounds !== null &&
                    cellMs >= selectedWeekBounds.startMs &&
                    cellMs <= selectedWeekBounds.endMs;

                  return (
                    <button
                      key={`d-${dayNum}`}
                      type="button"
                      onClick={() => handleDayClick(dayNum)}
                      className={cn(
                        "h-7 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                        isExactSelected
                          ? "bg-primary text-primary-foreground font-bold shadow-2xs"
                          : isInSelectedWeek
                            ? "bg-primary/15 text-primary hover:bg-primary/25"
                            : isTodayCell
                              ? "ring-1 ring-primary text-primary font-bold hover:bg-primary/10"
                              : "text-foreground hover:bg-muted"
                      )}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-2.5 py-2 border-t border-border bg-muted/15 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleJumpToday}
            className="h-7 px-2.5 text-xs font-semibold text-primary hover:bg-primary/10 cursor-pointer"
          >
            {mode === "month" ? "Current Month" : "Jump to Today"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOpen(false)}
            className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
          >
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
