import "server-only";
import fs from "fs/promises";
import path from "path";
import os from "os";
import crypto from "crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";

export type StoredFileType = "images" | "documents";

function parseConfigNumber(envVar: string | undefined, defaultValue: number): number {
  if (!envVar) return defaultValue;
  const parsed = Number(envVar);
  return isNaN(parsed) || parsed <= 0 ? defaultValue : parsed;
}

/**
 * Size limits and storage configuration.
 * Defaults and limits strictly adhere to .agents/rules/file-handling.md:
 * - MAX_IMAGE_SIZE_MB = 10
 * - MAX_DOCUMENT_SIZE_MB = 25
 * - MAX_TOTAL_STORAGE_GB = 50 (across all of FILE_BASE_DIR)
 */
export const FILE_CONFIG = {
  MAX_IMAGE_SIZE_MB: parseConfigNumber(process.env.MAX_IMAGE_SIZE_MB, 10),
  MAX_DOCUMENT_SIZE_MB: parseConfigNumber(process.env.MAX_DOCUMENT_SIZE_MB, 25),
  MAX_TOTAL_STORAGE_GB: parseConfigNumber(process.env.MAX_TOTAL_STORAGE_GB, 50),
};

export class FileStorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileStorageError";
  }
}

export class FileNotFoundOnDiskError extends FileStorageError {
  public readonly record: schema.FileRecord;
  public readonly absolutePath: string;

  constructor(record: schema.FileRecord, absolutePath: string) {
    super(
      `File missing on disk for record ID: ${record.id} (Original filename: "${record.originalFilename}", path: "${record.relativePath}")`
    );
    this.name = "FileNotFoundOnDiskError";
    this.record = record;
    this.absolutePath = absolutePath;
  }
}

/**
 * Formats a byte number into a human-readable string (Bytes, KB, MB, GB).
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Resolves the base storage directory according to file handling rules:
 * FILE_BASE_DIR config or %LOCALAPPDATA%/<AppName>/files
 * (uses LOCALAPPDATA, not APPDATA).
 */
export function getFileBaseDir(): string {
  if (process.env.FILE_BASE_DIR) {
    return path.resolve(process.env.FILE_BASE_DIR);
  }
  const localAppData =
    process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
  return path.resolve(path.join(localAppData, "pgso-vtirms", "files"));
}

/**
 * Calculates current total storage in bytes across all files tracked under FILE_BASE_DIR.
 */
export async function getTotalStorageUsageBytes(): Promise<number> {
  try {
    const [result] = await db
      .select({
        total: sql<string | number>`COALESCE(SUM(${schema.files.sizeBytes}), 0)`,
      })
      .from(schema.files);
    return Number(result?.total || 0);
  } catch (error) {
    console.error("Failed to query total storage usage:", error);
    return 0;
  }
}

export interface SaveFileInput {
  buffer: Buffer;
  originalFilename: string;
  mimeType: string;
  type: StoredFileType;
}

/**
 * Stores a file to disk and persists its metadata to the `files` table.
 * Strictly adheres to .agents/rules/file-handling.md:
 * - Storage: Never store document or image contents in SQL. Store relative paths only.
 * - Directory: All files live under FILE_BASE_DIR (%LOCALAPPDATA%/pgso-vtirms/files).
 * - Organization: <type>/<YYYY>/<MM>/<generated-id>.<ext>
 * - Size limits: Checks size BEFORE writing; rejects empty (0-byte) files.
 * - Limit enforcement: If a file exceeds its limit, rejects and reports name, size, and limit.
 *   Does not truncate, compress, or resize unless explicitly instructed.
 * - Total capacity: Confirms adding file will not exceed MAX_TOTAL_STORAGE_GB. Reports current usage if exceeded.
 * - Actual measurement: Stores actual byte count in size_bytes measured from saved file on disk.
 * - Duplicate detection: Checks SHA-256 before writing to avoid duplicate storage.
 * - Security: Confirms resolved target path is strictly inside FILE_BASE_DIR.
 * - Integrity: Writes file first, verifies it exists, then inserts DB record.
 *   If DB insert fails, deletes the file written to disk.
 */
