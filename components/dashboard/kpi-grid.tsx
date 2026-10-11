import {
  Navigation,
  Building2,
  AlertTriangle,
  Users,
} from "lucide-react";
import { KpiCard } from "@/components/dashboard/kpi-card";
import type { KpiItem } from "@/types/dashboard.types";

export type { KpiItem };

interface KpiGridProps {
  items?: KpiItem[];
  className?: string;
}

const DEFAULT_KPIS: KpiItem[] = [
  {
    label: "Active Dispatches",
    value: "0",
    description: "No missions currently in transit",
    icon: Navigation,
  },
  {
    label: "Registered Capitol Offices",
    value: "0",
    description: "Provincial departments & units",
    icon: Building2,
  },
  {
    label: "LTO / GSIS Renewal Alerts",
    value: "0",
    description: "No pending compliance alerts",
    icon: AlertTriangle,
  },
  {
    label: "Total Provisioned Users",
    value: "0",
    description: "Active provincial accounts",
    icon: Users,
  },
];

export function KpiGrid({ items = DEFAULT_KPIS, className = "" }: KpiGridProps) {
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
