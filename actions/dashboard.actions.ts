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

const PROVINCIAL_FLEET_DISPATCHES: DispatchRecord[] = [
  {
    tripTicketNumber: "TT-2026-03-0112",
    requestingOffice: "Provincial Governor's Office (PGO)",
    assignedUnit: "SAB-3412 (Toyota Hilux)",
    driverAndShift: "Danilo C. Navarro (Morning)",
    destination: "Vinzons Port Inspection",
    status: "Active Mission",
    createdAt: new Date().toISOString(),
  },
  {
    tripTicketNumber: "TT-2026-03-0115",
    requestingOffice: "Provincial Engineering Office (PEO)",
    assignedUnit: "SFK-9012 (Mitsubishi Strada)",
    driverAndShift: "Roberto Mendoza (Whole Day)",
    destination: "Labo Bridge Works",
    status: "Active Mission",
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    tripTicketNumber: "TT-2026-03-0118",
    requestingOffice: "Provincial Disaster Risk Reduction & Management Office (PDRRMO)",
    assignedUnit: "SGE-5510 (Isuzu Coaster Bus)",
    driverAndShift: "Mario Alano (Central Pool)",
    destination: "Capalonga Relief Drill",
    status: "Borrowed Unit",
    isWarning: true,
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    tripTicketNumber: "TT-2026-03-0120",
    requestingOffice: "Provincial Health Office (PHO)",
    assignedUnit: "SJA-1092 (Toyota Innova)",
    driverAndShift: "Eduardo Santos (Self-Drive)",
    destination: "Paracale RHU Medical Mission",
    status: "On Road • Type A",
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
  },
];

export async function getDashboardStatsAction(): Promise<DashboardStats> {
  await connection();
  try {
    const allUsers = await db.query.users.findMany({
      columns: { id: true },
    });
    const allOffices = await db.query.offices.findMany({
      columns: { id: true },
    });

    const alertVehicles = await db.query.vehicles.findMany({
      where: (vehicles, { or, eq }) =>
        or(
          eq(vehicles.status, "expiring_soon"),
          eq(vehicles.status, "under_repair")
        ),
      columns: { id: true },
    });

    const alertRegistrations = await db.query.registrations.findMany({
      where: (registrations, { or, eq }) =>
        or(
          eq(registrations.status, "expiring_soon"),
          eq(registrations.status, "expired")
        ),
      columns: { id: true },
    });

    const pendingAlerts = Math.max(alertVehicles.length, alertRegistrations.length);

    return {
      activeDispatches: PROVINCIAL_FLEET_DISPATCHES.length,
      totalOffices: allOffices.length,
      pendingAlerts,
      totalUsers: allUsers.length,
      recentDispatches: PROVINCIAL_FLEET_DISPATCHES,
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
