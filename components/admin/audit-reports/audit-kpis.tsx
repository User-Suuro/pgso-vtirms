import { ClipboardText, Users, ShieldWarning, Key } from "@phosphor-icons/react/dist/ssr";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import type { AuditEventItem } from "@/types/audit.types";

interface AuditKpisProps {
  events: AuditEventItem[];
  isLoading?: boolean;
}

export function AuditKpis({ events, isLoading = false }: AuditKpisProps) {
  const totalEvents = events.length;
  const userActions = events.filter((e) => e.module === "users").length;
  const fleetCompliance = events.filter(
    (e) => e.module === "vehicles" || e.module === "registration"
  ).length;
  const securityLogs = events.filter((e) => e.module === "security").length;

  const kpis: KpiItem[] = [
    {
      label: "Logged Actions",
      value: String(totalEvents),
      description: "Recorded system activity",
      icon: ClipboardText,
      hasIconBox: true,
      href: "#audit-logs-table",
    },
    {
      label: "Accounts Updated",
      value: String(userActions),
      description: "User and driver accounts",
      icon: Users,
      hasIconBox: true,
      href: "/users",
    },
    {
      label: "Vehicle & Compliance Updates",
      value: String(fleetCompliance),
      description: "LTO registrations and GSIS renewals",
      icon: ShieldWarning,
      hasIconBox: true,
      href: "/vehicles",
    },
    {
      label: "Login & Security Checks",
      value: String(securityLogs),
      description: "Sign-ins and access checks",
      icon: Key,
      hasIconBox: true,
    },
  ];

  return <KpiGrid items={kpis} isLoading={isLoading} />;
}
