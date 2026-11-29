import type { VehicleWithDetails } from "@/types/vehicle.types";
import type { CalendarExpirationEvent } from "@/types/calendar.types";

export function parseLocalDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;
  const isoMatch = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }
  const parsed = new Date(dateStr);
  if (!isNaN(parsed.getTime())) {
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }
  return null;
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

export function isToday(d: Date): boolean {
  return isSameDay(d, new Date());
}

export function getMonthMatrix(year: number, month: number): Date[][] {
  const firstDay = new Date(year, month, 1);
  const startDayOfWeek = firstDay.getDay(); // 0 is Sunday
  const startDate = new Date(year, month, 1 - startDayOfWeek);

  const matrix: Date[][] = [];
  const currentDate = new Date(startDate);

  // 6 weeks to ensure all month variations (up to 31 days with Saturday start) fit completely
  for (let week = 0; week < 6; week++) {
    const weekDays: Date[] = [];
    for (let day = 0; day < 7; day++) {
      weekDays.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }
    matrix.push(weekDays);
  }

  return matrix;
}

export function getWeekDays(anchorDate: Date): Date[] {
  const dayOfWeek = anchorDate.getDay();
  const start = new Date(anchorDate);
  start.setDate(anchorDate.getDate() - dayOfWeek);

  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  return days;
}

export interface MonthWeekInfo {
  weekIndex: number;
  startDate: Date;
  endDate: Date;
  label: string;
  dateRangeLabel: string;
}

export function getMonthWeeks(year: number, month: number): MonthWeekInfo[] {
  const matrix = getMonthMatrix(year, month);
  const weeks: MonthWeekInfo[] = [];

  matrix.forEach((days, idx) => {
    const hasDaysInMonth = days.some(
      (d) => d.getFullYear() === year && d.getMonth() === month
    );
    if (!hasDaysInMonth) return;

    const start = days[0];
    const end = days[6];

    let rangeLabel = "";
    if (start.getMonth() === end.getMonth()) {
      rangeLabel = `${start.toLocaleDateString("en-US", { month: "short" })} ${start.getDate()} – ${end.getDate()}`;
    } else {
      rangeLabel = `${start.toLocaleDateString("en-US", { month: "short" })} ${start.getDate()} – ${end.toLocaleDateString("en-US", { month: "short" })} ${end.getDate()}`;
    }

    weeks.push({
      weekIndex: idx,
      startDate: start,
      endDate: end,
      label: `Week ${weeks.length + 1}`,
      dateRangeLabel: rangeLabel,
    });
  });

  return weeks;
}

export function isDateInWeek(date: Date, weekStart: Date, weekEnd: Date): boolean {
  const t = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const s = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate()).getTime();
  const e = new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate(), 23, 59, 59).getTime();
  return t >= s && t <= e;
}

export interface MonthEventGroup {
  key: string; // "YYYY-MM"
  date: Date;
  label: string; // "October 2026"
  shortLabel: string; // "Oct 2026"
  count: number;
}

export function getUpcomingMonthsWithEvents(
  events: CalendarExpirationEvent[]
): MonthEventGroup[] {
  const map = new Map<string, { date: Date; label: string; shortLabel: string; count: number }>();

  for (const ev of events) {
    const y = ev.date.getFullYear();
    const m = ev.date.getMonth();
    const key = `${y}-${String(m + 1).padStart(2, "0")}`;

    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, {
        date: new Date(y, m, 1),
        label: ev.date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        shortLabel: ev.date.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        count: 1,
      });
    }
  }

  // Sort keys chronologically
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, data]) => ({
      key,
      ...data,
    }));
}

export function extractExpirationEvents(
  vehicles: VehicleWithDetails[]
): CalendarExpirationEvent[] {
  const events: CalendarExpirationEvent[] = [];
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  for (const v of vehicles) {
    const isExemptLto = v.ownershipType === "donated" || v.status === "exempt_active";
    const activeReg = v.expiringRegistration || v.latestRegistration;
    const activeIns = v.expiringInsurance || v.latestInsurance;

    // 1. LTO Registration Expiration (skip donated/perpetual units)
    if (!isExemptLto && activeReg?.expiryDate) {
      const date = parseLocalDate(activeReg.expiryDate);
      if (date) {
        const daysRemaining =
          activeReg.daysRemaining ??
          Math.ceil((date.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));

        let status: "expired" | "expiring_soon" | "valid" = "valid";
        if (daysRemaining <= 0 || activeReg.status === "expired") {
          status = "expired";
        } else if (daysRemaining <= 30 || activeReg.status === "expiring_soon") {
          status = "expiring_soon";
        }

        events.push({
          id: `lto-${v.id}-${formatDateKey(date)}`,
          vehicleId: v.id,
          type: "lto",
          title: `LTO Expiry: ${v.plateNo}`,
          plateNo: v.plateNo,
          brand: v.brand,
          model: v.model,
          chassisNo: v.chassisNo,
          assignedOffice: v.assignedOffice || "Provincial Fleet",
          date,
          dateString: formatDateKey(date),
          expiryFormatted: date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          daysRemaining,
          status,
          documentNo: activeReg.registrationOrNo || undefined,
          secondaryDocNo: activeReg.crNo || undefined,
          disbursementVoucherNo: activeReg.disbursementVoucherNo || undefined,
          vehicle: v,
        });
      }
    }

    // 2. GSIS Insurance Expiration
    if (activeIns?.expiryDate) {
      const date = parseLocalDate(activeIns.expiryDate);
      if (date) {
        const daysRemaining =
          activeIns.daysRemaining ??
          Math.ceil((date.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));

        let status: "expired" | "expiring_soon" | "valid" = "valid";
        if (daysRemaining <= 0 || activeIns.status === "expired") {
          status = "expired";
        } else if (daysRemaining <= 30 || activeIns.status === "expiring_soon") {
          status = "expiring_soon";
        }

        events.push({
          id: `gsis-${v.id}-${formatDateKey(date)}`,
          vehicleId: v.id,
          type: "gsis",
          title: `GSIS Expiry: ${v.plateNo}`,
          plateNo: v.plateNo,
          brand: v.brand,
          model: v.model,
          chassisNo: v.chassisNo,
          assignedOffice: v.assignedOffice || "Provincial Fleet",
          date,
          dateString: formatDateKey(date),
          expiryFormatted: date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          daysRemaining,
          status,
          documentNo: activeIns.policyNo || undefined,
          secondaryDocNo: activeIns.cocNo || undefined,
          disbursementVoucherNo: activeIns.disbursementVoucherNo || undefined,
          vehicle: v,
        });
      }
    }
  }

  // Sort events chronologically
  return events.sort((a, b) => a.date.getTime() - b.date.getTime());
}
