import { NavigationArrow, Buildings, Warning, Users } from "@phosphor-icons/react/dist/ssr";
import { KpiCard, KpiCardSkeleton } from "./kpi-card";
import type { KpiItem } from "@/types/dashboard.types";

export type { KpiItem };

interface KpiGridProps {
  items?: KpiItem[];
  className?: string;
  isLoading?: boolean;
}

export function KpiGridSkeleton({
  count = 4,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}
    >
      {Array.from({ length: count }).map((_, i) => (
        <KpiCardSkeleton key={i} />
      ))}
    </div>
  );
}

const DEFAULT_KPIS: KpiItem[] = [
  {
    label: "Active Dispatches",
    value: "0",
    description: "No missions currently in transit",
    icon: NavigationArrow,
  },
  {
    label: "Requester Offices",
    value: "0",
    description: "Registered requesting offices",
    icon: Buildings,
  },
  {
    label: "LTO / GSIS Renewal Alerts",
    value: "0",
    description: "No pending compliance alerts",
    icon: Warning,
  },
  {
    label: "Total Provisioned Users",
    value: "0",
    description: "Active provincial accounts",
    icon: Users,
  },
];

export function KpiGrid({
  items = DEFAULT_KPIS,
  className = "",
  isLoading = false,
}: KpiGridProps) {
  if (isLoading) {
    return <KpiGridSkeleton count={items.length || 4} className={className} />;
  }

  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}
    >
      {items.map((item) => (
        <KpiCard key={item.label} item={item} />
      ))}
    </div>
  );
}
