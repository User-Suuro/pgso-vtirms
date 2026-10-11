"use server";

import { db } from "@/db";
import type { DispatchRecord } from "@/types/dashboard.types";

export interface DashboardStats {
  activeDispatches: number;
  totalOffices: number;
  pendingAlerts: number;
  totalUsers: number;
  recentDispatches: DispatchRecord[];
}

export async function getDashboardStatsAction(): Promise<DashboardStats> {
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
    return {
      activeDispatches: 0,
      totalOffices: 0,
      pendingAlerts: 0,
      totalUsers: 0,
      recentDispatches: [],
    };
  }
}
