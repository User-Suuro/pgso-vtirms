"use client";

import { NavigationArrow, Buildings, Warning, Users } from "@phosphor-icons/react/dist/ssr";
import { ExecutiveHeader } from "./executive-header";
import { DispatchesTable } from "./dispatches-table";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import type { DashboardStats } from "@/actions/dashboard.actions";

interface AdminDashboardViewProps {
  stats: DashboardStats;
  isLoading?: boolean;
}

export function AdminDashboardView({ stats, isLoading = false }: AdminDashboardViewProps) {
  const kpis: KpiItem[] = [
    {
      label: "Active Dispatches",
      value: String(stats.activeDispatches),
      description:
        stats.activeDispatches > 0
          ? `${stats.activeDispatches} missions in transit`
          : "No active missions in transit",
      icon: NavigationArrow,
    },
    {
      label: "Requester Offices",
      value: String(stats.totalOffices),
      description:
        stats.totalOffices > 0
          ? `${stats.totalOffices} registered requesting offices`
          : "No requester offices registered",
      icon: Buildings,
    },
    {
      label: "LTO / GSIS Renewal Alerts",
      value: String(stats.pendingAlerts),
      description: "No pending compliance alerts",
      icon: Warning,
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
      <KpiGrid items={kpis} isLoading={isLoading} />
      <DispatchesTable records={stats.recentDispatches} isLoading={isLoading} />
    </div>
  );
}
