import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getDashboardStatsAction } from "@/actions/dashboard.actions";
import { getVehiclesAction } from "@/actions/vehicle.actions";
import { TopHeader } from "@/components/layout/top-header";
import { Navbar } from "@/components/layout/navbar";
import { DEFAULT_ADMIN_NAV_LINKS, IRP_NAV_LINKS } from "@/types/dashboard.types";
import { ExecutiveHeader } from "@/components/dashboard/executive-header";
import { KpiGrid, type KpiItem } from "@/components/dashboard/kpi-grid";
import { DispatchesTable } from "@/components/dashboard/dispatches-table";
import { InsuranceDashboardView } from "@/components/dashboard/insurance-dashboard-view";
import { Navigation, Building2, AlertTriangle, Users } from "lucide-react";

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

    const kpis: KpiItem[] = [
      {
        label: "Active Dispatches",
        value: String(stats.activeDispatches),
        description:
          stats.activeDispatches > 0
            ? `${stats.activeDispatches} missions in transit`
            : "No active missions in transit",
        icon: Navigation,
      },
      {
        label: "Requester Offices",
        value: String(stats.totalOffices),
        description:
          stats.totalOffices > 0
            ? `${stats.totalOffices} registered requesting offices`
            : "No requester offices registered",
        icon: Building2,
      },
      {
        label: "LTO / GSIS Renewal Alerts",
        value: String(stats.pendingAlerts),
        description: "No pending compliance alerts",
        icon: AlertTriangle,
      },
      {
        label: "Total Provisioned Users",
        value: String(stats.totalUsers),
        description:
          stats.totalUsers > 0
            ? `${stats.totalUsers} registered provincial accounts`
            : "No staff provisioned yet",
        icon: Users,
      },
    ];

    const adminUser = {
      name: session.fullName,
      role: "Administrator",
      avatarText: session.fullName.slice(0, 2).toUpperCase(),
    };

    return (
      <div className="min-h-screen bg-background flex flex-col font-sans">
        <TopHeader user={adminUser} notificationCount={0} />
        <Navbar links={DEFAULT_ADMIN_NAV_LINKS} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 max-w-7xl w-full mx-auto">
          <div className="space-y-6">
            <ExecutiveHeader />
            <KpiGrid items={kpis} />
            <DispatchesTable records={stats.recentDispatches} />
          </div>
        </main>
      </div>
    );
  }

  if (session.role === "irp") {
    const vehicles = await getVehiclesAction();

    const irpUser = {
      name: session.fullName,
      role: "Insurance & Registration",
      avatarText: session.fullName.slice(0, 2).toUpperCase(),
    };

    return (
      <div className="min-h-screen bg-background flex flex-col font-sans">
        <TopHeader user={irpUser} notificationCount={3} />
        <Navbar links={IRP_NAV_LINKS} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 max-w-7xl w-full mx-auto">
          <InsuranceDashboardView vehicles={vehicles} />
        </main>
      </div>
    );
  }

  redirect("/unauthorized");
}
