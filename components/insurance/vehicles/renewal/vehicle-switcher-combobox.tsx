"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search, Car, Check, ChevronsUpDown, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { VehicleWithDetails } from "@/types/vehicle.types";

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
      // Focus search input on open
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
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

      return (
        plate.includes(q) ||
        brand.includes(q) ||
        model.includes(q) ||
        chassis.includes(q) ||
        office.includes(q)
      );
    });
  }, [vehicles, searchQuery]);

  const handleSelectVehicle = (vehicle: VehicleWithDetails) => {
    setIsOpen(false);
    setSearchQuery("");
    if (vehicle.chassisNo !== currentVehicle.chassisNo) {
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

        <ChevronsUpDown className="size-4 text-muted-foreground shrink-0 opacity-70" />
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-50 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100">
          {/* Search Header */}
          <div className="p-2.5 border-b border-border bg-muted/20 flex items-center gap-2">
            <Search className="size-4 text-muted-foreground shrink-0 ml-1" />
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
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {/* List Options */}
          <div className="max-h-64 overflow-y-auto p-1.5 space-y-1">
            {filteredVehicles.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                No fleet vehicles found matching &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              filteredVehicles.map((v) => {
                const isSelected = v.chassisNo === currentVehicle.chassisNo;

                // Determine compliance summary for pill
                const reg = v.latestRegistration;
                const isRegExpired =
                  reg?.status === "expired" ||
                  (reg?.daysRemaining !== undefined && reg.daysRemaining < 0);
                const isRegExpiring =
                  reg?.status === "expiring_soon" ||
                  (reg?.daysRemaining !== undefined && reg.daysRemaining <= 90);

                return (
                  <button
                    key={v.chassisNo}
                    type="button"
                    onClick={() => handleSelectVehicle(v)}
                    className={`w-full p-2.5 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer text-xs ${
                      isSelected
                        ? "bg-primary/10 text-primary font-bold"
                        : "hover:bg-muted text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono font-bold text-foreground shrink-0">
                        {v.plateNo}
                      </span>
                      <div className="flex flex-col truncate">
                        <span className="truncate font-medium text-foreground">
                          {v.brand} {v.model}
                        </span>
                        <span className="text-[11px] text-muted-foreground truncate">
                          {v.assignedOffice || "Provincial Fleet"} • {v.chassisNo}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isRegExpired ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 border-rose-500/30 text-rose-600 bg-rose-500/10 font-bold"
                        >
                          Expired
                        </Badge>
                      ) : isRegExpiring ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 border-amber-500/30 text-amber-600 bg-amber-500/10 font-bold"
                        >
                          Due Soon
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
                        >
                          Valid
                        </Badge>
                      )}

                      {isSelected && <Check className="size-4 text-primary shrink-0" />}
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
