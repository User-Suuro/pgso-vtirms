"use client";

import { useMemo } from "react";
import Image from "next/image";
import { Users, Eye, Trash, UserCheck, Buildings } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import type { OfficeWithEmployees } from "@/actions/office.actions";

interface OfficeTableSectionProps {
  offices: OfficeWithEmployees[];
  onViewDetails: (office: OfficeWithEmployees) => void;
  onDeleteOffice: (office: OfficeWithEmployees) => void;
  isLoading?: boolean;
}

export function OfficeTableSection({
  offices,
  onViewDetails,
  onDeleteOffice,
  isLoading = false,
}: OfficeTableSectionProps) {
  const columns: DataGridColumn<OfficeWithEmployees>[] = useMemo(
    () => [
      {
        id: "officeName",
        header: "Requester Office",
        accessorKey: "officeName",
        sortable: true,
        className: "w-[54%] sm:w-[50%]",
        cell: (item) => {
          const cleanName = item.shortCode
            ? item.officeName.replace(/\s*\([^)]+\)\s*$/, "").trim()
            : item.officeName;
          return (
            <div className="flex items-center gap-2.5 min-w-0">
              {item.logoUrl ? (
                <div className="size-8 rounded-lg overflow-hidden border border-border bg-white flex items-center justify-center shrink-0 p-0.5 shadow-2xs">
                  <Image
                    src={item.logoUrl}
                    alt={item.officeName}
                    width={32}
                    height={32}
                    unoptimized
                    className="size-full object-contain"
                  />
                </div>
              ) : item.shortCode === "PGSO" || item.officeName.includes("General Services") ? (
                <div className="size-8 rounded-lg overflow-hidden border border-border bg-white flex items-center justify-center shrink-0 p-0.5 shadow-2xs">
                  <Image
                    src="/logo.svg"
                    alt="PGSO Seal"
                    width={32}
                    height={32}
                    className="size-full object-contain"
                  />
                </div>
              ) : (
                <div className="size-8 rounded-lg border border-border bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                  <Buildings className="size-4" />
                </div>
              )}
              <div className="flex-1 space-y-0.5 min-w-0 overflow-hidden">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Badge
                    variant="secondary"
                    className="font-mono text-[10px] font-semibold uppercase px-1.5 py-0 shrink-0"
                  >
                    {item.shortCode || "N/A"}
                  </Badge>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewDetails(item);
                    }}
                    className="font-bold text-primary hover:underline text-xs sm:text-sm truncate min-w-0 flex-1 text-left cursor-pointer"
                    title={item.officeName}
                  >
                    {cleanName}
                  </button>
                </div>
                {item.description && (
                  <p className="text-[11px] text-muted-foreground truncate" title={item.description}>
                    {item.description}
                  </p>
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: "contactPerson",
        header: "Department Head",
        accessorKey: "contactPerson",
        sortable: true,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[25%]",
        cell: (item) => (
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-foreground font-bold truncate">
              <UserCheck className="size-3.5 text-muted-foreground shrink-0" />
              <span className="truncate">{item.contactPerson || "Not assigned"}</span>
            </div>
            {item.contactNumber && (
              <p className="text-[11px] text-muted-foreground font-mono truncate">
                {item.contactNumber}
              </p>
            )}
          </div>
        ),
      },
      {
        id: "employeeCount",
        header: "Staff",
        accessorKey: "employeeCount",
        sortable: true,
        align: "center",
        headerClassName: "hidden sm:table-cell",
        className: "hidden sm:table-cell w-[12%]",
        cell: (item) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(item);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-muted hover:bg-muted/80 text-foreground cursor-pointer transition-colors"
          >
            <Users className="size-3.5 text-primary" />
            <span>{item.employeeCount}</span>
          </button>
        ),
      },
      {
        id: "actions",
        header: "Action",
        align: "right",
        headerClassName: "text-right w-[24%] sm:w-[13%]",
        className: "text-right w-[24%] sm:w-[13%]",
        cell: (item) => (
          <div className="flex items-center justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onViewDetails(item);
              }}
              className="h-7 px-2.5 text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Eye className="size-3.5 text-primary" />
              <span>Details</span>
            </Button>
          </div>
        ),
      },
    ],
    [onViewDetails]
  );

  const rowActions: DataGridRowAction<OfficeWithEmployees>[] = useMemo(
    () => [
      {
        id: "view-details",
        label: "View Office Details & Staff",
        description: `Inspect department head, contact hotline, and view registered staff members.`,
        icon: Eye,
        onClick: (item) => onViewDetails(item),
      },
      {
        id: "delete-office",
        label: "Delete Requester Office",
        description: "Remove this department from active provincial fleet routing.",
        icon: Trash,
        variant: "destructive",
        onClick: (item) => onDeleteOffice(item),
      },
    ],
    [onViewDetails, onDeleteOffice]
  );

  return (
    <div className="space-y-4">
      <DataGrid
        data={offices}
        columns={columns}
        isLoading={isLoading}
        searchKey={(item) =>
          `${item.officeName} ${item.shortCode || ""} ${item.contactPerson || ""}`
        }
        searchPlaceholder="Filter requester offices by name, acronym, or head..."
        pageSize={25}
        preferenceKey="offices-table"
        rowActions={rowActions}
        rowActionTitle={(item) => `${item.officeName} (${item.shortCode || "Office"})`}
        rowActionSubtitle={(item) =>
          `Department Head: ${item.contactPerson || "Not assigned"} • Contact: ${item.contactNumber || "N/A"} • ${item.employeeCount} Staff Members`
        }
        emptyMessage="No requester offices registered yet"
        emptySubMessage="Click 'Register Requester Office' above to add an authorized provincial requesting department."
      />
    </div>
  );
}
