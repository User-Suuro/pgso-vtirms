"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Copy, Envelope, Clock, UserCheck, UserMinus, CircleNotch, ShieldWarning } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/toast";
import { getUserActivityStatus } from "@/lib/format-last-active";
import { toggleUserStatusAction } from "@/actions/user.actions";
import { UserAvatar } from "@/components/shared/user-avatar";

interface UserDetailsHeaderProps {
  user: {
    id: number;
    fullName: string;
    employeeId: string;
    email: string;
    role: string;
    isActive: boolean;
    lastActiveAt: string | null;
    updatedAt: string;
    createdAt?: string;
    capitolOffice?: string;
    avatarUrl?: string | null;
  };
}

const ROLE_LABELS: Record<string, { label: string; badgeStyle: string }> = {
  admin: {
    label: "System Admin",
    badgeStyle: "bg-primary text-primary-foreground font-semibold",
  },
  ro: {
    label: "Requesting Office (RO)",
    badgeStyle: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20 font-semibold",
  },
  ttp: {
    label: "Trip Dispatcher (TTP)",
    badgeStyle: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 font-semibold",
  },
  irp: {
    label: "Insurance & LTO (IRP)",
    badgeStyle: "bg-primary/10 text-primary border-primary/20 font-semibold",
  },
  driver: {
    label: "Motorpool Driver",
    badgeStyle: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20 font-semibold",
  },
  go: {
    label: "Executive Approver (GO / PA)",
    badgeStyle: "bg-primary/10 text-primary border-primary/20 font-semibold",
  },
};

export function UserDetailsHeader({ user }: UserDetailsHeaderProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [isToggling, setIsToggling] = useState(false);

  const roleMeta = ROLE_LABELS[user.role] || {
    label: user.role.toUpperCase(),
    badgeStyle: "bg-muted text-foreground font-semibold",
  };

  const activity = getUserActivityStatus(user);

  function handleCopy(text: string, label: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      toast.success(`${label} copied`, { description: text });
    }
  }

  async function handleToggleAccountStatus() {
    setIsToggling(true);
    const targetStatus = !user.isActive;
    try {
      const res = await toggleUserStatusAction(user.id, targetStatus);
      if (!res.success) {
        toast.error("Status Change Failed", {
          description: res.error || "Unable to modify user status.",
        });
        return;
      }

      toast.success(
        targetStatus ? "Account Reactivated" : "Account Deactivated",
        {
          description: `${user.fullName} is now ${
            targetStatus ? "authorized" : "restricted"
          }.`,
        }
      );
      startTransition(() => {
        router.refresh();
      });
    } catch (err: unknown) {
      toast.error("Error", {
        description: err instanceof Error ? err.message : "Failed to toggle status.",
      });
    } finally {
      setIsToggling(false);
    }
  }

  return (
    <div className="space-y-3">
      {/* Navigation and Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          href="/users"
          className="inline-flex items-center gap-2 h-8 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors self-start cursor-pointer -ml-2"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Personnel Directory</span>
        </Link>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleCopy(user.email, "Email")}
            className="gap-1.5 h-8 text-xs cursor-pointer border-border"
          >
            <Envelope className="size-3.5" />
            <span>Copy Email</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleCopy(user.employeeId, "Employee ID")}
            className="gap-1.5 h-8 text-xs cursor-pointer border-border"
          >
            <Copy className="size-3.5" />
            <span>Copy ID</span>
          </Button>

          <Button
            type="button"
            variant={user.isActive ? "destructive" : "default"}
            size="sm"
            onClick={handleToggleAccountStatus}
            disabled={isToggling}
            className="gap-1.5 h-8 text-xs font-semibold cursor-pointer"
          >
            {isToggling ? (
              <CircleNotch className="size-3.5 animate-spin" />
            ) : user.isActive ? (
              <UserMinus className="size-3.5" />
            ) : (
              <UserCheck className="size-3.5" />
            )}
            <span>{user.isActive ? "Deactivate Account" : "Reactivate Account"}</span>
          </Button>
        </div>
      </div>

      {/* Profile Header Banner */}
      <div className="p-4 sm:p-5 rounded-xl border border-border bg-card shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <UserAvatar
            name={user.fullName}
            avatarText={user.fullName.slice(0, 2).toUpperCase()}
            avatarUrl={user.avatarUrl}
            className="size-11 sm:size-12 rounded-xl text-base border border-border"
            fallbackClassName="bg-muted text-muted-foreground"
          />

          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-foreground truncate">
                {user.fullName}
              </h1>
              <Badge
                variant="outline"
                className="font-mono text-[11px] px-2 py-0 font-semibold bg-muted/40 text-muted-foreground"
              >
                {user.employeeId}
              </Badge>
              <Badge className={`text-[11px] px-2 py-0 ${roleMeta.badgeStyle}`}>
                {roleMeta.label}
              </Badge>
            </div>

            <p className="text-xs text-muted-foreground truncate">
              {user.email}
              {user.capitolOffice && (
                <>
                  <span className="mx-1.5">•</span>
                  <span>{user.capitolOffice}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Specific Last Login Time Display (No "Authorized Active Account") */}
        <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-muted/20 self-start md:self-auto shrink-0">
          <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Clock className="size-4" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Last Login:
              </span>
              {activity.isInactive && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive">
                  <ShieldWarning className="size-3" />
                  Inactive
                </span>
              )}
            </div>

            <p className="text-xs font-semibold text-foreground font-mono mt-0.5">
              {activity.specificLoginTime}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
