"use client";

import {
  ClipboardList,
  Eye,
  Copy,
  ShieldCheck,
  AlertTriangle,
  Info,
  Clock,
  User,
  Building2,
  Car,
  KeyRound,
} from "lucide-react";
import { DataGrid, type DataGridColumn, type DataGridRowAction } from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/toast";
import { formatDateTime } from "@/lib/format-date";
import type { AuditEventItem } from "@/types/audit.types";

interface AuditTableProps {
  events: AuditEventItem[];
  isLoading?: boolean;
}

export function AuditTable({ events, isLoading = false }: AuditTableProps) {
  const columns: DataGridColumn<AuditEventItem>[] = [
    {
      id: "timestamp",
      header: "Date Created & Event ID",
      accessorKey: "timestamp",
      sortable: true,
      cell: (row: AuditEventItem) => {
        const formatted = formatDateTime(row.timestamp);

        return (
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-foreground font-mono">
              {formatted}
            </p>
            <p className="text-[10px] text-muted-foreground font-mono">
              {row.id}
            </p>
          </div>
        );
      },
    },
    {
      id: "module",
      header: "Module / Category",
      cell: (row: AuditEventItem) => {
        const iconMap = {
          users: User,
          offices: Building2,
          vehicles: Car,
          registration: ShieldCheck,
          security: KeyRound,
        };
        const Icon = iconMap[row.module] || ClipboardList;

        return (
          <Badge variant="outline" className="capitalize text-[11px] gap-1.5 font-semibold">
            <Icon className="size-3" />
            <span>{row.module}</span>
          </Badge>
        );
      },
    },
    {
      id: "action",
      header: "Action Recorded",
      accessorKey: "action",
      sortable: true,
      cell: (row: AuditEventItem) => (
        <p className="text-xs font-mono font-bold text-foreground truncate max-w-[220px]">
          {row.action}
        </p>
      ),
    },
    {
      id: "actor",
      header: "Performed By",
      cell: (row: AuditEventItem) => (
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">
            {row.performedBy}
          </p>
        </div>
      ),
    },
    {
      id: "targetEntity",
      header: "Target Entity",
      cell: (row: AuditEventItem) => (
        <div className="min-w-0">
          <p className="text-xs font-medium text-foreground truncate max-w-[180px]">
            {row.targetEntity}
          </p>
        </div>
      ),
    },
    {
      id: "details",
      header: "Details / Payload Summary",
      cell: (row: AuditEventItem) => (
        <p className="text-[11px] text-muted-foreground line-clamp-1 max-w-[280px]">
          {row.details}
        </p>
      ),
    },
    {
      id: "severity",
      header: "Severity",
      cell: (row: AuditEventItem) => {
        if (row.severity === "critical") {
          return (
            <Badge variant="destructive" className="text-[10px] gap-1">
              <AlertTriangle className="size-3" />
              <span>Critical</span>
            </Badge>
          );
        }
        if (row.severity === "warning") {
          return (
            <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-300 gap-1 font-semibold">
              <Clock className="size-3" />
              <span>Notice</span>
            </Badge>
          );
        }
        if (row.severity === "success") {
          return (
            <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-300 gap-1 font-semibold">
              <ShieldCheck className="size-3" />
              <span>Verified</span>
            </Badge>
          );
        }
        return (
          <Badge variant="secondary" className="text-[10px] gap-1">
            <Info className="size-3" />
            <span>Info</span>
          </Badge>
        );
      },
    },
  ];

  const rowActions: DataGridRowAction<AuditEventItem>[] = [
    {
      id: "inspect-payload",
      label: "Inspect Audit Event Details",
      description: "View full recorded audit log metadata, actor, and target details",
      icon: Eye,
      onClick: (event: AuditEventItem) => {
        toast.info(`Event: ${event.action} (${event.id})`, {
          description: `${event.details} • By: ${event.performedBy}`,
        });
      },
    },
    {
      id: "copy-ref",
      label: "Copy Event ID Reference",
      description: "Copy reference tracking ID to clipboard",
      icon: Copy,
      onClick: (event: AuditEventItem) => {
        navigator.clipboard.writeText(event.id);
        toast.success("Event ID copied to clipboard", {
          description: event.id,
        });
      },
    },
  ];

  return (
    <DataGrid
      data={events}
      columns={columns}
      isLoading={isLoading}
      getRowKey={(e) => e.id}
      searchKey={(e) => `${e.action} ${e.performedBy} ${e.targetEntity} ${e.details}`}
      searchPlaceholder="Search audit log by action, actor, target entity, details..."
      rowActions={rowActions}
      rowActionTitle={(e) => `${e?.action || "Audit Event"} — ${e?.id || ""}`}
      rowActionSubtitle={(e) =>
        `By: ${e?.performedBy || "System"} • Target: ${e?.targetEntity || "N/A"}`
      }
      emptyMessage="No Audit Events Recorded"
      emptySubMessage="Administrative operations and compliance actions will appear here."
      preferenceKey="pgso-vtirms-audit-preferences"
      pageSize={10}
      pageSizeOptions={[5, 10, 25, 50]}
    />
  );
}