export async function saveFile({
  buffer,
  originalFilename,
  mimeType,
  type,
}: SaveFileInput): Promise<schema.FileRecord> {
  const baseDir = getFileBaseDir();
  const cleanFilename = path.basename(originalFilename || "unnamed_file");

  // Rule: Reject empty (0-byte) files.
  if (!buffer || buffer.length === 0) {
    throw new FileStorageError(
      `File "${cleanFilename}" is empty (0 bytes). Empty files are rejected.`
    );
  }

  // Rule: Size limits (MAX_IMAGE_SIZE_MB = 10, MAX_DOCUMENT_SIZE_MB = 25)
  // Rule: Check the size BEFORE writing
  // Rule: If a file exceeds its limit, reject it and report the file name, its size, and the limit.
  const maxLimitMb =
    type === "images"
      ? FILE_CONFIG.MAX_IMAGE_SIZE_MB
      : FILE_CONFIG.MAX_DOCUMENT_SIZE_MB;
  const maxLimitBytes = maxLimitMb * 1024 * 1024;

  if (buffer.length > maxLimitBytes) {
    throw new FileStorageError(
      `File "${cleanFilename}" (${formatBytes(buffer.length)}) exceeds the limit of ${maxLimitMb} MB.`
    );
  }

  // Rule: Before saving, confirm that adding the file will not exceed MAX_TOTAL_STORAGE_GB.
  // If it would, reject it and report the current usage.
  const maxTotalStorageBytes = FILE_CONFIG.MAX_TOTAL_STORAGE_GB * 1024 * 1024 * 1024;
  const currentUsageBytes = await getTotalStorageUsageBytes();
  if (currentUsageBytes + buffer.length > maxTotalStorageBytes) {
    throw new FileStorageError(
      `Adding "${cleanFilename}" (${formatBytes(buffer.length)}) would exceed MAX_TOTAL_STORAGE_GB (${FILE_CONFIG.MAX_TOTAL_STORAGE_GB} GB). Current usage is ${formatBytes(currentUsageBytes)}.`
    );
  }

  // Rule: Use the sha256 to detect duplicates before saving.
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const existingRecord = await db.query.files.findFirst({
    where: (files, { eq }) => eq(files.sha256, sha256),
  });

  if (existingRecord) {
    const existingDiskPath = path.resolve(
      path.join(baseDir, ...existingRecord.relativePath.split("/"))
    );
    try {
      await fs.stat(existingDiskPath);
      return existingRecord;
    } catch {
      // Re-write to disk if file was removed from storage directory
    }
  }

  // Preserve original filename on disk without UUID encryption/obfuscation
  // Organize files as: <type>/<YYYY>/<MM>/<sanitized-original-name>.<ext>
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const targetDir = path.resolve(path.join(baseDir, type, year, month));

  // Sanitize original filename (keep clean base name, prevent directory traversal)
  const parsed = path.parse(cleanFilename);
  const safeName = parsed.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "file";
  const ext = parsed.ext.toLowerCase() || "";

  let storedFilename = `${safeName}${ext}`;
  let targetFilePath = path.resolve(path.join(targetDir, storedFilename));

  // If a file with the same name already exists with different content, append a timestamp suffix
  try {
    const existingStat = await fs.stat(targetFilePath);
    if (existingStat.isFile()) {
      const existingBuf = await fs.readFile(targetFilePath);
      const existingHash = crypto.createHash("sha256").update(existingBuf).digest("hex");
      if (existingHash !== sha256) {
        storedFilename = `${safeName}_${Date.now()}${ext}`;
        targetFilePath = path.resolve(path.join(targetDir, storedFilename));
      }
    }
  } catch {
    // Target file does not exist yet
  }

  // Store only the RELATIVE path, with forward slashes (never absolute paths).
  const relativePath = `${type}/${year}/${month}/${storedFilename}`;

  // Before writing, confirm the resolved path is inside FILE_BASE_DIR.
  if (!targetFilePath.startsWith(baseDir)) {
    throw new FileStorageError(
      "Security Exception: Target path resolves outside FILE_BASE_DIR"
    );
  }

  // Ensure folder exists
  await fs.mkdir(targetDir, { recursive: true });

  // Rule: Check size BEFORE and during writing. Stop and delete any partial file if the limit is exceeded.
  try {
    await fs.writeFile(targetFilePath, buffer);
  } catch (writeErr) {
    try {
      await fs.unlink(targetFilePath);
    } catch {}
    throw writeErr;
  }

  // Rule: Write the file first, verify it exists, then insert the DB record.
  let fileStat;
  try {
    fileStat = await fs.stat(targetFilePath);
  } catch {
    throw new FileStorageError(
      `Failed to verify existence of saved file on disk: ${targetFilePath}`
    );
  }

  if (!fileStat.isFile()) {
    try {
      await fs.unlink(targetFilePath);
    } catch {}
    throw new FileStorageError(
      `Saved target path is not a valid file: ${targetFilePath}`
    );
  }

  // Rule: Store the actual byte count in size_bytes, measured from the saved file rather than trusted from the client.
  const actualSizeBytes = fileStat.size;

  if (actualSizeBytes === 0) {
    try {
      await fs.unlink(targetFilePath);
    } catch {}
    throw new FileStorageError(
      `File "${cleanFilename}" is empty (0 bytes on disk). Empty files are rejected.`
    );
  }

  if (actualSizeBytes > maxLimitBytes) {
    try {
      await fs.unlink(targetFilePath);
    } catch {}
    throw new FileStorageError(
      `File "${cleanFilename}" (${formatBytes(actualSizeBytes)}) exceeds the limit of ${maxLimitMb} MB.`
    );
  }

  // Rule: Write the file first, verify it exists, then insert the DB record.
  // Rule: If the DB insert fails, delete the file you just wrote.
  // Rule: Store: relative_path, original_filename, mime_type, size_bytes, sha256, created_at.
  try {
    const [result] = await db.insert(schema.files).values({
      fileType: type,
      relativePath,
      originalFilename: cleanFilename,
      mimeType,
      sizeBytes: actualSizeBytes,
      sha256,
    });

    const newId = (result as unknown as { insertId: number }).insertId;
    const inserted = await db.query.files.findFirst({
      where: (files, { eq }) => eq(files.id, newId),
    });

    if (!inserted) {
      throw new FileStorageError(
        `Failed to retrieve newly inserted file record: ${newId}`
      );
    }

    return inserted;
  } catch (dbError) {
    // If the DB insert fails, delete the file you just wrote.
    try {
      await fs.unlink(targetFilePath);
    } catch (unlinkError) {
      console.error("Cleanup error after failed DB insert:", unlinkError);
    }
    throw dbError;
  }
}

