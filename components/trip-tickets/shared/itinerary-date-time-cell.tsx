"use client";

import { useState } from "react";
import { CalendarBlank, Clock } from "@phosphor-icons/react/dist/ssr";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface ItineraryDateTimeCellProps {
  id?: string;
  value: string;
  onChange: (nextVal: string) => void;
}

function parseDateTimeValue(raw: string): { date: Date | undefined; time: string } {
  const trimmed = (raw || "").trim();
  const dateMatch = trimmed.match(/(\d{4})-(\d{2})-(\d{2})/);
  const timeMatch = trimmed.match(/(\d{1,2}:\d{2})/);

  let date: Date | undefined;
  if (dateMatch) {
    const y = Number(dateMatch[1]);
    const m = Number(dateMatch[2]) - 1;
    const d = Number(dateMatch[3]);
    const parsed = new Date(y, m, d);
    if (!Number.isNaN(parsed.getTime())) {
      date = parsed;
    }
  }

  let time = "";
  if (timeMatch) {
    const [hh, mm] = timeMatch[1].split(":");
    time = `${hh.padStart(2, "0")}:${mm}`;
  }

  return { date, time };
}

function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatCompactDisplay(date: Date | undefined, time: string): string {
  if (!date && !time) return "Pick date";
  const datePart = date
    ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : "";
  return [datePart, time].filter(Boolean).join(" • ");
}

export function ItineraryDateTimeCell({
  id,
  value,
  onChange,
}: ItineraryDateTimeCellProps) {
  const [open, setOpen] = useState(false);
  const { date, time } = parseDateTimeValue(value);

  const handleSelectDate = (selected: Date | undefined) => {
    if (!selected) return;
    const iso = formatIsoDate(selected);
    onChange(time ? `${iso} ${time}` : iso);
  };

  const handleTimeChange = (nextTime: string) => {
    const iso = date ? formatIsoDate(date) : formatIsoDate(new Date());
    onChange(nextTime ? `${iso} ${nextTime}` : iso);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          className="w-full h-5 px-1 text-[10px] font-medium text-slate-800 bg-blue-50/80 hover:bg-blue-100/70 border border-blue-300 focus:border-primary rounded inline-flex items-center justify-center gap-1 cursor-pointer truncate outline-none transition-colors"
          title={value || "Select travel date & time"}
        >
          <CalendarBlank className="size-3 text-primary shrink-0" />
          <span className="truncate">{formatCompactDisplay(date, time)}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0 bg-card border-border">
        <div className="p-2 space-y-2">
          <Calendar
            mode="single"
            selected={date}
            onSelect={handleSelectDate}
          />
          <div className="px-2 pt-2 pb-1 border-t border-border flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-muted-foreground inline-flex items-center gap-1.5">
              <Clock className="size-3.5 text-primary" />
              <span>Time</span>
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="h-8 px-2 rounded-md border border-border bg-background text-xs font-mono text-foreground outline-none focus:border-primary"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
