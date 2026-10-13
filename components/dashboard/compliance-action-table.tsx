"use client";

import { useMemo } from "react";
import Image from "next/image";
import { Car, ArrowUpRight, Eye, FileCheck } from "lucide-react";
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

interface ComplianceActionTableProps {
  vehicles: VehicleWithDetails[];
  onRenew: (vehicle: VehicleWithDetails, mode?: "lto" | "gsis") => void;
  onViewProfile: (vehicle: VehicleWithDetails) => void;
  onViewAll?: () => void;
  className?: string;
}

export function ComplianceActionTable({
  vehicles,
  onRenew,
  onViewProfile,
  onViewAll,
  className = "",
}: ComplianceActionTableProps) {
  const columns: DataGridColumn<VehicleWithDetails>[] = useMemo(
    () => [
      {
        id: "vehicle",
        header: "Vehicle & Plate",
        accessorKey: "plateNo",
        sortable: true,
        className: "w-[30%]",
        cell: (v) => (
          <div className="flex items-center gap-3">
            <div className="size-11 rounded-lg bg-muted border border-border overflow-hidden shrink-0 relative flex items-center justify-center">
              {v.imageUrl ? (
                <Image
                  src={v.imageUrl}
                  alt={v.plateNo}
                  fill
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
        sortable: true,
        className: "w-[20%]",
        cell: (v) => {
          const category =
            v.assignedOffice ||
            (v.ownershipType === "pgcn_owned"
              ? "Provincial Fleet"
              : v.ownershipType === "donated"
              ? "Donated Unit"
              : "Leased Fleet");
          return (
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {category}
            </span>
          );
        },
      },
      {
        id: "registrationStatus",
        header: "Registration Status",
        sortable: true,
        className: "w-[22%]",
        cell: (v) => {
          const reg = v.latestRegistration;
          let regLabel = "Missing LTO Document";
          let regColor = "text-rose-600 dark:text-rose-400 font-semibold";

          if (
            reg?.status === "expired" ||
            (reg?.daysRemaining !== undefined && reg.daysRemaining < 0)
          ) {
            const expDate = reg.expiryDate ? new Date(reg.expiryDate) : null;
            const dateStr = expDate
              ? expDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
              : "Overdue";
            regLabel = `● Expired (${dateStr})`;
            regColor = "text-rose-600 dark:text-rose-400 font-semibold";
          } else if (
            reg?.status === "expiring_soon" ||
            (reg?.daysRemaining !== undefined && reg.daysRemaining <= 60)
          ) {
            const expDate = reg.expiryDate ? new Date(reg.expiryDate) : null;
            const dateStr = expDate
              ? expDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
              : "Soon";
            const daysLeft = reg.daysRemaining ?? 18;
            regLabel = `● Exp: ${dateStr} (${daysLeft}d)`;
            regColor = "text-amber-600 dark:text-amber-400 font-semibold";
          } else if (reg?.status === "exempt_perpetual") {
            regLabel = "Exempt (Perpetual)";
            regColor = "text-blue-600 dark:text-blue-400 font-medium";
          } else if (reg?.expiryDate) {
            const expDate = new Date(reg.expiryDate);
            const dateStr = expDate.toLocaleDateString("en-US", {
              month: "short",
              year: "numeric",
            });
            regLabel = `Valid (${dateStr})`;
            regColor = "text-emerald-600 dark:text-emerald-400 font-medium";
          }

          return (
            <span className={`text-xs whitespace-nowrap ${regColor}`}>
              {regLabel}
            </span>
          );
        },
      },
      {
        id: "gsisStatus",
        header: "GSIS Status",
        sortable: true,
        className: "w-[16%]",
        cell: (v) => {
          const ins = v.latestInsurance;
          let insLabel = "Missing GSIS Policy";
          let insColor = "text-rose-600 dark:text-rose-400 font-semibold";

          if (v.status === "under_repair") {
            insLabel = "● Under Repair";
            insColor = "text-amber-600 dark:text-amber-400 font-semibold";
          } else if (
            ins?.status === "expired" ||
            (ins?.daysRemaining !== undefined && ins.daysRemaining < 0)
          ) {
            insLabel = "● Expired";
            insColor = "text-rose-600 dark:text-rose-400 font-semibold";
          } else if (ins?.status === "expiring_soon") {
            insLabel = "● Expiring Soon";
            insColor = "text-amber-600 dark:text-amber-400 font-semibold";
          } else if (ins?.status === "one_time_initial") {
            insLabel = "One-Time Initial";
            insColor = "text-blue-600 dark:text-blue-400 font-medium";
          } else if (ins) {
            insLabel = "Active";
            insColor = "text-emerald-600 dark:text-emerald-400 font-medium";
          }

          return (
            <span className={`text-xs whitespace-nowrap ${insColor}`}>
              {insLabel}
            </span>
          );
        },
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
        icon: FileCheck,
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
