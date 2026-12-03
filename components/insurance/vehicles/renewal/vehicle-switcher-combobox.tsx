"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { MagnifyingGlass, Car, Check, CaretUpDown, X, ArrowsDownUp, ArrowUp, ArrowDown, SlidersHorizontal } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ensureDropdownVisible } from "@/lib/ensure-dropdown-visible";
import type { VehicleWithDetails } from "@/types/vehicle.types";

export type UrgencyCategory = "due_soon" | "expired" | "valid";
export type SortColumn = "urgency" | "plate" | "office";
export type SortDirection = "asc" | "desc";
export type FilterCategory = "all" | "due_soon" | "expired" | "valid";

export interface VehicleUrgencyInfo {
  category: UrgencyCategory;
  priorityRank: number; // 1: Due Soon, 2: Expired, 3: Valid
  badgeLabel: string;
  badgeClass: string;
  minDaysRemaining?: number;
  reason: string;
}

function calculateDays(dateString: string | null | undefined): number | undefined {
  if (!dateString) return undefined;
  const expiry = new Date(dateString);
  if (isNaN(expiry.getTime())) return undefined;
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const expiryDate = new Date(expiry.getFullYear(), expiry.getMonth(), expiry.getDate());
  const diffTime = expiryDate.getTime() - startOfToday.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function getVehicleUrgency(v: VehicleWithDetails): VehicleUrgencyInfo {
  const reg = v.expiringRegistration || v.latestRegistration;
  const ins = v.expiringInsurance || v.latestInsurance;

  const regDays = reg?.daysRemaining !== undefined ? reg.daysRemaining : calculateDays(reg?.expiryDate);
  const insDays = ins?.daysRemaining !== undefined ? ins.daysRemaining : calculateDays(ins?.expiryDate);

  const isRegExpired = Boolean(
    reg && (reg.status === "expired" || (regDays !== undefined && regDays <= 0))
  );
  const isInsExpired = Boolean(
    ins && (ins.status === "expired" || (insDays !== undefined && insDays <= 0))
  );

  const isRegDueSoon = Boolean(
    reg &&
      !isRegExpired &&
      ((regDays !== undefined && regDays > 0 && regDays <= 90) ||
        reg.status === "expiring_soon")
  );
  const isInsDueSoon = Boolean(
    ins &&
      !isInsExpired &&
      ((insDays !== undefined && insDays > 0 && insDays <= 90) ||
        ins.status === "expiring_soon")
  );

  // 1. Due Soon (Priority Rank 1)
  if (isRegDueSoon || isInsDueSoon) {
    const validDays: number[] = [];
    if (isRegDueSoon && regDays !== undefined) validDays.push(regDays);
    if (isInsDueSoon && insDays !== undefined) validDays.push(insDays);
    const minDays = validDays.length > 0 ? Math.min(...validDays) : undefined;

    let docType = "Doc";
    if (isRegDueSoon && isInsDueSoon) docType = "LTO & GSIS";
    else if (isRegDueSoon) docType = "LTO";
    else if (isInsDueSoon) docType = "GSIS";

    return {
      category: "due_soon",
      priorityRank: 1,
      badgeLabel: minDays !== undefined ? `⏳ Due Soon (${minDays}d)` : "⏳ Due Soon",
      badgeClass:
        "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10 font-bold",
      minDaysRemaining: minDays,
      reason: `${docType} renewal due soon`,
    };
  }

  // 2. Expired (Priority Rank 2)
  if (isRegExpired || isInsExpired) {
    const expiredDays: number[] = [];
    if (isRegExpired && regDays !== undefined) expiredDays.push(regDays);
    if (isInsExpired && insDays !== undefined) expiredDays.push(insDays);
    const minDays = expiredDays.length > 0 ? Math.min(...expiredDays) : undefined;
    const overdueCount = minDays !== undefined ? Math.abs(minDays) : undefined;

    let docType = "Doc";
    if (isRegExpired && isInsExpired) docType = "LTO & GSIS";
    else if (isRegExpired) docType = "LTO";
    else if (isInsExpired) docType = "GSIS";

    return {
      category: "expired",
      priorityRank: 2,
      badgeLabel:
        overdueCount !== undefined && overdueCount > 0
          ? `⚠️ Expired (${overdueCount}d ago)`
          : "⚠️ Expired",
      badgeClass:
        "border-destructive/30 text-destructive bg-destructive/10 font-bold",
      minDaysRemaining: minDays,
      reason: `${docType} expired`,
    };
  }

  // 3. Valid (Priority Rank 3 - last of the list)
  const validRemaining: number[] = [];
  if (regDays !== undefined && regDays > 0) validRemaining.push(regDays);
  if (insDays !== undefined && insDays > 0) validRemaining.push(insDays);
  const minValidDays =
    validRemaining.length > 0 ? Math.min(...validRemaining) : 9999;

  return {
    category: "valid",
    priorityRank: 3,
    badgeLabel: "✓ Valid",
    badgeClass:
      "border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 font-medium",
    minDaysRemaining: minValidDays,
    reason: "All documents valid",
  };
}

interface VehicleSwitcherComboboxProps {
  vehicles: VehicleWithDetails[];
  currentVehicle: VehicleWithDetails;
  className?: string;
}

export function VehicleSwitcherCombobox({
  vehicles = [],
  currentVehicle,
  className = "",
}: VehicleSwitcherComboboxProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<FilterCategory>("all");
  const [sortColumn, setSortColumn] = useState<SortColumn>("urgency");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      ensureDropdownVisible(containerRef.current, 430);
      // Focus search input on open without cancelling smooth scroll
      setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 60);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Map each vehicle to its urgency status
  const urgencyMap = useMemo(() => {
    const map = new Map<string, VehicleUrgencyInfo>();
    for (const v of vehicles) {
      map.set(v.chassisNo, getVehicleUrgency(v));
    }
    return map;
  }, [vehicles]);

  // Urgency of current vehicle for trigger display
  const currentUrgency = useMemo(() => {
    return urgencyMap.get(currentVehicle.chassisNo) || getVehicleUrgency(currentVehicle);
  }, [currentVehicle, urgencyMap]);

  // Counts for filter pills
  const categoryCounts = useMemo(() => {
    let dueSoon = 0;
    let expired = 0;
    let valid = 0;

    for (const v of vehicles) {
      const urg = urgencyMap.get(v.chassisNo);
      if (urg?.category === "due_soon") dueSoon++;
      else if (urg?.category === "expired") expired++;
      else valid++;
    }

    return {
      all: vehicles.length,
      dueSoon,
      expired,
      valid,
    };
  }, [vehicles, urgencyMap]);

  // Filter and sort vehicles like DGV
  const sortedVehicles = useMemo(() => {
    let list = vehicles;

    // 1. Filter by category
    if (filterCategory !== "all") {
      list = list.filter((v) => {
        const urg = urgencyMap.get(v.chassisNo);
        return urg?.category === filterCategory;
      });
    }

    // 2. Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((v) => {
        const plate = v.plateNo.toLowerCase();
        const brand = v.brand.toLowerCase();
        const model = v.model.toLowerCase();
        const chassis = v.chassisNo.toLowerCase();
        const office = (v.assignedOffice || "").toLowerCase();

        return (
          plate.includes(q) ||
          brand.includes(q) ||
          model.includes(q) ||
          chassis.includes(q) ||
          office.includes(q)
        );
      });
    }

    // 3. Sort by sortColumn and sortDirection
    return [...list].sort((a, b) => {
      if (sortColumn === "urgency") {
        const urgA = urgencyMap.get(a.chassisNo);
        const urgB = urgencyMap.get(b.chassisNo);
        const rankA = urgA?.priorityRank ?? 3;
        const rankB = urgB?.priorityRank ?? 3;

        if (rankA !== rankB) {
          return sortDirection === "asc" ? rankA - rankB : rankB - rankA;
        }

        // Tie-breaker within same category
        if (urgA?.category === "due_soon" && urgB?.category === "due_soon") {
          const daysA = urgA.minDaysRemaining ?? 999;
          const daysB = urgB.minDaysRemaining ?? 999;
          if (daysA !== daysB) {
            return sortDirection === "asc" ? daysA - daysB : daysB - daysA;
          }
        } else if (urgA?.category === "expired" && urgB?.category === "expired") {
          const daysA = urgA.minDaysRemaining ?? -999;
          const daysB = urgB.minDaysRemaining ?? -999;
          if (daysA !== daysB) {
            return sortDirection === "asc" ? daysA - daysB : daysB - daysA;
          }
        } else if (urgA?.category === "valid" && urgB?.category === "valid") {
          const daysA = urgA.minDaysRemaining ?? 9999;
          const daysB = urgB.minDaysRemaining ?? 9999;
          if (daysA !== daysB) {
            return sortDirection === "asc" ? daysA - daysB : daysB - daysA;
          }
        }
        return a.plateNo.localeCompare(b.plateNo);
      }

      if (sortColumn === "plate") {
        const cmp = a.plateNo.localeCompare(b.plateNo);
        return sortDirection === "asc" ? cmp : -cmp;
      }

      if (sortColumn === "office") {
        const officeA = a.assignedOffice || "";
        const officeB = b.assignedOffice || "";
        const cmp = officeA.localeCompare(officeB);
        if (cmp !== 0) {
          return sortDirection === "asc" ? cmp : -cmp;
        }
        return a.plateNo.localeCompare(b.plateNo);
      }

      return 0;
    });
  }, [
    vehicles,
    filterCategory,
    searchQuery,
    sortColumn,
    sortDirection,
    urgencyMap,
  ]);

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  const renderSortIcon = (column: SortColumn) => {
    if (sortColumn !== column) {
      return <ArrowsDownUp className="size-3 text-muted-foreground/40 shrink-0" />;
    }
    return sortDirection === "asc" ? (
      <ArrowUp className="size-3 text-primary shrink-0" />
    ) : (
      <ArrowDown className="size-3 text-primary shrink-0" />
    );
  };

  const handleSelectVehicle = (vehicle: VehicleWithDetails) => {
    setIsOpen(false);
    setSearchQuery("");
    if (vehicle.chassisNo !== currentVehicle.chassisNo) {
      startRouteProgress();
      router.push(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/renewal`);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full max-w-xl ${className}`}
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="w-full h-11 px-3.5 rounded-xl border border-input bg-card hover:bg-muted/40 text-foreground flex items-center justify-between gap-3 text-xs sm:text-sm font-medium transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0 text-left">
          <div className="size-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Car className="size-3.5" />
          </div>
          <span className="font-mono font-bold text-foreground shrink-0">
            {currentVehicle.plateNo}
          </span>
          <span className="text-muted-foreground truncate">
            {currentVehicle.brand} {currentVehicle.model}
          </span>
          <span className="text-xs text-muted-foreground hidden sm:inline truncate">
            • {currentVehicle.assignedOffice || "Provincial Fleet"}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge
            variant="outline"
            className={cn("text-[10px] px-1.5 py-0 font-medium", currentUrgency.badgeClass)}
          >
            {currentUrgency.badgeLabel}
          </Badge>
          <CaretUpDown className="size-4 text-muted-foreground shrink-0 opacity-70" />
        </div>
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-30 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100">
          {/* Search Header */}
          <div className="p-2.5 border-b border-border bg-muted/20 flex items-center gap-2">
            <MagnifyingGlass className="size-4 text-muted-foreground shrink-0 ml-1" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plate, model, chassis, or office..."
              className="flex-1 bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none border-none py-1 px-1"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="size-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                title="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Quick Filter Category Pills */}
          <div className="px-3 py-2 border-b border-border/60 bg-muted/10 flex items-center gap-1.5 overflow-x-auto text-xs no-scrollbar">
            <span className="text-[11px] text-muted-foreground font-medium shrink-0 mr-1 flex items-center gap-1">
              <SlidersHorizontal className="size-3" />
              Filter:
            </span>
            <button
              type="button"
              onClick={() => setFilterCategory("all")}
              className={cn(
                "px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors shrink-0 cursor-pointer",
                filterCategory === "all"
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              All ({categoryCounts.all})
            </button>
            <button
              type="button"
              onClick={() => setFilterCategory("due_soon")}
              className={cn(
                "px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors shrink-0 cursor-pointer flex items-center gap-1",
                filterCategory === "due_soon"
                  ? "bg-amber-500 text-white font-semibold"
                  : "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
              )}
            >
              <span>Due Soon ({categoryCounts.dueSoon})</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterCategory("expired")}
              className={cn(
                "px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors shrink-0 cursor-pointer flex items-center gap-1",
                filterCategory === "expired"
                  ? "bg-destructive text-destructive-foreground font-semibold"
                  : "text-destructive hover:bg-destructive/10"
              )}
            >
              <span>Expired ({categoryCounts.expired})</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterCategory("valid")}
              className={cn(
                "px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors shrink-0 cursor-pointer flex items-center gap-1",
                filterCategory === "valid"
                  ? "bg-emerald-600 text-white font-semibold"
                  : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
              )}
            >
              <span>Valid ({categoryCounts.valid})</span>
            </button>
          </div>

          {/* DGV-style Sortable Column Header Row */}
          <div className="px-3 py-1.5 border-b border-border bg-muted/40 flex items-center justify-between text-[11px] text-muted-foreground font-semibold select-none">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => handleSort("plate")}
                className={cn(
                  "flex items-center gap-1 transition-colors cursor-pointer hover:text-foreground",
                  sortColumn === "plate" && "text-foreground font-bold"
                )}
                title="Sort by Plate & Model"
              >
                <span>Plate & Model</span>
                {renderSortIcon("plate")}
              </button>

              <button
                type="button"
                onClick={() => handleSort("office")}
                className={cn(
                  "hidden sm:flex items-center gap-1 transition-colors cursor-pointer hover:text-foreground truncate",
                  sortColumn === "office" && "text-foreground font-bold"
                )}
                title="Sort by Assigned Office"
              >
                <span>Assigned Office</span>
                {renderSortIcon("office")}
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSort("urgency")}
              className={cn(
                "flex items-center gap-1 transition-colors cursor-pointer hover:text-foreground shrink-0 ml-2",
                sortColumn === "urgency" && "text-foreground font-bold"
              )}
              title="Sort by Urgency (Due Soon → Expired → Valid)"
            >
              <span>Urgency Status</span>
              {renderSortIcon("urgency")}
            </button>
          </div>

          {/* List Options */}
          <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
            {sortedVehicles.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground space-y-2">
                <p>No fleet vehicles found matching your criteria.</p>
                {(searchQuery || filterCategory !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setFilterCategory("all");
                    }}
                    className="text-primary hover:underline text-[11px] font-medium cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              sortedVehicles.map((v) => {
                const isSelected = v.chassisNo === currentVehicle.chassisNo;
                const urgency = urgencyMap.get(v.chassisNo) || getVehicleUrgency(v);

                return (
                  <button
                    key={v.chassisNo}
                    type="button"
                    onClick={() => handleSelectVehicle(v)}
                    className={cn(
                      "w-full p-2.5 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer text-xs",
                      isSelected
                        ? "bg-primary/10 text-primary border border-primary/20 shadow-2xs font-semibold"
                        : "hover:bg-muted text-foreground border border-transparent"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono font-bold text-foreground shrink-0 text-xs sm:text-sm">
                        {v.plateNo}
                      </span>
                      <div className="flex flex-col min-w-0 truncate">
                        <span className="truncate font-medium text-foreground">
                          {v.brand} {v.model}
                        </span>
                        <span className="text-[11px] text-muted-foreground truncate">
                          {v.assignedOffice || "Provincial Fleet"} • {v.chassisNo}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant="outline"
                        className={cn("text-[10px] px-1.5 py-0.5", urgency.badgeClass)}
                      >
                        {urgency.badgeLabel}
                      </Badge>

                      {isSelected && <Check className="size-4 text-primary shrink-0" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* DGV Status Bar Footer */}
          <div className="px-3 py-1.5 border-t border-border bg-muted/20 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>
              Showing {sortedVehicles.length} of {vehicles.length} fleet vehicles
            </span>
            <span className="truncate ml-2 font-medium">
              {sortColumn === "urgency"
                ? sortDirection === "asc"
                  ? "Due Soon → Expired → Valid"
                  : "Valid → Expired → Due Soon"
                : sortColumn === "plate"
                ? `Sorted by Plate (${sortDirection.toUpperCase()})`
                : `Sorted by Office (${sortDirection.toUpperCase()})`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
