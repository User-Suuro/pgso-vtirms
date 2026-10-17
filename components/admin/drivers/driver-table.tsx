"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Power, Copy, CheckCircle, WarningCircle, Clock, Phone, Envelope, Warning } from "@phosphor-icons/react/dist/ssr";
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
      className: "w-[36%] sm:w-[28%]",
      cell: (row: DriverItem) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-8 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-xs shrink-0">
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
      className: "w-[36%] sm:w-[28%]",
      cell: (row: DriverItem) => (
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold text-foreground truncate">
            {row.position || "Driver II"}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {row.capitolOffice}
          </p>
          {row.contactNumber && (
            <p className="text-[10px] text-muted-foreground font-mono truncate">
              {row.contactNumber}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "license",
      header: "Driver's License (LTO)",
      headerClassName: "hidden md:table-cell",
      className: "hidden md:table-cell w-[24%]",
      cell: (row: DriverItem) => {
        const dateStr = row.licenseExpiry || "N/A";
        return (
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-bold font-mono text-foreground truncate">
              {row.licenseNo || "No license"}
            </p>
            {row.licenseStatus === "expired" ? (
              <Badge variant="destructive" className="text-[10px] gap-1 font-semibold px-1.5 py-0">
                <WarningCircle className="size-3" />
                <span>Expired ({dateStr})</span>
              </Badge>
            ) : row.licenseStatus === "expiring_soon" ? (
              <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 gap-1 font-semibold px-1.5 py-0">
                <WarningCircle className="size-3" />
                <span>Expires {dateStr}</span>
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 gap-1 font-semibold px-1.5 py-0">
                <CheckCircle className="size-3" />
                <span>Valid ({dateStr})</span>
              </Badge>
            )}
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
      align: "right",
      headerClassName: "text-right w-[28%] sm:w-[20%]",
      className: "text-right w-[28%] sm:w-[20%]",
      cell: (row: DriverItem) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDutyModalDriver(row);
          }}
          disabled={updatingId === row.id}
          className="cursor-pointer inline-flex justify-end"
          title="Click to update duty or leave status"
        >
          {row.dutyStatus === "on_leave" ? (
            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] sm:text-xs gap-1 font-semibold">
              <Warning className="size-3 text-amber-600" />
              <span>On Leave</span>
            </Badge>
          ) : row.dutyStatus === "on_duty" ? (
            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] sm:text-xs gap-1 font-semibold shadow-2xs">
              <span className="size-1.5 rounded-full bg-white animate-pulse" />
              <span>On Duty</span>
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[10px] sm:text-xs gap-1 bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
              <Clock className="size-3 text-blue-600" />
              <span>Standby</span>
            </Badge>
          )}
        </button>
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
