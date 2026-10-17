"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { Buildings, Users, Phone, UserCheck, UserPlus, Envelope, Copy } from "@phosphor-icons/react/dist/ssr";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { toast } from "@/lib/toast";
import type { OfficeWithEmployees } from "@/actions/office.actions";
import { formatDate } from "@/lib/format-date";

interface OfficeDetailsModalProps {
  office: OfficeWithEmployees | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isLoading?: boolean;
}

const ROLE_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  admin: { label: "System Admin", variant: "default" },
  ro: { label: "Requesting Office", variant: "secondary" },
  ttp: { label: "Trip Dispatcher", variant: "default" },
  irp: { label: "Insurance & LTO", variant: "secondary" },
  driver: { label: "Motorpool Driver", variant: "outline" },
};

type EmployeeItem = OfficeWithEmployees["users"][number];

export function OfficeDetailsModal({
  office,
  open,
  onOpenChange,
  isLoading = false,
}: OfficeDetailsModalProps) {
  const userColumns: DataGridColumn<EmployeeItem>[] = useMemo(
    () => [
      {
        id: "employee",
        header: "Employee",
        sortable: true,
        accessorKey: "fullName",
        cell: (emp) => (
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-foreground">{emp.fullName}</p>
            <p className="text-[11px] text-muted-foreground font-mono">{emp.employeeId}</p>
          </div>
        ),
      },
      {
        id: "role",
        header: "Role",
        sortable: true,
        accessorKey: "role",
        cell: (emp) => {
          const roleMeta =
            ROLE_LABELS[emp.role] || {
              label: emp.role.toUpperCase(),
              variant: "outline" as const,
            };
          return (
            <Badge variant={roleMeta.variant} className="text-[10px] font-bold px-2 py-0">
              {roleMeta.label}
            </Badge>
          );
        },
      },
      {
        id: "position",
        header: "Position",
        sortable: true,
        accessorKey: "position",
        cell: (emp) => (
          <span className="text-xs text-muted-foreground">{emp.position || "—"}</span>
        ),
      },
      {
        id: "contact",
        header: "Contact",
        cell: (emp) => (
          <div className="space-y-0.5 text-xs text-muted-foreground">
            <p className="flex items-center gap-1">
              <Envelope className="size-3 shrink-0" />
              <span className="truncate max-w-[150px]">{emp.email}</span>
            </p>
            {emp.contactNumber && (
              <p className="flex items-center gap-1 text-[11px]">
                <Phone className="size-3 shrink-0" />
                <span>{emp.contactNumber}</span>
              </p>
            )}
          </div>
        ),
      },
      {
        id: "createdAt",
        header: "Date Created",
        accessorKey: "createdAt",
        sortable: true,
        cell: (emp) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDate(emp.createdAt)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        align: "center",
        cell: (emp) => (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
              emp.isActive
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}
          >
            {emp.isActive ? "Active" : "Inactive"}
          </span>
        ),
      },
    ],
    []
  );

  const userRowActions: DataGridRowAction<EmployeeItem>[] = useMemo(
    () => [
      {
        id: "copy-email",
        label: "Copy Official Email",
        description: "Copy email address to clipboard.",
        icon: Copy,
        onClick: (emp) => {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(emp.email);
            toast.success("Email copied", { description: emp.email });
          }
        },
      },
      {
        id: "view-summary",
        label: "View Requester Profile",
        description: "Inspect official contact and assignment details.",
        icon: UserCheck,
        onClick: (emp) => {
          toast.info(emp.fullName, {
            description: `Employee ID: ${emp.employeeId} • Role: ${emp.role.toUpperCase()}`,
          });
        },
      },
    ],
    []
  );

  if (!office) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl sm:max-w-3xl p-6 bg-card border-border max-h-[90vh] flex flex-col">
        <DialogHeader className="space-y-1 pb-2 border-b border-border shrink-0">
          <div className="flex items-center justify-between gap-3 pr-6">
            <div className="flex items-center gap-3 text-primary font-bold">
              {office.logoUrl ? (
                <div className="size-10 rounded-lg overflow-hidden border border-border bg-white flex items-center justify-center shrink-0 p-1 shadow-2xs">
                  <Image
                    src={office.logoUrl}
                    alt={office.officeName}
                    width={40}
                    height={40}
                    unoptimized
                    className="size-full object-contain"
                  />
                </div>
              ) : office.shortCode === "PGSO" || office.officeName.includes("General Services") ? (
                <div className="size-10 rounded-lg overflow-hidden border border-border bg-white flex items-center justify-center shrink-0 p-1 shadow-2xs">
                  <Image
                    src="/logo.svg"
                    alt="PGSO Seal"
                    width={40}
                    height={40}
                    className="size-full object-contain"
                  />
                </div>
              ) : (
                <div className="size-10 rounded-lg border border-border bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Buildings className="size-5" />
                </div>
              )}
              <DialogTitle className="text-lg">
                {office.officeName}
              </DialogTitle>
            </div>
            {office.shortCode && (
              <Badge variant="secondary" className="font-bold text-xs">
                {office.shortCode}
              </Badge>
            )}
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Requester Office Profile & Authorized Requesting Personnel Directory
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-6 pt-3 pr-1">
          {/* Office Quick Facts Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-border bg-muted/30">
            <div className="space-y-1">
              <span className="text-[11px] font-bold text-muted-foreground uppercase flex items-center gap-1.5">
                <UserCheck className="size-3.5 text-primary" />
                Department Head
              </span>
              <p className="text-xs sm:text-sm font-semibold text-foreground">
                {office.contactPerson || "Not assigned"}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-bold text-muted-foreground uppercase flex items-center gap-1.5">
                <Phone className="size-3.5 text-primary" />
                Official Hotline
              </span>
              <p className="text-xs sm:text-sm font-semibold text-foreground">
                {office.contactNumber || "Not recorded"}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-bold text-muted-foreground uppercase flex items-center gap-1.5">
                <Users className="size-3.5 text-primary" />
                Authorized Requesters
              </span>
              <p className="text-xs sm:text-sm font-semibold text-foreground">
                {office.employeeCount} {office.employeeCount === 1 ? "Requester" : "Requesters"}
              </p>
            </div>
          </div>

          {office.description && (
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-foreground">Office Scope & Mandate</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {office.description}
              </p>
            </div>
          )}

          {/* Registered Requesters Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="size-4 text-primary" />
                <h4 className="text-sm font-bold text-foreground">
                  Authorized Requesters ({office.users.length})
                </h4>
              </div>

              <Link
                href="/users"
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
              >
                <UserPlus className="size-3.5" />
                <span>Provision Requester Account</span>
              </Link>
            </div>

            {office.users.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center space-y-2 bg-muted/20">
                <Users className="size-8 text-muted-foreground/50 mx-auto" />
                <p className="text-xs font-semibold text-foreground">
                  No personnel currently registered under this requester office.
                </p>
                <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
                  Personnel registered under this office are authorized to submit vehicle dispatch and trip ticket requests for provincial travel.
                </p>
                <div className="pt-2">
                  <Link href="/users">
                    <Button size="sm" variant="outline" className="text-xs gap-1.5 font-bold">
                      <UserPlus className="size-3.5" />
                      Provision Requester Account
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <DataGrid<EmployeeItem>
                data={office.users}
                columns={userColumns}
                isLoading={isLoading}
                searchKey={(u) =>
                  `${u.fullName} ${u.employeeId} ${u.email} ${u.position || ""}`
                }
                searchPlaceholder="Filter personnel by name, employee ID, or email..."
                pageSize={5}
                pageSizeOptions={[5, 10, 20]}
                preferenceKey="office-staff"
                rowActions={userRowActions}
                rowActionTitle={(u) => `${u.fullName} (${u.employeeId})`}
                rowActionSubtitle={(u) =>
                  `${u.position || u.role.toUpperCase()} • ${u.email}`
                }
                emptyMessage="No personnel found"
                emptySubMessage="Try adjusting your filter search."
              />
            )}
          </div>
        </div>

        <div className="flex items-center justify-end pt-4 border-t border-border shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 text-xs font-bold cursor-pointer"
          >
            Close Details
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
