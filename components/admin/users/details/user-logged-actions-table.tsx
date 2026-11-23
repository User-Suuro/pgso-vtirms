"use client";

import { useMemo } from "react";
import { ClockCounterClockwise, Copy, User, Buildings, Car, Key, ShieldCheck, ClipboardText } from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { toast } from "@/lib/toast";
import { formatDateTime } from "@/lib/format-date";
import type { AuditEventItem } from "@/types/audit.types";

interface UserLoggedActionsTableProps {
  loggedActions: AuditEventItem[];
  userName: string;
  isLoading?: boolean;
}

const MODULE_ICONS = {
  users: User,
  offices: Buildings,
  vehicles: Car,
  registration: ShieldCheck,
  security: Key,
};

function formatActionLabel(raw: string): string {
  if (!raw.includes("_")) return raw;
  return raw
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function UserLoggedActionsTable({
  loggedActions,
  userName,
  isLoading = false,
}: UserLoggedActionsTableProps) {
  const columns: DataGridColumn<AuditEventItem>[] = useMemo(
    () => [
      {
        id: "timestamp",
        header: "Timestamp",
        accessorKey: "timestamp",
        sortable: true,
        className: "w-[28%] sm:w-[22%]",
        cell: (row) => {
          const formatted = formatDateTime(row.timestamp);

          return (
            <div className="py-1 min-w-0" title={formatted}>
              <p className="text-xs text-foreground truncate">
                {formatted}
              </p>
            </div>
          );
        },
      },
      {
        id: "module",
        header: "Module",
        headerClassName: "hidden sm:table-cell w-[15%]",
        className: "hidden sm:table-cell w-[15%]",
        cell: (row) => {
          const Icon =
            MODULE_ICONS[row.module as keyof typeof MODULE_ICONS] || ClipboardText;

          return (
            <div className="py-1">
              <Badge
                variant="outline"
                className="capitalize text-[11px] gap-1.5 font-medium py-0.5 px-2 bg-muted/30"
              >
                <Icon className="size-3 text-muted-foreground shrink-0" />
                <span className="truncate">{row.module}</span>
              </Badge>
            </div>
          );
        },
      },
      {
        id: "action",
        header: "Action Recorded",
        accessorKey: "action",
        sortable: true,
        className: "w-[36%] sm:w-[25%]",
        cell: (row) => {
          const displayAction = formatActionLabel(row.action);
          return (
            <div className="py-1 min-w-0" title={row.action}>
              <p className="text-xs font-medium text-foreground truncate">
                {displayAction}
              </p>
            </div>
          );
        },
      },
      {
        id: "details",
        header: "Logged Details / Summary",
        className: "w-[36%] sm:w-[38%]",
        cell: (row) => (
          <div className="py-1 text-xs text-muted-foreground truncate" title={row.details}>
            {row.details}
          </div>
        ),
      },
    ],
    []
  );

  const rowActions: DataGridRowAction<AuditEventItem>[] = useMemo(
    () => [
      {
        id: "copy-id",
        label: "Copy Event ID",
        description: "Copy unique audit event identifier to clipboard.",
        icon: Copy,
        onClick: (row) => {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(row.id);
            toast.success("Event ID copied to clipboard", { description: row.id });
          }
        },
      },
      {
        id: "copy-details",
        label: "Copy Event Details",
        description: "Copy audit event description and parameters to clipboard.",
        icon: Copy,
        onClick: (row) => {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(row.details);
            toast.success("Details copied to clipboard", { description: row.details });
          }
        },
      },
    ],
    []
  );

  return (
    <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
      <CardHeader className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg bg-muted text-muted-foreground border border-border flex items-center justify-center shrink-0">
            <ClockCounterClockwise className="size-4" />
          </div>
          <div>
            <CardTitle className="text-sm sm:text-base font-semibold text-foreground">
              Recent Logged Actions
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Audit trail and operational actions recorded for {userName}
            </p>
          </div>
        </div>

        <Badge variant="outline" className="text-xs font-semibold h-7 px-2.5 self-start sm:self-auto">
          {loggedActions.length} {loggedActions.length === 1 ? "Event" : "Events"}
        </Badge>
      </CardHeader>

      <CardContent className="p-0">
        <DataGrid<AuditEventItem>
          data={loggedActions}
          columns={columns}
          isLoading={isLoading}
          searchKey={(row) => `${row.action} ${row.module} ${row.details} ${row.id}`}
          searchPlaceholder="Search audit events by action, module, or details..."
          pageSize={5}
          pageSizeOptions={[5, 10, 25]}
          preferenceKey="user-logged-actions-table"
          borderless
          tableClassName="w-full table-fixed"
          rowActions={rowActions}
          rowActionTitle={(row) => row.action}
          rowActionSubtitle={(row) =>
            `${row.id} • ${new Date(row.timestamp).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            })}`
          }
          renderActionItemSummary={(row) => (
            <div className="p-3 rounded-lg border border-border bg-muted/20 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-foreground font-mono">{row.action}</span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {new Date(row.timestamp).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">{row.details}</p>
            </div>
          )}
          emptyMessage="No activity recorded for this personnel"
          emptySubMessage="Audit logs and session operations associated with this account will display here."
        />
      </CardContent>
    </Card>
  );
}
