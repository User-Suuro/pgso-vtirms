"use server";

import { connection } from "next/server";
import { checkDatabaseConnection } from "@/lib/db-health";
import type { DbConnectionStatus } from "@/types/error.types";

export async function checkDbHealthAction(): Promise<DbConnectionStatus> {
  await connection();
  return checkDatabaseConnection();
}
