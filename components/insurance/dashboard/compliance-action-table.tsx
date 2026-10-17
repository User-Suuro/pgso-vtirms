"use client";

import { useMemo } from "react";
import Image from "next/image";
import { Car, ArrowUpRight, Eye, SealCheck } from "@phosphor-icons/react/dist/ssr";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import { formatDate } from "@/lib/format-date";

interface ComplianceActionTableProps {
  vehicles: VehicleWithDetails[];
  onRenew: (vehicle: VehicleWithDetails, mode?: "lto" | "gsis") => void;
  onViewProfile: (vehicle: VehicleWithDetails) => void;
  onViewAll?: () => void;
  className?: string;
  isLoading?: boolean;
}

function getCategoryLabel(v: VehicleWithDetails): string {
  return (
    v.assignedOffice ||
    (v.ownershipType === "pgcn_owned"
      ? "Provincial Fleet"
      : v.ownershipType === "donated"
      ? "Donated Unit"
      : "Leased Fleet")
  );
}

function getRegistrationStatusMeta(v: VehicleWithDetails): {
  label: string;
  sortLabel: string;
  color: string;
} {
  const reg = v.latestRegistration;

  if (reg?.documentStatus === "pending_documents") {
    return {
      label: "● Pending Docs",
      sortLabel: "Pending Docs",
      color: "text-amber-600 dark:text-amber-400 font-semibold",
    };
  }

  if (
    reg?.status === "expired" ||
    (reg?.daysRemaining !== undefined && reg.daysRemaining < 0)
  ) {
    const expDate = reg.expiryDate ? new Date(reg.expiryDate) : null;
    const dateStr = expDate
      ? expDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : "Overdue";
    return {
      label: `● Expired (${dateStr})`,
      sortLabel: `Expired (${dateStr})`,
      color: "text-rose-600 dark:text-rose-400 font-semibold",
    };
  }

  if (
    reg?.status === "expiring_soon" ||
    (reg?.daysRemaining !== undefined && reg.daysRemaining <= 60)
  ) {
    const expDate = reg.expiryDate ? new Date(reg.expiryDate) : null;
    const dateStr = expDate
      ? expDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : "Soon";
    const daysLeft = reg.daysRemaining ?? 18;
    return {
      label: `● Exp: ${dateStr} (${daysLeft}d)`,
      sortLabel: `Exp: ${dateStr} (${daysLeft}d)`,
      color: "text-amber-600 dark:text-amber-400 font-semibold",
    };
  }

  if (reg?.status === "exempt_perpetual") {
    return {
      label: "Exempt (Perpetual)",
      sortLabel: "Exempt (Perpetual)",
      color: "text-blue-600 dark:text-blue-400 font-medium",
    };
  }

  if (reg?.expiryDate) {
    const expDate = new Date(reg.expiryDate);
    const dateStr = expDate.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    return {
      label: `Valid (${dateStr})`,
      sortLabel: `Valid (${dateStr})`,
      color: "text-emerald-600 dark:text-emerald-400 font-medium",
    };
  }

  return {
    label: "Missing LTO Document",
    sortLabel: "Missing LTO Document",
    color: "text-rose-600 dark:text-rose-400 font-semibold",
  };
}

function getGsisStatusMeta(v: VehicleWithDetails): {
  label: string;
  sortLabel: string;
  color: string;
} {
  const ins = v.latestInsurance;

  if (v.status === "under_repair") {
    return {
      label: "● Under Repair",
      sortLabel: "Under Repair",
      color: "text-amber-600 dark:text-amber-400 font-semibold",
    };
  }

  if (ins?.documentStatus === "pending_documents") {
    return {
      label: "● Pending Docs",
      sortLabel: "Pending Docs",
      color: "text-amber-600 dark:text-amber-400 font-semibold",
    };
  }

  if (
    ins?.status === "expired" ||
    (ins?.daysRemaining !== undefined && ins.daysRemaining < 0)
  ) {
    return {
      label: "● Expired",
      sortLabel: "Expired",
      color: "text-rose-600 dark:text-rose-400 font-semibold",
    };
  }

  if (ins?.status === "expiring_soon") {
    return {
      label: "● Expiring Soon",
      sortLabel: "Expiring Soon",
      color: "text-amber-600 dark:text-amber-400 font-semibold",
    };
  }

  if (ins?.status === "one_time_initial") {
    return {
      label: "One-Time Initial",
      sortLabel: "One-Time Initial",
      color: "text-blue-600 dark:text-blue-400 font-medium",
    };
  }

  if (ins) {
    return {
      label: "Active",
      sortLabel: "Active",
      color: "text-emerald-600 dark:text-emerald-400 font-medium",
    };
  }

  return {
    label: "Missing GSIS Policy",
    sortLabel: "Missing GSIS Policy",
    color: "text-rose-600 dark:text-rose-400 font-semibold",
  };
}

