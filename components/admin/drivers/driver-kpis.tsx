import { UserCheck, ShieldCheck, WarningCircle, Clock, Warning } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent } from "@/components/ui/card";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";
import type { DriverItem } from "@/types/driver.types";

export type DriverKpiFilter = "all" | "standby" | "on_duty" | "on_leave" | "license_alert";

interface DriverKpisProps {
  drivers: DriverItem[];
  isLoading?: boolean;
  activeFilter?: DriverKpiFilter;
  onFilterSelect?: (filter: DriverKpiFilter) => void;
}

export function DriverKpis({
  drivers,
  isLoading = false,
  activeFilter = "all",
  onFilterSelect,
}: DriverKpisProps) {
  if (isLoading) {
    return <KpiGridSkeleton count={5} />;
  }
  const totalDrivers = drivers.length;
  const activeOnDuty = drivers.filter((d) => d.dutyStatus === "on_duty").length;
  const onLeave = drivers.filter((d) => d.dutyStatus === "on_leave").length;
  const standby = drivers.filter(
    (d) => d.dutyStatus === "standby" || (!d.dutyStatus && d.isActive)
  ).length;
  const expiringLicenses = drivers.filter(
    (d) => d.licenseStatus === "expiring_soon" || d.licenseStatus === "expired"
  ).length;

  const kpis: {
    key: DriverKpiFilter;
    label: string;
    value: string;
    description: string;
    icon: typeof UserCheck;
  }[] = [
    {
      key: "all",
      label: "Total Drivers",
      value: String(totalDrivers),
      description: "All registered drivers",
      icon: UserCheck,
    },
    {
      key: "standby",
      label: "Available (Standby)",
      value: String(standby),
      description: "Ready for trips",
      icon: Clock,
    },
    {
      key: "on_duty",
      label: "On Trip",
      value: String(activeOnDuty),
      description: "Currently assigned or out",
      icon: ShieldCheck,
    },
    {
      key: "on_leave",
      label: "On Leave",
      value: String(onLeave),
      description: onLeave > 0 ? `${onLeave} currently on leave` : "No drivers on leave",
      icon: Warning,
    },
    {
      key: "license_alert",
      label: "License Alerts",
      value: String(expiringLicenses),
      description:
        expiringLicenses > 0
          ? `${expiringLicenses} expiring or expired`
          : "All licenses valid",
      icon: WarningCircle,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {kpis.map((kpi) => {
        const Icon = kpi.icon;
        const isActive = activeFilter === kpi.key && kpi.key !== "all";
        return (
          <button
            key={kpi.key}
            type="button"
            onClick={() => onFilterSelect?.(activeFilter === kpi.key ? "all" : kpi.key)}
            className="text-left group cursor-pointer focus:outline-none"
          >
            <Card
              className={`bg-card shadow-2xs transition-all h-full ${
                isActive
                  ? "border-primary ring-1 ring-primary/30 bg-primary/5"
                  : "border-border hover:border-primary/40 hover:bg-muted/20"
              }`}
            >
              <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-muted-foreground truncate group-hover:text-foreground">
                    {kpi.label}
                  </p>
                  <p className="text-2xl font-bold text-foreground font-mono">
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {kpi.description}
                  </p>
                </div>
                <div className="size-8 rounded-lg flex items-center justify-center shrink-0 border border-primary/15 bg-primary/10 text-primary">
                  <Icon className="size-4" />
                </div>
              </CardContent>
            </Card>
          </button>
        );
      })}
    </div>
  );
}
