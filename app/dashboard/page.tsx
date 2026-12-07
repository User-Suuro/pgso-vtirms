import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getDashboardStatsAction } from "@/actions/dashboard.actions";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { getIrpBorrowedVerificationQueueAction } from "@/actions/irp-borrowed.actions";
import { getTripTicketsAction } from "@/actions/trip-ticket.actions";
import { getRoDashboardDataAction } from "@/actions/ro.actions";
import { getGoDashboardDataAction } from "@/actions/go.actions";
import { AdminDashboardView } from "@/components/admin/dashboard/admin-dashboard-view";
import { InsuranceDashboardView } from "@/components/insurance/dashboard/insurance-dashboard-view";
import { TtpDashboardView } from "@/components/trip-tickets/dashboard/ttp-dashboard-view";
import { RoDashboardView } from "@/components/ro/dashboard/ro-dashboard-view";
import { RoHeadDashboardView } from "@/components/ro/head/ro-head-dashboard-view";
import { GoDashboardView } from "@/components/go/dashboard/go-dashboard-view";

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
    const [stats, settings] = await Promise.all([
      getDashboardStatsAction(),
      getSystemSettingsAction(),
    ]);
    return <AdminDashboardView stats={stats} settings={settings} />;
  }

  if (session.role === "irp") {
    const [vehicles, borrowedChecks] = await Promise.all([
      getVehiclesAction(),
      getIrpBorrowedVerificationQueueAction(),
    ]);
    return (
      <InsuranceDashboardView
        vehicles={vehicles}
        borrowedChecks={borrowedChecks}
      />
    );
  }

  if (session.role === "ttp") {
    const [tripData, vehicles, settings] = await Promise.all([
      getTripTicketsAction(),
      getVehiclesAction(),
      getSystemSettingsAction(),
    ]);
    return (
      <TtpDashboardView
        tripData={tripData}
        vehicles={vehicles}
        settings={settings}
      />
    );
  }

  if (session.role === "ro") {
    const roData = await getRoDashboardDataAction();
    if (roData.isOfficeHead) {
      return <RoHeadDashboardView data={roData} />;
    }
    return <RoDashboardView data={roData} />;
  }

  if (session.role === "go") {
    const goData = await getGoDashboardDataAction();
    return <GoDashboardView data={goData} />;
  }

  if (session.role === "driver") {
    redirect("/driver");
  }

  redirect("/unauthorized");
}
