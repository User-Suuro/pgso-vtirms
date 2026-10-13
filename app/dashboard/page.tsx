import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getDashboardStatsAction } from "@/actions/dashboard.actions";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { AppShell } from "@/components/layout/app-shell";
import { AdminDashboardView } from "@/components/admin/dashboard/admin-dashboard-view";
import { InsuranceDashboardView } from "@/components/insurance/dashboard/insurance-dashboard-view";

export const metadata: Metadata = {
  title: "Dashboard | PGSO-VTIRMS",
  description: "Fleet Management, Trip Tickets, Insurance and Registration Monitoring System",
};

export const instant = false;

export default async function DashboardPage() {
  await connection();

  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    redirect("/unavailable");
  }

  const session = await getSession();
  if (!session) {
    redirect("/");
  }

  // Role-based Dashboard routing: Administrator vs Insurance Officer
  if (session.role === "admin") {
    const stats = await getDashboardStatsAction();

    return (
      <AppShell session={session}>
        <AdminDashboardView stats={stats} />
      </AppShell>
    );
  }

  if (session.role === "irp") {
    const vehicles = await getVehiclesAction();

    return (
      <AppShell session={session}>
        <InsuranceDashboardView vehicles={vehicles} />
      </AppShell>
    );
  }

  redirect("/unauthorized");
}
