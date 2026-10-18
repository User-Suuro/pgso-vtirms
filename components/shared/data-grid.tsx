"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CaretLeft, CaretRight, MagnifyingGlass, X, ArrowsDownUp, ArrowUp, ArrowDown, Tray, Sliders } from "@phosphor-icons/react/dist/ssr";
import { useStoredPageSize } from "@/lib/user-preferences";

export interface DataGridColumn<TData> {
  id: string;
  header: string | React.ReactNode;
  accessorKey?: keyof TData;
  sortValue?: (item: TData) => unknown;
  sortFn?: (a: TData, b: TData, direction: "asc" | "desc") => number;
  cell?: (item: TData, index: number) => React.ReactNode;
  className?: string;
  headerClassName?: string;
  align?: "left" | "center" | "right";
  sortable?: boolean;
}

export interface DataGridRowAction<TData> {
  id: string;
  label: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  variant?: "default" | "secondary" | "outline" | "destructive";
  onClick: (item: TData) => void;
  hidden?: (item: TData) => boolean;
  disabled?: (item: TData) => boolean;
}

export interface DataGridProps<TData> {
  data: TData[];
  columns: DataGridColumn<TData>[];
  searchKey?: keyof TData | ((item: TData) => string);
  searchPlaceholder?: string;
  pageSize?: number;
  pageSizeOptions?: number[];
  emptyMessage?: string;
  emptySubMessage?: string;
  toolbarActions?: React.ReactNode;
  toolbarClassName?: string;
  className?: string;
  tableClassName?: string;
  isLoading?: boolean;
  getRowKey?: (item: TData, index: number) => React.Key;
  onRowClick?: (item: TData, index: number) => void;
  rowActions?:
    | DataGridRowAction<TData>[]
    | ((item: TData) => DataGridRowAction<TData>[]);
  rowActionTitle?: string | ((item: TData) => string);
  rowActionSubtitle?: string | ((item: TData) => string);
  renderActionItemSummary?: (item: TData) => React.ReactNode;
  renderExpandedRow?: (item: TData, isExpanded: boolean) => React.ReactNode;
  expandedRowKey?: React.Key | null;
  onToggleExpandRow?: (key: React.Key) => void;
  hideToolbar?: boolean;
  borderless?: boolean;
  preferenceKey?: string;
}

type SortDirection = "asc" | "desc" | null;

function getRowKeyFallback<T>(item: T, index: number): React.Key {
  if (typeof item === "object" && item !== null && "id" in item) {
    const idVal = (item as { id: unknown }).id;
    if (typeof idVal === "string" || typeof idVal === "number") {
      return idVal;
    }
  }
  return index;
}

function getItemDisplayLabel(item: unknown): string {
  if (!item || typeof item !== "object") return "Current Item";
  const rec = item as Record<string, unknown>;

  if (rec.incidentNumber && rec.plateNo) {
    return `${rec.incidentNumber} — ${rec.plateNo}${rec.vehicleName ? ` (${rec.vehicleName})` : ""}`;
  }
  if (rec.plateNo) {
    return `${rec.plateNo}${rec.brand || rec.model ? ` — ${rec.brand || ""} ${rec.model || ""}`.trim() : ""}`;
  }
  if (rec.tripTicketNumber) {
    return `Trip Ticket #${rec.tripTicketNumber}`;
  }
  if (rec.fullName) {
    return `${rec.fullName}${rec.employeeId ? ` (${rec.employeeId})` : ""}`;
  }
  if (rec.officeName) {
    return `${rec.officeName}${rec.shortCode ? ` (${rec.shortCode})` : ""}`;
  }
  if (rec.action && rec.id) {
    return `${rec.action} (ID: ${rec.id})`;
  }
  if (rec.name) {
    return String(rec.name);
  }
  if (rec.title) {
    return String(rec.title);
  }
  if (rec.id) {
    return `Item #${rec.id}`;
  }
  return "Selected Record";
}

