"use client";

import { AuditHeader } from "./audit-header";
import { AuditKpis } from "./audit-kpis";
import { AuditTable } from "./audit-table";
import type { AuditEventItem } from "@/types/audit.types";

interface AuditReportsViewProps {
  events: AuditEventItem[];
  isLoading?: boolean;
}

export function AuditReportsView({ events, isLoading = false }: AuditReportsViewProps) {
  return (
    <div className="space-y-6">
      <AuditHeader events={events} />
      <AuditKpis events={events} isLoading={isLoading} />
      <AuditTable events={events} isLoading={isLoading} />
    </div>
  );
}
