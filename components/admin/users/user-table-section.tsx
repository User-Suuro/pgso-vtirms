"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Copy, Users, ArrowSquareOut, Clock, UserCheck, UserMinus, GearSix } from "@phosphor-icons/react/dist/ssr";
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
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { UserAvatar } from "@/components/shared/user-avatar";
import type { users } from "@/db/schema";

type UserRecord = typeof users.$inferSelect & {
  avatarUrl?: string | null;
};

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
  go: {
    label: "Executive Approver (GO / PA)",
    variant: "outline",
    badgeStyle: "bg-primary/10 text-primary border-primary/20 font-semibold",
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
  const directoryUsers = useMemo(
    () => users.filter((u) => u.role !== "driver"),
    [users]
  );

  const handleToggleStatus = useCallback(
    async (userId: number, targetActive: boolean, fullName: string) => {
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
    },
    [router]
  );

  const columns: DataGridColumn<UserRecord>[] = useMemo(
    () => [
      {
        id: "employee",
        header: "Personnel",
        sortable: true,
        accessorKey: "fullName",
        className: "w-[44%] sm:w-[40%]",
        cell: (u) => {
          const initials = u.fullName
            .split(" ")
            .map((p) => p[0])
            .filter(Boolean)
            .slice(0, 2)
            .join("")
            .toUpperCase();
          return (
            <div className="flex items-center gap-3 py-1 min-w-0">
              <UserAvatar
                name={u.fullName}
                avatarText={initials}
                avatarUrl={u.avatarUrl}
                className="size-8 text-xs border border-border"
                fallbackClassName="bg-muted text-foreground"
              />
              <div className="space-y-0.5 min-w-0">
                <Link
                  href={`/users/${encodeURIComponent(u.employeeId)}`}
                  onClick={(e) => e.stopPropagation()}
                  className="font-bold text-xs sm:text-sm text-primary hover:underline tracking-wide text-left block truncate cursor-pointer"
                  title={`View ${u.fullName}'s profile`}
                >
                  {u.fullName}
                </Link>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
                  <span className="font-mono shrink-0">{u.employeeId}</span>
                  <span>•</span>
                  <span className="truncate">{u.email}</span>
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: "role",
        header: "Role",
        sortable: true,
        accessorKey: "role",
        className: "w-[28%] sm:w-[20%]",
        cell: (u) => {
          const meta = ROLE_METAS[u.role] || {
            label: u.role.toUpperCase(),
            variant: "outline" as const,
          };
          const subTags = [
            "Portal Verified",
            u.isOfficeHead ? "Dept. Head" : null,
            u.isDriver && u.role !== "driver" ? "+ Driver" : null,
          ]
            .filter(Boolean)
            .join(" • ");

          return (
            <div className="space-y-0.5 py-1 min-w-0">
              <p className="text-xs font-bold text-foreground truncate">
                {meta.label}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {subTags}
              </p>
            </div>
          );
        },
      },
      {
        id: "office",
        header: "Department",
        sortable: true,
        accessorKey: "capitolOffice",
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[22%]",
        cell: (u) => {
          const shortCode = getOfficeShortName(u.capitolOffice);
          const cleanOfficeName = u.capitolOffice.replace(/\s*\([^)]+\)\s*$/, "").trim();
          return (
            <div className="space-y-0.5 py-1 min-w-0" title={u.capitolOffice}>
              <p className="text-xs font-bold text-foreground truncate">
                {shortCode}
              </p>
              {cleanOfficeName && cleanOfficeName.toUpperCase() !== shortCode.toUpperCase() && (
                <p className="text-[11px] text-muted-foreground truncate">
                  {cleanOfficeName}
                </p>
              )}
            </div>
          );
        },
      },
      {
        id: "lastLogin",
        header: "Status & Last Login",
        align: "right",
        headerClassName: "text-right w-[28%] sm:w-[18%]",
        className: "text-right w-[28%] sm:w-[18%]",
        cell: (u) => {
          const activity = getUserActivityStatus(u, inactivityThreshold);
          const specificTime = formatSpecificLoginTime(u.lastActiveAt);

          if (activity.isInactive) {
            return (
              <div
                className="space-y-1 py-1 text-right"
                title={
                  activity.isPolicyExceeded
                    ? `Last login: ${specificTime} (Exceeded ${inactivityThreshold}-day threshold)`
                    : "Account deactivated by administrator"
                }
              >
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25">
                  <span className="size-1.5 rounded-full bg-rose-500" />
                  <span>Inactive</span>
                </span>
                <p className="text-[11px] font-mono text-muted-foreground truncate">
                  {u.lastActiveAt ? specificTime : "No login"}
                </p>
              </div>
            );
          }

          return (
            <div
              className="space-y-1 py-1 text-right"
              title={u.lastActiveAt ? `Last active: ${specificTime}` : "No recorded login session"}
            >
              <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                <span>Active</span>
              </span>
              <p className="text-[11px] font-mono text-muted-foreground truncate">
                {u.lastActiveAt ? specificTime : "Never logged in"}
              </p>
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
    ],
    [handleToggleStatus, router]
  );

  return (
    <>
      <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
        <CardHeader className="p-5 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center border border-border shrink-0">
              <Users className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold text-foreground">
                User Accounts Directory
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
              {directoryUsers.length} {directoryUsers.length === 1 ? "User" : "Users"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <DataGrid<UserRecord>
            data={directoryUsers}
            columns={columns}
            isLoading={isLoading}
            searchKey={(u) =>
              `${u.fullName} ${u.employeeId} ${u.email} ${u.capitolOffice} ${getOfficeShortName(u.capitolOffice)} ${u.role}`
            }
            searchPlaceholder="Filter personnel by name, employee ID, role, or department..."
            pageSize={25}
            preferenceKey="users-table"
            borderless
            tableClassName="w-full table-fixed"
            rowActions={rowActions}
            rowActionTitle={(u) => `${u.fullName} — ${u.employeeId}`}
            rowActionSubtitle={(u) =>
              `${getOfficeShortName(u.capitolOffice)} • Role: ${u.role.toUpperCase()} • Last Login: ${formatSpecificLoginTime(u.lastActiveAt)}`
            }
            emptyMessage="No personnel records found"
            emptySubMessage="Provisioned user accounts will appear in this directory."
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
