"use client";

import { useMemo, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  Car,
  MagnifyingGlass,
  User,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { MonthDayScrollViewport } from "@/components/shared/month-day-scroll-viewport";
import type {
  RoFleetBookingRecord,
  RoFleetDriverRecord,
  RoFleetVehicleRecord,
} from "@/types/ro.types";

type CalendarMode = "hours" | "week" | "month";
type ResourceFilter = "all" | "vehicles" | "drivers";

interface RoFleetScheduleTabProps {
  vehicles: RoFleetVehicleRecord[];
  drivers: RoFleetDriverRecord[];
  bookings: RoFleetBookingRecord[];
  focusedFilter: { type: "vehicle" | "driver"; id: number; label: string } | null;
  onClearFocus: () => void;
  onSelectBooking: (booking: RoFleetBookingRecord) => void;
}

const HOUR_SLOTS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDaysISO(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return toIsoDate(dt);
}

function toneBarClasses(tone: RoFleetBookingRecord["statusTone"]): string {
  if (tone === "emerald") {
    return "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 hover:bg-emerald-500/25 dark:text-emerald-300";
  }
  if (tone === "amber") {
    return "bg-amber-500/15 border-amber-500/40 text-amber-900 hover:bg-amber-500/25 dark:text-amber-300";
  }
  if (tone === "muted") {
    return "bg-muted border-border text-muted-foreground hover:bg-muted/80";
  }
  return "bg-primary/15 border-primary/40 text-primary hover:bg-primary/25";
}

function toneChipClasses(tone: RoFleetBookingRecord["statusTone"]): string {
  if (tone === "emerald") {
    return "bg-emerald-500/10 text-emerald-800 border-emerald-500/25 hover:bg-emerald-500/20 dark:text-emerald-300";
  }
  if (tone === "amber") {
    return "bg-amber-500/10 text-amber-800 border-amber-500/25 hover:bg-amber-500/20 dark:text-amber-300";
  }
  if (tone === "muted") {
    return "bg-muted/60 text-muted-foreground border-border hover:bg-muted";
  }
  return "bg-primary/10 text-primary border-primary/25 hover:bg-primary/20";
}

export function RoFleetScheduleTab({
  vehicles,
  drivers,
  bookings,
  focusedFilter,
  onClearFocus,
  onSelectBooking,
}: RoFleetScheduleTabProps) {
  const [viewMode, setViewMode] = useState<CalendarMode>("hours");
  const [resourceFilter, setResourceFilter] = useState<ResourceFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = toIsoDate(new Date());
    if (bookings.some((b) => today >= b.startDateIso && today <= b.endDateIso)) {
      return today;
    }
    return bookings[0]?.startDateIso || today;
  });

  const todayIso = toIsoDate(new Date());

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (focusedFilter?.type === "vehicle" && b.vehicleId !== focusedFilter.id) {
        return false;
      }
      if (focusedFilter?.type === "driver" && b.driverId !== focusedFilter.id) {
        return false;
      }
      if (q) {
        const hay = `${b.identifier} ${b.destination} ${b.vehicleLabel} ${b.driverLabel} ${b.purpose}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, focusedFilter, searchQuery]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows: {
      key: string;
      kind: "vehicle" | "driver";
      id: number;
      title: string;
      subtitle: string;
    }[] = [];

    if (resourceFilter === "all" || resourceFilter === "vehicles") {
      vehicles.forEach((v) => {
        if (focusedFilter && (focusedFilter.type !== "vehicle" || focusedFilter.id !== v.id)) {
          return;
        }
        if (q) {
          const vehMatch = `${v.plateNo} ${v.brand} ${v.model} ${v.vehicleType}`
            .toLowerCase()
            .includes(q);
          const bookingMatch = filteredBookings.some((b) => b.vehicleId === v.id);
          if (!vehMatch && !bookingMatch) return;
        }
        rows.push({
          key: `veh-${v.id}`,
          kind: "vehicle",
          id: v.id,
          title: v.plateNo,
          subtitle: `${v.brand} ${v.model}`,
        });
      });
    }

    if (resourceFilter === "all" || resourceFilter === "drivers") {
      drivers.forEach((d) => {
        if (focusedFilter && (focusedFilter.type !== "driver" || focusedFilter.id !== d.id)) {
          return;
        }
        if (q) {
          const drvMatch = `${d.fullName} ${d.employeeId} ${d.licenseNo}`
            .toLowerCase()
            .includes(q);
          const bookingMatch = filteredBookings.some((b) => b.driverId === d.id);
          if (!drvMatch && !bookingMatch) return;
        }
        rows.push({
          key: `drv-${d.id}`,
          kind: "driver",
          id: d.id,
          title: d.fullName,
          subtitle: d.assignedVehiclePlate
            ? `${d.employeeId} • Unit ${d.assignedVehiclePlate}`
            : d.employeeId,
        });
      });
    }

    return rows;
  }, [vehicles, drivers, resourceFilter, focusedFilter, searchQuery, filteredBookings]);

  const weekDays = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    const mon = new Date(y, m - 1, d + diffToMon);
    return Array.from({ length: 7 }, (_, idx) => {
      const cur = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + idx);
      const iso = toIsoDate(cur);
      return {
        iso,
        dayName: cur.toLocaleDateString("en-US", { weekday: "short" }),
        dateNum: cur.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        isToday: iso === todayIso,
      };
    });
  }, [selectedDate, todayIso]);

  const monthMeta = useMemo(() => {
    const [y, m] = selectedDate.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const daysInMonth = new Date(y, m, 0).getDate();
    const startPad = first.getDay();
    const title = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const cells = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const iso = `${y}-${String(m).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      const dayTickets = filteredBookings.filter((b) => {
        if (resourceFilter === "vehicles" && !b.vehicleId) return false;
        if (resourceFilter === "drivers" && !b.driverId) return false;
        return iso >= b.startDateIso && iso <= b.endDateIso;
      });
      return { dayNum, iso, tickets: dayTickets };
    });
    return { y, m, title, startPad, cells };
  }, [selectedDate, filteredBookings, resourceFilter]);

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

  const getBookingsForRowAndDate = (
    row: { kind: "vehicle" | "driver"; id: number },
    dateIso: string
  ) =>
    filteredBookings.filter((b) => {
      const matchesResource =
        row.kind === "vehicle" ? b.vehicleId === row.id : b.driverId === row.id;
      if (!matchesResource) return false;
      return dateIso >= b.startDateIso && dateIso <= b.endDateIso;
    });

  const dayActiveCount = useMemo(
    () =>
      filteredBookings.filter(
        (b) => selectedDate >= b.startDateIso && selectedDate <= b.endDateIso
      ).length,
    [filteredBookings, selectedDate]
  );

  return (
    <div className="space-y-4">
      {/* Schedule Subheader Card & Mode Switcher matching live TTP / Admin Calendar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-xl bg-muted/20 border border-border">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
            {viewMode === "hours" && "Daily Hourly Fleet Timeline"}
            {viewMode === "week" && "Weekly Fleet Dispatch Matrix"}
            {viewMode === "month" && `Monthly Fleet Schedule (${monthMeta.title})`}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {viewMode === "hours" &&
              `Scheduled units and drivers for ${formattedFullDate} (06:00 AM – 06:00 PM+).`}
            {viewMode === "week" &&
              `Weekly fleet dispatch blocks (${weekDays[0]?.dateNum} – ${weekDays[6]?.dateNum}).`}
            {viewMode === "month" &&
              "Click any day to open hourly slots or click a booking chip to view trip details."}
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-card p-1 shrink-0 self-start sm:self-auto shadow-2xs">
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

      {/* Toolbar matching live TTP / Admin Calendar */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plate, driver, ticket..."
              className="h-9 pl-9 pr-8 text-xs sm:text-sm bg-card"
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

          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1 shadow-2xs">
            {(
              [
                { key: "all", label: "All" },
                { key: "vehicles", label: "Vehicles" },
                { key: "drivers", label: "Drivers" },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setResourceFilter(item.key)}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  resourceFilter === item.key
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {focusedFilter && (
            <button
              type="button"
              onClick={onClearFocus}
              className="h-9 px-3 rounded-lg border border-primary/30 bg-primary/10 text-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Filter: {focusedFilter.label}</span>
              <X className="size-3.5" />
            </button>
          )}

          <div className="hidden 2xl:flex items-center gap-3 pl-2 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500" /> Approved / Dispatched
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-primary" /> Scheduled / Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-amber-500" /> Urgent / Hold
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedDate(todayIso)}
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

            <div className="w-36 sm:w-40 mx-1">
              <DatePicker
                value={selectedDate}
                onChange={(val) => val && setSelectedDate(val)}
                clearable={false}
                className="h-8 text-xs font-semibold bg-background"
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
            {viewMode === "hours" ? dayActiveCount : filteredBookings.length} scheduled
          </Badge>
        </div>
      </div>

      {/* Empty Guard for Resource Views */}
      {viewMode !== "month" && visibleRows.length === 0 ? (
        <div className="rounded-xl border border-border bg-muted/20 p-10 text-center space-y-1">
          <p className="text-sm font-semibold text-foreground">
            No vehicles or drivers match this filter
          </p>
          <p className="text-xs text-muted-foreground">
            Clear your search or switch between All, Vehicles, and Drivers above.
          </p>
        </div>
      ) : viewMode === "hours" ? (
        /* VIEW A: HOURS (DAY) TIMELINE — spanning continuous timeline bars */
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1060px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="sticky left-0 z-20 bg-muted/95 backdrop-blur-xs py-3.5 px-4 text-left w-72 min-w-[260px] font-bold text-foreground border-r border-border shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                    RESOURCE &amp; ASSIGNMENT
                  </th>
                  {HOUR_SLOTS.map((hr) => (
                    <th
                      key={hr}
                      className="py-3.5 px-2 text-center font-mono font-medium border-l border-border/50 text-[11px]"
                    >
                      {String(hr).padStart(2, "0")}:00{hr === 17 ? "+" : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleRows.map((row) => {
                  const dayBookings = getBookingsForRowAndDate(row, selectedDate);
                  return (
                    <tr key={row.key} className="hover:bg-muted/10 transition-colors">
                      <td className="sticky left-0 z-10 bg-card py-3.5 px-4 align-middle border-r border-border shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="size-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                            {row.kind === "vehicle" ? (
                              <Car className="size-4" />
                            ) : (
                              <User className="size-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p
                              className={`font-bold text-foreground text-xs sm:text-sm truncate ${
                                row.kind === "vehicle" ? "font-mono text-primary" : ""
                              }`}
                            >
                              {row.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {row.subtitle}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td colSpan={HOUR_SLOTS.length} className="p-0 relative border-l border-border/50 h-16">
                        <div className="absolute inset-0 grid grid-cols-12 pointer-events-none">
                          {HOUR_SLOTS.map((hr, idx) => (
                            <div
                              key={hr}
                              className={`h-full ${idx > 0 ? "border-l border-border/40" : ""}`}
                            />
                          ))}
                        </div>
                        {dayBookings.map((b) => {
                          const clampedStart = Math.max(6, Math.min(17, b.startHour));
                          const clampedEnd = Math.max(clampedStart + 1, Math.min(18, b.endHour));
                          const startOffset = clampedStart - 6;
                          const duration = Math.max(1, Math.min(12 - startOffset, clampedEnd - clampedStart));
                          const leftPct = (startOffset / 12) * 100;
                          const widthPct = (duration / 12) * 100;

                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => onSelectBooking(b)}
                              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              title={`${b.identifier} • ${b.destination} (${b.timeRangeLabel})`}
                              className={`absolute top-2.5 bottom-2.5 z-10 rounded-lg border px-3 flex items-center justify-center text-center transition-all shadow-2xs font-semibold text-[11px] truncate cursor-pointer ${toneBarClasses(b.statusTone)}`}
                            >
                              <span className="truncate">
                                <span className="font-mono font-bold">{b.identifier}</span>
                                {" • "}
                                {b.destination} ({b.timeRangeLabel})
                              </span>
                            </button>
                          );
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === "week" ? (
        /* VIEW B: WEEKLY RESOURCE MATRIX — Mon–Sun with generous row heights */
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] table-fixed border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="sticky left-0 z-20 bg-muted/95 backdrop-blur-xs py-3.5 px-4 text-left font-bold text-foreground border-r border-border shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)] w-64 min-w-[220px]">
                    RESOURCE &amp; ASSIGNMENT
                  </th>
                  {weekDays.map((day) => (
                    <th
                      key={day.iso}
                      className={`py-3.5 px-3 text-left border-l border-border/50 ${
                        day.isToday ? "bg-primary/5 text-primary" : ""
                      }`}
                    >
                      <span className="font-bold text-foreground block">{day.dayName}</span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {day.dateNum}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleRows.map((row) => (
                  <tr key={row.key} className="hover:bg-muted/10 transition-colors">
                    <td className="sticky left-0 z-10 bg-card py-4 px-4 align-middle border-r border-border shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                          {row.kind === "vehicle" ? (
                            <Car className="size-4" />
                          ) : (
                            <User className="size-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`font-bold text-foreground text-xs sm:text-sm truncate ${
                              row.kind === "vehicle" ? "font-mono text-primary" : ""
                            }`}
                          >
                            {row.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {row.subtitle}
                          </p>
                        </div>
                      </div>
                    </td>
                    {weekDays.map((day) => {
                      const dayItems = getBookingsForRowAndDate(row, day.iso);
                      return (
                        <td
                          key={day.iso}
                          className={`p-2.5 border-l border-border/50 align-top h-24 space-y-1.5 ${
                            day.isToday ? "bg-primary/5" : ""
                          }`}
                        >
                          {dayItems.length > 0 ? (
                            dayItems.map((b) => (
                              <button
                                key={`${day.iso}-${b.id}`}
                                type="button"
                                onClick={() => onSelectBooking(b)}
                                className={`w-full text-left p-2 rounded-lg border text-[11px] transition-colors cursor-pointer block space-y-0.5 ${toneChipClasses(b.statusTone)}`}
                              >
                                <p className="font-mono font-bold truncate">{b.identifier}</p>
                                <p className="text-[10px] font-medium text-foreground truncate">
                                  {b.destination}
                                </p>
                                <p className="text-[10px] font-mono text-muted-foreground truncate">
                                  {b.timeRangeLabel}
                                </p>
                              </button>
                            ))
                          ) : (
                            <div className="h-full min-h-[56px] flex items-center justify-center text-[10px] text-muted-foreground/45 select-none">
                              &mdash;
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* VIEW C: MONTHLY OVERVIEW — matching DispatchTicketCalendar & MonthDayScrollViewport */
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-b border-border bg-muted/20">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => shiftDate(-1)}
                className="h-8 px-3 text-xs font-semibold cursor-pointer bg-card"
              >
                Previous Month
              </Button>
              <div className="px-3 py-1 bg-card border border-border rounded-lg shadow-2xs">
                <span className="font-bold text-foreground text-xs sm:text-sm">
                  {monthMeta.title}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => shiftDate(1)}
                className="h-8 px-3 text-xs font-semibold cursor-pointer bg-card"
              >
                Next Month
              </Button>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(todayIso)}
              className="h-8 px-3 text-xs font-semibold text-primary hover:bg-primary/10 rounded-lg cursor-pointer transition-colors"
            >
              Jump to Current Month
            </button>
          </div>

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
                            <button
                              key={`${cell.iso}-${t.id}`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectBooking(t);
                              }}
                              title={`${t.identifier} • ${t.vehicleLabel} — ${t.destination}`}
                              className={`w-full h-[24px] px-2 rounded-md border text-left font-mono font-bold text-[10px] leading-none flex items-center truncate transition-colors shrink-0 cursor-pointer ${toneChipClasses(t.statusTone)}`}
                            >
                              <span className="truncate">
                                {t.identifier} &bull; {t.destination.split(",")[0]}
                              </span>
                            </button>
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
