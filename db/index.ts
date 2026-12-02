import "server-only";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const host = process.env.SQL_SERVER || "127.0.0.1";
const port = Number(process.env.SQL_PORT || "3306");
const user = process.env.SQL_USER || "root";
const password = process.env.SQL_PASS || "";
const database = process.env.SQL_DB || "pgso_vtirms";

const globalForDb = globalThis as unknown as {
  pool: mysql.Pool | undefined;
};

const pool =
  globalForDb.pool ??
  mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    timezone: "Z",
    waitForConnections: true,
    connectionLimit: 25,
    queueLimit: 0,
  });

if (!globalForDb.pool) {
  pool.pool.on("connection", (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });
}

if (process.env.NODE_ENV !== "production") {
  globalForDb.pool = pool;
}

export const dbConfig = { host, port, user, database };
export { pool };
export const db = drizzle(pool, { schema, mode: "default" });
