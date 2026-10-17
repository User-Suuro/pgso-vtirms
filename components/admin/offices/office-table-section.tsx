"use client";

import { useMemo } from "react";
import Image from "next/image";
import { Users, Eye, Trash, Phone, UserCheck, Buildings } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import type { OfficeWithEmployees } from "@/actions/office.actions";
import { formatDate } from "@/lib/format-date";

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
        className: "w-[46%] sm:w-[38%]",
        cell: (item) => (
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
              <div className="size-8 rounded-lg border border-border bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Buildings className="size-4" />
              </div>
            )}
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge
                  variant="secondary"
                  className="font-mono text-[10px] font-bold uppercase px-1.5 py-0"
                >
                  {item.shortCode || "N/A"}
                </Badge>
                <p className="font-bold text-foreground text-xs sm:text-sm truncate">
                  {item.officeName}
                </p>
              </div>
              {item.description && (
                <p className="text-[11px] text-muted-foreground truncate">
                  {item.description}
                </p>
              )}
            </div>
          </div>
        ),
      },
      {
        id: "contactPerson",
        header: "Department Head",
        accessorKey: "contactPerson",
        sortable: true,
        headerClassName: "hidden md:table-cell",
        className: "hidden md:table-cell w-[28%]",
        cell: (item) => (
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-foreground font-medium truncate">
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
        className: "hidden sm:table-cell w-[16%]",
        cell: (item) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(item);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-muted hover:bg-muted/80 text-foreground cursor-pointer transition-colors"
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
        headerClassName: "text-right w-[26%] sm:w-[18%]",
        className: "text-right w-[26%] sm:w-[18%]",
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
    [onViewDetails, onDeleteOffice]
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
        pageSize={10}
        pageSizeOptions={[5, 10, 25, 50]}
        preferenceKey="offices-table"
        rowActions={rowActions}
        rowActionTitle={(item) => `${item.officeName} (${item.shortCode || "Office"})`}
        rowActionSubtitle={(item) =>
          `Department Head: ${item.contactPerson || "Not assigned"} • Hotline: ${item.contactNumber || "N/A"} • ${item.employeeCount} Staff Members`
        }
        emptyMessage="No requester offices registered yet"
        emptySubMessage="Click 'Register Requester Office' above to add an authorized provincial requesting department."
      />
    </div>
  );
}
