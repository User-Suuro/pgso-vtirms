"use server";

import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import {
  systemSettingsSchema,
  emailSettingsSchema,
  type SystemSettingsFormData,
  type EmailSettingsFormData,
} from "@/schemas/settings.schema";
import { getSmtpPublicSummary, sendTestSmtpEmail } from "@/lib/email";
import {
  type SystemSettings,
  type EmailSettingsSummary,
  DEFAULT_RENEWAL_WINDOW_MONTHS,
  DEFAULT_EXPIRING_THRESHOLD_DAYS,
  DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS,
  DEFAULT_MAX_CONVOY_VEHICLES,
  MIN_CONVOY_VEHICLES_LIMIT,
  MAX_CONVOY_VEHICLES_LIMIT,
  DEFAULT_FUEL_PRICE_DIESEL,
  DEFAULT_FUEL_PRICE_GASOLINE,
  DEFAULT_NEXT_RIS_COUNTER,
  DEFAULT_LIQUIDATION_VARIANCE_PERCENT,
  DEFAULT_EMERGENCY_GRACE_DAYS,
} from "@/types/settings.types";

export interface SettingsActionResult {
  success: boolean;
  error?: string;
  settings?: SystemSettings;
}

async function upsertSystemSetting(settingKey: string, value: string, description: string) {
  const existing = await db.query.systemSettings.findFirst({
    where: (settings, { eq }) => eq(settings.settingKey, settingKey),
  });

  if (existing) {
    await db
      .update(schema.systemSettings)
      .set({
        value,
        description,
        updatedAt: new Date(),
      })
      .where(eq(schema.systemSettings.settingKey, settingKey));
  } else {
    await db.insert(schema.systemSettings).values({
      settingKey,
      value,
      description,
    });
  }
}

