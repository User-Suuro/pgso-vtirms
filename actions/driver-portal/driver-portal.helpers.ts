import type {
  DriverPassengerSignoff,
  DriverPortalTrip,
} from "@/types/driver-portal.types";

export function toIsoDateOnly(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const match = str.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : str;
}

export function parsePassengerList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,\n;|]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseSignoffsJson(
  raw: string | null | undefined,
  basePassengers: string[]
): DriverPassengerSignoff[] {
  const existingMap = new Map<string, DriverPassengerSignoff>();
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.name === "string" && item.name.trim()) {
            existingMap.set(item.name.trim().toLowerCase(), {
              name: item.name.trim(),
              role: typeof item.role === "string" ? item.role : undefined,
              isExtra: Boolean(item.isExtra),
              signedAt: typeof item.signedAt === "string" ? item.signedAt : null,
              signatureDataUrl:
                typeof item.signatureDataUrl === "string" ? item.signatureDataUrl : null,
            });
          }
        }
      }
    } catch {
      // Fallback safely
    }
  }

  for (const name of basePassengers) {
    const key = name.toLowerCase();
    if (!existingMap.has(key)) {
      existingMap.set(key, {
        name,
        isExtra: false,
        signedAt: null,
        signatureDataUrl: null,
      });
    }
  }

  return Array.from(existingMap.values());
}

export function mapTicketStatusBadge(status: DriverPortalTrip["status"]): {
  label: string;
  tone: DriverPortalTrip["statusTone"];
} {
  if (status === "in_transit") return { label: "In Transit", tone: "primary" };
  if (status === "scheduled") return { label: "Scheduled", tone: "primary" };
  if (status === "completed_awaiting_liquidation") {
    return { label: "Pending Liquidation", tone: "amber" };
  }
  if (status === "liquidated_closed") return { label: "Liquidated", tone: "emerald" };
  return { label: "Cancelled", tone: "destructive" };
}

export function parseClockMinutes(rawTime: string | null | undefined, fallbackMinutes: number): number {
  if (!rawTime) return fallbackMinutes;
  const clean = rawTime.trim();
  const ampm = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = parseInt(ampm[2], 10) || 0;
    const period = ampm[3].toUpperCase();
    if (period === "PM" && h < 12) h += 12;
    if (period === "AM" && h === 12) h = 0;
    return h * 60 + m;
  }
  const hhmm = clean.match(/^(\d{1,2}):(\d{2})/);
  if (hhmm) {
    const h = parseInt(hhmm[1], 10);
    const m = parseInt(hhmm[2], 10) || 0;
    if (!Number.isNaN(h)) return h * 60 + m;
  }
  return fallbackMinutes;
}

