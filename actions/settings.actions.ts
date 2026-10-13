"use server";

import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { systemSettingsSchema, type SystemSettingsFormData } from "@/schemas/settings.schema";
import {
  type SystemSettings,
  DEFAULT_RENEWAL_WINDOW_MONTHS,
  DEFAULT_EXPIRING_THRESHOLD_DAYS,
} from "@/types/settings.types";

export interface SettingsActionResult {
  success: boolean;
  error?: string;
  settings?: SystemSettings;
}

export async function getSystemSettingsAction(): Promise<SystemSettings> {
  await connection();

  try {
    const rows = await db.select().from(schema.systemSettings);
    const map = new Map(rows.map((r) => [r.settingKey, r.value]));

    const renewalMonthsStr = map.get("renewal_window_months");
    const expiringDaysStr = map.get("expiring_threshold_days");

    const renewalWindowMonths = renewalMonthsStr
      ? parseInt(renewalMonthsStr, 10) || DEFAULT_RENEWAL_WINDOW_MONTHS
      : DEFAULT_RENEWAL_WINDOW_MONTHS;

    const expiringThresholdDays = expiringDaysStr
      ? parseInt(expiringDaysStr, 10) || DEFAULT_EXPIRING_THRESHOLD_DAYS
      : DEFAULT_EXPIRING_THRESHOLD_DAYS;

    const lastUpdatedRow = rows.reduce(
      (latest, curr) => (!latest || curr.updatedAt > latest.updatedAt ? curr : latest),
      rows[0]
    );

    return {
      renewalWindowMonths,
      expiringThresholdDays,
      updatedAt: lastUpdatedRow?.updatedAt ? new Date(lastUpdatedRow.updatedAt).toISOString() : undefined,
    };
  } catch (error) {
    console.error("Failed to read system settings from database:", error);
    return {
      renewalWindowMonths: DEFAULT_RENEWAL_WINDOW_MONTHS,
      expiringThresholdDays: DEFAULT_EXPIRING_THRESHOLD_DAYS,
    };
  }
}

export async function updateSystemSettingsAction(
  data: SystemSettingsFormData
): Promise<SettingsActionResult> {
  await connection();

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges are required to modify system settings.",
    };
  }

  const parsed = systemSettingsSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid settings input",
    };
  }

  const { renewalWindowMonths, expiringThresholdDays } = parsed.data;

  try {
    // Upsert renewal_window_months
    const existingRenewal = await db.query.systemSettings.findFirst({
      where: (settings, { eq }) => eq(settings.settingKey, "renewal_window_months"),
    });

    if (existingRenewal) {
      await db
        .update(schema.systemSettings)
        .set({
          value: String(renewalWindowMonths),
          description: "Advance window in months before expiry when document renewal is permitted",
          updatedAt: new Date(),
        })
        .where(eq(schema.systemSettings.settingKey, "renewal_window_months"));
    } else {
      await db.insert(schema.systemSettings).values({
        settingKey: "renewal_window_months",
        value: String(renewalWindowMonths),
        description: "Advance window in months before expiry when document renewal is permitted",
      });
    }

    // Upsert expiring_threshold_days
    const existingThreshold = await db.query.systemSettings.findFirst({
      where: (settings, { eq }) => eq(settings.settingKey, "expiring_threshold_days"),
    });

    if (existingThreshold) {
      await db
        .update(schema.systemSettings)
        .set({
          value: String(expiringThresholdDays),
          description: "Days remaining threshold when document status flags as expiring_soon",
          updatedAt: new Date(),
        })
        .where(eq(schema.systemSettings.settingKey, "expiring_threshold_days"));
    } else {
      await db.insert(schema.systemSettings).values({
        settingKey: "expiring_threshold_days",
        value: String(expiringThresholdDays),
        description: "Days remaining threshold when document status flags as expiring_soon",
      });
    }

    revalidatePath("/settings");
    revalidatePath("/vehicles");
    revalidatePath("/dashboard");
    revalidatePath("/insurance-dashboard");

    return {
      success: true,
      settings: {
        renewalWindowMonths,
        expiringThresholdDays,
        updatedAt: new Date().toISOString(),
        updatedBy: session.fullName,
      },
    };
  } catch (error) {
    console.error("Failed to update system settings:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Database error while saving settings",
    };
  }
}

export async function resetSystemSettingsAction(): Promise<SettingsActionResult> {
  return updateSystemSettingsAction({
    renewalWindowMonths: DEFAULT_RENEWAL_WINDOW_MONTHS,
    expiringThresholdDays: DEFAULT_EXPIRING_THRESHOLD_DAYS,
  });
}
