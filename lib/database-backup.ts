import "server-only";

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { eq } from "drizzle-orm";
import { db, dbConfig } from "@/db";
import * as schema from "@/db/schema";
import { SAFE_BACKUP_FILENAME_REGEX } from "@/schemas/backup.schema";
import {
  DEFAULT_BACKUP_CONFIG,
  type BackupFileEntry,
  type BackupFrequency,
  type BackupScheduleConfig,
  type BackupTrigger,
} from "@/types/backup.types";

const execFileAsync = promisify(execFile);

const BACKUP_KEYS = {
  enabled: "auto_backup_enabled",
  frequency: "auto_backup_frequency",
  scheduledTime: "auto_backup_time",
  retentionCount: "auto_backup_retention_count",
  lastBackupAt: "last_backup_at",
  lastBackupStatus: "last_backup_status",
  lastBackupFilename: "last_backup_filename",
} as const;

export function getBackupsDir(): string {
  return path.join(process.cwd(), "backups");
}

function formatManilaFilenameStamp(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = new Map(parts.map((p) => [p.type, p.value]));
  const y = map.get("year") ?? "2026";
  const m = map.get("month") ?? "01";
  const d = map.get("day") ?? "01";
  const hh = (map.get("hour") ?? "00").replace("24", "00");
  const mm = map.get("minute") ?? "00";
  const ss = map.get("second") ?? "00";
  return `${y}-${m}-${d}_${hh}${mm}${ss}`;
}

function getManilaClockParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map = new Map(parts.map((p) => [p.type, p.value]));
  const weekday = map.get("weekday") ?? "Mon";
  const hour = Number((map.get("hour") ?? "0").replace("24", "0"));
  const minute = Number(map.get("minute") ?? "0");
  return { weekday, hour, minute };
}

async function upsertSetting(settingKey: string, value: string, description: string) {
  const existing = await db.query.systemSettings.findFirst({
    where: (s, { eq: eqOp }) => eqOp(s.settingKey, settingKey),
  });
  if (existing) {
    await db
      .update(schema.systemSettings)
      .set({ value, description, updatedAt: new Date() })
      .where(eq(schema.systemSettings.settingKey, settingKey));
  } else {
    await db.insert(schema.systemSettings).values({ settingKey, value, description });
  }
}

export async function getBackupScheduleConfig(): Promise<BackupScheduleConfig> {
  try {
    const rows = await db.select().from(schema.systemSettings);
    const map = new Map(rows.map((r) => [r.settingKey, r.value]));

    const enabledRaw = map.get(BACKUP_KEYS.enabled);
    const freqRaw = map.get(BACKUP_KEYS.frequency) as BackupFrequency | undefined;
    const timeRaw = map.get(BACKUP_KEYS.scheduledTime);
    const retentionRaw = map.get(BACKUP_KEYS.retentionCount);
    const lastAt = map.get(BACKUP_KEYS.lastBackupAt) ?? null;
    const lastStatusRaw = map.get(BACKUP_KEYS.lastBackupStatus);
    const lastFile = map.get(BACKUP_KEYS.lastBackupFilename) ?? null;

    const validFreqs: BackupFrequency[] = ["daily", "every_12h", "every_6h", "weekly"];
    const frequency: BackupFrequency =
      freqRaw && validFreqs.includes(freqRaw) ? freqRaw : DEFAULT_BACKUP_CONFIG.frequency;

    const parsedRetention = retentionRaw ? parseInt(retentionRaw, 10) : NaN;
    const retentionCount = Number.isFinite(parsedRetention)
      ? Math.min(90, Math.max(3, parsedRetention))
      : DEFAULT_BACKUP_CONFIG.retentionCount;

    return {
      enabled: enabledRaw === undefined ? DEFAULT_BACKUP_CONFIG.enabled : enabledRaw === "true",
      frequency,
      scheduledTime:
        timeRaw && /^([01]\d|2[0-3]):[0-5]\d$/.test(timeRaw)
          ? timeRaw
          : DEFAULT_BACKUP_CONFIG.scheduledTime,
      retentionCount,
      lastBackupAt: lastAt,
      lastBackupStatus:
        lastStatusRaw === "success" || lastStatusRaw === "failed" ? lastStatusRaw : null,
      lastBackupFilename: lastFile,
    };
  } catch (error) {
    console.error("Failed to load backup schedule config:", error);
    return { ...DEFAULT_BACKUP_CONFIG };
  }
}

