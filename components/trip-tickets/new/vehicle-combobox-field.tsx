"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Car, MagnifyingGlass, Check, CaretUpDown, X, GasPump } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { ensureDropdownVisible } from "@/lib/ensure-dropdown-visible";
import type { AvailableVehicleOption } from "@/types/trip-ticket.types";

interface VehicleComboboxFieldProps {
  vehicles: AvailableVehicleOption[];
  value?: number;
  excludeIds?: number[];
  onChange: (vehicleId: number, vehicle: AvailableVehicleOption) => void;
  onClear?: () => void;
  disabled?: boolean;
  placeholder?: string;
  error?: boolean;
}

const AVAILABLE_VEHICLE_STATUSES = new Set([
  "compliant_active",
  "exempt_active",
  "expiring_soon",
]);

export function VehicleComboboxField({
  vehicles = [],
  value,
  excludeIds = [],
  onChange,
  onClear,
  disabled = false,
  placeholder = "Search and select provincial pool vehicle...",
  error = false,
}: VehicleComboboxFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedVehicle = useMemo(() => {
    return vehicles.find((v) => v.id === value);
  }, [vehicles, value]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      ensureDropdownVisible(containerRef.current, 340);
      setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 60);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const availableVehicles = useMemo(() => {
    const excluded = new Set(excludeIds);
    return vehicles.filter(
      (v) => !excluded.has(v.id) && AVAILABLE_VEHICLE_STATUSES.has(v.status)
    );
  }, [vehicles, excludeIds]);

  // Filter vehicles
  const filteredVehicles = useMemo(() => {
    if (!searchQuery.trim()) return availableVehicles;
    const q = searchQuery.toLowerCase().trim();
    return availableVehicles.filter((v) => {
      const matchPlate = v.plateNo.toLowerCase().includes(q);
      const matchBrand = v.brand.toLowerCase().includes(q);
      const matchModel = v.model.toLowerCase().includes(q);
      const matchType = (v.vehicleType || "").toLowerCase().includes(q);
      const matchOffice = (v.assignedOffice || "").toLowerCase().includes(q);
      return matchPlate || matchBrand || matchModel || matchType || matchOffice;
    });
  }, [availableVehicles, searchQuery]);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <div className="relative flex items-center">
        <button
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setIsOpen(!isOpen)}
          className={cn(
            "w-full h-9 pl-3 rounded-md border text-left text-xs flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer bg-background",
            onClear && selectedVehicle && !disabled ? "pr-14" : "pr-3",
            isOpen ? "ring-1 ring-ring border-primary" : "border-input hover:bg-muted/30",
            error && "border-destructive ring-destructive",
            disabled && "opacity-50 cursor-not-allowed"
          )}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
        >
          <div className="flex items-center gap-2 truncate">
            <Car className="size-4 text-primary shrink-0" />
            {selectedVehicle ? (
              <div className="flex items-center gap-2 truncate">
                <span className="font-mono font-bold text-foreground bg-muted px-1.5 py-0.5 rounded text-[11px] border border-border/60 shrink-0">
                  {selectedVehicle.plateNo}
                </span>
                <span className="font-medium text-foreground truncate">
                  {selectedVehicle.brand} {selectedVehicle.model} ({selectedVehicle.vehicleType})
                </span>
                <span className="text-[10px] text-muted-foreground shrink-0 font-mono">
                  • {selectedVehicle.fuelType}
                </span>
              </div>
            ) : (
              <span className="text-muted-foreground truncate">{placeholder}</span>
            )}
          </div>

          <CaretUpDown className="size-3.5 text-muted-foreground shrink-0" />
        </button>

        {onClear && selectedVehicle && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClear();
              setSearchQuery("");
            }}
            aria-label="Clear selected vehicle"
            title="Clear vehicle selection"
            className="absolute right-8 top-1/2 -translate-y-1/2 size-5 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute z-30 left-0 top-full mt-1 w-full rounded-xl border border-border bg-card shadow-lg p-2 space-y-2 animate-in fade-in-0 zoom-in-95 duration-100">
          {/* Search Box */}
          <div className="relative">
            <MagnifyingGlass className="size-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plate no, make/model, type, or office..."
              className="w-full text-xs h-8 pl-8 pr-7 rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* Options List */}
          <div className="max-h-56 overflow-y-auto space-y-1 pr-1" role="listbox">
            {filteredVehicles.length > 0 ? (
              filteredVehicles.map((veh) => {
                const isSelected = veh.id === value;
                return (
                  <button
                    key={veh.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(veh.id, veh);
                      setIsOpen(false);
                      setSearchQuery("");
                    }}
                    className={cn(
                      "w-full p-2.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer border",
                      isSelected
                        ? "bg-primary/10 border-primary/30 text-primary font-semibold"
                        : "border-transparent hover:bg-muted text-foreground"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono font-bold text-xs bg-muted px-2 py-0.5 rounded border border-border/70 shrink-0 text-foreground">
                        {veh.plateNo}
                      </span>
                      <div className="min-w-0">
                        <span className="font-semibold text-foreground block truncate">
                          {veh.brand} {veh.model}
                        </span>
                        <span className="text-[11px] text-muted-foreground block truncate">
                          {veh.vehicleType} • {veh.assignedOffice || "PGSO Motorpool Pool"}
                        </span>
                        {veh.upcomingScheduleLabel && (
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 block truncate font-medium mt-0.5">
                            Scheduled: {veh.upcomingScheduleLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0 border-border">
                        <GasPump className="size-3 mr-1 text-primary" />
                        {veh.fuelBalanceLiters}L {veh.fuelType}
                      </Badge>
                      {isSelected && <Check className="size-3.5 text-primary" />}
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-3 text-center text-xs text-muted-foreground">
                No matching fleet vehicles available.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
