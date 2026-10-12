import { ExecutiveHeader } from "@/components/dashboard/executive-header";
import { KpiGrid, type KpiItem } from "@/components/dashboard/kpi-grid";
import { DispatchesTable } from "@/components/dashboard/dispatches-table";
import { getDashboardStatsAction } from "@/actions/dashboard.actions";
import { Navigation, Building2, AlertTriangle, Users } from "lucide-react";

export const instant = false;

export default async function DashboardPage() {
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

  return (
    <div className="space-y-6">
      <ExecutiveHeader />
      <KpiGrid items={kpis} />
      <DispatchesTable records={stats.recentDispatches} />
    </div>
  );
}