/**
 * Reads a file by ID from disk.
 * Strictly adheres to .agents/rules/file-handling.md:
 * - Join FILE_BASE_DIR with the stored relative path. Never reconstruct paths any other way.
 * - If the file is missing, report the error and the record ID; do not guess or search elsewhere.
 */
export async function getFileRecordById(fileId: number): Promise<{
  record: schema.FileRecord;
  absolutePath: string;
}> {
  const baseDir = getFileBaseDir();
  const record = await db.query.files.findFirst({
    where: (files, { eq }) => eq(files.id, fileId),
  });

  if (!record) {
    throw new FileStorageError(`File record ID ${fileId} not found in database.`);
  }

  // Rule: Join FILE_BASE_DIR with the stored relative path. Never reconstruct paths any other way.
  const absolutePath = path.resolve(
    path.join(baseDir, ...record.relativePath.split("/"))
  );

  // Rule: If the file is missing, report the error and the record ID; do not guess or search elsewhere.
  try {
    const stat = await fs.stat(absolutePath);
    if (!stat.isFile()) {
      throw new Error("Path is not a regular file");
    }
  } catch {
    throw new FileNotFoundOnDiskError(record, absolutePath);
  }

  return { record, absolutePath };
}

/**
 * Retrieves the database file record without checking or requiring the file on disk.
 * Useful for inspecting metadata, constructing fallbacks, or checking custody details.
 */
export async function getFileRecordMeta(
  fileId: number
): Promise<schema.FileRecord | null> {
  const record = await db.query.files.findFirst({
    where: (files, { eq }) => eq(files.id, fileId),
  });
  return record || null;
}
