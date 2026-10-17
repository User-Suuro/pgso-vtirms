import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import {
  getDriversAction,
  getDispatchScheduleAction,
} from "@/actions/driver.actions";
import { DriverManagementView } from "@/components/admin/drivers/driver-management-view";

export const metadata: Metadata = {
  title: "Driver Management | PGSO-VTIRMS",
  description:
    "Directory of certified provincial motorpool drivers, LTO professional qualifications, and fleet dispatch schedule.",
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
  if (session.role !== "admin" && session.role !== "ttp") {
    redirect("/unauthorized");
  }

  const [drivers, scheduleData] = await Promise.all([
    getDriversAction(),
    getDispatchScheduleAction(),
  ]);

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <DriverManagementView
        initialDrivers={drivers}
        scheduleData={scheduleData}
        isReadOnly={session.role === "ttp"}
      />
    </main>
  );
}
