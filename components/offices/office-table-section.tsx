"use client";

import { useMemo } from "react";
import { Users, Eye, Trash2, Phone, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataGrid, type DataGridColumn } from "@/components/shared/data-grid";
import type { OfficeWithEmployees } from "@/actions/office.actions";

interface OfficeTableSectionProps {
  offices: OfficeWithEmployees[];
  onViewDetails: (office: OfficeWithEmployees) => void;
  onDeleteOffice: (office: OfficeWithEmployees) => void;
}

export function OfficeTableSection({
  offices,
  onViewDetails,
  onDeleteOffice,
}: OfficeTableSectionProps) {
  const columns: DataGridColumn<OfficeWithEmployees>[] = useMemo(
    () => [
      {
        id: "shortCode",
        header: "Code",
        accessorKey: "shortCode",
        sortable: true,
        className: "w-24",
        cell: (item) => (
          <Badge
            variant="secondary"
            className="font-mono text-xs font-bold uppercase px-2 py-0.5"
          >
            {item.shortCode || "N/A"}
          </Badge>
        ),
      },
      {
        id: "officeName",
        header: "Requester Office Name",
        accessorKey: "officeName",
        sortable: true,
        cell: (item) => (
          <div className="space-y-0.5 max-w-sm sm:max-w-md">
            <p className="font-bold text-foreground text-xs sm:text-sm">
              {item.officeName}
            </p>
            {item.description && (
              <p className="text-[11px] text-muted-foreground truncate">
                {item.description}
              </p>
            )}
          </div>
        ),
      },
      {
        id: "contactPerson",
        header: "Department Head",
        accessorKey: "contactPerson",
        sortable: true,
        cell: (item) => (
          <div className="flex items-center gap-1.5 text-xs text-foreground font-medium">
            <UserCheck className="size-3.5 text-muted-foreground shrink-0" />
            <span>{item.contactPerson || "Not assigned"}</span>
          </div>
        ),
      },
      {
        id: "contactNumber",
        header: "Contact Hotline",
        accessorKey: "contactNumber",
        cell: (item) => (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
            <Phone className="size-3.5 text-muted-foreground shrink-0" />
            <span>{item.contactNumber || "—"}</span>
          </div>
        ),
      },
      {
        id: "employeeCount",
        header: "Employees",
        accessorKey: "employeeCount",
        sortable: true,
        align: "center",
        cell: (item) => (
          <button
            type="button"
            onClick={() => onViewDetails(item)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-muted hover:bg-muted/80 text-foreground cursor-pointer transition-colors"
          >
            <Users className="size-3.5 text-primary" />
            <span>{item.employeeCount}</span>
          </button>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        align: "right",
        cell: (item) => (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onViewDetails(item)}
              className="h-8 px-2.5 text-xs font-semibold gap-1.5"
            >
              <Eye className="size-3.5 text-primary" />
              <span>Details</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDeleteOffice(item)}
              aria-label={`Delete ${item.officeName}`}
              className="h-8 px-2 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [onViewDetails, onDeleteOffice]
  );

  return (
    <div className="space-y-4">
      <DataGrid
        data={offices}
        columns={columns}
        searchKey={(item) =>
          `${item.officeName} ${item.shortCode || ""} ${item.contactPerson || ""}`
        }
        searchPlaceholder="Filter requester offices by name, acronym, or head..."
        pageSize={10}
        emptyMessage="No requester offices registered yet"
        emptySubMessage="Click 'Register Requester Office' above to add an authorized provincial requesting department."
      />
    </div>
  );
}
