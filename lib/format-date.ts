/**
 * Utility functions for consistent date and time formatting across DGVs and components.
 */

export function formatDate(date: Date | string | number | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "number" || typeof date === "string" ? new Date(date) : date;
  if (!d || isNaN(d.getTime())) return typeof date === "string" ? date : "—";

  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(date: Date | string | number | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "number" || typeof date === "string" ? new Date(date) : date;
  if (!d || isNaN(d.getTime())) return typeof date === "string" ? date : "—";

  const dateStr = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeStr = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return `${dateStr}, ${timeStr}`;
}

export interface DeadlineDurationInfo {
  durationText: string;
  daysRemaining: number | null;
  isExpired: boolean;
  isDueSoon: boolean;
  colorClass: string;
}

export function formatDeadlineDuration(
  date: Date | string | number | null | undefined,
  daysRemainingOverride?: number | null
): DeadlineDurationInfo {
  if (!date && daysRemainingOverride === undefined) {
    return {
      durationText: "None recorded",
      daysRemaining: null,
      isExpired: false,
      isDueSoon: false,
      colorClass: "text-muted-foreground",
    };
  }

  let days = daysRemainingOverride ?? null;
  if (days === null && date) {
    const d = typeof date === "number" || typeof date === "string" ? new Date(date) : date;
    if (d && !isNaN(d.getTime())) {
      const today = new Date();
      const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const expiryDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      days = Math.ceil((expiryDay.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24));
    }
  }

  if (days === null) {
    return {
      durationText: "None recorded",
      daysRemaining: null,
      isExpired: false,
      isDueSoon: false,
      colorClass: "text-muted-foreground",
    };
  }

  const isExpired = days <= 0;
  const isDueSoon = days > 0 && days <= 30;

  let durationText = "";
  const absDays = Math.abs(days);

  if (absDays === 0) {
    durationText = "Expires today";
  } else {
    const parts: string[] = [];

    if (absDays >= 350) {
      const years = Math.round(absDays / 365);
      parts.push(`${years} ${years === 1 ? "year" : "years"}`);
    } else if (absDays >= 30) {
      const months = Math.floor(absDays / 30);
      const remDays = absDays % 30;
      parts.push(`${months} ${months === 1 ? "month" : "months"}`);
      if (remDays > 0 && months <= 2) {
        parts.push(`${remDays} ${remDays === 1 ? "day" : "days"}`);
      }
    } else {
      parts.push(`${absDays} ${absDays === 1 ? "day" : "days"}`);
    }

    const durationSegment = parts.length > 0 ? parts.join(", ") : `${absDays} days`;

    if (days < 0) {
      durationText = `Expired ${durationSegment} ago`;
    } else {
      durationText = `${durationSegment} left`;
    }
  }

  const colorClass = isExpired
    ? "text-destructive"
    : isDueSoon
    ? "text-amber-600 dark:text-amber-400"
    : "text-emerald-600 dark:text-emerald-400";

  return {
    durationText,
    daysRemaining: days,
    isExpired,
    isDueSoon,
    colorClass,
  };
}

