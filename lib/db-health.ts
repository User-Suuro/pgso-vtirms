import "server-only";
import { connection } from "next/server";
import { pool, dbConfig } from "@/db";
import type { DbConnectionStatus } from "@/types/error.types";

const HEALTH_CACHE_TTL_MS = 5000;
let lastHealthyStatus: { status: DbConnectionStatus; expiresAt: number } | null = null;

/**
 * Pings the MySQL connection pool with a timeout to verify database accessibility.
 * Briefly caches healthy checks (5s) so a single page render does not repeat SELECT 1 across layout + actions.
 */
export async function checkDatabaseConnection(timeoutMs = 3000): Promise<DbConnectionStatus> {
  await connection();
  if (lastHealthyStatus && Date.now() < lastHealthyStatus.expiresAt) {
    return lastHealthyStatus.status;
  }
  const startTime = performance.now();
  const timestamp = new Date().toISOString();

  try {
    const connectionPromise = pool.getConnection();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error(`Connection to database at ${dbConfig.host}:${dbConfig.port} timed out after ${timeoutMs}ms.`)),
        timeoutMs
      )
    );

    const conn = await Promise.race([connectionPromise, timeoutPromise]);

    try {
      await conn.query("SELECT 1");
      const latencyMs = Math.round(performance.now() - startTime);
      const status: DbConnectionStatus = {
        isConnected: true,
        host: dbConfig.host,
        port: dbConfig.port,
        database: dbConfig.database,
        user: dbConfig.user,
        latencyMs,
        timestamp,
      };
      lastHealthyStatus = { status, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
      return status;
    } finally {
      conn.release();
    }
  } catch (error: unknown) {
    lastHealthyStatus = null;
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      isConnected: false,
      error: errorMessage,
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbConfig.database,
      user: dbConfig.user,
      timestamp,
    };
  }
}
