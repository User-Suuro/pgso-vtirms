"use client";

import { useMemo, useState } from "react";
import { UserCheck, Mail, Phone, Building2, Copy, Users } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { toast } from "@/lib/toast";
import type { users } from "@/db/schema";

type UserRecord = typeof users.$inferSelect;

interface UserTableSectionProps {
  users: UserRecord[];
}

const ROLE_METAS: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline"; badgeStyle?: string }
> = {
  admin: {
    label: "System Admin",
    variant: "default",
    badgeStyle: "bg-primary text-primary-foreground font-bold",
  },
  ro: {
    label: "Requesting Office (RO)",
    variant: "secondary",
    badgeStyle: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20 font-bold",
  },
  ttp: {
    label: "Trip Dispatcher (TTP)",
    variant: "default",
    badgeStyle: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 font-bold",
  },
  irp: {
    label: "Insurance & LTO (IRP)",
    variant: "secondary",
    badgeStyle: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20 font-bold",
  },
  driver: {
    label: "Motorpool Driver",
    variant: "outline",
    badgeStyle: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20 font-bold",
  },
};

export function UserTableSection({ users }: UserTableSectionProps) {
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);

  const columns: DataGridColumn<UserRecord>[] = useMemo(
    () => [
      {
        id: "employee",
        header: "Employee & ID",
        sortable: true,
        accessorKey: "fullName",
        className: "w-[28%]",
        cell: (u) => (
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0 font-bold text-xs uppercase">
              {u.fullName.slice(0, 2)}
            </div>
            <div className="space-y-0.5 min-w-0">
              <p className="font-bold text-xs sm:text-sm text-foreground truncate">
                {u.fullName}
              </p>
              <p className="text-[11px] text-muted-foreground font-mono truncate">
                {u.employeeId}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "role",
        header: "Operational Role",
        sortable: true,
        accessorKey: "role",
        className: "w-[20%]",
        cell: (u) => {
          const meta = ROLE_METAS[u.role] || {
            label: u.role.toUpperCase(),
            variant: "outline" as const,
          };
          return (
            <Badge
              variant={meta.variant}
              className={`text-[10px] sm:text-xs font-semibold px-2 py-0.5 ${
                meta.badgeStyle || ""
              }`}
            >
              {meta.label}
            </Badge>
          );
        },
      },
      {
        id: "office",
        header: "Assigned Capitol Office",
        sortable: true,
        accessorKey: "capitolOffice",
        className: "w-[24%]",
        cell: (u) => (
          <div className="flex items-center gap-1.5 text-xs text-foreground font-medium truncate">
            <Building2 className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{u.capitolOffice}</span>
          </div>
        ),
      },
      {
        id: "contact",
        header: "Contact Details",
        className: "w-[18%]",
        cell: (u) => (
          <div className="space-y-0.5 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5 truncate">
              <Mail className="size-3 shrink-0 text-muted-foreground/70" />
              <span className="truncate">{u.email}</span>
            </p>
            {u.contactNumber && (
              <p className="flex items-center gap-1.5 text-[11px] font-mono">
                <Phone className="size-3 shrink-0 text-muted-foreground/70" />
                <span>{u.contactNumber}</span>
              </p>
            )}
          </div>
        ),
      },
      {
        id: "status",
        header: "Status",
        align: "right",
        headerClassName: "text-right w-[10%]",
        className: "text-right w-[10%]",
        cell: (u) => (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
              u.isActive
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}
          >
            {u.isActive ? "Active" : "Inactive"}
          </span>
        ),
      },
    ],
    []
  );

  const rowActions: DataGridRowAction<UserRecord>[] = useMemo(
    () => [
      {
        id: "view-profile",
        label: "View User Profile",
        description: "Inspect official department assignment, role permissions, and contact details.",
        icon: UserCheck,
        onClick: (u) => setSelectedUser(u),
      },
      {
        id: "copy-email",
        label: "Copy Official Email Address",
        description: "Copy user's official email address to clipboard.",
        icon: Copy,
        onClick: (u) => {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(u.email);
            toast.success("Email copied to clipboard", { description: u.email });
          }
        },
      },
    ],
    []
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
                Provisioned System Personnel Directory
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Provincial fleet users, requesting office representatives, and operational dispatchers
              </p>
            </div>
          </div>

          <Badge variant="outline" className="text-xs font-semibold self-start sm:self-auto">
            {users.length} {users.length === 1 ? "User" : "Users"} Registered
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          <DataGrid<UserRecord>
            data={users}
            columns={columns}
            searchKey={(u) =>
              `${u.fullName} ${u.employeeId} ${u.email} ${u.capitolOffice} ${u.role}`
            }
            searchPlaceholder="Filter personnel by name, employee ID, role, or department..."
            pageSize={5}
            pageSizeOptions={[5, 10, 25, 50]}
            preferenceKey="users-table"
            borderless
            rowActions={rowActions}
            rowActionTitle={(u) => `${u.fullName} (${u.employeeId})`}
            rowActionSubtitle={(u) =>
              `${u.capitolOffice} • Role: ${u.role.toUpperCase()} • ${u.email}`
            }
            emptyMessage="No personnel records found"
            emptySubMessage="Personnel provisioned through the form above will appear in this directory."
          />
        </CardContent>
      </Card>

      {/* User Details Modal */}
      {selectedUser && (
        <Dialog
          open={Boolean(selectedUser)}
          onOpenChange={(open) => {
            if (!open) setSelectedUser(null);
          }}
        >
          <DialogContent className="sm:max-w-md p-6 bg-card border-border">
            <DialogHeader className="space-y-1 pb-3 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-sm uppercase">
                  {selectedUser.fullName.slice(0, 2)}
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-foreground">
                    {selectedUser.fullName}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground font-mono">
                    {selectedUser.employeeId}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-3 py-3 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border border-border">
                <span className="font-semibold text-muted-foreground">Operational Role</span>
                <Badge
                  variant={ROLE_METAS[selectedUser.role]?.variant || "outline"}
                  className="font-bold text-[11px]"
                >
                  {ROLE_METAS[selectedUser.role]?.label || selectedUser.role.toUpperCase()}
                </Badge>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border border-border">
                <span className="font-semibold text-muted-foreground">Capitol Office</span>
                <span className="font-bold text-foreground truncate max-w-[220px]">
                  {selectedUser.capitolOffice}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border border-border">
                <span className="font-semibold text-muted-foreground">Official Email</span>
                <span className="font-bold text-foreground font-mono">
                  {selectedUser.email}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border border-border">
                <span className="font-semibold text-muted-foreground">Contact Hotline</span>
                <span className="font-bold text-foreground font-mono">
                  {selectedUser.contactNumber || "None recorded"}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border border-border">
                <span className="font-semibold text-muted-foreground">Account Status</span>
                <Badge
                  variant={selectedUser.isActive ? "default" : "destructive"}
                  className="font-bold text-[10px]"
                >
                  {selectedUser.isActive ? "Active Account" : "Inactive"}
                </Badge>
              </div>
            </div>

            <DialogFooter className="pt-2 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedUser(null)}
                className="w-full sm:w-auto h-8 px-4 text-xs font-semibold cursor-pointer"
              >
                Close Profile
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
