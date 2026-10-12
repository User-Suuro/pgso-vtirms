"use client";

import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Inbox,
} from "lucide-react";

export interface DataGridColumn<TData> {
  id: string;
  header: string | React.ReactNode;
  accessorKey?: keyof TData;
  cell?: (item: TData, index: number) => React.ReactNode;
  className?: string;
  headerClassName?: string;
  align?: "left" | "center" | "right";
  sortable?: boolean;
}

export interface DataGridProps<TData> {
  data: TData[];
  columns: DataGridColumn<TData>[];
  searchKey?: keyof TData | ((item: TData) => string);
  searchPlaceholder?: string;
  pageSize?: number;
  emptyMessage?: string;
  emptySubMessage?: string;
  toolbarActions?: React.ReactNode;
  className?: string;
  isLoading?: boolean;
  getRowKey?: (item: TData, index: number) => React.Key;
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

export function DataGrid<TData>({
  data,
  columns,
  searchKey,
  searchPlaceholder = "Search records...",
  pageSize = 10,
  emptyMessage = "No records found",
  emptySubMessage = "Try adjusting your search query or add a new entry.",
  toolbarActions,
  className = "",
  isLoading = false,
  getRowKey,
}: DataGridProps<TData>) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [currentPage, setCurrentPage] = React.useState(1);
  const [sortColumn, setSortColumn] = React.useState<string | null>(null);
  const [sortDirection, setSortDirection] = React.useState<SortDirection>(null);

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
    if (!column || !column.accessorKey) return filteredData;

    const key = column.accessorKey;

    return [...filteredData].sort((a, b) => {
      const aVal = a[key];
      const bVal = b[key];

      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }

      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();

      if (sortDirection === "asc") {
        return aStr.localeCompare(bStr);
      }
      return bStr.localeCompare(aStr);
    });
  }, [filteredData, sortColumn, sortDirection, columns]);

  // Pagination
  const totalItems = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedData = React.useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * pageSize;
    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, safeCurrentPage, pageSize]);

  function handleSort(columnId: string, sortable?: boolean) {
    if (!sortable) return;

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

  const startRecord = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord = Math.min(safeCurrentPage * pageSize, totalItems);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Grid Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {searchKey ? (
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={searchPlaceholder}
              className="h-10 pl-9 pr-8 text-xs sm:text-sm bg-card border-input rounded-lg focus-visible:ring-primary/30"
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

        <div className="flex items-center gap-3 shrink-0">
          <Badge variant="outline" className="h-8 px-3 text-xs font-semibold">
            {totalItems} {totalItems === 1 ? "record" : "records"}
          </Badge>
          {toolbarActions}
        </div>
      </div>

      {/* Grid Table Container */}
      <div className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="relative w-full overflow-x-auto">
          <Table>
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
                      className={`h-11 px-4 text-xs font-bold text-foreground select-none ${alignClass} ${
                        col.headerClassName || ""
                      }`}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col.id, col.sortable)}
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
                            <ArrowUpDown className="size-3 text-muted-foreground/60" />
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
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-32 text-center text-sm text-muted-foreground"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="size-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      <span>Loading data...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-40 text-center"
                  >
                    <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground p-6">
                      <div className="size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground/60">
                        <Inbox className="size-6" />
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
                paginatedData.map((row, rowIndex) => (
                  <TableRow
                    key={
                      getRowKey
                        ? getRowKey(row, rowIndex)
                        : getRowKeyFallback(row, rowIndex)
                    }
                    className="hover:bg-muted/30 transition-colors border-b border-border last:border-0"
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
                          className={`px-4 py-3 text-xs sm:text-sm text-foreground align-middle ${alignClass} ${
                            col.className || ""
                          }`}
                        >
                          {col.cell
                            ? col.cell(
                                row,
                                (safeCurrentPage - 1) * pageSize + rowIndex
                              )
                            : col.accessorKey
                            ? String(row[col.accessorKey] ?? "—")
                            : null}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Grid Footer Pagination */}
        {totalItems > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border bg-card text-xs text-muted-foreground">
            <div>
              Showing <span className="font-bold text-foreground">{startRecord}</span> to{" "}
              <span className="font-bold text-foreground">{endRecord}</span> of{" "}
              <span className="font-bold text-foreground">{totalItems}</span> entries
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safeCurrentPage <= 1}
                className="h-8 px-2 text-xs"
              >
                <ChevronLeft className="size-4" />
                <span className="hidden sm:inline">Previous</span>
              </Button>

              <div className="text-xs font-semibold px-2">
                Page {safeCurrentPage} of {totalPages}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safeCurrentPage >= totalPages}
                className="h-8 px-2 text-xs"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
