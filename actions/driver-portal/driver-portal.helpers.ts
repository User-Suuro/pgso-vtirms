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
  if (status === "scheduled") return { label: "Active / Scheduled", tone: "primary" };
  if (status === "completed_awaiting_liquidation") {
    return { label: "Pending Liquidation", tone: "amber" };
  }
  if (status === "liquidated_closed") return { label: "Liquidated", tone: "emerald" };
  return { label: "Cancelled", tone: "destructive" };
}
