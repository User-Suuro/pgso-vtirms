"use client";

import { useMemo } from "react";
import Image from "next/image";
import { ArrowUpRight, Eye, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import { formatDate } from "@/lib/format-date";

interface GsisPolicyTableProps {
  vehicles: VehicleWithDetails[];
  onViewProfile: (vehicle: VehicleWithDetails) => void;
  onRenewVehicle: (vehicle: VehicleWithDetails) => void;
  isLoading?: boolean;
}

function getPolicyStatusBadge(v: VehicleWithDetails) {
  if (v.status === "under_repair") {
    return (
      <Badge
        variant="outline"
        className="text-[10px] sm:text-xs font-bold border-amber-500/30 text-amber-700 dark:text-amber-400 bg-amber-500/10"
      >
        Under Repair
      </Badge>
    );
  }

  if (v.ownershipType === "donated") {
    return (
      <Badge
        variant="outline"
        className="text-[10px] sm:text-xs font-bold border-border text-muted-foreground bg-muted/40"
      >
        Donated
      </Badge>
    );
  }

  if (!v.latestInsurance) {
    return (
      <Badge
        variant="outline"
        className="text-[10px] sm:text-xs font-bold border-rose-500/30 text-rose-600 bg-rose-500/10"
      >
        Missing Policy
      </Badge>
    );
  }

  if (v.latestInsurance.documentStatus === "pending_documents") {
    return (
      <Badge
        variant="outline"
        className="text-[10px] sm:text-xs font-bold border-amber-500/30 text-amber-600 bg-amber-500/10"
      >
        Pending Docs
      </Badge>
    );
  }

  if (
    v.latestInsurance.status === "expired" ||
    (v.latestInsurance.daysRemaining !== undefined &&
      v.latestInsurance.daysRemaining <= 0)
  ) {
    return (
      <Badge
        variant="outline"
        className="text-[10px] sm:text-xs font-bold border-rose-500/30 text-rose-600 bg-rose-500/10"
      >
        Expired
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className="text-[10px] sm:text-xs font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
    >
      Active
    </Badge>
  );
}

function formatExpiryDate(v: VehicleWithDetails): string {
  if (v.ownershipType === "donated") {
    return "Perpetual / One-Time";
  }
  if (!v.latestInsurance || !v.latestInsurance.expiryDate) {
    return "Not on file";
  }
  const date = new Date(v.latestInsurance.expiryDate);
  if (isNaN(date.getTime())) {
    return v.latestInsurance.expiryDate;
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

export function GsisPolicyTable({
  vehicles,
  onViewProfile,
  onRenewVehicle,
  isLoading = false,
}: GsisPolicyTableProps) {
  const columns: DataGridColumn<VehicleWithDetails>[] = useMemo(
    () => [
      {
        id: "vehicle",
        header: "Vehicle",
        sortable: true,
        accessorKey: "plateNo",
        className: "w-[26%]",
        cell: (v) => (
          <div className="flex flex-col min-w-0 group">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs sm:text-sm text-foreground group-hover:text-primary transition-colors font-mono">
                {v.plateNo}
              </span>
              <ArrowUpRight className="size-3 text-muted-foreground/60 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <span className="text-[11px] text-muted-foreground truncate">
              {v.model}
            </span>
          </div>
        ),
      },
      {
        id: "policyNo",
        header: "GSIS Policy #",
        sortValue: (v) =>
          v.latestInsurance?.policyNo ||
          (v.ownershipType === "donated" ? "GSIS-DON-0012" : "Unassigned"),
        sortable: true,
        className: "w-[22%]",
        cell: (v) => {
          const policyNo =
            v.latestInsurance?.policyNo ||
            (v.ownershipType === "donated" ? "GSIS-DON-0012" : "Unassigned");
          return (
            <span className="font-mono text-xs sm:text-sm font-medium text-muted-foreground truncate block">
              {policyNo}
            </span>
          );
        },
      },
      {
        id: "coverageExpiry",
        header: "Coverage Expiry",
        sortValue: (v) => v.latestInsurance?.expiryDate || "",
        sortable: true,
        className: "w-[20%]",
        cell: (v) => (
          <span className="text-xs sm:text-sm font-medium text-foreground">
            {formatExpiryDate(v)}
          </span>
        ),
      },
      {
        id: "createdAt",
        header: "Date Created",
        accessorKey: "createdAt",
        sortable: true,
        className: "w-[18%]",
        cell: (v) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDate(v.createdAt)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        align: "right",
        headerClassName: "text-right w-[14%]",
        className: "text-right w-[14%]",
        cell: (v) => getPolicyStatusBadge(v),
      },
    ],
    []
  );

  const rowActions: DataGridRowAction<VehicleWithDetails>[] = useMemo(
    () => [
      {
        id: "view-profile",
        label: "View Vehicle & Policy Profile",
        description: "Inspect insurance coverage validity, vehicle specifications, and status history.",
        icon: Eye,
        onClick: (v) => onViewProfile(v),
      },
      {
        id: "renew-insurance",
        label: "Update Insurance Policy / Log Renewal",
        description: "Record progressive GSIS policy details, disbursement voucher, or certificate of cover.",
        icon: SealCheck,
        onClick: (v) => onRenewVehicle(v),
      },
    ],
    [onViewProfile, onRenewVehicle]
  );

  return (
    <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
      {/* Card Header */}
      <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="relative size-8 rounded-lg bg-white p-0.5 border border-border shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
            <Image
              src="/images/logos/gsis-logo.png"
              alt="Government Service Insurance System (GSIS)"
              width={28}
              height={28}
              className="size-full object-contain"
            />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-foreground">
              GSIS Vehicle Policy Tracking
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Government Service Insurance System comprehensive fleet coverage
            </p>
          </div>
        </div>

        <Badge variant="outline" className="text-[10px] font-semibold text-muted-foreground">
          {vehicles.length} Units Active
        </Badge>
      </div>

      {/* Reusable DataGrid (DGV) with Paging Mechanism */}
      <DataGrid<VehicleWithDetails>
        data={vehicles}
        columns={columns}
        isLoading={isLoading}
        pageSize={5}
        preferenceKey="gsis-policies"
        borderless
        hideToolbar
        rowActions={rowActions}
        rowActionTitle={(v) => `${v.plateNo} — GSIS Insurance Options`}
        rowActionSubtitle={(v) =>
          `Policy: ${v.latestInsurance?.policyNo || "Unassigned"} • ${v.model} • ${v.assignedOffice}`
        }
        emptyMessage="No vehicles or insurance policies recorded"
        emptySubMessage="Fleet units and insurance coverage policies will appear here."
      />
    </Card>
  );
}
