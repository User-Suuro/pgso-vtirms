"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { checkDatabaseConnection } from "@/lib/db-health";
import type { DispatchRecord } from "@/types/dashboard.types";

export interface DashboardStats {
  activeDispatches: number;
  totalOffices: number;
  pendingAlerts: number;
  totalUsers: number;
  recentDispatches: DispatchRecord[];
}

export async function getDashboardStatsAction(): Promise<DashboardStats> {
  await connection();
  try {
    const allUsers = await db.query.users.findMany({
      columns: { id: true },
    });
    const allOffices = await db.query.offices.findMany({
      columns: { id: true },
    });

    return {
      activeDispatches: 0,
      totalOffices: allOffices.length,
      pendingAlerts: 0,
      totalUsers: allUsers.length,
      recentDispatches: [],
    };
  } catch (error) {
    console.error("Failed to load dashboard stats:", error);
    const dbStatus = await checkDatabaseConnection();
    if (!dbStatus.isConnected) {
      redirect("/unavailable");
    }
    return {
      activeDispatches: 0,
      totalOffices: 0,
      pendingAlerts: 0,
      totalUsers: 0,
      recentDispatches: [],
    };
  }
}