export function ComplianceActionTable({
  vehicles,
  onRenew,
  onViewProfile,
  onViewAll,
  className = "",
  isLoading = false,
}: ComplianceActionTableProps) {
  const columns: DataGridColumn<VehicleWithDetails>[] = useMemo(
    () => [
      {
        id: "vehicle",
        header: "Vehicle & Plate",
        accessorKey: "plateNo",
        sortValue: (v) => v.plateNo,
        sortable: true,
        className: "w-[25%]",
        cell: (v) => (
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-lg bg-muted border border-border overflow-hidden shrink-0 relative flex items-center justify-center">
              {v.imageUrl ? (
                <Image
                  src={v.imageUrl}
                  alt={v.plateNo}
                  fill
                  unoptimized
                  sizes="44px"
                  className="object-cover"
                />
              ) : (
                <Car className="size-5 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-col">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewProfile(v);
                }}
                className="font-bold text-sm text-primary hover:underline text-left cursor-pointer inline-flex items-center gap-1"
              >
                <span>{v.plateNo}</span>
                <ArrowUpRight className="size-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
              <span className="text-xs text-muted-foreground">
                {v.brand} {v.model}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: "category",
        header: "Category",
        sortValue: (v) => getCategoryLabel(v),
        sortable: true,
        className: "w-[16%]",
        cell: (v) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {getCategoryLabel(v)}
          </span>
        ),
      },
      {
        id: "registrationStatus",
        header: (
          <div className="inline-flex items-center gap-1.5">
            <div className="relative size-4 rounded bg-white p-0.5 border border-border/80 shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
              <Image
                src="/images/logos/lto-logo.png"
                alt="LTO"
                width={16}
                height={16}
                className="size-full object-contain"
              />
            </div>
            <span>Registration (LTO)</span>
          </div>
        ),
        sortValue: (v) => getRegistrationStatusMeta(v).sortLabel,
        sortable: true,
        className: "w-[18%]",
        cell: (v) => {
          const meta = getRegistrationStatusMeta(v);
          return (
            <span className={`text-xs whitespace-nowrap ${meta.color}`}>
              {meta.label}
            </span>
          );
        },
      },
      {
        id: "gsisStatus",
        header: (
          <div className="inline-flex items-center gap-1.5">
            <div className="relative size-4 rounded bg-white p-0.5 border border-border/80 shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
              <Image
                src="/images/logos/gsis-logo.png"
                alt="GSIS"
                width={16}
                height={16}
                className="size-full object-contain"
              />
            </div>
            <span>GSIS Status</span>
          </div>
        ),
        sortValue: (v) => getGsisStatusMeta(v).sortLabel,
        sortable: true,
        className: "w-[15%]",
        cell: (v) => {
          const meta = getGsisStatusMeta(v);
          return (
            <span className={`text-xs whitespace-nowrap ${meta.color}`}>
              {meta.label}
            </span>
          );
        },
      },
      {
        id: "createdAt",
        header: "Date Created",
        accessorKey: "createdAt",
        sortable: true,
        className: "w-[14%]",
        cell: (v) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDate(v.createdAt)}
          </span>
        ),
      },
      {
        id: "action",
        header: "Action",
        align: "right",
        headerClassName: "text-right w-[12%]",
        className: "text-right w-[12%]",
        cell: (v) => {
          const reg = v.latestRegistration;
          const isRegExpired =
            reg?.status === "expired" ||
            (reg?.daysRemaining !== undefined && reg.daysRemaining < 0);
          const isRegExpiring =
            reg?.status === "expiring_soon" ||
            (reg?.daysRemaining !== undefined && reg.daysRemaining <= 60);

          if (isRegExpired) {
            return (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onRenew(v, "lto");
                }}
                className="h-8 px-3.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs cursor-pointer"
              >
                Renew LTO
              </Button>
            );
          }

          if (isRegExpiring) {
            return (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onRenew(v, "lto");
                }}
                className="h-8 px-3.5 text-xs font-semibold border-border hover:bg-muted text-foreground cursor-pointer"
              >
                Renew
              </Button>
            );
          }

          return (
            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                onViewProfile(v);
              }}
              className="h-8 px-3.5 text-xs font-semibold border-border hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Profile
            </Button>
          );
        },
      },
    ],
    [onRenew, onViewProfile]
  );

  const rowActions: DataGridRowAction<VehicleWithDetails>[] = useMemo(
    () => [
      {
        id: "renew-compliance",
        label: "Renew Vehicle Documents Now",
        description: "Process urgent LTO registration renewal or GSIS insurance paperwork.",
        icon: SealCheck,
        onClick: (v) => onRenew(v, "lto"),
      },
      {
        id: "view-profile",
        label: "View Full Vehicle Profile",
        description: "Inspect vehicle specifications, odometer, fuel level, and status history.",
        icon: Eye,
        onClick: (v) => onViewProfile(v),
      },
    ],
    [onRenew, onViewProfile]
  );

  return (
    <Card className={`border-border bg-card shadow-2xs ${className}`}>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-6 border-b border-border gap-2">
        <div>
          <CardTitle className="text-base sm:text-lg font-bold text-foreground">
            Vehicles Requiring Compliance Action
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Fleet units with expiring or lapsed LTO registration and GSIS insurance policies requiring renewal.
          </CardDescription>
        </div>
        {onViewAll && (
          <CardAction>
            <Button
              variant="outline"
              size="sm"
              onClick={onViewAll}
              className="border-input bg-card text-foreground hover:bg-muted font-semibold text-xs h-8 px-3 rounded-lg shadow-2xs cursor-pointer"
            >
              View All Vehicles →
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="p-0">
        <DataGrid<VehicleWithDetails>
          data={vehicles}
          columns={columns}
          pageSize={5}
          preferenceKey="compliance-actions"
          borderless
          hideToolbar
          isLoading={isLoading}
          rowActions={rowActions}
          rowActionTitle={(v) => `${v.plateNo} — Compliance Action Options`}
          rowActionSubtitle={(v) =>
            `${v.brand} ${v.model} • ${v.assignedOffice || "Provincial Fleet"} • Status: ${v.status}`
          }
          emptyMessage="All vehicles compliant"
          emptySubMessage="There are currently no vehicles requiring immediate document renewals or compliance actions."
        />
      </CardContent>
    </Card>
  );
}
