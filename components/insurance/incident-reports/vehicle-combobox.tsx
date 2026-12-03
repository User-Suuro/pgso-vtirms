"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { MagnifyingGlass, Car, Check, CaretUpDown, X, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { ensureDropdownVisible } from "@/lib/ensure-dropdown-visible";
import type { InsuredVehicleWithIncident } from "@/types/incident.types";

interface VehicleComboboxProps {
  vehicles: InsuredVehicleWithIncident[];
  value?: number;
  onChange: (vehicleId: number) => void;
  error?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

export function VehicleCombobox({
  vehicles = [],
  value,
  onChange,
  error = false,
  disabled = false,
  placeholder = "Select an insured fleet vehicle...",
}: VehicleComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedVehicle = useMemo(() => {
    return vehicles.find((v) => v.id === value);
  }, [vehicles, value]);

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      ensureDropdownVisible(containerRef.current, 360);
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

  // Filter vehicles by search query
  const filteredVehicles = useMemo(() => {
    if (!searchQuery.trim()) {
      return vehicles;
    }
    const q = searchQuery.toLowerCase().trim();
    return vehicles.filter((v) => {
      const plate = v.plateNo.toLowerCase();
      const brand = v.brand.toLowerCase();
      const model = v.model.toLowerCase();
      const chassis = v.chassisNo.toLowerCase();
      const office = (v.assignedOffice || "").toLowerCase();
      const policy = (v.policyNo || "").toLowerCase();

      return (
        plate.includes(q) ||
        brand.includes(q) ||
        model.includes(q) ||
        chassis.includes(q) ||
        office.includes(q) ||
        policy.includes(q)
      );
    });
  }, [vehicles, searchQuery]);

  function handleSelect(vehicle: InsuredVehicleWithIncident) {
    onChange(vehicle.id);
    setIsOpen(false);
    setSearchQuery("");
  }

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={`w-full h-10 px-3 rounded-lg border bg-background text-foreground flex items-center justify-between gap-2 text-xs transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
          error
            ? "border-destructive ring-destructive"
            : isOpen
            ? "border-primary ring-1 ring-primary"
            : "border-input hover:bg-muted/40"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 text-left overflow-hidden">
          <div className="size-6 rounded bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Car className="size-3.5" />
          </div>

          {selectedVehicle ? (
            <div className="flex items-center gap-1.5 truncate">
              <span className="font-mono font-bold text-foreground shrink-0">
                {selectedVehicle.plateNo}
              </span>
              <span className="text-muted-foreground truncate">
                — {selectedVehicle.brand} {selectedVehicle.model}
              </span>
              <span className="text-[11px] text-muted-foreground hidden sm:inline truncate">
                ({selectedVehicle.assignedOffice})
              </span>
            </div>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </div>

        <CaretUpDown className="size-4 text-muted-foreground shrink-0 opacity-70" />
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-30 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100">
          {/* Search Box Header */}
          <div className="p-2 border-b border-border bg-muted/20 flex items-center gap-2">
            <MagnifyingGlass className="size-4 text-muted-foreground shrink-0 ml-1" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plate, brand, model, office, or policy..."
              className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none border-none py-1 px-1"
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

          {/* List Options */}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-1">
            {filteredVehicles.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                No insured fleet vehicles found matching &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              filteredVehicles.map((v) => {
                const isSelected = v.id === value;

                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSelect(v)}
                    className={`w-full p-2 rounded-lg flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer text-xs ${
                      isSelected
                        ? "bg-primary/10 text-primary font-bold"
                        : "hover:bg-muted/60 text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-7 rounded-md bg-muted flex items-center justify-center shrink-0 text-muted-foreground">
                        <Car className="size-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-foreground">
                            {v.plateNo}
                          </span>
                          <span className="text-muted-foreground truncate">
                            {v.brand} {v.model}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {v.assignedOffice}
                          {v.chassisNo && (
                            <span className="opacity-75 font-mono ml-1">
                              • #{v.chassisNo.slice(-6)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {v.policyNo ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0.5 px-1.5 font-mono gap-1 hidden sm:flex text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                        >
                          <ShieldCheck className="size-3" />
                          <span>{v.policyNo}</span>
                        </Badge>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="text-[10px] py-0.5 px-1.5 hidden sm:inline"
                        >
                          Standard Policy
                        </Badge>
                      )}

                      {isSelected && (
                        <Check className="size-4 text-primary shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
