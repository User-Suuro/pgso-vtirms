import { UserCheck, ShieldCheck, WarningCircle, Clock, Warning } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent } from "@/components/ui/card";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";
import type { DriverItem } from "@/types/driver.types";

interface DriverKpisProps {
  drivers: DriverItem[];
  isLoading?: boolean;
}

export function DriverKpis({ drivers, isLoading = false }: DriverKpisProps) {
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

  const kpis = [
    {
      label: "Total Certified Drivers",
      value: String(totalDrivers),
      description: "Registered provincial chauffeurs",
      icon: UserCheck,
      color: "text-primary",
      bg: "bg-primary/10 border-primary/20",
    },
    {
      label: "Standby Ready Pool",
      value: String(standby),
      description: "Available for upcoming missions",
      icon: Clock,
      color: "text-blue-600",
      bg: "bg-blue-500/10 border-blue-500/20",
    },
    {
      label: "Active On-Duty",
      value: String(activeOnDuty),
      description: "Dispatched or in transit",
      icon: ShieldCheck,
      color: "text-emerald-600",
      bg: "bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "On Official Leave",
      value: String(onLeave),
      description: onLeave > 0 ? `${onLeave} drivers on temporary leave` : "No drivers currently on leave",
      icon: Warning,
      color: onLeave > 0 ? "text-amber-600" : "text-muted-foreground",
      bg: onLeave > 0 ? "bg-amber-500/10 border-amber-500/20" : "bg-muted/40 border-border",
    },
    {
      label: "License Alerts (< 30 days)",
      value: String(expiringLicenses),
      description:
        expiringLicenses > 0
          ? `${expiringLicenses} driver license renewals needed`
          : "All driver licenses compliant",
      icon: WarningCircle,
      color: expiringLicenses > 0 ? "text-amber-600" : "text-muted-foreground",
      bg:
        expiringLicenses > 0
          ? "bg-amber-500/10 border-amber-500/20"
          : "bg-muted/40 border-border",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {kpis.map((kpi) => {
        const Icon = kpi.icon;
        return (
          <Card key={kpi.label} className="bg-card border-border shadow-2xs">
            <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-muted-foreground truncate">
                  {kpi.label}
                </p>
                <p className="text-2xl font-bold text-foreground font-mono">
                  {kpi.value}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {kpi.description}
                </p>
              </div>
              <div
                className={`size-10 rounded-xl flex items-center justify-center shrink-0 border ${kpi.bg} ${kpi.color}`}
              >
                <Icon className="size-5" />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