export async function getSystemSettingsAction(): Promise<SystemSettings> {
  await connection();

  try {
    const rows = await db.select().from(schema.systemSettings);
    const map = new Map(rows.map((r) => [r.settingKey, r.value]));

    const renewalMonthsStr = map.get("renewal_window_months");
    const expiringDaysStr = map.get("expiring_threshold_days");
    const inactivityDaysStr = map.get("user_inactivity_threshold_days");
    const maxConvoyStr = map.get("max_convoy_vehicles");
    const dieselStr = map.get("fuel_price_diesel");
    const gasolineStr = map.get("fuel_price_gasoline");
    const fuelUpdatedStr = map.get("fuel_price_updated_at");
    const nextRisStr = map.get("next_ris_counter");
    const varianceStr = map.get("liquidation_variance_percent");
    const graceDaysStr = map.get("emergency_grace_days");

    const renewalWindowMonths = renewalMonthsStr
      ? parseInt(renewalMonthsStr, 10) || DEFAULT_RENEWAL_WINDOW_MONTHS
      : DEFAULT_RENEWAL_WINDOW_MONTHS;

    const expiringThresholdDays = expiringDaysStr
      ? parseInt(expiringDaysStr, 10) || DEFAULT_EXPIRING_THRESHOLD_DAYS
      : DEFAULT_EXPIRING_THRESHOLD_DAYS;

    const userInactivityThresholdDays = inactivityDaysStr
      ? parseInt(inactivityDaysStr, 10) || DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS
      : DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS;

    const parsedMaxConvoy = maxConvoyStr ? parseInt(maxConvoyStr, 10) : NaN;
    const maxConvoyVehicles = Number.isFinite(parsedMaxConvoy)
      ? Math.min(
          MAX_CONVOY_VEHICLES_LIMIT,
          Math.max(MIN_CONVOY_VEHICLES_LIMIT, parsedMaxConvoy)
        )
      : DEFAULT_MAX_CONVOY_VEHICLES;

    const lastUpdatedRow = rows.reduce(
      (latest, curr) => (!latest || curr.updatedAt > latest.updatedAt ? curr : latest),
      rows[0]
    );

    return {
      renewalWindowMonths,
      expiringThresholdDays,
      userInactivityThresholdDays,
      maxConvoyVehicles,
      fuelPriceDiesel: dieselStr || DEFAULT_FUEL_PRICE_DIESEL,
      fuelPriceGasoline: gasolineStr || DEFAULT_FUEL_PRICE_GASOLINE,
      fuelPriceUpdatedAt: fuelUpdatedStr || undefined,
      nextRisCounter: nextRisStr ? parseInt(nextRisStr, 10) || DEFAULT_NEXT_RIS_COUNTER : DEFAULT_NEXT_RIS_COUNTER,
      liquidationVariancePercent: varianceStr
        ? parseInt(varianceStr, 10) || DEFAULT_LIQUIDATION_VARIANCE_PERCENT
        : DEFAULT_LIQUIDATION_VARIANCE_PERCENT,
      emergencyGraceDays: graceDaysStr
        ? parseInt(graceDaysStr, 10) || DEFAULT_EMERGENCY_GRACE_DAYS
        : DEFAULT_EMERGENCY_GRACE_DAYS,
      updatedAt: lastUpdatedRow?.updatedAt ? new Date(lastUpdatedRow.updatedAt).toISOString() : undefined,
    };
  } catch (error) {
    console.error("Failed to read system settings from database:", error);
    return {
      renewalWindowMonths: DEFAULT_RENEWAL_WINDOW_MONTHS,
      expiringThresholdDays: DEFAULT_EXPIRING_THRESHOLD_DAYS,
      userInactivityThresholdDays: DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS,
      maxConvoyVehicles: DEFAULT_MAX_CONVOY_VEHICLES,
      fuelPriceDiesel: DEFAULT_FUEL_PRICE_DIESEL,
      fuelPriceGasoline: DEFAULT_FUEL_PRICE_GASOLINE,
      nextRisCounter: DEFAULT_NEXT_RIS_COUNTER,
      liquidationVariancePercent: DEFAULT_LIQUIDATION_VARIANCE_PERCENT,
      emergencyGraceDays: DEFAULT_EMERGENCY_GRACE_DAYS,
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

  const {
    renewalWindowMonths,
    expiringThresholdDays,
    userInactivityThresholdDays = DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS,
    maxConvoyVehicles,
    fuelPriceDiesel,
    fuelPriceGasoline,
  } = parsed.data;

  try {
    await upsertSystemSetting(
      "renewal_window_months",
      String(renewalWindowMonths),
      "Advance window in months before expiry when document renewal is permitted"
    );
    await upsertSystemSetting(
      "expiring_threshold_days",
      String(expiringThresholdDays),
      "Days remaining threshold when document status flags as expiring_soon"
    );
    await upsertSystemSetting(
      "user_inactivity_threshold_days",
      String(userInactivityThresholdDays),
      "Days without login before user account is automatically marked inactive"
    );

    const resolvedMaxConvoy =
      typeof maxConvoyVehicles === "number"
        ? maxConvoyVehicles
        : (await getSystemSettingsAction()).maxConvoyVehicles ?? DEFAULT_MAX_CONVOY_VEHICLES;

    await upsertSystemSetting(
      "max_convoy_vehicles",
      String(resolvedMaxConvoy),
      "Maximum number of convoy vehicle units permitted under a single Travel Order"
    );

    const formattedDiesel = fuelPriceDiesel ? Number(fuelPriceDiesel).toFixed(2) : undefined;
    const formattedGasoline = fuelPriceGasoline ? Number(fuelPriceGasoline).toFixed(2) : undefined;
    let fuelPriceUpdatedAt: string | undefined;

    if (formattedDiesel && formattedGasoline) {
      fuelPriceUpdatedAt = new Date().toISOString();
      await upsertSystemSetting(
        "fuel_price_diesel",
        formattedDiesel,
        "Official Tuesday Daet benchmark Diesel price per liter (PHP)"
      );
      await upsertSystemSetting(
        "fuel_price_gasoline",
        formattedGasoline,
        "Official Tuesday Daet benchmark Gasoline price per liter (PHP)"
      );
      await upsertSystemSetting(
        "fuel_price_updated_at",
        fuelPriceUpdatedAt,
        "Timestamp of the latest Tuesday Daet fuel benchmark calibration"
      );
    }

    revalidatePath("/settings");
    revalidatePath("/users");
    revalidatePath("/vehicles");
    revalidatePath("/dashboard");
    revalidatePath("/insurance-dashboard");
    revalidatePath("/trip-tickets");
    revalidatePath("/trip-tickets/new");
    revalidatePath("/ro/requests/new");
    revalidatePath("/liquidation");

    return {
      success: true,
      settings: {
        renewalWindowMonths,
        expiringThresholdDays,
        userInactivityThresholdDays,
        maxConvoyVehicles: resolvedMaxConvoy,
        fuelPriceDiesel: formattedDiesel ?? DEFAULT_FUEL_PRICE_DIESEL,
        fuelPriceGasoline: formattedGasoline ?? DEFAULT_FUEL_PRICE_GASOLINE,
        fuelPriceUpdatedAt,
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

const userInactivityThresholdSchema = z.object({
  days: z
    .number({ message: "Inactivity threshold must be a valid number." })
    .int({ message: "Inactivity threshold must be a whole number of days." })
    .min(1, { message: "Inactivity threshold must be at least 1 day." })
    .max(365, { message: "Inactivity threshold cannot exceed 365 days." }),
});

export async function updateUserInactivityThresholdAction(
  days: number
): Promise<{ success: boolean; error?: string; days?: number }> {
  await connection();

  const parseResult = userInactivityThresholdSchema.safeParse({ days });
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid inactivity threshold.",
    };
  }

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges are required to modify system settings.",
    };
  }

  try {
    const existing = await db.query.systemSettings.findFirst({
      where: (settings, { eq }) => eq(settings.settingKey, "user_inactivity_threshold_days"),
    });

    if (existing) {
      await db
        .update(schema.systemSettings)
        .set({
          value: String(days),
          description: "Days without login before user account is automatically marked inactive",
          updatedAt: new Date(),
        })
        .where(eq(schema.systemSettings.settingKey, "user_inactivity_threshold_days"));
    } else {
      await db.insert(schema.systemSettings).values({
        settingKey: "user_inactivity_threshold_days",
        value: String(days),
        description: "Days without login before user account is automatically marked inactive",
      });
    }

    revalidatePath("/users");
    revalidatePath("/settings");

    return {
      success: true,
      days,
    };
  } catch (error) {
    console.error("Failed to update user inactivity threshold:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Database error while saving threshold",
    };
  }
}

export async function resetSystemSettingsAction(): Promise<SettingsActionResult> {
  return updateSystemSettingsAction({
    renewalWindowMonths: DEFAULT_RENEWAL_WINDOW_MONTHS,
    expiringThresholdDays: DEFAULT_EXPIRING_THRESHOLD_DAYS,
    userInactivityThresholdDays: DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS,
    maxConvoyVehicles: DEFAULT_MAX_CONVOY_VEHICLES,
  });
}

export async function getEmailSettingsAction(): Promise<EmailSettingsSummary> {
  await connection();
  return getSmtpPublicSummary();
}

export async function updateEmailSettingsAction(
  input: EmailSettingsFormData
): Promise<{ success: boolean; error?: string; summary?: EmailSettingsSummary }> {
  await connection();

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges are required to update email settings.",
    };
  }

  const parsed = emailSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Check sender email fields.",
    };
  }

  try {
    await upsertSystemSetting(
      "smtp_user",
      parsed.data.smtpUser.trim(),
      "Official Gmail address used to send password reset emails"
    );
    await upsertSystemSetting(
      "smtp_from_name",
      parsed.data.smtpFromName.trim(),
      "Sender display name shown on outgoing password reset emails"
    );

    const cleanedPass = (parsed.data.smtpPass || "").replace(/\s+/g, "").trim();
    if (cleanedPass.length > 0) {
      await upsertSystemSetting(
        "smtp_pass",
        cleanedPass,
        "Gmail 16-character App Password for SMTP password reset delivery"
      );
    }

    revalidatePath("/settings");
    const summary = await getSmtpPublicSummary();
    return { success: true, summary };
  } catch (error) {
    console.error("Failed to update email settings:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Database error while saving email settings.",
    };
  }
}

export async function sendTestEmailAction(
  targetEmail?: string
): Promise<{ success: boolean; error?: string; sentTo?: string }> {
  await connection();

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges are required to send test emails.",
    };
  }

  const summary = await getSmtpPublicSummary();
  const recipient = (targetEmail || session.email || summary.smtpUser).trim();
  if (!recipient || !recipient.includes("@")) {
    return {
      success: false,
      error: "No valid recipient email address found for sending a test message.",
    };
  }

  try {
    await sendTestSmtpEmail(recipient, session.fullName);
    return { success: true, sentTo: recipient };
  } catch (error) {
    console.error("Test SMTP email failed:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to send test email. Verify the Gmail address and 16-character Google App Password.",
    };
  }
}
