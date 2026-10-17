"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Buildings, Copy, Users, ArrowSquareOut, ShieldWarning, Clock, UserCheck, UserMinus, GearSix } from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { toast } from "@/lib/toast";
import {
  getUserActivityStatus,
  formatSpecificLoginTime,
  getOfficeShortName,
} from "@/lib/format-last-active";
import { toggleUserStatusAction } from "@/actions/user.actions";
import { InactivityPolicyModal } from "./inactivity-policy-modal";
import { formatDate } from "@/lib/format-date";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import type { users } from "@/db/schema";

type UserRecord = typeof users.$inferSelect;

interface UserTableSectionProps {
  users: UserRecord[];
  initialInactivityThreshold?: number;
  isLoading?: boolean;
}

const ROLE_METAS: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline"; badgeStyle?: string }
> = {
  admin: {
    label: "System Admin",
    variant: "default",
    badgeStyle: "bg-primary text-primary-foreground font-semibold",
  },
  ro: {
    label: "Requesting Office (RO)",
    variant: "secondary",
    badgeStyle: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20 font-semibold",
  },
  ttp: {
    label: "Trip Dispatcher (TTP)",
    variant: "default",
    badgeStyle: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 font-semibold",
  },
  irp: {
    label: "Insurance & LTO (IRP)",
    variant: "secondary",
    badgeStyle: "bg-primary/10 text-primary border-primary/20 font-semibold",
  },
  driver: {
    label: "Motorpool Driver",
    variant: "outline",
    badgeStyle: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20 font-semibold",
  },
};

