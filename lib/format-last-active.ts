/**
 * Formats a timestamp into a user-friendly relative login string.
 * Supports minutes, hours, and days.
 */
export function formatLastLogin(date: Date | string | null | undefined): string {
  if (!date) {
    return "Never";
  }

  const timestamp = typeof date === "string" ? new Date(date).getTime() : date.getTime();
  if (isNaN(timestamp)) {
    return "Never";
  }

  const now = Date.now();
  const diffMs = now - timestamp;
  const diffSecs = Math.max(0, Math.floor(diffMs / 1000));
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) {
    return "just now";
  }
  if (diffMins === 1) {
    return "1 min ago";
  }
  if (diffMins < 60) {
    return `${diffMins} mins ago`;
  }
  if (diffHours === 1) {
    return "1 hour ago";
  }
  if (diffHours < 24) {
    return `${diffHours} hours ago`;
  }
  if (diffDays === 1) {
    return "1 day ago";
  }
  return `${diffDays} days ago`;
}

/**
 * Formats a specific timestamp of last login (e.g. "Oct 14, 2026, 7:06 PM").
 */
export function formatSpecificLoginTime(date: Date | string | null | undefined): string {
  if (!date) {
    return "Never logged in";
  }

  const d = typeof date === "string" ? new Date(date) : date;
  if (!d || isNaN(d.getTime())) {
    return "Never logged in";
  }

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

/**
 * Backward compatibility alias for formatLastActive.
 */
export function formatLastActive(date: Date | string | null | undefined): string {
  return formatSpecificLoginTime(date);
}

export interface UserActivityAssessment {
  isInactive: boolean;
  statusLabel: "Active" | "Inactive";
  loginText: string;
  specificLoginTime: string;
  daysSinceLogin: number | null;
  isPolicyExceeded: boolean;
}

/**
 * Assesses whether a user account is active or inactive based on the admin's inactivity threshold.
 * If user hasn't logged in for >= thresholdDays (default 7 days / 1 week), it flags as Inactive.
 */
export function getUserActivityStatus(
  user: {
    isActive: boolean;
    lastActiveAt?: Date | string | null;
    createdAt?: Date | string | null;
    updatedAt?: Date | string | null;
  },
  thresholdDays: number = 7
): UserActivityAssessment {
  const loginDate = user.lastActiveAt ? new Date(user.lastActiveAt) : null;
  const specificLoginTime = formatSpecificLoginTime(user.lastActiveAt);
  const loginText = formatLastLogin(user.lastActiveAt);

  // If already flagged inactive by administrator
  if (!user.isActive) {
    return {
      isInactive: true,
      statusLabel: "Inactive",
      loginText,
      specificLoginTime,
      daysSinceLogin: loginDate && !isNaN(loginDate.getTime())
        ? Math.floor((Date.now() - loginDate.getTime()) / (1000 * 60 * 60 * 24))
        : null,
      isPolicyExceeded: false,
    };
  }

  // Calculate elapsed time from lastActiveAt or fallback to creation date
  const referenceDate = loginDate || (user.createdAt ? new Date(user.createdAt) : null);
  if (!referenceDate || isNaN(referenceDate.getTime())) {
    return {
      isInactive: false,
      statusLabel: "Active",
      loginText: "Never",
      specificLoginTime: "Never logged in",
      daysSinceLogin: null,
      isPolicyExceeded: false,
    };
  }

  const diffMs = Date.now() - referenceDate.getTime();
  const daysElapsed = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // If last active was >= thresholdDays ago, consider the account Inactive
  if (daysElapsed >= thresholdDays) {
    return {
      isInactive: true,
      statusLabel: "Inactive",
      loginText,
      specificLoginTime,
      daysSinceLogin: daysElapsed,
      isPolicyExceeded: true,
    };
  }

  return {
    isInactive: false,
    statusLabel: "Active",
    loginText,
    specificLoginTime,
    daysSinceLogin: daysElapsed,
    isPolicyExceeded: false,
  };
}

/**
 * Extracts a concise acronym or short code for capitol offices.
 * E.g. "Provincial General Services Office (PGSO)" -> "PGSO"
 */
export function getOfficeShortName(officeName: string | null | undefined): string {
  if (!officeName) return "N/A";
  const trimmed = officeName.trim();
  const parenMatch = trimmed.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) {
    return parenMatch[1].trim();
  }
  if (trimmed.length > 20) {
    return trimmed.slice(0, 18) + "...";
  }
  return trimmed;
}
