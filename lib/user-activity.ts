import "server-only";
import { db } from "@/db";
import * as schema from "@/db/schema";

export interface LogUserActivityInput {
  userId: number;
  module: "users" | "offices" | "vehicles" | "registration" | "security";
  action: string;
  performedBy: string;
  targetEntity: string;
  details: string;
  severity?: "info" | "success" | "warning" | "critical";
}

/**
 * Persists an audit trail entry for user account security, profile updates, and admin lifecycle events.
 */
export async function logUserActivity(input: LogUserActivityInput): Promise<void> {
  try {
    await db.insert(schema.userActivityLogs).values({
      userId: input.userId,
      module: input.module,
      action: input.action.trim().slice(0, 80),
      performedBy: input.performedBy.trim().slice(0, 150),
      targetEntity: input.targetEntity.trim().slice(0, 180),
      details: input.details.trim(),
      severity: input.severity ?? "info",
    });
  } catch (error) {
    console.warn("Unable to write user activity log:", error);
  }
}
