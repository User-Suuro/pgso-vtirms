export type BackupFrequency = "daily" | "every_12h" | "every_6h" | "weekly";

export type BackupTrigger = "manual" | "auto" | "pre_import";

export interface BackupScheduleConfig {
  enabled: boolean;
  frequency: BackupFrequency;
  scheduledTime: string; // 24-hour HH:mm (Asia/Manila), e.g. "17:30"
  retentionCount: number;
  lastBackupAt?: string | null;
  lastBackupStatus?: "success" | "failed" | null;
  lastBackupFilename?: string | null;
}

export interface BackupFileEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
  trigger: BackupTrigger;
}

export interface BackupStatePayload {
  config: BackupScheduleConfig;
  files: BackupFileEntry[];
  backupsDirLabel: string;
}

export const DEFAULT_BACKUP_CONFIG: BackupScheduleConfig = {
  enabled: true,
  frequency: "daily",
  scheduledTime: "17:30",
  retentionCount: 14,
  lastBackupAt: null,
  lastBackupStatus: null,
  lastBackupFilename: null,
};

export const BACKUP_FREQUENCY_OPTIONS: ReadonlyArray<{
  value: BackupFrequency;
  label: string;
  description: string;
}> = [
  {
    value: "daily",
    label: "Daily (Recommended)",
    description: "Runs once every day at the scheduled time (Proposal standard)",
  },
  {
    value: "every_12h",
    label: "Every 12 Hours",
    description: "Runs twice daily (midday and end-of-day)",
  },
  {
    value: "every_6h",
    label: "Every 6 Hours",
    description: "Frequent snapshot for high-volume trip ticket days",
  },
  {
    value: "weekly",
    label: "Weekly (Sundays)",
    description: "Runs once per week at the scheduled time",
  },
];
