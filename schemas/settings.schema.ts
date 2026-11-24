import { z } from "zod";
import {
  MAX_CONVOY_VEHICLES_LIMIT,
  MIN_CONVOY_VEHICLES_LIMIT,
} from "@/types/settings.types";

const fuelPriceSchema = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter ${label.toLowerCase()} pump price`)
    .max(10, `${label} price is too long`)
    .refine((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) && parsed >= 20 && parsed <= 300;
    }, `${label} pump price must be between ₱20.00 and ₱300.00`);

export const systemSettingsSchema = z.object({
  renewalWindowMonths: z
    .number({
      message: "Renewal advance window must be a number",
    })
    .int("Enter a whole number of months")
    .min(1, "Renewal advance window must be at least 1 month")
    .max(12, "Renewal advance window cannot exceed 12 months"),
  expiringThresholdDays: z
    .number({
      message: "Expiring threshold must be a number",
    })
    .int("Enter a whole number of days")
    .min(7, "Expiring threshold must be at least 7 days")
    .max(90, "Expiring threshold cannot exceed 90 days"),
  userInactivityThresholdDays: z
    .number({
      message: "User inactivity threshold must be a number",
    })
    .int("Enter a whole number of days")
    .min(1, "Inactivity threshold must be at least 1 day")
    .max(365, "Inactivity threshold cannot exceed 365 days"),
  maxConvoyVehicles: z
    .number({
      message: "Maximum convoy vehicles must be a valid number",
    })
    .int("Enter a whole number of vehicles")
    .min(
      MIN_CONVOY_VEHICLES_LIMIT,
      `Convoy vehicle limit must be at least ${MIN_CONVOY_VEHICLES_LIMIT} unit`
    )
    .max(
      MAX_CONVOY_VEHICLES_LIMIT,
      `Convoy vehicle limit cannot exceed ${MAX_CONVOY_VEHICLES_LIMIT} units per Travel Order`
    )
    .optional(),
  fuelPriceDiesel: fuelPriceSchema("Diesel").optional(),
  fuelPriceGasoline: fuelPriceSchema("Gasoline").optional(),
});

export type SystemSettingsFormData = z.infer<typeof systemSettingsSchema>;
