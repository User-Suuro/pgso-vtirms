"use client";

import { ClipboardText, Eye, Copy, ShieldCheck, User, Buildings, Car, Key } from "@phosphor-icons/react/dist/ssr";
import { DataGrid, type DataGridColumn, type DataGridRowAction } from "@/components/shared/data-grid";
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
      header: "Timestamp",
      accessorKey: "timestamp",
      sortable: true,
      className: "w-[30%] sm:w-[20%]",
      cell: (row: AuditEventItem) => {
        const formatted = formatDateTime(row.timestamp);

        return (
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-bold text-foreground font-mono truncate">
              {formatted}
            </p>
            <p className="text-[10px] text-muted-foreground font-mono truncate">
              {row.id}
            </p>
          </div>
        );
      },
    },
    {
      id: "action",
      header: "Action & Module",
      accessorKey: "action",
      sortable: true,
      className: "w-[40%] sm:w-[26%]",
      cell: (row: AuditEventItem) => {
        const iconMap = {
          users: User,
          offices: Buildings,
          vehicles: Car,
          registration: ShieldCheck,
          security: Key,
        };
        const Icon = iconMap[row.module] || ClipboardText;

        return (
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-foreground truncate">
              {row.action}
            </p>
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground capitalize">
              <Icon className="size-3 shrink-0" />
              <span>{row.module}</span>
            </div>
          </div>
        );
      },
    },
    {
      id: "actor",
      header: "Performed By & Target",
      headerClassName: "hidden md:table-cell",
      className: "hidden md:table-cell w-[24%]",
      cell: (row: AuditEventItem) => (
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold text-foreground truncate">
            {row.performedBy}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            Target: {row.targetEntity}
          </p>
        </div>
      ),
    },
    {
      id: "details",
      header: "Details",
      headerClassName: "hidden lg:table-cell",
      className: "hidden lg:table-cell w-[20%]",
      cell: (row: AuditEventItem) => (
        <p className="text-[11px] text-muted-foreground truncate">
          {row.details}
        </p>
      ),
    },
    {
      id: "severity",
      header: "Severity",
      align: "right",
      headerClassName: "text-right w-[30%] sm:w-[10%]",
      className: "text-right w-[30%] sm:w-[10%]",
      cell: (row: AuditEventItem) => {
        if (row.severity === "critical") {
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <span className="size-1.5 rounded-full bg-rose-500" />
              <span>Critical</span>
            </span>
          );
        }
        if (row.severity === "warning") {
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600">
              <span className="size-1.5 rounded-full bg-amber-500" />
              <span>Notice</span>
            </span>
          );
        }
        if (row.severity === "success") {
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span>Verified</span>
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-muted-foreground/60" />
            <span>Info</span>
          </span>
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
      pageSize={25}
    />
  );
}
