"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  MagnifyingGlass,
  CaretLeft,
  CaretRight,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CalendarMonthYearPicker } from "@/components/shared/calendar-month-year-picker";
import { MonthDayScrollViewport } from "@/components/shared/month-day-scroll-viewport";
import { getOfficeShortcut } from "@/lib/format-office";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import type { TripTicketsPageData } from "@/types/trip-ticket.types";

interface VehicleScheduleCalendarProps {
  vehicles: VehicleWithDetails[];
  tripData: TripTicketsPageData;
}

type ScheduleViewMode = "hours" | "week" | "month";

interface VehicleBookingEntry {
  id: string;
  identifier: string;
  plateNo: string;
  plateKey: string;
  officeShort: string;
  destination: string;
  driverName: string;
  startDate: string;
  endDate: string;
  startHour: number;
  endHour: number;
  tone: "emerald" | "primary" | "amber";
  href: string;
}

const HOUR_SLOTS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const PAGE_SIZE = 25;

function toISODate(val: string | null | undefined): string {
  if (!val) return "";
  const match = val.match(/\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const d = new Date(val);
  if (isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
}

function parseHour(val: string | null | undefined, fallback: number): number {
  if (!val) return fallback;
  const timeMatch = val.match(/(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const h = parseInt(timeMatch[1], 10);
    if (!isNaN(h)) return Math.max(6, Math.min(20, h));
  }
  const d = new Date(val);
  if (!isNaN(d.getTime())) {
    return Math.max(6, Math.min(20, d.getHours()));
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

function isPgsoOffice(office: string | null | undefined): boolean {
  const val = (office || "").toLowerCase();
  return val.includes("pgso") || val.includes("general services") || val.includes("pool");
}

function getVehicleHoldReason(v: VehicleWithDetails): string | null {
  if (
    v.operationalStatus === "compliance_hold" ||
    (v.latestRegistration?.status === "expired" &&
      v.status !== "exempt_active" &&
      v.ownershipType !== "donated")
  ) {
    return "Compliance Hold (Expired LTO/GSIS)";
  }
  if (v.operationalStatus === "under_repair" || v.status === "under_repair") {
    return "Under Repair / Motorpool Maintenance";
  }
  if (
    v.operationalStatus === "inactive" ||
    v.status === "inactive" ||
    v.status === "condemned" ||
    v.status === "unserviceable"
  ) {
    return "Inactive / Decommissioned";
  }
  return null;
}

export function VehicleScheduleCalendar({
  vehicles,
  tripData,
}: VehicleScheduleCalendarProps) {
  const allBookings: VehicleBookingEntry[] = useMemo(() => {
    const active = tripData.activeDispatches
      .filter((d) => Boolean(d.plateNo) && d.plateNo !== "Official Vehicle")
      .map((d): VehicleBookingEntry => {
        const startDate = toISODate(d.departureDateTime) || toISODate(d.createdAt);
        const endDate = toISODate(d.returnDateTime) || startDate;
        const startHour = parseHour(d.departureDateTime, 8);
        const endHour = Math.min(
          21,
          Math.max(startHour + 2, parseHour(d.returnDateTime, 17))
        );
        return {
          id: `act-${d.id}`,
          identifier: d.tripTicketNumber,
          plateNo: d.plateNo,
          plateKey: d.plateNo.trim().toUpperCase(),
          officeShort: getOfficeShortcut(d.requestingOffice),
          destination: d.destination,
          driverName: d.driverName,
          startDate,
          endDate: endDate >= startDate ? endDate : startDate,
          startHour,
          endHour,
          tone: "emerald",
          href: `/trip-tickets/${encodeURIComponent(d.tripTicketNumber)}`,
        };
      });

    const pending = [...tripData.walkInRequests, ...tripData.pendingRequests]
      .filter((r) => Boolean(r.assignedPlateNo || r.borrowedPlateNo))
      .map((r): VehicleBookingEntry => {
        const plateNo = (r.assignedPlateNo || r.borrowedPlateNo || "").trim();
        const startDate = toISODate(r.departureDate);
        const endDate = toISODate(r.returnDate) || startDate;
        const startHour = parseHour(r.departureTime, 8);
        const endHour = Math.min(
          21,
          Math.max(startHour + 2, parseHour(r.returnTime, 17))
        );
        return {
          id: `req-${r.id}`,
          identifier: r.requestNumber,
          plateNo,
          plateKey: plateNo.toUpperCase(),
          officeShort: getOfficeShortcut(r.requestingOffice),
          destination: r.destination,
          driverName: r.assignedDriverName || r.borrowedDriverName || "Driver TBD",
          startDate,
          endDate: endDate >= startDate ? endDate : startDate,
          startHour,
          endHour,
          tone:
            r.status === "deficiency_flagged" || r.isEmergency
              ? "amber"
              : "primary",
          href: `/trip-tickets/dispatch/${encodeURIComponent(r.requestNumber)}`,
        };
      });

    return [...active, ...pending].filter((b) => b.startDate !== "");
  }, [tripData]);

  const initialDate = useMemo(() => {
    const todayIso = toISODate(new Date().toISOString());
    if (allBookings.some((b) => todayIso >= b.startDate && todayIso <= b.endDate)) {
      return todayIso;
    }
    if (allBookings.length > 0) {
      const sorted = [...allBookings].sort((a, b) =>
        a.startDate.localeCompare(b.startDate)
      );
      return sorted[0].startDate;
    }
    return todayIso;
  }, [allBookings]);

  const [viewMode, setViewMode] = useState<ScheduleViewMode>("hours");
  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyBooked, setOnlyBooked] = useState(false);
  const [page, setPage] = useState(1);

  const sortedAndFilteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = vehicles.filter((v) => {
      const plateKey = v.plateNo.trim().toUpperCase();
      const unitBookings = allBookings.filter((b) => b.plateKey === plateKey);

      if (onlyBooked && unitBookings.length === 0) {
        return false;
      }

      if (q) {
        const bookingText = unitBookings
          .map((b) => `${b.identifier} ${b.destination} ${b.driverName}`)
          .join(" ");
        const hay = `${v.plateNo} ${v.brand} ${v.model} ${v.assignedOffice} ${getOfficeShortcut(v.assignedOffice)} ${bookingText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      const aKey = a.plateNo.trim().toUpperCase();
      const bKey = b.plateNo.trim().toUpperCase();

      const aToday = allBookings.some(
        (bk) =>
          bk.plateKey === aKey &&
          selectedDate >= bk.startDate &&
          selectedDate <= bk.endDate
      )
        ? 1
        : 0;
      const bToday = allBookings.some(
        (bk) =>
          bk.plateKey === bKey &&
          selectedDate >= bk.startDate &&
          selectedDate <= bk.endDate
      )
        ? 1
        : 0;
      if (aToday !== bToday) return bToday - aToday;

      const aAny = allBookings.some((bk) => bk.plateKey === aKey) ? 1 : 0;
      const bAny = allBookings.some((bk) => bk.plateKey === bKey) ? 1 : 0;
      if (aAny !== bAny) return bAny - aAny;

      const aPgso = isPgsoOffice(a.assignedOffice) ? 1 : 0;
      const bPgso = isPgsoOffice(b.assignedOffice) ? 1 : 0;
      if (aPgso !== bPgso) return bPgso - aPgso;

      return a.plateNo.localeCompare(b.plateNo);
    });
  }, [vehicles, allBookings, searchQuery, onlyBooked, selectedDate]);

  const totalPages = Math.max(
    1,
    Math.ceil(sortedAndFilteredVehicles.length / PAGE_SIZE)
  );
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageVehicles = sortedAndFilteredVehicles.slice(
    startIdx,
    startIdx + PAGE_SIZE
  );

  const platesInScope = useMemo(
    () => new Set(sortedAndFilteredVehicles.map((v) => v.plateNo.trim().toUpperCase())),
    [sortedAndFilteredVehicles]
  );

  const monthBookingsFiltered = useMemo(
    () => allBookings.filter((b) => platesInScope.has(b.plateKey)),
    [allBookings, platesInScope]
  );

  const weekDays = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay();
    const monOffset = dow === 0 ? -6 : 1 - dow;
    const monISO = addDaysISO(selectedDate, monOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(monISO, i);
      const [yy, mm, dd] = iso.split("-").map(Number);
      const dayDt = new Date(yy, mm - 1, dd);
      return {
        iso,
        dayName: dayDt
          .toLocaleDateString("en-US", { weekday: "short" })
          .toUpperCase(),
        dateNum: dayDt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
      };
    });
  }, [selectedDate]);

  const monthMeta = useMemo(() => {
    const [y, m] = selectedDate.split("-").map(Number);
    const first = new Date(y, m - 1, 1);
    const totalDays = new Date(y, m, 0).getDate();
    const startPad = first.getDay();
    const label = first.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });

    const cells: Array<{
      iso: string;
      dayNum: number;
      bookings: VehicleBookingEntry[];
    }> = [];

    for (let day = 1; day <= totalDays; day++) {
      const iso = `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const bookings = monthBookingsFiltered.filter(
        (b) => iso >= b.startDate && iso <= b.endDate
      );
      cells.push({ iso, dayNum: day, bookings });
    }

    return { label, startPad, cells };
  }, [selectedDate, monthBookingsFiltered]);

  const formattedFullDate = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, [selectedDate]);

  function handleShiftDate(step: number) {
    if (viewMode === "hours") {
      setSelectedDate((prev) => addDaysISO(prev, step));
    } else if (viewMode === "week") {
      setSelectedDate((prev) => addDaysISO(prev, step * 7));
    } else {
      const [y, m] = selectedDate.split("-").map(Number);
      const next = new Date(y, m - 1 + step, 1);
      setSelectedDate(
        `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`
      );
    }
    setPage(1);
  }

  return (
    <div className="space-y-4">
      {/* Header Card matching 07-ttp-fleet-vehicles.html */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
            {viewMode === "hours"
              ? "Daily Vehicle Dispatch Schedule"
              : viewMode === "week"
              ? "Weekly Vehicle Availability Matrix"
              : `Monthly Vehicle Schedule (${monthMeta.label})`}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {viewMode === "hours"
              ? `Vehicle bookings & readiness for ${formattedFullDate} (06:00 AM – 08:00 PM).`
              : "Inspect booked vs. available Capitol fleet vehicles across dates."}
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
              onClick={() => {
                setViewMode(mode.id);
                setPage(1);
              }}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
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

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Filter plate, vehicle model, office, TT #..."
              className="h-9 pl-9 pr-8 text-xs bg-card"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOnlyBooked((v) => !v);
              setPage(1);
            }}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
              onlyBooked
                ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                : "bg-card text-foreground border-border hover:bg-muted/60"
            }`}
          >
            {onlyBooked ? "Showing Scheduled Only" : "Scheduled Units Only"}
          </button>

          <div className="hidden xl:flex items-center gap-3 pl-2 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-emerald-500" /> Approved / Dispatched
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-primary" /> For PGSO Review
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-amber-500" /> Hold / Urgent Review
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
          {viewMode !== "month" ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedDate(initialDate);
                  setPage(1);
                }}
                className="h-9 px-3 text-xs font-semibold"
              >
                Today
              </Button>

              <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5 shadow-2xs">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleShiftDate(-1)}
                  className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <CaretLeft className="size-3.5 mr-1" />
                  Prev
                </Button>
                <div className="mx-0.5">
                  <CalendarMonthYearPicker
                    date={(() => {
                      const [y, m, d] = selectedDate.split("-").map(Number);
                      return new Date(y, (m || 1) - 1, d || 1);
                    })()}
                    label={
                      viewMode === "week"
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
                    mode={viewMode === "week" ? "week" : "day"}
                    onChange={(next) => {
                      const iso = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
                      setSelectedDate(iso);
                      setPage(1);
                    }}
                    className="h-8 border-0 shadow-none bg-transparent text-xs"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleShiftDate(1)}
                  className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  Next
                  <CaretRight className="size-3.5 ml-1" />
                </Button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleShiftDate(-1)}
                className="h-9 px-3 text-xs font-semibold"
              >
                Previous Month
              </Button>
              <CalendarMonthYearPicker
                date={(() => {
                  const [y, m] = selectedDate.split("-").map(Number);
                  return new Date(y, (m || 1) - 1, 1);
                })()}
                label={monthMeta.label}
                mode="month"
                onChange={(next) => {
                  const iso = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
                  setSelectedDate(iso);
                  setPage(1);
                }}
                className="h-9"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleShiftDate(1)}
                className="h-9 px-3 text-xs font-semibold"
              >
                Next Month
              </Button>
            </div>
          )}

          <span className="h-9 px-3 rounded-lg border border-border bg-card text-xs font-semibold inline-flex items-center shrink-0">
            {sortedAndFilteredVehicles.length}{" "}
            {sortedAndFilteredVehicles.length === 1 ? "vehicle" : "vehicles"}
          </span>
        </div>
      </div>

      {/* VIEW A: HOURS (DAY) TIMELINE — Fleet Vehicle Rows (06:00 - 20:00) */}
      {viewMode === "hours" && (
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto minimal-scrollbar">
            <table className="w-full min-w-[1120px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4 text-left w-72 font-bold text-foreground">
                    VEHICLE &amp; OFFICE
                  </th>
                  {HOUR_SLOTS.map((h) => (
                    <th
                      key={h}
                      className="py-3 px-1 text-center font-mono font-medium border-l border-border/50 text-[11px]"
                    >
                      {String(h).padStart(2, "0")}:00
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageVehicles.length > 0 ? (
                  pageVehicles.map((v) => {
                    const plateKey = v.plateNo.trim().toUpperCase();
                    const holdReason = getVehicleHoldReason(v);
                    const bookings = allBookings.filter(
                      (b) =>
                        b.plateKey === plateKey &&
                        selectedDate >= b.startDate &&
                        selectedDate <= b.endDate
                    );

                    return (
                      <tr key={v.id} className="hover:bg-muted/10">
                        <td className="py-3 px-4 align-middle">
                          <Link
                            href={`/vehicles/${encodeURIComponent(v.chassisNo)}`}
                            className="flex items-center gap-3 min-w-0 group"
                          >
                            <div className="h-9 min-w-[3.75rem] px-2 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-[11px] whitespace-nowrap shrink-0">
                              {getOfficeShortcut(v.assignedOffice)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold font-mono text-primary group-hover:underline text-xs sm:text-sm truncate">
                                {v.plateNo}
                              </p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {v.brand} {v.model}
                              </p>
                            </div>
                          </Link>
                        </td>

                        <td
                          colSpan={HOUR_SLOTS.length}
                          className="p-0 relative border-l border-border/50 h-14"
                        >
                          <div
                            className="absolute inset-0 grid pointer-events-none"
                            style={{
                              gridTemplateColumns: `repeat(${HOUR_SLOTS.length}, minmax(0, 1fr))`,
                            }}
                          >
                            {HOUR_SLOTS.map((h, i) => (
                              <div
                                key={h}
                                className={`h-full ${i > 0 ? "border-l border-border/40" : ""}`}
                              />
                            ))}
                          </div>

                          {holdReason ? (
                            <div className="absolute inset-x-2 top-2 bottom-2 z-10 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-500/10 dark:border-rose-500/30 text-rose-700 dark:text-rose-400 flex items-center justify-center px-3 text-xs font-semibold">
                              {holdReason}
                            </div>
                          ) : bookings.length > 0 ? (
                            bookings.map((b) => {
                              const leftPct =
                                (Math.max(0, b.startHour - 6) / HOUR_SLOTS.length) *
                                100;
                              const spanHours = Math.max(
                                1,
                                Math.min(HOUR_SLOTS.length, b.endHour - b.startHour)
                              );
                              const widthPct = (spanHours / HOUR_SLOTS.length) * 100;
                              const barCls =
                                b.tone === "emerald"
                                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25"
                                  : b.tone === "amber"
                                  ? "bg-amber-500/15 border-amber-500/40 text-amber-900 dark:text-amber-300 hover:bg-amber-500/25"
                                  : "bg-primary/15 border-primary/40 text-primary hover:bg-primary/25";

                              return (
                                <Link
                                  key={b.id}
                                  href={b.href}
                                  style={{
                                    left: `${leftPct}%`,
                                    width: `${widthPct}%`,
                                  }}
                                  className={`absolute top-2 bottom-2 z-10 rounded-lg border px-2.5 flex items-center justify-center font-semibold text-[11px] truncate transition-colors ${barCls}`}
                                  title={`${b.identifier} • ${b.destination} (${String(b.startHour).padStart(2, "0")}:00–${String(b.endHour).padStart(2, "0")}:00)`}
                                >
                                  <span className="truncate">
                                    {b.identifier} &bull; {b.destination}
                                  </span>
                                </Link>
                              );
                            })
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <span className="text-[11px] text-muted-foreground/60 italic">
                                Available / Unbooked
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={HOUR_SLOTS.length + 1}
                      className="py-12 px-4 text-center text-xs text-muted-foreground"
                    >
                      No matching fleet vehicles in current scope.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {sortedAndFilteredVehicles.length > PAGE_SIZE && (
            <div className="p-4 bg-card border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                <span className="font-bold text-foreground">
                  {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, sortedAndFilteredVehicles.length)}
                </span>{" "}
                of{" "}
                <span className="font-bold text-foreground">
                  {sortedAndFilteredVehicles.length}
                </span>{" "}
                units (active bookings listed first)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-3 text-xs font-semibold"
                >
                  &lt; Previous
                </Button>
                <span className="text-xs font-mono font-semibold text-muted-foreground">
                  Page {safePage} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-3 text-xs font-semibold"
                >
                  Next &gt;
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW B: WEEKLY VEHICLE MATRIX (Mon–Sun, Vehicle Plate # header in day cards) */}
      {viewMode === "week" && (
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto minimal-scrollbar">
            <table className="w-full min-w-[1040px] table-fixed border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-muted-foreground font-semibold">
                  <th className="sticky left-0 z-20 bg-muted/95 py-3 px-4 text-left font-bold text-foreground border-r border-border w-[22%] min-w-[200px]">
                    VEHICLE &amp; OFFICE
                  </th>
                  {weekDays.map((day) => (
                    <th
                      key={day.iso}
                      className={`py-3 px-2 text-center border-l border-border/50 font-bold text-[11px] ${
                        day.iso === selectedDate ? "text-primary bg-primary/5" : ""
                      }`}
                    >
                      {day.dayName} ({day.dateNum})
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageVehicles.length > 0 ? (
                  pageVehicles.map((v) => {
                    const plateKey = v.plateNo.trim().toUpperCase();
                    const holdReason = getVehicleHoldReason(v);
                    return (
                      <tr key={v.id} className="hover:bg-muted/10">
                        <td className="sticky left-0 z-10 bg-card py-3 px-4 border-r border-border align-middle">
                          <Link
                            href={`/vehicles/${encodeURIComponent(v.chassisNo)}`}
                            className="block min-w-0 group"
                          >
                            <p className="font-bold font-mono text-primary group-hover:underline truncate">
                              {v.plateNo}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {getOfficeShortcut(v.assignedOffice)} &bull; {v.brand}{" "}
                              {v.model}
                            </p>
                          </Link>
                        </td>

                        {weekDays.map((day) => {
                          if (holdReason) {
                            return (
                              <td
                                key={`${v.id}-${day.iso}`}
                                className="p-2 border-l border-border/50 align-middle"
                              >
                                <span className="block text-center py-1 px-2 rounded border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-[10px] font-semibold text-rose-700 dark:text-rose-400">
                                  {v.operationalStatus === "under_repair" ||
                                  v.status === "under_repair"
                                    ? "Under Repair"
                                    : v.operationalStatus === "inactive" ||
                                      v.status === "inactive"
                                    ? "Inactive"
                                    : "Compliance Hold"}
                                </span>
                              </td>
                            );
                          }

                          const dayList = allBookings.filter(
                            (b) =>
                              b.plateKey === plateKey &&
                              day.iso >= b.startDate &&
                              day.iso <= b.endDate
                          );

                          if (dayList.length === 0) {
                            return (
                              <td
                                key={`${v.id}-${day.iso}`}
                                className="p-2 border-l border-border/50"
                              />
                            );
                          }

                          return (
                            <td
                              key={`${v.id}-${day.iso}`}
                              className="p-2 border-l border-border/50 space-y-1.5 align-top"
                            >
                              {dayList.map((b) => (
                                <Link
                                  key={`${day.iso}-${b.id}`}
                                  href={b.href}
                                  className={`block w-full text-left p-2 rounded-lg border text-[10px] transition-colors ${
                                    b.tone === "emerald"
                                      ? "bg-emerald-500/10 border-emerald-500/30 hover:bg-emerald-500/20"
                                      : b.tone === "amber"
                                      ? "bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20"
                                      : "bg-primary/10 border-primary/30 hover:bg-primary/20"
                                  }`}
                                >
                                  <p className="font-mono font-bold text-foreground truncate">
                                    {b.plateNo}
                                  </p>
                                  <p className="text-[10px] font-semibold text-primary truncate">
                                    {b.identifier}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground truncate">
                                    {b.destination}
                                  </p>
                                </Link>
                              ))}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-12 px-4 text-center text-xs text-muted-foreground"
                    >
                      No matching fleet vehicles in current scope.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {sortedAndFilteredVehicles.length > PAGE_SIZE && (
            <div className="p-4 bg-card border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                <span className="font-bold text-foreground">
                  {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, sortedAndFilteredVehicles.length)}
                </span>{" "}
                of{" "}
                <span className="font-bold text-foreground">
                  {sortedAndFilteredVehicles.length}
                </span>{" "}
                units (active bookings listed first)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-3 text-xs font-semibold"
                >
                  &lt; Previous
                </Button>
                <span className="text-xs font-mono font-semibold text-muted-foreground">
                  Page {safePage} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-3 text-xs font-semibold"
                >
                  Next &gt;
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW C: MONTHLY VEHICLE SCHEDULE — Plate No. header inside day chips */}
      {viewMode === "month" && (
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto minimal-scrollbar">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-[11px] font-bold text-muted-foreground py-2.5">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-border/60">
                {Array.from({ length: monthMeta.startPad }).map((_, idx) => (
                  <div
                    key={`pad-${idx}`}
                    className="h-[132px] bg-muted/15 opacity-40 p-2.5"
                  />
                ))}
                {monthMeta.cells.map((cell) => {
                  const hasOverflow = cell.bookings.length > 2;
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
                            isSel
                              ? "text-primary font-extrabold"
                              : "text-foreground"
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        {hasOverflow && (
                          <span className="text-[10px] font-mono font-bold px-1.5 rounded bg-primary/10 text-primary border border-primary/20">
                            {cell.bookings.length}
                          </span>
                        )}
                      </div>

                      {cell.bookings.length > 0 && (
                        <MonthDayScrollViewport hasOverflow={hasOverflow}>
                          {cell.bookings.map((b) => (
                            <Link
                              key={`${cell.iso}-${b.id}`}
                              href={b.href}
                              onClick={(e) => e.stopPropagation()}
                              title={`${b.plateNo} • ${b.identifier} — ${b.destination}`}
                              className={`w-full h-[24px] px-2 rounded-md border text-left font-mono font-bold text-[10px] leading-none flex items-center truncate transition-colors shrink-0 ${
                                b.tone === "emerald"
                                  ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/20 hover:bg-emerald-500/20"
                                  : b.tone === "amber"
                                  ? "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20 hover:bg-amber-500/20"
                                  : "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                              }`}
                            >
                              <span className="truncate">
                                {b.plateNo} &bull; {b.identifier}
                              </span>
                            </Link>
                          ))}
                        </MonthDayScrollViewport>
                      )}
                    </div>
                  );
                })}
                {Array.from({
                  length:
                    (7 - ((monthMeta.startPad + monthMeta.cells.length) % 7)) %
                    7,
                }).map((_, idx) => (
                  <div
                    key={`trail-${idx}`}
                    className="h-[132px] bg-muted/15 opacity-40 p-2.5"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
