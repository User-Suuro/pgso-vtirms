"use client";

import { AuditHeader } from "./audit-header";
import { AuditKpis } from "./audit-kpis";
import { AuditTable } from "./audit-table";
import type { AuditEventItem } from "@/types/audit.types";

interface AuditReportsViewProps {
  events: AuditEventItem[];
}

export function AuditReportsView({ events }: AuditReportsViewProps) {
  return (
    <div className="space-y-6">
      <AuditHeader />
      <AuditKpis events={events} />
      <AuditTable events={events} />
    </div>
  );
}
