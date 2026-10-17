"use client";

import { MagnifyingGlass, Funnel, X } from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface VehicleFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategory: string;
  onCategoryChange: (value: string) => void;
  selectedStatus: string;
  onStatusChange: (value: string) => void;
  onResetFilters: () => void;
}

export function VehicleFilters({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedStatus,
  onStatusChange,
  onResetFilters,
}: VehicleFiltersProps) {
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedCategory !== "all" ||
    selectedStatus !== "all";

  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 w-full">
      {/* Search Input */}
      <div className="relative flex-1">
        <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
        <Input
          type="search"
          placeholder="Search by Plate Number, Make/Model, Engine No., or Assigned Office..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="h-10 pl-9 pr-4 rounded-lg bg-card text-foreground placeholder:text-muted-foreground text-xs sm:text-sm border-input shadow-2xs w-full"
        />
      </div>

      {/* Categories Dropdown */}
      <div className="w-full sm:w-44 md:w-48 shrink-0">
        <select
          value={selectedCategory}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="w-full h-10 px-3 text-xs sm:text-sm font-medium rounded-lg border border-input bg-card text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-2xs cursor-pointer"
        >
          <option value="all">All Categories</option>
          <option value="pgcn_owned">PGCN Owned</option>
          <option value="donated">Donated (One-Time)</option>
          <option value="leased">Leased</option>
        </select>
      </div>

      {/* Statuses Dropdown */}
      <div className="w-full sm:w-44 md:w-48 shrink-0">
        <select
          value={selectedStatus}
          onChange={(e) => onStatusChange(e.target.value)}
          className="w-full h-10 px-3 text-xs sm:text-sm font-medium rounded-lg border border-input bg-card text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-2xs cursor-pointer"
        >
          <option value="all">All Statuses</option>
          <option value="compliant_active">Compliant / Active</option>
          <option value="expiring_soon">Expiring Soon</option>
          <option value="under_repair">Under Repair</option>
          <option value="exempt_active">Exempt / Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Filter Button / Reset */}
      <Button
        variant="outline"
        onClick={hasActiveFilters ? onResetFilters : undefined}
        className={`h-10 px-4 text-xs sm:text-sm font-medium gap-2 shrink-0 border-input shadow-2xs ${
          hasActiveFilters
            ? "text-primary border-primary/30 bg-primary/5 hover:bg-primary/10"
            : "text-foreground bg-card hover:bg-muted"
        }`}
      >
        {hasActiveFilters ? (
          <>
            <X className="size-4 text-primary" />
            <span>Clear Filters</span>
          </>
        ) : (
          <>
            <Funnel className="size-4 text-muted-foreground" />
            <span>Filter</span>
          </>
        )}
      </Button>
    </div>
  );
}
