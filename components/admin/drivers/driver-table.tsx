"use client";

import { useState } from "react";
import {
  Eye,
  Power,
  Copy,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Clock,
  Phone,
  Mail,
} from "lucide-react";
import { DataGrid, type DataGridColumn, type DataGridRowAction } from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/toast";
import { toggleDriverDutyAction } from "@/actions/driver.actions";
import type { DriverItem } from "@/types/driver.types";

interface DriverTableProps {
  drivers: DriverItem[];
  onRefresh: () => void;
  onViewDetails?: (driver: DriverItem) => void;
}

export function DriverTable({
  drivers,
  onRefresh,
  onViewDetails,
}: DriverTableProps) {
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  async function handleToggleStatus(driver: DriverItem) {
    setUpdatingId(driver.id);
    try {
      const res = await toggleDriverDutyAction(driver.id, !driver.isActive);
      if (res.success) {
        toast.success(
          !driver.isActive
            ? `${driver.fullName} is now On Duty & available for dispatch`
            : `${driver.fullName} set to Standby / Off Duty`
        );
        onRefresh();
      } else {
        toast.error("Failed to update status", { description: res.error });
      }
    } catch {
      toast.error("Network or server error updating driver status");
    } finally {
      setUpdatingId(null);
    }
  }

  const columns: DataGridColumn<DriverItem>[] = [
    {
      id: "driver",
      header: "Driver Personnel",
      accessorKey: "fullName",
      sortValue: (row: DriverItem) => row.fullName,
      sortable: true,
      cell: (row: DriverItem) => (
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-xs shrink-0">
            {row.fullName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-foreground text-xs sm:text-sm truncate">
              {row.fullName}
            </p>
            <p className="text-[11px] text-muted-foreground font-mono truncate">
              {row.employeeId}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "designation",
      header: "Designation & Office",
      cell: (row: DriverItem) => (
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold text-foreground truncate">
            {row.position || "PGSO Chauffeur Driver"}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {row.capitolOffice}
          </p>
        </div>
      ),
    },
    {
      id: "license",
      header: "Driver's License (LTO)",
      cell: (row: DriverItem) => (
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-bold font-mono text-foreground">
            {row.licenseNo || "No license recorded"}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {row.licenseType || "Professional"}
          </p>
        </div>
      ),
    },
    {
      id: "licenseExpiry",
      header: "License Expiration",
      accessorKey: "licenseExpiry",
      sortable: true,
      cell: (row: DriverItem) => {
        if (!row.licenseExpiry) {
          return (
            <Badge variant="outline" className="text-[10px] text-muted-foreground">
              Missing Expiry
            </Badge>
          );
        }

        const dateStr = new Date(row.licenseExpiry).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        });

        if (row.licenseStatus === "expired") {
          return (
            <div className="space-y-0.5">
              <Badge variant="destructive" className="text-[10px] gap-1">
                <XCircle className="size-3" />
                <span>Expired</span>
              </Badge>
              <p className="text-[11px] text-muted-foreground font-mono">{dateStr}</p>
            </div>
          );
        }

        if (row.licenseStatus === "expiring_soon") {
          return (
            <div className="space-y-0.5">
              <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-300 gap-1 font-semibold">
                <AlertCircle className="size-3" />
                <span>Expires in {row.daysUntilExpiry}d</span>
              </Badge>
              <p className="text-[11px] text-muted-foreground font-mono">{dateStr}</p>
            </div>
          );
        }

        return (
          <div className="space-y-0.5">
            <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-300 gap-1 font-semibold">
              <CheckCircle2 className="size-3" />
              <span>Valid</span>
            </Badge>
            <p className="text-[11px] text-muted-foreground font-mono">{dateStr}</p>
          </div>
        );
      },
    },
    {
      id: "dutyStatus",
      header: "Duty Readiness",
      accessorKey: "isActive",
      sortValue: (row: DriverItem) => (row.isActive ? "On Duty" : "Standby"),
      sortable: true,
      cell: (row: DriverItem) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleStatus(row);
          }}
          disabled={updatingId === row.id}
          className="cursor-pointer"
          title="Click to toggle duty status"
        >
          {row.isActive ? (
            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] gap-1 font-semibold">
              <span className="size-1.5 rounded-full bg-white animate-pulse" />
              <span>On Duty / Active</span>
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[11px] gap-1">
              <Clock className="size-3" />
              <span>Standby / Off Duty</span>
            </Badge>
          )}
        </button>
      ),
    },
    {
      id: "contact",
      header: "Contact Details",
      cell: (row: DriverItem) => (
        <div className="space-y-0.5 text-[11px] text-muted-foreground">
          {row.contactNumber && (
            <p className="flex items-center gap-1 font-mono">
              <Phone className="size-3 text-muted-foreground" />
              <span>{row.contactNumber}</span>
            </p>
          )}
          <p className="flex items-center gap-1 truncate max-w-[160px]">
            <Mail className="size-3 text-muted-foreground" />
            <span className="truncate">{row.email}</span>
          </p>
        </div>
      ),
    },
  ];

  const rowActions: DataGridRowAction<DriverItem>[] = [
    {
      id: "view-profile",
      label: "View Driver Details",
      description: "Inspect official driver qualifications, license status, and contact info",
      icon: Eye,
      onClick: (driver: DriverItem) => {
        if (onViewDetails) {
          onViewDetails(driver);
        } else {
          toast.info(`${driver.fullName} (${driver.employeeId})`, {
            description: `License: ${driver.licenseNo} • ${driver.licenseType} • Expiry: ${driver.licenseExpiry || "N/A"}`,
          });
        }
      },
    },
    {
      id: "toggle-duty",
      label: "Toggle Duty / Standby Status",
      description: "Switch driver between Active On-Duty and Standby Pool",
      icon: Power,
      onClick: (driver: DriverItem) => handleToggleStatus(driver),
    },
    {
      id: "copy-license",
      label: "Copy License Number",
      description: "Copy official LTO license code to system clipboard",
      icon: Copy,
      onClick: (driver: DriverItem) => {
        if (driver.licenseNo) {
          navigator.clipboard.writeText(driver.licenseNo);
          toast.success("License number copied to clipboard", {
            description: driver.licenseNo,
          });
        }
      },
    },
  ];

  return (
    <DataGrid
      data={drivers}
      columns={columns}
      getRowKey={(d) => d.id}
      searchKey={(d) => `${d.fullName} ${d.employeeId} ${d.licenseNo || ""}`}
      searchPlaceholder="Search drivers by name, employee ID, license number..."
      rowActions={rowActions}
      rowActionTitle={(d) => `${d?.fullName || "Driver"} — ${d?.employeeId || ""}`}
      rowActionSubtitle={(d) =>
        `LTO License: ${d?.licenseNo || "N/A"} • ${d?.position || "Chauffeur"} • ${d?.isActive ? "On Duty" : "Standby"}`
      }
      emptyMessage="No Certified Drivers Found"
      emptySubMessage="Register provincial motorpool chauffeurs to enable dispatch assignments."
      preferenceKey="pgso-vtirms-drivers-preferences"
      pageSize={10}
      pageSizeOptions={[5, 10, 25, 50]}
    />
  );
}
