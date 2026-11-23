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
      label: "Total Logged Actions",
      value: String(totalEvents),
      description: "Recorded administrative events",
      icon: ClipboardText,
      hasIconBox: true,
    },
    {
      label: "User Accounts Provisioned",
      value: String(userActions),
      description: "Staff & driver credentials issued",
      icon: Users,
      hasIconBox: true,
    },
    {
      label: "Fleet & Compliance Audits",
      value: String(fleetCompliance),
      description: "Vehicle registrations & renewals",
      icon: ShieldWarning,
      hasIconBox: true,
    },
    {
      label: "Security & Access Checks",
      value: String(securityLogs),
      description: "Session authentications & checks",
      icon: Key,
      hasIconBox: true,
    },
  ];

  return <KpiGrid items={kpis} isLoading={isLoading} />;
}
