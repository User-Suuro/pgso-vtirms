"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  Power,
  Copy,
  CheckCircle2,
  AlertCircle,
  Clock,
  Phone,
  Mail,
  AlertTriangle,
} from "lucide-react";
import { DataGrid, type DataGridColumn, type DataGridRowAction } from "@/components/shared/data-grid";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/toast";
import { toggleDriverDutyAction } from "@/actions/driver.actions";
import { UpdateDutyModal } from "./update-duty-modal";
import type { DriverItem } from "@/types/driver.types";
import { formatDate } from "@/lib/format-date";

interface DriverTableProps {
  drivers: DriverItem[];
  onRefresh: () => void;
  onViewDetails?: (driver: DriverItem) => void;
  isLoading?: boolean;
}

export function DriverTable({
  drivers,
  onRefresh,
  onViewDetails,
  isLoading = false,
}: DriverTableProps) {
  const router = useRouter();
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [dutyModalDriver, setDutyModalDriver] = useState<DriverItem | null>(null);

  async function handleToggleStatus(driver: DriverItem) {
    if (driver.dutyStatus === "on_leave") {
      setDutyModalDriver(driver);
      return;
    }

    setUpdatingId(driver.id);
    try {
      const res = await toggleDriverDutyAction(driver.id, !driver.isActive);
      if (res.success) {
        toast.success(
          !driver.isActive
            ? `${driver.fullName} is now On Duty & available for dispatch`
            : `${driver.fullName} set to Standby Pool`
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
            {row.position || "Driver II"}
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
            {row.licenseType || "Codes 1, 2, 3"}
          </p>
        </div>
      ),
    },
    {
      id: "licenseStatus",
      header: "License Validity",
      accessorKey: "licenseStatus",
      sortValue: (row: DriverItem) => row.licenseStatus,
      sortable: true,
      cell: (row: DriverItem) => {
        const dateStr = row.licenseExpiry || "N/A";
        if (row.licenseStatus === "expired") {
          return (
            <div className="space-y-0.5">
              <Badge variant="destructive" className="text-[10px] gap-1 font-semibold">
                <AlertCircle className="size-3" />
                <span>Expired</span>
              </Badge>
              <p className="text-[11px] text-destructive font-mono">{dateStr}</p>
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
              <p className="text-[11px] text-amber-800 font-mono">{dateStr}</p>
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
      accessorKey: "dutyStatus",
      sortValue: (row: DriverItem) => row.dutyStatus,
      sortable: true,
      cell: (row: DriverItem) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDutyModalDriver(row);
          }}
          disabled={updatingId === row.id}
          className="cursor-pointer text-left"
          title="Click to update duty or leave status"
        >
          {row.dutyStatus === "on_leave" ? (
            <div className="space-y-0.5">
              <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] gap-1 font-semibold">
                <AlertTriangle className="size-3 text-amber-600" />
                <span>On Leave</span>
              </Badge>
              {row.leaveReturnDate && (
                <p className="text-[10px] text-muted-foreground font-mono">
                  Return: {row.leaveReturnDate}
                </p>
              )}
            </div>
          ) : row.dutyStatus === "on_duty" ? (
            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] gap-1 font-semibold shadow-2xs">
              <span className="size-1.5 rounded-full bg-white animate-pulse" />
              <span>On Duty / Active</span>
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[11px] gap-1 bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
              <Clock className="size-3 text-blue-600" />
              <span>Standby Pool</span>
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
    {
      id: "createdAt",
      header: "Date Created",
      accessorKey: "createdAt",
      sortValue: (row: DriverItem) => (row.createdAt ? new Date(row.createdAt).getTime() : 0),
      sortable: true,
      cell: (row: DriverItem) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {formatDate(row.createdAt)}
        </span>
      ),
    },
  ];

  const rowActions: DataGridRowAction<DriverItem>[] = [
    {
      id: "view-profile",
      label: "View Driver Profile & Timetable",
      description: "Inspect official driver qualifications, license status, and weekly timetable",
      icon: Eye,
      onClick: (driver: DriverItem) => {
        if (onViewDetails) {
          onViewDetails(driver);
        } else {
          router.push(`/drivers/${encodeURIComponent(driver.employeeId)}`);
        }
      },
    },
    {
      id: "update-duty",
      label: "Update Duty & Leave Status",
      description: "Switch driver between On-Duty, Standby, or On Leave with return date",
      icon: Power,
      onClick: (driver: DriverItem) => {
        setDutyModalDriver(driver);
      },
    },
    {
      id: "toggle-duty",
      label: "Quick Toggle Duty / Standby",
      description: "Toggle driver duty active status",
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
    <>
      <DataGrid
        data={drivers}
        columns={columns}
        isLoading={isLoading}
        getRowKey={(d) => d.id}
        searchKey={(d) => `${d.fullName} ${d.employeeId} ${d.licenseNo || ""} ${d.dutyStatus}`}
        searchPlaceholder="Search drivers by name, employee ID, license number, or status..."
        rowActions={rowActions}
        rowActionTitle={(d) => `${d?.fullName || "Driver"} — ${d?.employeeId || ""}`}
        rowActionSubtitle={(d) =>
          `Status: ${d?.dutyStatus || "standby"} • LTO License: ${d?.licenseNo || "N/A"} • ${d?.position || "Chauffeur"}`
        }
        emptyMessage="No Certified Drivers Found"
        emptySubMessage="Register provincial motorpool chauffeurs to enable dispatch assignments."
        preferenceKey="pgso-vtirms-drivers-preferences"
        pageSize={10}
        pageSizeOptions={[5, 10, 25, 50]}
      />

      <UpdateDutyModal
        driver={dutyModalDriver}
        open={!!dutyModalDriver}
        onOpenChange={(open) => !open && setDutyModalDriver(null)}
        onSuccess={onRefresh}
      />
    </>
  );
}
