import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";
import {
  Navigation,
  TrendingUp,
  AlertTriangle,
  Users,
} from "lucide-react";
import type { KpiItem } from "@/types/dashboard.types";

export type { KpiItem };

interface KpiGridProps {
  items?: KpiItem[];
  className?: string;
}

const DEFAULT_KPIS: KpiItem[] = [
  {
    label: "Active Dispatches",
    value: "14",
    description: "Across 8 Capitol Offices Today",
    icon: Navigation,
  },
  {
    label: "Fleet Utilization Rate",
    value: "78.2%",
    description: "38 of 48 Provincial Assets Active",
    icon: TrendingUp,
  },
  {
    label: "LTO / GSIS Renewal Alerts",
    value: "4",
    description: "Due for LTO OR/CR within 60 Days",
    icon: AlertTriangle,
    isAlert: true,
  },
  {
    label: "Total Provisioned Users",
    value: "68",
    description: "Covering all 15 Capitol Offices",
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

function KpiCard({ item }: { item: KpiItem }) {
  const Icon = item.icon || Navigation;

  return (
    <Card className="border-border bg-card shadow-2xs transition-all duration-150 hover:shadow-xs flex flex-col justify-between p-4 sm:p-5">
      <CardHeader className="p-0 flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-semibold text-muted-foreground">
          {item.label}
        </CardTitle>
        <div className="flex items-center gap-2 shrink-0">
          {item.isAlert && <AlertIndicator />}
          <Icon
            className={`size-4 ${
              item.isAlert ? "text-warning" : "text-muted-foreground"
            }`}
          />
        </div>
      </CardHeader>

      <CardContent className="p-0 space-y-1 pt-1">
        <div className="text-3xl font-extrabold tracking-tight text-foreground font-mono tabular-nums">
          {item.value}
        </div>
        <CardDescription className="text-xs text-muted-foreground">
          {item.description}
        </CardDescription>
      </CardContent>
    </Card>
  );
}

function AlertIndicator() {
  return (
    <span
      className="size-2 rounded-full bg-warning inline-block"
      title="Needs attention"
    />
  );
}
