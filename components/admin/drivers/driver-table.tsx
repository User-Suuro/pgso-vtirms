"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Power, Copy } from "@phosphor-icons/react/dist/ssr";
import { DataGrid, type DataGridColumn, type DataGridRowAction } from "@/components/shared/data-grid";
import { toast } from "@/lib/toast";
import { toggleDriverDutyAction } from "@/actions/driver.actions";
import { UpdateDutyModal } from "./update-duty-modal";
import type { DriverItem } from "@/types/driver.types";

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
      className: "w-[34%] sm:w-[25%]",
      cell: (row: DriverItem) => {
        const dotBg =
          row.dutyStatus === "on_duty"
            ? "bg-primary"
            : row.dutyStatus === "on_leave"
            ? "bg-amber-500"
            : "bg-emerald-500";
        return (
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="size-8 rounded-full bg-muted text-foreground border border-border flex items-center justify-center font-semibold text-xs">
                {row.fullName.slice(0, 2).toUpperCase()}
              </div>
              <span className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ${dotBg} ring-2 ring-card`} />
            </div>
            <div className="min-w-0 space-y-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onViewDetails) {
                    onViewDetails(row);
                  } else {
                    router.push(`/drivers/${encodeURIComponent(row.employeeId)}`);
                  }
                }}
                className="font-bold text-xs sm:text-sm text-primary hover:underline tracking-wide text-left cursor-pointer truncate block"
              >
                {row.fullName}
              </button>
              <p className="font-semibold text-xs text-foreground truncate">
                {row.employeeId}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      id: "designation",
      header: "Designation & Office",
      className: "w-[40%] sm:w-[33%]",
      cell: (row: DriverItem) => (
        <div className="min-w-0 space-y-0.5">
          <p className="font-bold text-xs text-foreground truncate">
            {row.position || "Driver II"}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {row.capitolOffice}{row.contactNumber ? ` • ${row.contactNumber}` : ""}
          </p>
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
          <div className="min-w-0 space-y-0.5">
            <p
              className={`text-xs ${
                row.licenseStatus === "expired"
                  ? "text-destructive font-bold"
                  : row.licenseStatus === "expiring_soon"
                  ? "text-amber-600 dark:text-amber-400 font-bold"
                  : "text-foreground font-medium"
              }`}
            >
              {row.licenseStatus === "expired"
                ? `Expired (${dateStr})`
                : row.licenseStatus === "expiring_soon"
                ? `Expires ${dateStr}`
                : `Valid (${dateStr})`}
            </p>
            <p className="text-[11px] text-muted-foreground font-mono truncate">
              Lic: {row.licenseNo || "None"}
            </p>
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
      headerClassName: "text-right w-[26%] sm:w-[16%]",
      className: "text-right w-[26%] sm:w-[16%]",
      cell: (row: DriverItem) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDutyModalDriver(row);
          }}
          disabled={updatingId === row.id}
          className="cursor-pointer inline-flex items-center justify-end hover:underline"
          title="Click to update duty or leave status"
        >
          {row.dutyStatus === "on_leave" ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
              <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
              <span>On Leave</span>
            </span>
          ) : row.dutyStatus === "on_duty" ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
              <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>On Duty</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary whitespace-nowrap">
              <span className="size-1.5 rounded-full bg-primary shrink-0" />
              <span>Standby</span>
            </span>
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
        pageSize={25}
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