export function formatMinutesTo12Hour(minutes: number): string {
  const safe = Math.max(0, Math.min(23 * 60 + 59, minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function getManilaNowSnapshot(now: Date = new Date()): {
  todayIso: string;
  nowMinutes: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const year = map.year || "2026";
  const month = map.month || "01";
  const day = map.day || "01";
  const hourRaw = parseInt(map.hour || "0", 10);
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = parseInt(map.minute || "0", 10) || 0;

  return {
    todayIso: `${year}-${month}-${day}`,
    nowMinutes: hour * 60 + minute,
  };
}

const CAPITOL_OFFICE_CLOSE_MINUTES = 17 * 60; // 5:00 PM PHT

export function evaluateDriverScheduleWindow(params: {
  status: DriverPortalTrip["status"];
  isEmergency: boolean;
  departureDateIso: string;
  returnDateIso: string;
  departureDateLabel: string;
  returnDateLabel: string;
  departureTimeRaw?: string | null;
  returnTimeRaw?: string | null;
}): {
  startTimeLabel: string;
  returnTimeLabel: string;
  departureTimeLabel: string;
  isStartLocked: boolean;
  scheduleFlag: NonNullable<DriverPortalTrip["scheduleFlag"]>;
  scheduleFlagLabel: string | null;
  scheduleFlagReason: string | null;
} {
  const startMinutes = parseClockMinutes(params.departureTimeRaw, 7 * 60 + 30);
  const returnMinutes = parseClockMinutes(params.returnTimeRaw, CAPITOL_OFFICE_CLOSE_MINUTES);
  const startTimeLabel = formatMinutesTo12Hour(startMinutes);
  const returnTimeLabel = formatMinutesTo12Hour(returnMinutes);
  const departureTimeLabel = `${startTimeLabel} – ${returnTimeLabel}`;

  if (params.status !== "scheduled") {
    return {
      startTimeLabel,
      returnTimeLabel,
      departureTimeLabel,
      isStartLocked: false,
      scheduleFlag: "none",
      scheduleFlagLabel: null,
      scheduleFlagReason: null,
    };
  }

  const { todayIso, nowMinutes } = getManilaNowSnapshot();
  const depIso = params.departureDateIso;
  const retIso = params.returnDateIso || depIso;

  if (params.isEmergency) {
    if (todayIso === depIso && nowMinutes >= CAPITOL_OFFICE_CLOSE_MINUTES) {
      return {
        startTimeLabel,
        returnTimeLabel,
        departureTimeLabel,
        isStartLocked: false,
        scheduleFlag: "after_hours_emergency",
        scheduleFlagLabel: "After-Hours Emergency Dispatch",
        scheduleFlagReason:
          "Past 5:00 PM Capitol office hours — emergency mission is authorized for immediate departure.",
      };
    }
    return {
      startTimeLabel,
      returnTimeLabel,
      departureTimeLabel,
      isStartLocked: false,
      scheduleFlag: "none",
      scheduleFlagLabel: null,
      scheduleFlagReason: null,
    };
  }

  // Non-emergency scheduled trips:
  // 1. Travel return date already in the past
  if (retIso && todayIso > retIso) {
    return {
      startTimeLabel,
      returnTimeLabel,
      departureTimeLabel,
      isStartLocked: true,
      scheduleFlag: "lapsed_locked",
      scheduleFlagLabel: "Dispatch Date Lapsed — Reschedule Required",
      scheduleFlagReason: `Authorized travel window ended on ${params.returnDateLabel} without departure. Starting this trip is locked until PGSO TTP reschedules the travel date.`,
    };
  }

  // 2. Scheduled for today (or active multi-day window ending today) and now past 5:00 PM Capitol office hours / return time
  const isPastSameDayClose =
    todayIso === depIso &&
    (nowMinutes >= CAPITOL_OFFICE_CLOSE_MINUTES ||
      (depIso === retIso && nowMinutes >= returnMinutes));
  const isPastReturnDayClose =
    todayIso > depIso &&
    todayIso === retIso &&
    nowMinutes >= Math.max(CAPITOL_OFFICE_CLOSE_MINUTES, returnMinutes);

  if (isPastSameDayClose || isPastReturnDayClose) {
    return {
      startTimeLabel,
      returnTimeLabel,
      departureTimeLabel,
      isStartLocked: true,
      scheduleFlag: "after_hours_locked",
      scheduleFlagLabel: "Beyond Office Hours (Past 5:00 PM) — Locked",
      scheduleFlagReason: `Scheduled for ${params.departureDateLabel} (${departureTimeLabel}), which is now beyond 5:00 PM Capitol dispatch hours. Starting this trip is locked until PGSO TTP reschedules the travel date.`,
    };
  }

  // 3. Future travel date not yet reached
  if (depIso && todayIso < depIso) {
    return {
      startTimeLabel,
      returnTimeLabel,
      departureTimeLabel,
      isStartLocked: true,
      scheduleFlag: "upcoming_future",
      scheduleFlagLabel: `Scheduled for ${params.departureDateLabel} at ${startTimeLabel}`,
      scheduleFlagReason: `This trip is scheduled for ${params.departureDateLabel} (${departureTimeLabel}). Start Trip unlocks on the authorized departure date.`,
    };
  }

  return {
    startTimeLabel,
    returnTimeLabel,
    departureTimeLabel,
    isStartLocked: false,
    scheduleFlag: "none",
    scheduleFlagLabel: null,
    scheduleFlagReason: null,
  };
}

