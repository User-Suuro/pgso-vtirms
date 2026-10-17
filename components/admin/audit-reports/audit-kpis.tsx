import { ClipboardText, Users, ShieldWarning, Key } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent } from "@/components/ui/card";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";
import type { AuditEventItem } from "@/types/audit.types";

interface AuditKpisProps {
  events: AuditEventItem[];
  isLoading?: boolean;
}

export function AuditKpis({ events, isLoading = false }: AuditKpisProps) {
  if (isLoading) {
    return <KpiGridSkeleton count={4} />;
  }
  const totalEvents = events.length;
  const userActions = events.filter((e) => e.module === "users").length;
  const fleetCompliance = events.filter(
    (e) => e.module === "vehicles" || e.module === "registration"
  ).length;
  const securityLogs = events.filter((e) => e.module === "security").length;

  const kpis = [
    {
      label: "Total Logged Actions",
      value: String(totalEvents),
      description: "Recorded administrative events",
      icon: ClipboardText,
      color: "text-primary",
      bg: "bg-primary/10 border-primary/20",
    },
    {
      label: "User Accounts Provisioned",
      value: String(userActions),
      description: "Staff & driver credentials issued",
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-500/10 border-blue-500/20",
    },
    {
      label: "Fleet & Compliance Audits",
      value: String(fleetCompliance),
      description: "Vehicle registrations & renewals",
      icon: ShieldWarning,
      color: "text-emerald-600",
      bg: "bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "Security & Access Checks",
      value: String(securityLogs),
      description: "Session authentications & checks",
      icon: Key,
      color: "text-primary",
      bg: "bg-primary/10 border-primary/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map((kpi) => {
        const Icon = kpi.icon;
        return (
          <Card key={kpi.label} className="bg-card border-border shadow-2xs">
            <CardContent className="p-4 sm:p-6 flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">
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
