"use client";

import { useMemo } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Car, ShieldCheck, Warning, Wrench, CheckCircle, ArrowSquareOut, FileText, Receipt } from "@phosphor-icons/react/dist/ssr";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { InsuredVehicleWithIncident } from "@/types/incident.types";
import { formatDate } from "@/lib/format-date";

interface InsuredVehiclesTableProps {
  vehicles: InsuredVehicleWithIncident[];
  onFileIncident: (vehicle: InsuredVehicleWithIncident) => void;
  onApproveGsisFund: (vehicle: InsuredVehicleWithIncident) => void;
  onCompleteRepair: (vehicle: InsuredVehicleWithIncident) => void;
  onViewIncidentHistory: (vehicle: InsuredVehicleWithIncident) => void;
  isLoading?: boolean;
}

export function InsuredVehiclesTable({
  vehicles,
  onFileIncident,
  onApproveGsisFund,
  onCompleteRepair,
  onViewIncidentHistory,
  isLoading = false,
}: InsuredVehiclesTableProps) {
  const router = useRouter();

  const columns: DataGridColumn<InsuredVehicleWithIncident>[] = useMemo(
    () => [
      {
        id: "vehicle",
        header: "Vehicle Unit",
        sortValue: (v) => v.plateNo,
        className: "w-[34%] sm:w-[28%]",
        cell: (v) => (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative size-9 rounded-lg overflow-hidden bg-muted/40 border border-border shrink-0 flex items-center justify-center">
              {v.imageUrl ? (
                <Image
                  src={v.imageUrl}
                  alt={v.plateNo}
                  fill
                  unoptimized
                  className="object-cover"
                  sizes="36px"
                />
              ) : (
                <Car className="size-4 text-muted-foreground/60" />
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <span className="font-mono font-bold text-xs sm:text-sm text-foreground block truncate">
                {v.plateNo}
              </span>
              <span className="text-[11px] text-muted-foreground block truncate">
                {v.brand} {v.model}
              </span>
              <span className="text-[10px] text-muted-foreground/80 block truncate">
                {v.officeName || v.assignedOffice}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: "insurance",
        header: "GSIS Cover",
        sortValue: (v) => v.insuranceExpiryDate || "",
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[24%]",
        cell: (v) => (
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary shrink-0" />
              <span className="text-xs font-semibold text-foreground font-mono truncate">
                {v.policyNo || "In Effect"}
              </span>
            </div>
            <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
              <span>Expires: {v.insuranceExpiryDate || "Covered"}</span>
              {v.insuranceDaysRemaining !== null && (
                <span
                  className={
                    v.insuranceDaysRemaining <= 30
                      ? "text-amber-600 dark:text-amber-400 font-medium"
                      : "text-muted-foreground"
                  }
                >
                  ({v.insuranceDaysRemaining}d)
                </span>
              )}
            </div>
          </div>
        ),
      },
      {
        id: "status",
        header: "Stage & Claim Status",
        sortValue: (v) => v.status,
        className: "w-[42%] sm:w-[32%]",
        cell: (v) => {
          if (v.activeIncidentStatus === "for_gsis_approval") {
            return (
              <div className="space-y-0.5">
                <Badge
                  variant="outline"
                  className="text-xs font-semibold border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 gap-1"
                >
                  <FileText className="size-3" />
                  <span>In GSIS Auditing</span>
                </Badge>
                <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono block truncate">
                  {v.activeIncidentNumber || "Claim in review"}
                </span>
              </div>
            );
          }
          if (v.status === "under_repair" || v.activeIncidentStatus === "under_repair") {
            return (
              <div className="space-y-0.5">
                <Badge
                  variant="outline"
                  className="text-xs font-semibold border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 gap-1"
                >
                  <Wrench className="size-3" />
                  <span>Under Repair</span>
                </Badge>
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium block truncate">
                  {v.activeIncidentNumber || "Shop repair in progress"}
                </span>
              </div>
            );
          }
          return (
            <div className="space-y-0.5">
              <Badge
                variant="outline"
                className="text-xs font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1"
              >
                <CheckCircle className="size-3" />
                <span>Compliant Active</span>
              </Badge>
              <span className="text-[10px] text-muted-foreground block truncate">
                No active damage on file
              </span>
            </div>
          );
        },
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        headerClassName: "text-right w-[24%] sm:w-[16%]",
        className: "text-right w-[24%] sm:w-[16%]",
        cell: (v) => {
          if (v.activeIncidentStatus === "for_gsis_approval") {
            return (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs font-medium border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 gap-1 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onApproveGsisFund(v);
                }}
              >
                <Receipt className="size-3" />
                <span>Fund OR</span>
              </Button>
            );
          }
          if (v.status === "under_repair" || v.activeIncidentStatus === "under_repair") {
            return (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs font-medium border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 gap-1 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onCompleteRepair(v);
                }}
              >
                <Wrench className="size-3" />
                <span>Shop OR</span>
              </Button>
            );
          }
          return (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs font-medium border-border hover:bg-muted/50 gap-1 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onFileIncident(v);
              }}
            >
              <Warning className="size-3 text-amber-500" />
              <span>Incident</span>
            </Button>
          );
        },
      },
    ],
    [onFileIncident, onApproveGsisFund, onCompleteRepair]
  );

  const rowActions: DataGridRowAction<InsuredVehicleWithIncident>[] = useMemo(
    () => [
      {
        id: "file-incident",
        label: "File Incident Report (Stage 1)",
        description: "Submit damage narrative, multiple drivers, police blotter, and damage photos",
        icon: Warning,
        onClick: (v) => onFileIncident(v),
      },
      {
        id: "approve-gsis-fund",
        label: "Record GSIS Fund Approval (Stage 2)",
        description: "Upload GSIS Official Receipt, approved repair fund amount, and mark Under Repair",
        icon: Receipt,
        onClick: (v) => onApproveGsisFund(v),
        hidden: (v) => v.activeIncidentStatus !== "for_gsis_approval",
      },
      {
        id: "complete-repair",
        label: "Submit Shop Repair OR & Restore Vehicle (Stage 3)",
        description: "Upload Shop Official Receipt, repair invoice, and mark vehicle repaired & usable",
        icon: Wrench,
        onClick: (v) => onCompleteRepair(v),
        hidden: (v) => v.status !== "under_repair" && v.activeIncidentStatus !== "under_repair",
      },
      {
        id: "view-incidents",
        label: "View Incident History & Records",
        description: "Inspect filed damage claims and repairs for this vehicle",
        icon: FileText,
        onClick: (v) => onViewIncidentHistory(v),
      },
      {
        id: "view-profile",
        label: "View Vehicle Profile",
        description: "Inspect full 4 exterior angles, registration, and GSIS policy record",
        icon: ArrowSquareOut,
        onClick: (v) => router.push(`/vehicles/${v.chassisNo}`),
      },
    ],
    [onFileIncident, onApproveGsisFund, onCompleteRepair, onViewIncidentHistory, router]
  );

  return (
    <DataGrid
      data={vehicles}
      columns={columns}
      isLoading={isLoading}
      getRowKey={(v) => v.id}
      searchPlaceholder="Search insured vehicles by plate, model, office, or policy..."
      searchKey={(v) =>
        `${v.plateNo} ${v.brand} ${v.model} ${v.assignedOffice} ${v.policyNo || ""} ${v.activeIncidentNumber || ""}`
      }
      rowActions={rowActions}
      rowActionTitle={(v) => `Vehicle ${v.plateNo} Actions`}
      rowActionSubtitle={(v) => `${v.brand} ${v.model} (${v.assignedOffice})`}
      renderActionItemSummary={(v) => (
        <div className="p-3 rounded-xl border border-primary/20 bg-primary/5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-background border border-primary/30 text-primary">
                {v.plateNo}
              </span>
              <span className="font-bold text-xs text-foreground truncate">
                {v.brand} {v.model}
              </span>
              {v.yearModel && (
                <span className="text-muted-foreground text-[11px]">({v.yearModel})</span>
              )}
            </div>
            {v.hasActiveIncident ? (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold py-0.5 px-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
              >
                {v.activeIncidentStatus === "under_repair"
                  ? "Under Repair"
                  : "Incident Pending"}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold py-0.5 px-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
              >
                Active Insured
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
            <span className="text-foreground font-medium">{v.assignedOffice}</span>
            {v.policyNo && (
              <>
                <span>•</span>
                <span className="font-mono">Policy: {v.policyNo}</span>
              </>
            )}
            {v.chassisNo && (
              <>
                <span>•</span>
                <span className="font-mono opacity-80">Chassis: {v.chassisNo}</span>
              </>
            )}
          </div>
        </div>
      )}
      pageSize={10}
      pageSizeOptions={[10, 20, 50]}
    />
  );
}
