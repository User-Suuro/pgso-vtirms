"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MagnifyingGlass,
  CaretLeft,
  CaretRight,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CalendarMonthYearPicker } from "@/components/shared/calendar-month-year-picker";
import { MonthDayScrollViewport } from "@/components/shared/month-day-scroll-viewport";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getOfficeShortcut } from "@/lib/format-office";
import type { TripTicketsPageData } from "@/types/trip-ticket.types";

interface DispatchTicketCalendarProps {
  tripData: TripTicketsPageData;
}

type CalendarMode = "hours" | "week" | "month";

interface CalendarTicketEntry {
  id: string;
  identifier: string;
  officeShort: string;
  destination: string;
  plateNo: string;
  driverName: string;
  startDate: string;
  endDate: string;
  startHour: number;
  endHour: number;
  tone: "emerald" | "primary" | "amber";
  statusLabel: string;
  href: string;
}

const HOUR_SLOTS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

function toISODate(val: string | null | undefined): string {
  if (!val) return "";
  const trimmed = val.trim();
  // Full ISO datetime timestamps from API/DB are UTC-encoded; resolve date in Asia/Manila
  if (trimmed.includes("T") || trimmed.endsWith("Z")) {
    const dt = new Date(trimmed);
    if (!isNaN(dt.getTime())) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(dt);
      const map: Record<string, string> = {};
      for (const p of parts) map[p.type] = p.value;
      if (map.year && map.month && map.day) {
        return `${map.year}-${map.month}-${map.day}`;
      }
    }
  }
  const match = trimmed.match(/\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
}

function parseHour(val: string | null | undefined, fallback: number): number {
  if (!val) return fallback;
  const trimmed = val.trim();
  // Parse ISO timestamps in Asia/Manila before checking plain HH:MM strings
  if (trimmed.includes("T") || trimmed.endsWith("Z")) {
    const dt = new Date(trimmed);
    if (!isNaN(dt.getTime())) {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Manila",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(dt);
      const hrRaw = parseInt(
        parts.find((p) => p.type === "hour")?.value || "",
        10
      );
      if (!isNaN(hrRaw)) {
        const hr = hrRaw === 24 ? 0 : hrRaw;
        return Math.max(6, Math.min(18, hr));
      }
    }
  }
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10);
    const period = ampmMatch[3].toUpperCase();
    if (period === "PM" && h < 12) h += 12;
    if (period === "AM" && h === 12) h = 0;
    return Math.max(6, Math.min(18, h));
  }
  const timeMatch = trimmed.match(/(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const h = parseInt(timeMatch[1], 10);
    if (!isNaN(h)) return Math.max(6, Math.min(18, h));
  }
  return fallback;
}

