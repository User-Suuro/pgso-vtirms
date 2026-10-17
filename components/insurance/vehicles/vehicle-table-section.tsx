"use client";

import { useMemo } from "react";
import Image from "next/image";
import { Car, Truck, Eye, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import { formatDate } from "@/lib/format-date";

interface VehicleTableSectionProps {
  vehicles: VehicleWithDetails[];
  onViewProfile: (vehicle: VehicleWithDetails) => void;
  onRenewVehicle: (vehicle: VehicleWithDetails) => void;
  isLoading?: boolean;
}

function getOfficeShortcut(officeName: string | null | undefined): string {
  if (!officeName) return "PGSO";
  const str = officeName.trim();
  const parenMatch = str.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) return parenMatch[1].trim();
  const lower = str.toLowerCase();
  if (lower.includes("govern")) return "PGO";
  if (lower.includes("admin")) return "PAO";
  if (lower.includes("plan") || lower.includes("ppdo")) return "PPDO";
  if (lower.includes("engineer") || lower.includes("peo")) return "PEO";
  if (lower.includes("health") || lower.includes("pho")) return "PHO";
  if (lower.includes("agricult") || lower.includes("fisher") || lower.includes("opag")) return "OPAg";
  if (lower.includes("disaster") || lower.includes("drrm") || lower.includes("pdrrmo")) return "PDRRMO";
  if (lower.includes("welfare") || lower.includes("pswdo") || lower.includes("social")) return "PSWDO";
  if (lower.includes("treasur") || lower.includes("pto")) return "PTO";
  if (lower.includes("account") || lower.includes("pacco")) return "PACCO";
  if (lower.includes("budget") || lower.includes("pbo")) return "PBO";
  if (lower.includes("assessor") || lower.includes("passo")) return "PASSO";
  if (lower.includes("legal") || lower.includes("plo")) return "PLO";
  if (lower.includes("veterin") || lower.includes("provet")) return "ProVet";
  if (lower.includes("pool")) return "Central Pool";
  if (lower.includes("general services") || lower.includes("pgso")) return "PGSO";
  return str.length > 12 ? str.slice(0, 10) + "…" : str;
}

function getVehicleComplianceBadge(v: VehicleWithDetails) {
  if (v.status === "under_repair") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
        <span className="size-2 rounded-full bg-amber-500 shrink-0" />
        Under Repair
      </span>
    );
  }

  if (v.status === "inactive") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground border border-border">
        <span className="size-1.5 rounded-full bg-muted-foreground shrink-0" />
        Inactive
      </span>
    );
  }

  const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";
  const hasReg = isExempt || Boolean(v.latestRegistration);
  const hasIns = Boolean(v.latestInsurance);

  if (!hasReg && !hasIns) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
        <span className="size-1.5 rounded-full bg-rose-500 shrink-0" />
        Missing Docs
      </span>
    );
  }

  if (!hasReg || !hasIns) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
        <span className="size-1.5 rounded-full bg-rose-500 shrink-0" />
        {!hasReg ? "LTO Missing" : "GSIS Missing"}
      </span>
    );
  }

  const isRegPending = v.latestRegistration && v.latestRegistration.documentStatus === "pending_documents";
  const isInsPending = v.latestInsurance && v.latestInsurance.documentStatus === "pending_documents";

  if (isRegPending && isInsPending) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
        <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
        Docs Pending
      </span>
    );
  }

  if (isRegPending) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
        <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
        LTO Pending
      </span>
    );
  }

  if (isInsPending) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
        <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
        GSIS Pending
      </span>
    );
  }

  const isRegExpired =
    v.latestRegistration &&
    (v.latestRegistration.status === "expired" ||
      (v.latestRegistration.daysRemaining !== undefined &&
        v.latestRegistration.daysRemaining <= 0));
  const isInsExpired =
    v.latestInsurance &&
    (v.latestInsurance.status === "expired" ||
      (v.latestInsurance.daysRemaining !== undefined &&
        v.latestInsurance.daysRemaining <= 0));

  if (isRegExpired || isInsExpired) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
        <span className="size-1.5 rounded-full bg-rose-500 shrink-0" />
        Expired
      </span>
    );
  }

  const isRegExpiring =
    v.latestRegistration &&
    v.latestRegistration.daysRemaining !== undefined &&
    v.latestRegistration.daysRemaining <= 30 &&
    v.latestRegistration.daysRemaining > 0;
  const isInsExpiring =
    v.latestInsurance &&
    v.latestInsurance.daysRemaining !== undefined &&
    v.latestInsurance.daysRemaining <= 30 &&
    v.latestInsurance.daysRemaining > 0;

  if (isRegExpiring || isInsExpiring) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
        <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
        Due Soon
      </span>
    );
  }

  if (isExempt) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800">
        <span className="size-1.5 rounded-full bg-blue-500 shrink-0" />
        Exempt
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
      <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
      Compliant
    </span>
  );
}

