"use client";

import { MagnifyingGlass, Funnel, X } from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CATEGORY_ITEMS = [
  { value: "all", label: "All Categories" },
  { value: "pgcn_owned", label: "PGCN Owned" },
  { value: "donated", label: "Donated (One-Time)" },
  { value: "leased", label: "Leased" },
];

const STATUS_ITEMS = [
  { value: "all", label: "All Statuses" },
  { value: "standby", label: "Standby" },
  { value: "on_trip", label: "On Trip" },
  { value: "under_repair", label: "Under Repair" },
  { value: "compliance_hold", label: "Compliance Hold" },
  { value: "inactive", label: "Inactive" },
];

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
        <Select
          value={selectedCategory}
          items={CATEGORY_ITEMS}
          onValueChange={(val) => {
            if (val && val !== selectedCategory) onCategoryChange(val);
          }}
        >
          <SelectTrigger aria-label="Filter by vehicle category">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Statuses Dropdown */}
      <div className="w-full sm:w-44 md:w-48 shrink-0">
        <Select
          value={selectedStatus}
          items={STATUS_ITEMS}
          onValueChange={(val) => {
            if (val && val !== selectedStatus) onStatusChange(val);
          }}
        >
          <SelectTrigger aria-label="Filter by vehicle status">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
