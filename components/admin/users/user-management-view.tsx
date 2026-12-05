"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Users, Buildings, Plus, UserCheck, Lock } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import { UserTableSection } from "./user-table-section";
import { OfficeManagementView } from "@/components/admin/offices/office-management-view";
import type { OfficeWithEmployees } from "@/actions/office.actions";
import type { users } from "@/db/schema";

type UserRecord = typeof users.$inferSelect;

interface UserManagementViewProps {
  users: UserRecord[];
  offices: OfficeWithEmployees[];
  initialInactivityThreshold: number;
}

export function UserManagementView({
  users,
  offices,
  initialInactivityThreshold,
}: UserManagementViewProps) {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<"users" | "offices">(
    tabParam === "offices" ? "offices" : "users"
  );
  const [prevTabParam, setPrevTabParam] = useState(tabParam);
  const [isCreateOfficeOpen, setIsCreateOfficeOpen] = useState(false);

  if (prevTabParam !== tabParam) {
    setPrevTabParam(tabParam);
    if (tabParam === "offices" || tabParam === "users") {
      setActiveTab(tabParam);
    }
  }

  const userKpis: KpiItem[] = useMemo(() => {
    const activeCount = users.filter((u) => u.isActive).length;
    const inactiveCount = users.length - activeCount;
    const approverCount = users.filter(
      (u) => u.role === "go" || u.isOfficeHead
    ).length;
    const coreOpsCount = users.filter(
      (u) => u.role === "ttp" || u.role === "irp" || u.role === "admin"
    ).length;

    return [
      {
        label: "Total User Accounts",
        value: String(users.length),
        description: `${activeCount} Active • ${inactiveCount} Inactive accounts`,
        icon: Users,
        hasIconBox: true,
        href: "/users?tab=users",
      },
      {
        label: "Capitol Offices",
        value: String(offices.length),
        description: "Registered Capitol offices",
        icon: Buildings,
        hasIconBox: true,
        href: "/users?tab=offices",
      },
      {
        label: "Approvers",
        value: String(approverCount),
        description: "Office Heads & GO / PA approvers",
        icon: UserCheck,
        hasIconBox: true,
        href: "/users?tab=users",
      },
      {
        label: "PGSO Staff",
        value: String(coreOpsCount),
        description: "Admin, TTP, and IRP staff",
        icon: Lock,
        hasIconBox: true,
        href: "/users?tab=users",
      },
    ];
  }, [users, offices.length]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header & Action Section matching 02-admin-user-management.html */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            User Management
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Manage user accounts, offices ({offices.length}), and system roles.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {activeTab === "users" ? (
            <Link
              href="/users/new"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm h-10 px-4 rounded-lg shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto transition-colors"
            >
              <Plus className="size-4 shrink-0" />
              <span>Add New User</span>
            </Link>
          ) : (
            <Button
              type="button"
              onClick={() => setIsCreateOfficeOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm h-10 px-4 rounded-lg shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
            >
              <Plus className="size-4 shrink-0" />
              <span>Register Requester Office</span>
            </Button>
          )}
        </div>
      </div>

      {/* Solid-Blue Sub-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="inline-flex items-center rounded-xl border border-border bg-card p-1 shadow-2xs self-start">
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "users"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users
              className={`size-3.5 shrink-0 ${
                activeTab === "users" ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            />
            <span>Personnel Accounts</span>
            <span
              className={`ml-1 inline-flex items-center justify-center leading-none h-5 min-w-[22px] px-1.5 text-[10px] font-mono tabular-nums rounded-full shrink-0 ${
                activeTab === "users"
                  ? "bg-white/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {users.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("offices")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "offices"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Buildings
              className={`size-3.5 shrink-0 ${
                activeTab === "offices" ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            />
            <span>Offices &amp; Departments</span>
            <span
              className={`ml-1 inline-flex items-center justify-center leading-none h-5 min-w-[22px] px-1.5 text-[10px] font-mono tabular-nums rounded-full shrink-0 ${
                activeTab === "offices"
                  ? "bg-white/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {offices.length}
            </span>
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          {activeTab === "users"
            ? "All registered users and their assigned offices."
            : "Capitol offices that can submit trip requests."}
        </p>
      </div>

      {activeTab === "users" ? (
        <div className="space-y-4 sm:space-y-6">
          <KpiGrid items={userKpis} />
          <UserTableSection
            users={users}
            initialInactivityThreshold={initialInactivityThreshold}
          />
        </div>
      ) : (
        <OfficeManagementView
          initialOffices={offices}
          hideHeader
          externalCreateOpen={isCreateOfficeOpen}
          onExternalCreateOpenChange={setIsCreateOfficeOpen}
        />
      )}
    </div>
  );
}
