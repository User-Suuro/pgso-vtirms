import { z } from "zod";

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
});

export type SystemSettingsFormData = z.infer<typeof systemSettingsSchema>;