export function UserTableSection({
  users,
  initialInactivityThreshold = 7,
  isLoading = false,
}: UserTableSectionProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [inactivityThreshold, setInactivityThreshold] = useState<number>(
    initialInactivityThreshold
  );
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState<boolean>(false);

  async function handleToggleStatus(userId: number, targetActive: boolean, fullName: string) {
    try {
      const res = await toggleUserStatusAction(userId, targetActive);
      if (!res.success) {
        toast.error("Status Update Failed", {
          description: res.error || "Unable to modify account state.",
        });
        return;
      }

      toast.success(
        targetActive ? "Account Reactivated" : "Account Deactivated",
        {
          description: `${fullName} is now ${
            targetActive ? "authorized to access" : "restricted from accessing"
          } the provincial portal.`,
        }
      );
      startTransition(() => {
        router.refresh();
      });
    } catch (err: unknown) {
      toast.error("Error", {
        description: err instanceof Error ? err.message : "Failed to change user status.",
      });
    }
  }

  const columns: DataGridColumn<UserRecord>[] = useMemo(
    () => [
      {
        id: "employee",
        header: "Personnel",
        sortable: true,
        accessorKey: "fullName",
        className: "w-[22%]",
        cell: (u) => (
          <div className="space-y-0.5 py-1 min-w-0">
            <Link
              href={`/users/${encodeURIComponent(u.employeeId)}`}
              onClick={(e) => e.stopPropagation()}
              className="font-semibold text-xs sm:text-sm text-foreground hover:text-primary transition-colors text-left block truncate cursor-pointer"
              title={`View ${u.fullName}'s profile`}
            >
              {u.fullName}
            </Link>
            <p className="text-[11px] text-muted-foreground font-mono truncate">
              {u.employeeId}
            </p>
          </div>
        ),
      },
      {
        id: "role",
        header: "Role",
        sortable: true,
        accessorKey: "role",
        className: "w-[15%]",
        cell: (u) => {
          const meta = ROLE_METAS[u.role] || {
            label: u.role.toUpperCase(),
            variant: "outline" as const,
          };
          return (
            <div className="py-1">
              <Badge
                variant={meta.variant}
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md truncate max-w-full ${
                  meta.badgeStyle || ""
                }`}
              >
                {meta.label}
              </Badge>
            </div>
          );
        },
      },
      {
        id: "office",
        header: "Department",
        sortable: true,
        accessorKey: "capitolOffice",
        className: "w-[15%]",
        cell: (u) => {
          const shortCode = getOfficeShortName(u.capitolOffice);
          return (
            <div
              className="flex items-center gap-1.5 py-1 text-xs text-foreground font-medium truncate"
              title={u.capitolOffice}
            >
              <Buildings className="size-3.5 text-muted-foreground shrink-0" />
              <span className="truncate">{shortCode}</span>
            </div>
          );
        },
      },
      {
        id: "contact",
        header: "Official Email",
        className: "w-[18%]",
        cell: (u) => (
          <div className="py-1 text-xs text-muted-foreground font-mono truncate" title={u.email}>
            {u.email}
          </div>
        ),
      },
      {
        id: "createdAt",
        header: "Date Created",
        accessorKey: "createdAt",
        sortable: true,
        className: "w-[14%]",
        cell: (u) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDate(u.createdAt)}
          </span>
        ),
      },
      {
        id: "lastLogin",
        header: "Last Login",
        align: "right",
        headerClassName: "text-right w-[16%]",
        className: "text-right w-[16%]",
        cell: (u) => {
          const activity = getUserActivityStatus(u, inactivityThreshold);
          const specificTime = formatSpecificLoginTime(u.lastActiveAt);

          if (activity.isInactive) {
            return (
              <div
                className="flex items-center justify-end gap-1.5 py-1 text-xs font-semibold text-destructive"
                title={
                  activity.isPolicyExceeded
                    ? `Last login: ${specificTime} (Exceeded ${inactivityThreshold}-day threshold)`
                    : "Account deactivated by administrator"
                }
              >
                <ShieldWarning className="size-3.5 shrink-0" />
                <span>Inactive</span>
              </div>
            );
          }

          return (
            <div
              className="py-1 text-xs font-mono text-foreground/90 truncate"
              title={u.lastActiveAt ? `Last active: ${specificTime}` : "No recorded login session"}
            >
              {u.lastActiveAt ? specificTime : "Never"}
            </div>
          );
        },
      },
    ],
    [inactivityThreshold]
  );

  const rowActions: DataGridRowAction<UserRecord>[] = useMemo(
    () => [
      {
        id: "view-profile",
        label: "View Full Profile & Logged Actions",
        description: "Open dedicated personnel page with credentials, department assignment, and audit history.",
        icon: ArrowSquareOut,
        onClick: (u) => {
          startRouteProgress();
          router.push(`/users/${encodeURIComponent(u.employeeId)}`);
        },
      },
      {
        id: "deactivate-user",
        label: "Deactivate Account",
        description: "Suspend credentials and flag user as inactive in directory.",
        icon: UserMinus,
        variant: "destructive",
        hidden: (u) => !u.isActive,
        onClick: (u) => handleToggleStatus(u.id, false, u.fullName),
      },
      {
        id: "reactivate-user",
        label: "Reactivate Account",
        description: "Restore active credentials and access to the provincial system.",
        icon: UserCheck,
        variant: "default",
        hidden: (u) => u.isActive,
        onClick: (u) => handleToggleStatus(u.id, true, u.fullName),
      },
      {
        id: "copy-email",
        label: "Copy Official Email Address",
        description: "Copy user's official email address to clipboard.",
        icon: Copy,
        onClick: (u) => {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(u.email);
            toast.success("Email copied", { description: u.email });
          }
        },
      },
      {
        id: "copy-id",
        label: "Copy Employee ID",
        description: "Copy provincial employee ID to clipboard.",
        icon: Copy,
        onClick: (u) => {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(u.employeeId);
            toast.success("Employee ID copied", { description: u.employeeId });
          }
        },
      },
    ],
    [handleToggleStatus, router]
  );

  return (
    <>
      <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
        <CardHeader className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
              <Users className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Personnel Directory
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Registered provincial fleet users, department liaisons, and dispatchers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPolicyModalOpen(true)}
              className="h-8 gap-1.5 text-xs font-semibold cursor-pointer border-border hover:bg-muted/40"
              title="Configure account inactivity threshold policy"
            >
              <Clock className="size-3.5 text-muted-foreground" />
              <span>
                Policy: {inactivityThreshold === 7 ? "1 Week" : `${inactivityThreshold}d`}
              </span>
              <GearSix className="size-3 text-muted-foreground ml-0.5" />
            </Button>

            <Badge variant="outline" className="text-xs font-semibold h-8 px-2.5">
              {users.length} {users.length === 1 ? "User" : "Users"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <DataGrid<UserRecord>
            data={users}
            columns={columns}
            isLoading={isLoading}
            searchKey={(u) =>
              `${u.fullName} ${u.employeeId} ${u.email} ${u.capitolOffice} ${getOfficeShortName(u.capitolOffice)} ${u.role}`
            }
            searchPlaceholder="Filter personnel by name, employee ID, role, or department..."
            pageSize={5}
            pageSizeOptions={[5, 10, 25, 50]}
            preferenceKey="users-table"
            borderless
            tableClassName="w-full table-fixed"
            rowActions={rowActions}
            rowActionTitle={(u) => `${u.fullName} (${u.employeeId})`}
            rowActionSubtitle={(u) =>
              `${u.capitolOffice} • Role: ${u.role.toUpperCase()} • Last Login: ${formatSpecificLoginTime(u.lastActiveAt)}`
            }
            renderActionItemSummary={(u) => {
              const activity = getUserActivityStatus(u, inactivityThreshold);
              const specificTime = formatSpecificLoginTime(u.lastActiveAt);

              return (
                <div className="p-3 rounded-xl border border-border bg-muted/20 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-foreground truncate">
                        {u.fullName}
                      </p>
                      <p className="text-[11px] text-muted-foreground font-mono truncate">
                        {u.employeeId}
                      </p>
                    </div>

                    <span className="font-mono text-[11px] text-muted-foreground">
                      {activity.isInactive ? "Inactive" : specificTime}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span className="text-foreground font-medium">{u.capitolOffice}</span>
                    <span>•</span>
                    <span className="font-semibold text-primary uppercase">{u.role}</span>
                    <span>•</span>
                    <span className="font-mono">{u.email}</span>
                  </div>
                </div>
              );
            }}
            emptyMessage="No personnel records found"
            emptySubMessage="Personnel provisioned through the form above will appear in this directory."
          />
        </CardContent>
      </Card>

      <InactivityPolicyModal
        isOpen={isPolicyModalOpen}
        onOpenChange={setIsPolicyModalOpen}
        currentThreshold={inactivityThreshold}
        onThresholdSaved={(days) => {
          setInactivityThreshold(days);
          startTransition(() => {
            router.refresh();
          });
        }}
      />
    </>
  );
}