export async function saveBackupScheduleConfig(config: {
  enabled: boolean;
  frequency: BackupFrequency;
  scheduledTime: string;
  retentionCount: number;
}): Promise<BackupScheduleConfig> {
  await upsertSetting(
    BACKUP_KEYS.enabled,
    String(config.enabled),
    "Enable or disable scheduled automatic database backups"
  );
  await upsertSetting(
    BACKUP_KEYS.frequency,
    config.frequency,
    "Scheduled database backup frequency (daily, every_12h, every_6h, weekly)"
  );
  await upsertSetting(
    BACKUP_KEYS.scheduledTime,
    config.scheduledTime,
    "Scheduled local time (Asia/Manila HH:mm) for automated backups"
  );
  await upsertSetting(
    BACKUP_KEYS.retentionCount,
    String(config.retentionCount),
    "Maximum number of recent SQL backups to retain in backups/"
  );

  return getBackupScheduleConfig();
}

function findMysqldumpBinary(): string | null {
  const candidates = [
    process.env.MYSQLDUMP_PATH,
    "C:\\xampp\\mysql\\bin\\mysqldump.exe",
    "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe",
    "C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\mysqldump.exe",
    "C:\\Program Files\\MariaDB 10.11\\bin\\mysqldump.exe",
    "C:\\Program Files\\MariaDB 11.4\\bin\\mysqldump.exe",
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

async function generateSqlDumpViaMysqldump(targetPath: string): Promise<boolean> {
  const binary = findMysqldumpBinary() ?? "mysqldump";
  const password = process.env.SQL_PASS || "";
  const args = [
    `--host=${dbConfig.host}`,
    `--port=${dbConfig.port}`,
    `--user=${dbConfig.user}`,
    "--single-transaction",
    "--routines",
    "--triggers",
    "--default-character-set=utf8mb4",
    `--result-file=${targetPath}`,
    dbConfig.database,
  ];

  try {
    await execFileAsync(binary, args, {
      env: {
        ...process.env,
        ...(password ? { MYSQL_PWD: password } : {}),
      },
      timeout: 120_000,
    });
    const stat = await fs.stat(targetPath);
    return stat.size > 0;
  } catch {
    return false;
  }
}

async function generateSqlDumpViaNode(targetPath: string): Promise<void> {
  const conn = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: process.env.SQL_PASS || "",
    database: dbConfig.database,
    timezone: "Z",
  });

  try {
    await conn.query("SET time_zone = '+00:00'");
    const [tableRows] = await conn.query<mysql.RowDataPacket[]>("SHOW TABLES");
    const tableNames = tableRows
      .map((row) => Object.values(row)[0])
      .filter((name): name is string => typeof name === "string" && name.length > 0);

    const chunks: string[] = [
      `-- PGSO-VTIRMS SQL Backup (Node MySQL Dump)`,
      `-- Database: ${dbConfig.database}`,
      `-- Generated At (UTC): ${new Date().toISOString()}`,
      `SET NAMES utf8mb4;`,
      `SET time_zone = '+00:00';`,
      `SET FOREIGN_KEY_CHECKS = 0;`,
      ``,
    ];

    for (const table of tableNames) {
      const escapedTable = `\`${table.replace(/`/g, "``")}\``;
      const [createRows] = await conn.query<mysql.RowDataPacket[]>(
        `SHOW CREATE TABLE ${escapedTable}`
      );
      const createSql = createRows[0]?.["Create Table"] as string | undefined;
      if (!createSql) continue;

      chunks.push(`-- Table structure for ${escapedTable}`);
      chunks.push(`DROP TABLE IF EXISTS ${escapedTable};`);
      chunks.push(`${createSql};`);
      chunks.push(``);

      const [dataRows] = await conn.query<mysql.RowDataPacket[]>(
        `SELECT * FROM ${escapedTable}`
      );
      if (dataRows.length > 0) {
        const columns = Object.keys(dataRows[0]);
        const colList = columns.map((c) => `\`${c.replace(/`/g, "``")}\``).join(", ");
        const batchSize = 100;
        for (let i = 0; i < dataRows.length; i += batchSize) {
          const batch = dataRows.slice(i, i + batchSize);
          const valueLines = batch.map((row) => {
            const vals = columns.map((col) => mysql.escape(row[col]));
            return `(${vals.join(", ")})`;
          });
          chunks.push(`INSERT INTO ${escapedTable} (${colList}) VALUES\n${valueLines.join(",\n")};`);
        }
        chunks.push(``);
      }
    }

    chunks.push(`SET FOREIGN_KEY_CHECKS = 1;`);
    chunks.push(``);
    await fs.writeFile(targetPath, chunks.join("\n"), "utf8");
  } finally {
    await conn.end();
  }
}

function detectTriggerFromFilename(filename: string): BackupTrigger {
  if (filename.includes("_pre_import_")) return "pre_import";
  if (filename.includes("_auto_")) return "auto";
  return "manual";
}

