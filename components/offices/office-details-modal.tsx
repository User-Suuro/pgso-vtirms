"use client";

import Link from "next/link";
import {
  Building2,
  Users,
  Phone,
  UserCheck,
  UserPlus,
  Mail,
} from "lucide-react";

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { OfficeWithEmployees } from "@/actions/office.actions";

interface OfficeDetailsModalProps {
  office: OfficeWithEmployees | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ROLE_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
  admin: { label: "System Admin", variant: "default" },
  ro: { label: "Requesting Office", variant: "secondary" },
  ttp: { label: "Trip Dispatcher", variant: "default" },
  irp: { label: "Insurance & LTO", variant: "secondary" },
  driver: { label: "Motorpool Driver", variant: "outline" },
};

export function OfficeDetailsModal({
  office,
  open,
  onOpenChange,
}: OfficeDetailsModalProps) {
  if (!office) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl sm:max-w-3xl p-6 bg-card border-border max-h-[90vh] flex flex-col">
        <DialogHeader className="space-y-1 pb-2 border-b border-border shrink-0">
          <div className="flex items-center justify-between gap-3 pr-6">
            <div className="flex items-center gap-2 text-primary font-bold">
              <Building2 className="size-5" />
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
              <div className="rounded-xl border border-border bg-card overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="text-xs font-bold">Employee</TableHead>
                        <TableHead className="text-xs font-bold">Role</TableHead>
                        <TableHead className="text-xs font-bold">Position</TableHead>
                        <TableHead className="text-xs font-bold">Contact</TableHead>
                        <TableHead className="text-xs font-bold text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {office.users.map((employee) => {
                        const roleMeta =
                          ROLE_LABELS[employee.role] || {
                            label: employee.role.toUpperCase(),
                            variant: "outline" as const,
                          };

                        return (
                          <TableRow key={employee.id} className="hover:bg-muted/30">
                            <TableCell className="py-2.5">
                              <div className="space-y-0.5">
                                <p className="text-xs font-bold text-foreground">
                                  {employee.fullName}
                                </p>
                                <p className="text-[11px] text-muted-foreground font-mono">
                                  {employee.employeeId}
                                </p>
                              </div>
                            </TableCell>

                            <TableCell className="py-2.5">
                              <Badge
                                variant={roleMeta.variant}
                                className="text-[10px] font-bold px-2 py-0"
                              >
                                {roleMeta.label}
                              </Badge>
                            </TableCell>

                            <TableCell className="py-2.5 text-xs text-muted-foreground">
                              {employee.position || "—"}
                            </TableCell>

                            <TableCell className="py-2.5">
                              <div className="space-y-0.5 text-xs text-muted-foreground">
                                <p className="flex items-center gap-1">
                                  <Mail className="size-3 shrink-0" />
                                  <span className="truncate max-w-[150px]">{employee.email}</span>
                                </p>
                                {employee.contactNumber && (
                                  <p className="flex items-center gap-1 text-[11px]">
                                    <Phone className="size-3 shrink-0" />
                                    <span>{employee.contactNumber}</span>
                                  </p>
                                )}
                              </div>
                            </TableCell>

                            <TableCell className="py-2.5 text-center">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  employee.isActive
                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                    : "bg-destructive/10 text-destructive border border-destructive/20"
                                }`}
                              >
                                {employee.isActive ? "Active" : "Inactive"}
                              </span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end pt-4 border-t border-border shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 text-xs font-bold"
          >
            Close Details
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
