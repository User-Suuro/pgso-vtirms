import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getDriversAction } from "@/actions/driver.actions";
import { DriverManagementView } from "@/components/admin/drivers/driver-management-view";

export const metadata: Metadata = {
  title: "Driver Management | PGSO-VTIRMS",
  description:
    "Directory of certified provincial motorpool drivers and authorized vehicle chauffeurs.",
};

export const instant = false;

export default async function DriversPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }
  if (session.role !== "admin") {
    redirect("/unauthorized");
  }

  const drivers = await getDriversAction();

  return <DriverManagementView initialDrivers={drivers} />;
}
