import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import type {
  VehicleActivityChange,
  VehicleActivityItem,
} from "@/types/vehicle.types";

interface VehicleActivityDetailsPayload {
  note?: string | null;
  changes?: VehicleActivityChange[];
}

export function serializeVehicleActivityDetails(
  payload: VehicleActivityDetailsPayload
): string | null {
  const clean: VehicleActivityDetailsPayload = {};
  if (payload.note && payload.note.trim()) {
    clean.note = payload.note.trim();
  }
  if (payload.changes && payload.changes.length > 0) {
    clean.changes = payload.changes;
  }
  if (!clean.note && !clean.changes?.length) {
    return null;
  }
  return JSON.stringify(clean);
}

export function parseVehicleActivityDetails(
  detailsJson: string | null | undefined
): VehicleActivityDetailsPayload {
  if (!detailsJson) return {};
  try {
    const parsed = JSON.parse(detailsJson) as VehicleActivityDetailsPayload;
    return {
      note: typeof parsed.note === "string" ? parsed.note : null,
      changes: Array.isArray(parsed.changes)
        ? parsed.changes.filter(
            (c): c is VehicleActivityChange =>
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

export interface LogVehicleActivityInput {
  vehicleId: number;
  actionType: "created" | "edited" | "status_changed" | "renewal_logged";
  actorId?: number | null;
  actorName: string;
  actorRole: string;
  summary: string;
  note?: string | null;
  changes?: VehicleActivityChange[];
}

export async function logVehicleActivity(input: LogVehicleActivityInput) {
  await db.insert(schema.vehicleActivityLogs).values({
    vehicleId: input.vehicleId,
    actionType: input.actionType,
    actorId: input.actorId ?? null,
    actorName: input.actorName,
    actorRole: input.actorRole,
    summary: input.summary,
    detailsJson: serializeVehicleActivityDetails({
      note: input.note,
      changes: input.changes,
    }),
  });
}

export async function getVehicleActivityLogs(
  vehicleId: number
): Promise<VehicleActivityItem[]> {
  const rows = await db
    .select()
    .from(schema.vehicleActivityLogs)
    .where(eq(schema.vehicleActivityLogs.vehicleId, vehicleId))
    .orderBy(desc(schema.vehicleActivityLogs.id));

  return rows.map((row) => {
    const details = parseVehicleActivityDetails(row.detailsJson);
    return {
      id: row.id,
      actionType: row.actionType,
      actorName: row.actorName,
      actorRole: row.actorRole,
      summary: row.summary,
      note: details.note ?? null,
      changes: details.changes ?? [],
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : String(row.createdAt),
    };
  });
}
