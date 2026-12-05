import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { getTripTicketsAction } from "@/actions/trip-ticket.actions";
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

  const isTtpReadOnly = session.role === "ttp";
  const shouldLoadSchedule = session.role === "ttp" || session.role === "admin";
  const [vehicles, tripData] = await Promise.all([
    getVehiclesAction(),
    shouldLoadSchedule ? getTripTicketsAction() : Promise.resolve(undefined),
  ]);

  return (
    <VehicleManagementView
      initialVehicles={vehicles}
      isReadOnly={isTtpReadOnly}
      showEventCalendar={session.role === "irp"}
      tripData={tripData}
    />
  );
}
