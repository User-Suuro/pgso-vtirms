import "server-only";
import { connection } from "next/server";
import { pool, dbConfig } from "@/db";
import type { DbConnectionStatus } from "@/types/error.types";

/**
 * Pings the MySQL connection pool with a timeout to verify database accessibility.
 */
export async function checkDatabaseConnection(timeoutMs = 3000): Promise<DbConnectionStatus> {
  await connection();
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
      return {
        isConnected: true,
        host: dbConfig.host,
        port: dbConfig.port,
        database: dbConfig.database,
        user: dbConfig.user,
        latencyMs,
        timestamp,
      };
    } finally {
      conn.release();
    }
  } catch (error: unknown) {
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