function addDaysISO(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function DispatchTicketCalendar({ tripData }: DispatchTicketCalendarProps) {
  const allEntries: CalendarTicketEntry[] = useMemo(() => {
    const active = tripData.activeDispatches.map((d): CalendarTicketEntry => {
      const startDate = toISODate(d.departureDateTime) || toISODate(d.createdAt);
      const endDate = toISODate(d.returnDateTime) || startDate;
      return {
        id: `act-${d.id}`,
        identifier: d.tripTicketNumber,
        officeShort: getOfficeShortcut(d.requestingOffice),
        destination: d.destination,
        plateNo: d.plateNo,
        driverName: d.driverName,
        startDate,
        endDate: endDate >= startDate ? endDate : startDate,
        startHour: parseHour(d.departureDateTime, 8),
        endHour: Math.max(parseHour(d.departureDateTime, 8) + 2, parseHour(d.returnDateTime, 17)),
        tone: "emerald",
        statusLabel: d.status === "scheduled" ? "Scheduled" : "In Transit",
        href: `/trip-tickets/${encodeURIComponent(d.tripTicketNumber)}`,
      };
    });

    const pending = [...tripData.walkInRequests, ...tripData.pendingRequests].map(
      (r): CalendarTicketEntry => ({
        id: `req-${r.id}`,
        identifier: r.requestNumber,
        officeShort: getOfficeShortcut(r.requestingOffice),
        destination: r.destination,
        plateNo: r.assignedPlateNo || r.borrowedPlateNo || "Pool Req",
        driverName: r.assignedDriverName || r.borrowedDriverName || "Driver TBD",
        startDate: toISODate(r.departureDate),
        endDate: toISODate(r.returnDate) || toISODate(r.departureDate),
        startHour: parseHour(r.departureTime, 8),
        endHour: Math.max(parseHour(r.departureTime, 8) + 2, parseHour(r.returnTime, 17)),
        tone: r.status === "deficiency_flagged" || r.isEmergency ? "amber" : "primary",
        statusLabel:
          r.status === "deficiency_flagged"
            ? "Deficiency Hold"
            : r.isEmergency
            ? "Urgent Review"
            : "For Review",
        href: `/trip-tickets/${encodeURIComponent(r.requestNumber)}`,
      })
    );

    const liqs = tripData.liquidationDues.map((l): CalendarTicketEntry => {
      const startDate = toISODate(l.departureDateTime);
      const endDate = toISODate(l.returnDateTime) || startDate;
      return {
        id: `liq-${l.id}`,
        identifier: l.tripTicketNumber,
        officeShort: getOfficeShortcut(l.requestingOffice),
        destination: l.destination,
        plateNo: l.plateNo,
        driverName: l.driverName,
        startDate,
        endDate,
        startHour: 8,
        endHour: 17,
        tone: "emerald",
        statusLabel: "Awaiting Audit",
        href: `/trip-tickets/liquidate/${encodeURIComponent(l.tripTicketNumber)}`,
      };
    });

    return [...active, ...pending, ...liqs].filter((e) => Boolean(e.startDate));
  }, [tripData]);

  // Default to today's date, or first scheduled ticket date if today has none
  const defaultDate = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    if (allEntries.some((e) => today >= e.startDate && today <= e.endDate)) {
      return today;
    }
    return allEntries[0]?.startDate || today;
  }, [allEntries]);

  const searchParams = useSearchParams();
  const initialDateParam = searchParams.get("date");
  const initialSearchParam = searchParams.get("search") || "";

  const resolvedParamDate = useMemo(() => {
    const cleanSearch = initialSearchParam.trim().toLowerCase();
    if (cleanSearch) {
      const exactMatch = allEntries.find(
        (e) => e.identifier.toLowerCase() === cleanSearch
      );
      if (exactMatch?.startDate) return exactMatch.startDate;
    }
    const parsedDate = toISODate(initialDateParam);
    if (parsedDate && /^\d{4}-\d{2}-\d{2}$/.test(parsedDate)) {
      return parsedDate;
    }
    return defaultDate;
  }, [allEntries, initialDateParam, initialSearchParam, defaultDate]);

  const [viewMode, setViewMode] = useState<CalendarMode>("hours");
  const [selectedDate, setSelectedDate] = useState(() => resolvedParamDate);
  const [searchQuery, setSearchQuery] = useState(initialSearchParam);
  const [officeFilter, setOfficeFilter] = useState("all");

  useEffect(() => {
    if (initialDateParam || initialSearchParam) {
      setSelectedDate(resolvedParamDate);
      setSearchQuery(initialSearchParam);
    }
  }, [initialDateParam, initialSearchParam, resolvedParamDate]);

  const officeItems = useMemo(() => {
    const set = new Set<string>();
    for (const o of tripData.offices) {
      set.add(o.shortCode || getOfficeShortcut(o.name));
    }
    for (const e of allEntries) {
      if (e.officeShort) set.add(e.officeShort);
    }
    return [
      { value: "all", label: "All Offices" },
      ...Array.from(set)
        .sort()
        .map((code) => ({ value: code, label: code })),
    ];
  }, [tripData.offices, allEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (officeFilter !== "all" && e.officeShort !== officeFilter) return false;
      if (q) {
        const hay = `${e.identifier} ${e.officeShort} ${e.destination} ${e.plateNo} ${e.driverName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, officeFilter, searchQuery]);

  const dayEntries = useMemo(
    () => filteredEntries.filter((e) => selectedDate >= e.startDate && selectedDate <= e.endDate),
    [filteredEntries, selectedDate]
  );

  // Week range (Mon–Sun)
  const weekDays = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    const mon = new Date(y, m - 1, d + diffToMon);
    return Array.from({ length: 7 }, (_, idx) => {
      const cur = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + idx);
      const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
      return {
        iso,
        dayName: cur.toLocaleDateString("en-US", { weekday: "short" }),
        dateNum: cur.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      };
    });
  }, [selectedDate]);

  // Month days grid
  const monthMeta = useMemo(() => {
    const [y, m] = selectedDate.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const startPad = first.getDay();
    const title = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const cells = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const iso = `${y}-${String(m).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const dayTickets = filteredEntries.filter((e) => iso >= e.startDate && iso <= e.endDate);
      return { dayNum, iso, tickets: dayTickets };
    });
    return { y, m, title, startPad, cells };
  }, [selectedDate, filteredEntries]);

  const formattedFullDate = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, [selectedDate]);

  const shiftDate = (delta: number) => {
    if (viewMode === "hours") setSelectedDate(addDaysISO(selectedDate, delta));
    else if (viewMode === "week") setSelectedDate(addDaysISO(selectedDate, delta * 7));
    else {
      const [y, m] = selectedDate.split("-").map(Number);
      const dt = new Date(y, m - 1 + delta, 1);
      setSelectedDate(
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-01`
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* 2. Calendar Header Card & Mode Switcher matching 05-ttp-dispatch-schedule.html */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
            {viewMode === "hours" && "Daily Hourly Dispatch Timeline"}
            {viewMode === "week" && "Weekly Trip Tickets Dispatch Matrix"}
            {viewMode === "month" && `Monthly Dispatch Schedule (${monthMeta.title})`}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {viewMode === "hours" &&
              `Scheduled Trip Tickets for ${formattedFullDate} (06:00 AM – 08:00 PM).`}
            {viewMode === "week" &&
              `Weekly scheduled Trip Tickets (${weekDays[0].dateNum} – ${weekDays[6].dateNum}).`}
            {viewMode === "month" &&
              "Click any day or ticket chip to inspect official Trip Ticket records."}
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1 shrink-0 self-start sm:self-auto shadow-2xs">
          {(
            [
              { id: "hours", label: "Hours (Day)" },
              { id: "week", label: "Week" },
              { id: "month", label: "Month" },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setViewMode(mode.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                viewMode === mode.id
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Toolbar matching 05-ttp-dispatch-schedule.html */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search TT #, destination, plate, driver..."
              className="h-10 pl-9 pr-8 text-xs sm:text-sm bg-card"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="w-36 shrink-0">
            <Select
              value={officeFilter}
              items={officeItems}
              onValueChange={(val) => val && setOfficeFilter(val)}
            >
              <SelectTrigger className="h-10 text-xs font-semibold bg-card">
                <SelectValue placeholder="All Offices" />
              </SelectTrigger>
              <SelectContent>
                {officeItems.map((o) => (
                  <SelectItem key={o.value} value={o.value} className="text-xs">
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="hidden xl:flex items-center gap-3 pl-2 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500" /> Approved / Dispatched
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-primary" /> For PGSO Review
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-amber-500" /> Hold / Urgent Review
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedDate(new Date().toISOString().split("T")[0])}
            className="h-9 px-3 text-xs font-semibold cursor-pointer bg-card"
          >
            Today
          </Button>

          <div className="inline-flex items-center rounded-lg border border-border bg-card p-1 shadow-2xs">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => shiftDate(-1)}
              className="h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer gap-1"
            >
              <CaretLeft className="size-4" />
              <span className="hidden sm:inline">Prev</span>
            </Button>

            <div className="mx-1">
              <CalendarMonthYearPicker
                date={(() => {
                  const [y, m, d] = selectedDate.split("-").map(Number);
                  return new Date(y, (m || 1) - 1, d || 1);
                })()}
                label={
                  viewMode === "month"
                    ? monthMeta.title
                    : viewMode === "week"
                      ? `${weekDays[0].dateNum} – ${weekDays[6].dateNum}, ${selectedDate.slice(0, 4)}`
                      : (() => {
                          const [y, m, d] = selectedDate.split("-").map(Number);
                          return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          });
                        })()
                }
                mode={viewMode === "month" ? "month" : viewMode === "week" ? "week" : "day"}
                onChange={(next) => {
                  const iso = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
                  setSelectedDate(iso);
                }}
                className="h-8 bg-background text-xs"
              />
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => shiftDate(1)}
              className="h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer gap-1"
            >
              <span className="hidden sm:inline">Next</span>
              <CaretRight className="size-4" />
            </Button>
          </div>

          <Badge variant="outline" className="h-9 px-3 text-xs font-semibold shrink-0 bg-card">
            {viewMode === "hours" ? dayEntries.length : filteredEntries.length} trip tickets
          </Badge>
        </div>
      </div>

      {/* VIEW A: HOURS (DAY) TIMELINE */}
      {viewMode === "hours" && (
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4 text-left w-72 font-bold text-foreground">
                    TRIP TICKET &amp; ASSIGNMENT
                  </th>
                  {HOUR_SLOTS.map((hr) => (
                    <th
                      key={hr}
                      className="py-3 px-2 text-center font-mono font-medium border-l border-border/50 text-[11px]"
                    >
                      {String(hr).padStart(2, "0")}:00{hr === 17 ? "+" : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {dayEntries.length > 0 ? (
                  dayEntries.map((entry) => {
                    const barColor =
                      entry.tone === "emerald"
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 hover:bg-emerald-500/25 dark:text-emerald-300"
                        : entry.tone === "amber"
                        ? "bg-amber-500/15 border-amber-500/40 text-amber-900 hover:bg-amber-500/25 dark:text-amber-300"
                        : "bg-primary/15 border-primary/40 text-primary hover:bg-primary/25";
                    const startOffset = Math.max(0, entry.startHour - 6);
                    const duration = Math.max(
                      1,
                      Math.min(12 - startOffset, entry.endHour - entry.startHour)
                    );
                    const leftPct = (startOffset / 12) * 100;
                    const widthPct = (duration / 12) * 100;
                    const startLabel = `${String(entry.startHour).padStart(2, "0")}:00`;
                    const endLabel = `${String(entry.endHour).padStart(2, "0")}:00`;

                    return (
                      <tr key={entry.id} className="hover:bg-muted/10 transition-colors">
                        <td className="py-3.5 px-4 align-middle">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-9 min-w-[3.75rem] px-2 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-[11px] whitespace-nowrap shrink-0">
                              {entry.officeShort}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={entry.href}
                                className="font-bold font-mono text-foreground hover:text-primary hover:underline text-xs sm:text-sm truncate block"
                              >
                                {entry.identifier}
                              </Link>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {entry.plateNo} &bull; {entry.driverName}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td colSpan={12} className="p-0 relative border-l border-border/50 h-14">
                          <div className="absolute inset-0 grid grid-cols-12 pointer-events-none">
                            {HOUR_SLOTS.map((hr, idx) => (
                              <div
                                key={hr}
                                className={`h-full ${idx > 0 ? "border-l border-border/40" : ""}`}
                              />
                            ))}
                          </div>
                          <Link
                            href={entry.href}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            title={`${entry.identifier} • ${entry.destination} (${startLabel} – ${endLabel})`}
                            className={`absolute top-2 bottom-2 z-10 rounded-lg border px-3 flex items-center justify-center text-center transition-all shadow-2xs font-semibold text-[11px] truncate ${barColor}`}
                          >
                            <span className="truncate">
                              {entry.destination} ({startLabel} &ndash; {endLabel})
                            </span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={13} className="py-12 px-4 text-center text-xs text-muted-foreground">
                      No Trip Tickets scheduled for {formattedFullDate}. Try selecting another date or switching to Week / Month view.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW B: WEEKLY MATRIX */}
      {viewMode === "week" && (
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] table-fixed border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  {weekDays.map((day) => {
                    const isSelected = day.iso === selectedDate;
                    return (
                      <th
                        key={day.iso}
                        className={`p-3 text-left border-l first:border-l-0 border-border/50 ${
                          isSelected ? "bg-primary/10" : ""
                        }`}
                      >
                        <span
                          className={`font-bold block ${
                            isSelected ? "text-primary" : "text-foreground"
                          }`}
                        >
                          {day.dayName}
                        </span>
                        <span
                          className={`text-[11px] font-mono ${
                            isSelected ? "text-primary font-semibold" : "text-muted-foreground"
                          }`}
                        >
                          {day.dateNum}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                <tr className="align-top">
                  {weekDays.map((day) => {
                    const isSelected = day.iso === selectedDate;
                    const items = filteredEntries.filter(
                      (e) => day.iso >= e.startDate && day.iso <= e.endDate
                    );
                    return (
                      <td
                        key={day.iso}
                        className={`p-2.5 border-l first:border-l-0 border-border/50 min-h-[240px] space-y-2 ${
                          isSelected ? "bg-primary/[0.03]" : ""
                        }`}
                      >
                        {items.map((item) => (
                          <Link
                            key={`${day.iso}-${item.id}`}
                            href={item.href}
                            className={`block p-2 rounded-lg border text-[11px] transition-colors ${
                              item.tone === "emerald"
                                ? "bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/20"
                                : item.tone === "amber"
                                ? "bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/20"
                                : "bg-primary/10 border-primary/20 hover:bg-primary/20"
                            }`}
                          >
                            <p className="font-mono font-bold text-foreground truncate">
                              {item.identifier}
                            </p>
                            <p className="text-[10px] font-semibold truncate">
                              {item.plateNo}
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              {item.destination}
                            </p>
                          </Link>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW C: MONTHLY OVERVIEW */}
      {viewMode === "month" && (
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-[11px] font-bold text-muted-foreground py-2.5">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-border/60">
                {Array.from({ length: monthMeta.startPad }).map((_, idx) => (
                  <div key={`pad-${idx}`} className="h-[132px] bg-muted/15 opacity-40 p-2.5" />
                ))}
                {monthMeta.cells.map((cell) => {
                  const hasOverflow = cell.tickets.length > 2;
                  const isSel = cell.iso === selectedDate;
                  return (
                    <div
                      key={cell.iso}
                      onClick={() => {
                        setSelectedDate(cell.iso);
                        setViewMode("hours");
                      }}
                      className={`h-[132px] p-2.5 flex flex-col text-left transition-colors cursor-pointer bg-card hover:bg-muted/20 ${
                        isSel ? "ring-2 ring-primary ring-inset" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between w-full shrink-0">
                        <span
                          className={`text-xs font-bold font-mono ${
                            isSel ? "text-primary font-extrabold" : "text-foreground"
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        {hasOverflow && (
                          <span className="text-[10px] font-mono font-bold px-1.5 rounded bg-primary/10 text-primary border border-primary/20">
                            {cell.tickets.length}
                          </span>
                        )}
                      </div>

                      {cell.tickets.length > 0 && (
                        <MonthDayScrollViewport hasOverflow={hasOverflow}>
                          {cell.tickets.map((t) => (
                            <Link
                              key={`${cell.iso}-${t.id}`}
                              href={t.href}
                              onClick={(e) => e.stopPropagation()}
                              title={`${t.identifier} • ${t.officeShort} — ${t.destination}`}
                              className={`w-full h-[24px] px-2 rounded-md border text-left font-mono font-bold text-[10px] leading-none flex items-center truncate transition-colors shrink-0 ${
                                t.tone === "emerald"
                                  ? "bg-emerald-500/10 text-emerald-800 border-emerald-500/20 hover:bg-emerald-500/20"
                                  : t.tone === "amber"
                                  ? "bg-amber-500/10 text-amber-800 border-amber-500/20 hover:bg-amber-500/20"
                                  : "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                              }`}
                            >
                              <span className="truncate">
                                {t.identifier} &bull;{" "}
                                {t.plateNo !== "Pool Req"
                                  ? t.plateNo
                                  : t.destination.split(",")[0]}
                              </span>
                            </Link>
                          ))}
                        </MonthDayScrollViewport>
                      )}
                    </div>
                  );
                })}
                {Array.from({
                  length: (7 - ((monthMeta.startPad + monthMeta.cells.length) % 7)) % 7,
                }).map((_, idx) => (
                  <div key={`trail-${idx}`} className="h-[132px] bg-muted/15 opacity-40 p-2.5" />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