function getCategoryBadge(type: string) {
  switch (type) {
    case "pgcn_owned":
      return (
        <Badge
          variant="secondary"
          className="text-[10px] font-semibold text-primary bg-primary/10 border-primary/20 px-1.5 py-0"
        >
          PGCN Owned
        </Badge>
      );
    case "donated":
      return (
        <Badge
          variant="outline"
          className="text-[10px] font-semibold text-amber-600 border-amber-200 bg-amber-50 dark:bg-amber-950/20 px-1.5 py-0"
        >
          Donated
        </Badge>
      );
    case "leased":
      return (
        <Badge
          variant="outline"
          className="text-[10px] font-semibold text-foreground border-border px-1.5 py-0"
        >
          Leased
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
          {type}
        </Badge>
      );
  }
}

export function VehicleTableSection({
  vehicles,
  onViewProfile,
  onRenewVehicle,
  isLoading = false,
}: VehicleTableSectionProps) {
  const columns: DataGridColumn<VehicleWithDetails>[] = useMemo(
    () => [
      {
        id: "vehicle",
        header: "Vehicle & Plate #",
        accessorKey: "plateNo",
        sortable: true,
        className: "w-[21%]",
        cell: (v) => (
          <div className="flex items-center gap-2.5">
            <div className="relative size-10 rounded-lg bg-muted/80 border border-border flex items-center justify-center shrink-0 text-muted-foreground shadow-2xs overflow-hidden">
              {v.imageUrl ? (
                <Image
                  src={v.imageUrl}
                  alt={v.plateNo}
                  fill
                  unoptimized
                  sizes="40px"
                  className="object-cover"
                />
              ) : v.vehicleType.toLowerCase().includes("pickup") ||
                v.vehicleType.toLowerCase().includes("heavy") ? (
                <Truck className="size-5 text-primary/80" />
              ) : (
                <Car className="size-5 text-primary/80" />
              )}
            </div>

            <div className="min-w-0 space-y-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewProfile(v);
                }}
                className="font-bold text-xs sm:text-sm text-primary hover:underline tracking-wide text-left cursor-pointer truncate block"
              >
                {v.plateNo}
              </button>
              <p className="font-semibold text-xs text-foreground truncate max-w-[170px]">
                {v.brand} {v.model}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "category",
        header: "Office & Allocation",
        sortValue: (v) => v.assignedOffice || v.ownershipType,
        sortable: true,
        className: "w-[14%]",
        cell: (v) => (
          <div className="space-y-1">
            <p
              className="font-bold text-xs text-foreground truncate"
              title={v.assignedOffice}
            >
              {getOfficeShortcut(v.assignedOffice)}
            </p>
            <div>{getCategoryBadge(v.ownershipType)}</div>
          </div>
        ),
      },
      {
        id: "lto",
        header: "LTO Registration",
        className: "w-[17%]",
        cell: (v) => {
          const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";

          if (isExempt) {
            return (
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">Perpetual Deed</p>
                <p className="text-[11px] text-muted-foreground">Exempt LTO</p>
              </div>
            );
          }

          if (!v.latestRegistration) {
            return (
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-destructive">LTO Missing</p>
                <p className="text-[11px] text-muted-foreground">No OR on file</p>
              </div>
            );
          }

          if (v.latestRegistration.documentStatus === "pending_documents") {
            return (
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  Pending Documents
                </p>
                <p
                  className="text-[11px] text-muted-foreground truncate"
                  title={v.latestRegistration.remarks || "Awaiting required LTO documents"}
                >
                  {v.latestRegistration.remarks || "Awaiting required LTO documents"}
                </p>
              </div>
            );
          }

          const isExpired =
            v.latestRegistration.status === "expired" ||
            (v.latestRegistration.daysRemaining !== undefined &&
              v.latestRegistration.daysRemaining <= 0);
          const isExpiringSoon =
            v.latestRegistration.status === "expiring_soon" ||
            (v.latestRegistration.daysRemaining !== undefined &&
              v.latestRegistration.daysRemaining <= 30 &&
              v.latestRegistration.daysRemaining > 0);

          return (
            <div className="space-y-0.5">
              <p
                className={`text-xs ${
                  isExpired
                    ? "text-destructive font-bold"
                    : isExpiringSoon
                    ? "text-amber-600 dark:text-amber-400 font-bold"
                    : "text-foreground font-medium"
                }`}
              >
                {isExpired
                  ? `Expired (${v.latestRegistration.expiryDate})`
                  : isExpiringSoon
                  ? `Expires ${v.latestRegistration.expiryDate}`
                  : `Valid (${v.latestRegistration.expiryDate})`}
              </p>
              <p className="text-[11px] text-muted-foreground font-mono truncate">
                OR: {v.latestRegistration.registrationOrNo || "None"}
              </p>
            </div>
          );
        },
      },
      {
        id: "insurance",
        header: "GSIS Policy",
        className: "w-[17%]",
        cell: (v) => {
          const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";

          if (isExempt) {
            return (
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground">Perpetual / Donated</p>
                <p className="text-[11px] text-muted-foreground font-mono">
                  {v.latestInsurance?.policyNo || "GSIS-DON-0012"}
                </p>
              </div>
            );
          }

          if (!v.latestInsurance) {
            return (
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-destructive">Policy Missing</p>
                <p className="text-[11px] text-muted-foreground">No GSIS coverage</p>
              </div>
            );
          }

          if (v.latestInsurance.documentStatus === "pending_documents") {
            return (
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  Pending Documents
                </p>
                <p
                  className="text-[11px] text-muted-foreground truncate"
                  title={v.latestInsurance.remarks || "Awaiting required GSIS documents"}
                >
                  {v.latestInsurance.remarks || "Awaiting required GSIS documents"}
                </p>
              </div>
            );
          }

          const isExpired =
            v.latestInsurance.status === "expired" ||
            (v.latestInsurance.daysRemaining !== undefined &&
              v.latestInsurance.daysRemaining <= 0);
          const isExpiringSoon =
            v.latestInsurance.status === "expiring_soon" ||
            (v.latestInsurance.daysRemaining !== undefined &&
              v.latestInsurance.daysRemaining <= 30 &&
              v.latestInsurance.daysRemaining > 0);

          return (
            <div className="space-y-0.5">
              <p
                className={`text-xs ${
                  isExpired
                    ? "text-destructive font-bold"
                    : isExpiringSoon
                    ? "text-amber-600 dark:text-amber-400 font-bold"
                    : "text-foreground font-medium"
                }`}
              >
                {isExpired
                  ? "Expired"
                  : isExpiringSoon
                  ? `Expires ${v.latestInsurance.expiryDate}`
                  : `Insured (${v.latestInsurance.expiryDate})`}
              </p>
              <p className="text-[11px] text-muted-foreground font-mono truncate">
                Policy: {v.latestInsurance.policyNo || "None"}
              </p>
            </div>
          );
        },
      },
      {
        id: "status",
        header: "Status",
        className: "w-[11%]",
        cell: (v) => getVehicleComplianceBadge(v),
      },
      {
        id: "createdAt",
        header: "Date Created",
        accessorKey: "createdAt",
        sortable: true,
        className: "w-[11%]",
        cell: (v) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatDate(v.createdAt)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        align: "right",
        headerClassName: "text-right w-[9%]",
        className: "text-right w-[9%]",
        cell: (v) => {
          const isExpiringLto = v.status === "expiring_soon";
          const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";

          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewProfile(v);
                }}
                className="h-7 px-2 text-[11px] font-semibold border-border bg-card hover:bg-muted text-foreground cursor-pointer"
              >
                Profile
              </Button>
              <Button
                variant={isExpiringLto ? "default" : "outline"}
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onRenewVehicle(v);
                }}
                className={`h-7 px-2 text-[11px] font-semibold cursor-pointer ${
                  isExpiringLto
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "border-border bg-card hover:bg-muted text-foreground"
                }`}
              >
                {isExempt ? "Update" : "Renew"}
              </Button>
            </div>
          );
        },
      },
    ],
    [onViewProfile, onRenewVehicle]
  );

  const rowActions: DataGridRowAction<VehicleWithDetails>[] = useMemo(
    () => [
      {
        id: "view-profile",
        label: "View Vehicle Profile",
        description: "Inspect full vehicle specifications, assignment history, fuel balance, and documents.",
        icon: Eye,
        onClick: (v) => onViewProfile(v),
      },
      {
        id: "renew-vehicle",
        label: "Update Information / Document Renewal",
        description: "Process LTO registration or GSIS insurance document renewal.",
        icon: SealCheck,
        onClick: (v) => onRenewVehicle(v),
      },
    ],
    [onViewProfile, onRenewVehicle]
  );

  return (
    <DataGrid<VehicleWithDetails>
      data={vehicles}
      columns={columns}
      isLoading={isLoading}
      pageSize={10}
      pageSizeOptions={[5, 10, 25, 50]}
      preferenceKey="vehicles-table"
      hideToolbar
      rowActions={rowActions}
      rowActionTitle={(v) => `${v.plateNo} — ${v.brand} ${v.model}`}
      rowActionSubtitle={(v) =>
        `${v.assignedOffice} • Fuel: ${v.fuelBalanceLiters}L • Odometer: ${v.odometerKm.toLocaleString()} km`
      }
      emptyMessage="No Vehicles Found"
      emptySubMessage="No vehicles match the current filter criteria. Try adjusting the search query or status filters."
    />
  );
}
