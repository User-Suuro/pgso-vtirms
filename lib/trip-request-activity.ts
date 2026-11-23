import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import type {
  TripRequestActivityChange,
  TripRequestActivityItem,
} from "@/types/trip-ticket.types";

interface ActivityDetailsPayload {
  note?: string | null;
  flaggedItems?: string[];
  changes?: TripRequestActivityChange[];
}

export function serializeActivityDetails(payload: ActivityDetailsPayload): string | null {
  const clean: ActivityDetailsPayload = {};
  if (payload.note && payload.note.trim()) {
    clean.note = payload.note.trim();
  }
  if (payload.flaggedItems && payload.flaggedItems.length > 0) {
    clean.flaggedItems = payload.flaggedItems.filter((item) => item.trim().length > 0);
  }
  if (payload.changes && payload.changes.length > 0) {
    clean.changes = payload.changes;
  }
  if (!clean.note && !clean.flaggedItems?.length && !clean.changes?.length) {
    return null;
  }
  return JSON.stringify(clean);
}

export function parseActivityDetails(detailsJson: string | null | undefined): ActivityDetailsPayload {
  if (!detailsJson) return {};
  try {
    const parsed = JSON.parse(detailsJson) as ActivityDetailsPayload;
    return {
      note: typeof parsed.note === "string" ? parsed.note : null,
      flaggedItems: Array.isArray(parsed.flaggedItems)
        ? parsed.flaggedItems.filter((x): x is string => typeof x === "string")
        : [],
      changes: Array.isArray(parsed.changes)
        ? parsed.changes.filter(
            (c): c is TripRequestActivityChange =>
              Boolean(c) &&
              typeof c.field === "string" &&
              typeof c.before === "string" &&
              typeof c.after === "string"
          )
        : [],
    };
  } catch {
    return { note: detailsJson };
  }
}

export interface LogTripRequestActivityInput {
  tripRequestId: number;
  actionType:
    | "submitted"
    | "returned"
    | "resubmitted"
    | "updated"
    | "endorsed"
    | "executive_approved"
    | "dispatched"
    | "completed"
    | "liquidated"
    | "cancelled";
  actorName: string;
  actorRole: string;
  summary: string;
  note?: string | null;
  flaggedItems?: string[];
  changes?: TripRequestActivityChange[];
}

/**
 * Records a chronological lifecycle or field-diff audit event on a trip request.
 */
export async function logTripRequestActivity(input: LogTripRequestActivityInput): Promise<void> {
  try {
    await db.insert(schema.tripRequestActivityLogs).values({
      tripRequestId: input.tripRequestId,
      actionType: input.actionType,
      actorName: input.actorName.slice(0, 150),
      actorRole: input.actorRole.slice(0, 50),
      summary: input.summary.slice(0, 255),
      detailsJson: serializeActivityDetails({
        note: input.note,
        flaggedItems: input.flaggedItems,
        changes: input.changes,
      }),
    });
  } catch (err) {
    console.warn("Unable to write trip request activity log:", err);
  }
}

/**
 * Loads ordered chronological activity entries for a trip request.
 */
export async function getTripRequestActivityLogs(
  tripRequestId: number
): Promise<TripRequestActivityItem[]> {
  try {
    const rows = await db
      .select()
      .from(schema.tripRequestActivityLogs)
      .where(eq(schema.tripRequestActivityLogs.tripRequestId, tripRequestId))
      .orderBy(asc(schema.tripRequestActivityLogs.createdAt), asc(schema.tripRequestActivityLogs.id));

    return rows.map((row) => {
      const parsed = parseActivityDetails(row.detailsJson);
      return {
        id: row.id,
        actionType: row.actionType,
        actorName: row.actorName,
        actorRole: row.actorRole,
        summary: row.summary,
        note: parsed.note ?? null,
        flaggedItems: parsed.flaggedItems ?? [],
        changes: parsed.changes ?? [],
        createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : "",
      };
    });
  } catch {
    return [];
  }
}
