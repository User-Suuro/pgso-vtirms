import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { VehicleManagementView } from "@/components/insurance/vehicles/vehicle-management-view";

export const metadata: Metadata = {
  title: "Vehicle Management | PGSO-VTIRMS",
  description: "Fleet inventory, acquisition categories, maintenance statuses, and registration records.",
};

export const instant = false;

export default async function VehiclesPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "irp" && session.role !== "ttp" && session.role !== "admin") {
    redirect("/unauthorized");
  }

  const vehicles = await getVehiclesAction();

  return (
    <VehicleManagementView
      initialVehicles={vehicles}
      isReadOnly={session.role === "ttp"}
    />
  );
}
