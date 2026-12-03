import { z } from "zod";

export const backupScheduleSchema = z.object({
  enabled: z.boolean(),
  frequency: z.enum(["daily", "every_12h", "every_6h", "weekly"], {
    message: "Select a valid backup frequency",
  }),
  scheduledTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, {
      message: "Enter a valid 24-hour time (e.g. 17:30)",
    }),
  retentionCount: z
    .number()
    .int({ message: "Retention count must be a whole number" })
    .min(3, { message: "Keep at least 3 recent backups" })
    .max(90, { message: "Retention count cannot exceed 90 backups" }),
});

export type BackupScheduleFormData = z.infer<typeof backupScheduleSchema>;

export const SAFE_BACKUP_FILENAME_REGEX = /^[A-Za-z0-9._-]+\.sql$/;
