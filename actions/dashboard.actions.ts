"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";
import { eq, desc, inArray } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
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

    // Query real active dispatches from the database
    const [activeTtCountRows, activeTtRows] = await Promise.all([
      db
        .select({ id: schema.tripTickets.id })
        .from(schema.tripTickets)
        .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"])),
      db
        .select({
          tt: schema.tripTickets,
          req: schema.tripRequests,
          veh: schema.vehicles,
          drv: schema.users,
        })
        .from(schema.tripTickets)
        .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
        .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
        .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
        .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"]))
        .orderBy(desc(schema.tripTickets.createdAt))
        .limit(10),
    ]);

    const recentDispatches: DispatchRecord[] = activeTtRows.map(({ tt, req, veh, drv }) => ({
      tripTicketNumber: tt.tripTicketNumber,
      requestingOffice: req.requestingOffice,
      assignedUnit: veh
        ? `${veh.plateNo} (${veh.brand} ${veh.model})`
        : req.borrowedPlateNo || "External Asset",
      driverAndShift: drv ? drv.fullName : req.borrowedDriverName || "Designated Chauffeur",
      destination: tt.destination,
      status: tt.status === "in_transit" ? "In-Transit on Mission" : "Scheduled / Dispatched",
      createdAt: tt.createdAt ? new Date(tt.createdAt).toISOString() : new Date().toISOString(),
    }));

    return {
      activeDispatches: activeTtCountRows.length,
      totalOffices: allOffices.length,
      pendingAlerts,
      totalUsers: allUsers.length,
      recentDispatches,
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