export function DataGrid<TData>({
  data,
  columns,
  searchKey,
  searchPlaceholder = "Search records...",
  pageSize = 10,
  pageSizeOptions,
  emptyMessage = "No records found",
  emptySubMessage = "Try adjusting your search query or add a new entry.",
  toolbarActions,
  toolbarClassName = "",
  className = "",
  tableClassName = "",
  isLoading = false,
  getRowKey,
  onRowClick,
  rowActions,
  rowActionTitle,
  rowActionSubtitle,
  renderActionItemSummary,
  renderExpandedRow,
  expandedRowKey,
  onToggleExpandRow,
  hideToolbar = false,
  borderless = false,
  preferenceKey,
}: DataGridProps<TData>) {
  const effectivePageSizeOptions = React.useMemo(() => {
    return pageSizeOptions && pageSizeOptions.length > 0
      ? pageSizeOptions
      : [5, 10, 25, 50];
  }, [pageSizeOptions]);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [currentPageSize, setStoredPageSize] = useStoredPageSize(
    preferenceKey,
    pageSize,
    effectivePageSizeOptions
  );
  const [sortColumn, setSortColumn] = React.useState<string | null>(null);
  const [sortDirection, setSortDirection] = React.useState<SortDirection>(null);
  const [actionModalItem, setActionModalItem] = React.useState<TData | null>(null);

  const hasRowActions = Boolean(rowActions);
  const isClickable = Boolean(onRowClick || onToggleExpandRow || hasRowActions);

  const computedActions = React.useMemo(() => {
    if (!actionModalItem || !rowActions) return [];
    const rawActions =
      typeof rowActions === "function" ? rowActions(actionModalItem) : rowActions;
    return rawActions.filter((act) => !act.hidden?.(actionModalItem));
  }, [actionModalItem, rowActions]);

  const handlePageSizeChange = React.useCallback(
    (newSize: number) => {
      setStoredPageSize(newSize);
      setCurrentPage(1);
    },
    [setStoredPageSize]
  );

  // Filter items
  const filteredData = React.useMemo(() => {
    if (!searchQuery.trim() || !searchKey) return data;

    const query = searchQuery.toLowerCase().trim();

    return data.filter((item) => {
      if (typeof searchKey === "function") {
        return searchKey(item).toLowerCase().includes(query);
      }
      const val = item[searchKey];
      if (val === null || val === undefined) return false;
      return String(val).toLowerCase().includes(query);
    });
  }, [data, searchQuery, searchKey]);

  // Sort items
  const sortedData = React.useMemo(() => {
    if (!sortColumn || !sortDirection) return filteredData;

    const column = columns.find((c) => c.id === sortColumn);
    if (!column) return filteredData;

    return [...filteredData].sort((a, b) => {
      // 1. Custom sort function if provided
      if (column.sortFn) {
        return column.sortFn(a, b, sortDirection);
      }

      // 2. Extract value from sortValue, accessorKey, or column id fallback
      let aVal: unknown;
      let bVal: unknown;

      if (column.sortValue) {
        aVal = column.sortValue(a);
        bVal = column.sortValue(b);
      } else if (column.accessorKey) {
        aVal = a[column.accessorKey];
        bVal = b[column.accessorKey];
      } else if (typeof a === "object" && a !== null && column.id in a) {
        aVal = (a as Record<string, unknown>)[column.id];
        bVal = (b as Record<string, unknown>)[column.id];
      }

      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined || aVal === "") return 1;
      if (bVal === null || bVal === undefined || bVal === "") return -1;

      // Handle Date objects
      if (aVal instanceof Date && bVal instanceof Date) {
        return sortDirection === "asc"
          ? aVal.getTime() - bVal.getTime()
          : bVal.getTime() - aVal.getTime();
      }

      // Handle numbers
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }

      // Handle date strings
      if (
        typeof aVal === "string" &&
        typeof bVal === "string" &&
        /^\d{4}-\d{2}-\d{2}/.test(aVal) &&
        /^\d{4}-\d{2}-\d{2}/.test(bVal)
      ) {
        const aTime = Date.parse(aVal);
        const bTime = Date.parse(bVal);
        if (!isNaN(aTime) && !isNaN(bTime)) {
          return sortDirection === "asc" ? aTime - bTime : bTime - aTime;
        }
      }

      // Default string comparison with numeric & case-insensitive sorting
      const aStr = String(aVal);
      const bStr = String(bVal);

      const comparison = aStr.localeCompare(bStr, undefined, {
        numeric: true,
        sensitivity: "base",
      });

      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [filteredData, sortColumn, sortDirection, columns]);

  // Pagination
  const totalItems = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / currentPageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedData = React.useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * currentPageSize;
    return sortedData.slice(startIndex, startIndex + currentPageSize);
  }, [sortedData, safeCurrentPage, currentPageSize]);

  function handleSort(columnId: string, sortable?: boolean) {
    if (!sortable) return;

    setCurrentPage(1);

    if (sortColumn !== columnId) {
      setSortColumn(columnId);
      setSortDirection("asc");
    } else if (sortDirection === "asc") {
      setSortDirection("desc");
    } else {
      setSortColumn(null);
      setSortDirection(null);
    }
  }

  const startRecord = totalItems === 0 ? 0 : (safeCurrentPage - 1) * currentPageSize + 1;
  const endRecord = Math.min(safeCurrentPage * currentPageSize, totalItems);

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Grid Toolbar (Optional) */}
      {!hideToolbar && (searchKey || toolbarActions) && (
        <div
          className={`flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 ${
            borderless ? "px-4 sm:px-5 pt-3.5 pb-1" : ""
          } ${toolbarClassName || ""}`}
        >
          {searchKey ? (
            <div className="relative flex-1 max-w-sm">
              <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
                className="h-9 sm:h-10 pl-9 pr-8 text-xs sm:text-sm bg-card border-input rounded-lg focus-visible:ring-primary/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground rounded cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2.5 shrink-0">
            <Badge variant="outline" className="h-8 px-2.5 text-xs font-semibold">
              {totalItems} {totalItems === 1 ? "record" : "records"}
            </Badge>
            {toolbarActions}
          </div>
        </div>
      )}

      {/* Grid Table Container */}
      <div
        className={`overflow-hidden ${
          borderless
            ? "bg-transparent"
            : "rounded-xl border border-border bg-card shadow-2xs"
        }`}
      >
        <div className="relative w-full overflow-x-auto">
          <Table className={cn("w-full table-fixed", tableClassName)}>
            <TableHeader className="bg-muted/40 border-b border-border">
              <TableRow className="hover:bg-transparent">
                {columns.map((col) => {
                  const isSorted = sortColumn === col.id;
                  const alignClass =
                    col.align === "center"
                      ? "text-center"
                      : col.align === "right"
                      ? "text-right"
                      : "text-left";

                  return (
                    <TableHead
                      key={col.id}
                      className={cn(
                        "h-11 px-4 text-xs font-bold text-foreground select-none truncate",
                        alignClass,
                        col.className,
                        col.headerClassName
                      )}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col.id, col.sortable)}
                          title={
                            isSorted
                              ? `Sorted ${
                                  sortDirection === "asc"
                                    ? "Ascending (A-Z)"
                                    : "Descending (Z-A)"
                                }. Click to ${
                                  sortDirection === "asc"
                                    ? "sort descending (Z-A)"
                                    : "clear sort"
                                }`
                              : `Sort by ${
                                  typeof col.header === "string"
                                    ? col.header
                                    : col.id
                                } (A-Z)`
                          }
                          aria-label={`Sort by ${
                            typeof col.header === "string" ? col.header : col.id
                          }`}
                          className={`inline-flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer ${
                            alignClass === "text-center"
                              ? "justify-center"
                              : alignClass === "text-right"
                              ? "justify-end"
                              : "justify-start"
                          }`}
                        >
                          <span>{col.header}</span>
                          {isSorted ? (
                            sortDirection === "asc" ? (
                              <ArrowUp className="size-3.5 text-primary" />
                            ) : (
                              <ArrowDown className="size-3.5 text-primary" />
                            )
                          ) : (
                            <ArrowsDownUp className="size-3 text-muted-foreground/60" />
                          )}
                        </button>
                      ) : (
                        <span>{col.header}</span>
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading ? (
                Array.from({ length: Math.min(pageSize, 8) }).map((_, rIndex) => (
                  <TableRow
                    key={`skeleton-row-${rIndex}`}
                    className="hover:bg-transparent border-border"
                  >
                    {columns.map((col, cIndex) => (
                      <TableCell
                        key={`skeleton-col-${cIndex}`}
                        className={`py-3.5 px-4 ${
                          col.align === "center"
                            ? "text-center"
                            : col.align === "right"
                            ? "text-right"
                            : "text-left"
                        } ${col.className || ""}`}
                      >
                        <Skeleton
                          className={`h-4 ${
                            cIndex === 0
                              ? "w-24"
                              : cIndex === 1
                              ? "w-40"
                              : cIndex === columns.length - 1
                              ? "w-16"
                              : "w-28"
                          } ${
                            col.align === "center"
                              ? "mx-auto"
                              : col.align === "right"
                              ? "ml-auto"
                              : ""
                          }`}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-40 text-center"
                  >
                    <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground p-6">
                      <div className="size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground/60">
                        <Tray className="size-6" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {emptyMessage}
                      </p>
                      <p className="text-xs text-muted-foreground max-w-sm">
                        {emptySubMessage}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedData.map((row, rowIndex) => {
                  const rowKey = getRowKey
                    ? getRowKey(row, rowIndex)
                    : getRowKeyFallback(row, rowIndex);
                  const isExpanded = expandedRowKey !== undefined && expandedRowKey === rowKey;

                  return (
                    <React.Fragment key={rowKey}>
                      <TableRow
                        onClick={(e) => {
                          const target = e.target as HTMLElement;
                          if (target.closest("button, a, input, select, textarea, [data-prevent-row-click]")) {
                            return;
                          }
                          if (onToggleExpandRow) {
                            onToggleExpandRow(rowKey);
                          }
                          if (onRowClick) {
                            onRowClick(
                              row,
                              (safeCurrentPage - 1) * currentPageSize + rowIndex
                            );
                          }
                          if (hasRowActions) {
                            setActionModalItem(row);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (isClickable && (e.key === "Enter" || e.key === " ")) {
                            const target = e.target as HTMLElement;
                            if (target.closest("button, a, input, select, textarea")) return;
                            e.preventDefault();
                            if (onToggleExpandRow) onToggleExpandRow(rowKey);
                            if (onRowClick) onRowClick(row, (safeCurrentPage - 1) * currentPageSize + rowIndex);
                            if (hasRowActions) setActionModalItem(row);
                          }
                        }}
                        tabIndex={isClickable ? 0 : undefined}
                        aria-label={isClickable ? "Press Enter or click to view options" : undefined}
                        className={`transition-colors border-b border-border last:border-0 ${
                          isClickable
                            ? "cursor-pointer hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                            : "hover:bg-muted/20"
                        } ${isExpanded ? "bg-muted/20" : ""}`}
                      >
                        {columns.map((col) => {
                          const alignClass =
                            col.align === "center"
                              ? "text-center"
                              : col.align === "right"
                              ? "text-right"
                              : "text-left";

                          return (
                            <TableCell
                              key={col.id}
                              className={`px-4 py-3.5 sm:py-4 text-xs sm:text-sm text-foreground align-middle ${alignClass} ${
                                col.className || ""
                              }`}
                            >
                              {col.cell
                                ? col.cell(
                                    row,
                                    (safeCurrentPage - 1) * currentPageSize + rowIndex
                                  )
                                : col.accessorKey
                                ? String(row[col.accessorKey] ?? "—")
                                : null}
                            </TableCell>
                          );
                        })}
                      </TableRow>

                      {isExpanded && renderExpandedRow && (
                        <TableRow className="bg-muted/10 border-b border-border/70 hover:bg-muted/10">
                          <TableCell
                            colSpan={columns.length}
                            className="p-3 sm:p-4 bg-muted/10"
                          >
                            {renderExpandedRow(row, isExpanded)}
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Grid Footer Pagination */}
        {totalItems > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border bg-card text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <div>
                Showing <span className="font-bold text-foreground">{startRecord}</span> to{" "}
                <span className="font-bold text-foreground">{endRecord}</span> of{" "}
                <span className="font-bold text-foreground">{totalItems}</span> entries
              </div>

              {effectivePageSizeOptions && effectivePageSizeOptions.length > 0 && (
                <div className="hidden sm:flex items-center gap-1.5 ml-2 pl-3 border-l border-border">
                  <span>Show</span>
                  <select
                    value={currentPageSize}
                    onChange={(e) => {
                      handlePageSizeChange(Number(e.target.value));
                    }}
                    className="h-7 px-2 text-xs bg-muted/60 border border-border rounded cursor-pointer font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {effectivePageSizeOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <span>per page</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentPage((p) => Math.max(1, p - 1));
                }}
                disabled={safeCurrentPage <= 1}
                className="h-8 px-2.5 text-xs font-semibold cursor-pointer"
              >
                <CaretLeft className="size-4" />
                <span className="hidden sm:inline">Previous</span>
              </Button>

              <div className="text-xs font-semibold px-2 min-w-[70px] text-center select-none">
                Page {safeCurrentPage} of {totalPages}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentPage((p) => Math.min(totalPages, p + 1));
                }}
                disabled={safeCurrentPage >= totalPages}
                className="h-8 px-2.5 text-xs font-semibold cursor-pointer"
              >
                <span className="hidden sm:inline">Next</span>
                <CaretRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Row Action Options Dialog */}
      {actionModalItem && hasRowActions && (
        <Dialog
          open={Boolean(actionModalItem)}
          onOpenChange={(open) => {
            if (!open) setActionModalItem(null);
          }}
        >
          <DialogContent className="w-full sm:max-w-md p-0 overflow-hidden border border-border shadow-xl flex flex-col gap-0 max-h-[85vh]">
            <DialogHeader className="p-5 pr-14 pb-4 border-b border-border bg-muted/20 w-full min-w-0 shrink-0">
              <div className="flex items-center gap-3 w-full min-w-0">
                <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                  <Sliders className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <DialogTitle className="text-base font-bold text-foreground truncate">
                    {typeof rowActionTitle === "function"
                      ? rowActionTitle(actionModalItem)
                      : rowActionTitle || "Available Actions"}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate">
                    {typeof rowActionSubtitle === "function"
                      ? rowActionSubtitle(actionModalItem)
                      : rowActionSubtitle || "Select an action option to proceed with this record."}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {/* Selected Item Indicator Banner */}
            <div className="px-4 py-3 border-b border-border bg-muted/20 shrink-0">
              {renderActionItemSummary ? (
                renderActionItemSummary(actionModalItem)
              ) : (
                <div className="p-2.5 rounded-lg border border-primary/20 bg-primary/5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block mb-0.5">
                      Selected Record
                    </span>
                    <p className="font-semibold text-foreground truncate">
                      {getItemDisplayLabel(actionModalItem)}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] shrink-0 font-medium py-0.5 px-2 bg-background border-primary/30 text-primary"
                  >
                    Active Selection
                  </Badge>
                </div>
              )}
            </div>

            <div className="p-4 space-y-2 overflow-y-auto flex-1 min-w-0">
              {computedActions.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  No actions available for this item.
                </p>
              ) : (
                computedActions.map((action) => {
                  const Icon = action.icon;
                  const isDestructive = action.variant === "destructive";
                  const isDisabled = action.disabled?.(actionModalItem);

                  return (
                    <button
                      key={action.id}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => {
                        const item = actionModalItem;
                        setActionModalItem(null);
                        action.onClick(item);
                      }}
                      className={`w-full group text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer min-w-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                        isDestructive
                          ? "border-destructive/20 bg-destructive/5 hover:bg-destructive/10 hover:border-destructive/40 text-destructive"
                          : "border-border bg-card hover:bg-muted/50 hover:border-primary/40 text-foreground"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`size-9 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                            isDestructive
                              ? "bg-destructive/10 border-destructive/20 text-destructive group-hover:bg-destructive group-hover:text-destructive-foreground"
                              : "bg-muted border-border text-foreground group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary"
                          }`}
                        >
                          {Icon ? (
                            <Icon className="size-4" />
                          ) : (
                            <Sliders className="size-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p
                            className={`text-xs sm:text-sm font-bold truncate leading-tight ${
                              isDestructive
                                ? "text-destructive"
                                : "text-foreground group-hover:text-primary"
                            }`}
                          >
                            {action.label}
                          </p>
                          {action.description && (
                            <p className="text-[11px] text-muted-foreground line-clamp-1 leading-tight">
                              {action.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <CaretRight
                        className={`size-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                          isDestructive
                            ? "text-destructive/70"
                            : "text-muted-foreground group-hover:text-primary"
                        }`}
                      />
                    </button>
                  );
                })
              )}
            </div>

            <DialogFooter className="p-4 pt-3 border-t border-border bg-muted/10 shrink-0 w-full flex items-center justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActionModalItem(null)}
                className="w-full sm:w-auto h-8 px-4 text-xs font-semibold cursor-pointer shrink-0"
              >
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export function DataGridSkeleton({
  columns = 5,
  rows = 5,
  hasSearch = true,
  className = "",
}: {
  columns?: number;
  rows?: number;
  hasSearch?: boolean;
  className?: string;
}) {
  return (
    <div className={`space-y-4 ${className}`}>
      {hasSearch && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Skeleton className="h-9 w-full sm:w-72 rounded-lg" />
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-20 rounded-lg" />
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
        </div>
      )}
      <div className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/30 flex gap-4">
          {Array.from({ length: columns }).map((_, i) => (
            <Skeleton key={i} className="h-4 flex-1" />
          ))}
        </div>
        <div className="divide-y divide-border/60">
          {Array.from({ length: rows }).map((_, r) => (
            <div key={r} className="p-4 flex gap-4 items-center">
              {Array.from({ length: columns }).map((_, c) => (
                <Skeleton
                  key={c}
                  className={`h-4 ${c === 0 ? "w-24" : c === 1 ? "flex-1" : "w-24"}`}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="p-3 border-t border-border bg-muted/20 flex justify-between items-center">
          <Skeleton className="h-4 w-32" />
          <div className="flex gap-2">
            <Skeleton className="h-7 w-16 rounded-md" />
            <Skeleton className="h-7 w-16 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
