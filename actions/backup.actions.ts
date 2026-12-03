"use server";

import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import fs from "node:fs/promises";
import { getSession } from "@/lib/auth";
import { logUserActivity } from "@/lib/user-activity";
import {
  ensureAutoBackupScheduler,
  getBackupScheduleConfig,
  listBackupFiles,
  resolveSafeBackupPath,
  runDatabaseBackup,
  saveBackupScheduleConfig,
} from "@/lib/database-backup";
import {
  backupScheduleSchema,
  type BackupScheduleFormData,
} from "@/schemas/backup.schema";
import type { BackupFileEntry, BackupScheduleConfig, BackupStatePayload } from "@/types/backup.types";

export async function getBackupStateAction(): Promise<BackupStatePayload> {
  await connection();
  ensureAutoBackupScheduler();

  const [config, files] = await Promise.all([
    getBackupScheduleConfig(),
    listBackupFiles(),
  ]);

  return {
    config,
    files,
    backupsDirLabel: "backups/",
  };
}

export async function updateBackupScheduleAction(
  data: BackupScheduleFormData
): Promise<{ success: boolean; error?: string; config?: BackupScheduleConfig }> {
  await connection();

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Only PGSO System Administrators can configure database backups.",
    };
  }

  const parsed = backupScheduleSchema.safeParse(data);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid backup schedule settings.",
    };
  }

  try {
    const updated = await saveBackupScheduleConfig(parsed.data);
    ensureAutoBackupScheduler();

    await logUserActivity({
      userId: session.id,
      module: "security",
      action: "BACKUP_SCHEDULE_UPDATED",
      performedBy: session.fullName,
      targetEntity: "Database Auto-Backup Policy",
      details: parsed.data.enabled
        ? `Auto-backup enabled (${parsed.data.frequency} at ${parsed.data.scheduledTime} PHT, keep last ${parsed.data.retentionCount} snapshots).`
        : "Scheduled automatic database backups disabled.",
      severity: "info",
    });

    revalidatePath("/settings");
    return { success: true, config: updated };
  } catch (error) {
    console.error("Failed to save backup schedule:", error);
    return {
      success: false,
      error: "Failed to save database backup schedule settings.",
    };
  }
}

export async function forceDatabaseBackupAction(): Promise<{
  success: boolean;
  error?: string;
  config?: BackupScheduleConfig;
  files?: BackupFileEntry[];
  createdFilename?: string;
}> {
  await connection();

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Only PGSO System Administrators can run a database backup.",
    };
  }

  try {
    const result = await runDatabaseBackup({ trigger: "manual" });
    const [config, files] = await Promise.all([
      getBackupScheduleConfig(),
      listBackupFiles(),
    ]);

    const sizeKb = Math.max(1, Math.round(result.sizeBytes / 1024));
    await logUserActivity({
      userId: session.id,
      module: "security",
      action: "DATABASE_BACKUP_CREATED",
      performedBy: session.fullName,
      targetEntity: result.filename,
      details: `Manual SQL backup generated (${sizeKb} KB via ${result.method}) and saved to backups/.`,
      severity: "success",
    });

    revalidatePath("/settings");
    return {
      success: true,
      config,
      files,
      createdFilename: result.filename,
    };
  } catch (error) {
    console.error("Force database backup failed:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create database backup. Confirm MySQL is running.",
    };
  }
}

export async function deleteBackupFileAction(filename: string): Promise<{
  success: boolean;
  error?: string;
  files?: BackupFileEntry[];
}> {
  await connection();

  const session = await getSession();
  if (!session || session.role !== "admin") {
    return {
      success: false,
      error: "Unauthorized: Administrator privileges required.",
    };
  }

  const safePath = resolveSafeBackupPath(filename);
  if (!safePath) {
    return { success: false, error: "Invalid backup filename." };
  }

  try {
    await fs.unlink(safePath);
    const files = await listBackupFiles();

    await logUserActivity({
      userId: session.id,
      module: "security",
      action: "DATABASE_BACKUP_DELETED",
      performedBy: session.fullName,
      targetEntity: filename,
      details: `Removed archived SQL backup file '${filename}' from backups/.`,
      severity: "warning",
    });

    revalidatePath("/settings");
    return { success: true, files };
  } catch (error) {
    console.error("Failed to delete backup file:", error);
    return { success: false, error: "Could not delete the selected backup file." };
  }
}
