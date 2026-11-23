import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { getDriverPortalDataAction } from "@/actions/driver-portal.actions";
import { DriverDashboardView } from "@/components/driver/driver-dashboard-view";

export const metadata: Metadata = {
  title: "Driver Portal | PGSO-VTIRMS",
  description:
    "Mobile-first Driver Portal for assigned Trip Tickets, offline itinerary logs, odometer & fuel capture.",
};

export const instant = false;

export default async function DriverDashboardPage() {
  await connection();
  const [session, data] = await Promise.all([
    getSession(),
    getDriverPortalDataAction(),
  ]);

  if (!session || !data) {
    redirect("/unauthorized");
  }

  return <DriverDashboardView initialData={data} userId={session.id} />;
}