export async function listBackupFiles(): Promise<BackupFileEntry[]> {
  const dir = getBackupsDir();
  await fs.mkdir(dir, { recursive: true });
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results: BackupFileEntry[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !SAFE_BACKUP_FILENAME_REGEX.test(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    try {
      const stat = await fs.stat(fullPath);
      results.push({
        filename: entry.name,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
        trigger: detectTriggerFromFilename(entry.name),
      });
    } catch {
      // Skip unreadable file
    }
  }

  results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return results;
}

async function pruneOldBackups(retentionCount: number): Promise<void> {
  const files = await listBackupFiles();
  if (files.length <= retentionCount) return;

  const dir = getBackupsDir();
  const toDelete = files.slice(retentionCount);
  for (const file of toDelete) {
    try {
      await fs.unlink(path.join(dir, file.filename));
    } catch {
      // Ignore cleanup error
    }
  }
}

export async function runDatabaseBackup(options: {
  trigger: BackupTrigger;
  retentionCount?: number;
}): Promise<{
  filename: string;
  sizeBytes: number;
  createdAt: string;
  method: "mysqldump" | "node";
}> {
  const dir = getBackupsDir();
  await fs.mkdir(dir, { recursive: true });

  const stamp = formatManilaFilenameStamp(new Date());
  const filename = `pgso_vtirms_${options.trigger}_${stamp}.sql`;
  const tempPath = path.join(dir, `${filename}.tmp`);
  const finalPath = path.join(dir, filename);

  let method: "mysqldump" | "node" = "mysqldump";
  try {
    const usedMysqldump = await generateSqlDumpViaMysqldump(tempPath);
    if (!usedMysqldump) {
      method = "node";
      await generateSqlDumpViaNode(tempPath);
    }

    await fs.rename(tempPath, finalPath);
    const stat = await fs.stat(finalPath);
    const nowIso = new Date().toISOString();

    await upsertSetting(BACKUP_KEYS.lastBackupAt, nowIso, "Timestamp of the most recent database backup");
    await upsertSetting(BACKUP_KEYS.lastBackupStatus, "success", "Outcome of the most recent database backup");
    await upsertSetting(BACKUP_KEYS.lastBackupFilename, filename, "Filename of the most recent database backup");

    const config = await getBackupScheduleConfig();
    await pruneOldBackups(options.retentionCount ?? config.retentionCount);

    return {
      filename,
      sizeBytes: stat.size,
      createdAt: nowIso,
      method,
    };
  } catch (err) {
    try {
      await fs.unlink(tempPath);
    } catch {
      // Ignore temp cleanup failure
    }
    try {
      await upsertSetting(BACKUP_KEYS.lastBackupStatus, "failed", "Outcome of the most recent database backup");
    } catch {
      // Ignore secondary DB failure
    }
    throw err;
  }
}

export function resolveSafeBackupPath(filename: string): string | null {
  if (!SAFE_BACKUP_FILENAME_REGEX.test(filename)) return null;
  const dir = path.resolve(getBackupsDir());
  const resolved = path.resolve(dir, filename);
  if (!resolved.startsWith(dir + path.sep)) return null;
  return resolved;
}

const globalForBackupScheduler = globalThis as unknown as {
  vtirmsBackupTimer?: ReturnType<typeof setInterval>;
  vtirmsBackupRunning?: boolean;
};

async function checkAndRunScheduledBackup(): Promise<void> {
  if (globalForBackupScheduler.vtirmsBackupRunning) return;
  globalForBackupScheduler.vtirmsBackupRunning = true;

  try {
    const config = await getBackupScheduleConfig();
    if (!config.enabled) return;

    const now = new Date();
    const lastMs = config.lastBackupAt ? new Date(config.lastBackupAt).getTime() : 0;
    const elapsedHours = lastMs > 0 ? (now.getTime() - lastMs) / (1000 * 60 * 60) : Infinity;

    const [schedH, schedM] = config.scheduledTime.split(":").map(Number);
    const manila = getManilaClockParts(now);
    const pastScheduledTime =
      manila.hour > schedH || (manila.hour === schedH && manila.minute >= schedM);

    let isDue = false;
    if (config.frequency === "every_6h") {
      isDue = elapsedHours >= 6;
    } else if (config.frequency === "every_12h") {
      isDue = elapsedHours >= 12;
    } else if (config.frequency === "weekly") {
      isDue = elapsedHours >= 24 * 6.5 && manila.weekday === "Sun" && pastScheduledTime;
    } else {
      // daily
      isDue = elapsedHours >= 20 && pastScheduledTime;
    }

    if (isDue) {
      await runDatabaseBackup({ trigger: "auto", retentionCount: config.retentionCount });
    }
  } catch (err) {
    console.warn("Scheduled auto-backup check failed:", err);
  } finally {
    globalForBackupScheduler.vtirmsBackupRunning = false;
  }
}

export function ensureAutoBackupScheduler(): void {
  if (globalForBackupScheduler.vtirmsBackupTimer) return;
  const interval = setInterval(() => {
    void checkAndRunScheduledBackup();
  }, 10 * 60 * 1000);
  if (typeof interval.unref === "function") {
    interval.unref();
  }
  globalForBackupScheduler.vtirmsBackupTimer = interval;
}
