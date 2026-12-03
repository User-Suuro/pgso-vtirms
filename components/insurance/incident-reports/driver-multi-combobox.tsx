"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { MagnifyingGlass, X, Check, User, Plus } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { ensureDropdownVisible } from "@/lib/ensure-dropdown-visible";

interface DriverItem {
  id: number;
  fullName: string;
  licenseNo: string | null;
}

interface DriverMultiComboboxProps {
  drivers: DriverItem[];
  selectedDrivers: string[];
  onChange: (drivers: string[]) => void;
  error?: boolean;
}

export function DriverMultiCombobox({
  drivers,
  selectedDrivers,
  onChange,
  error,
}: DriverMultiComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      ensureDropdownVisible(containerRef.current, 260);
    }
  }, [isOpen]);

  const filteredDrivers = useMemo(() => {
    if (!query.trim()) return drivers;
    const q = query.toLowerCase().trim();
    return drivers.filter(
      (d) =>
        d.fullName.toLowerCase().includes(q) ||
        (d.licenseNo && d.licenseNo.toLowerCase().includes(q))
    );
  }, [drivers, query]);

  function handleToggleDriver(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (selectedDrivers.includes(trimmed)) {
      onChange(selectedDrivers.filter((d) => d !== trimmed));
    } else {
      onChange([...selectedDrivers, trimmed]);
    }
  }

  function handleAddCustom() {
    const trimmed = query.trim();
    if (trimmed && !selectedDrivers.includes(trimmed)) {
      onChange([...selectedDrivers, trimmed]);
      setQuery("");
    }
  }

  return (
    <div ref={containerRef} className="relative space-y-2">
      {/* Selected Drivers Tags */}
      {selectedDrivers.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-1.5 rounded-lg bg-muted/20 border border-border">
          {selectedDrivers.map((driver) => (
            <Badge
              key={driver}
              variant="secondary"
              className="text-xs font-medium py-1 px-2 gap-1.5 bg-background border border-border text-foreground hover:bg-muted/50"
            >
              <User className="size-3 text-primary" />
              <span>{driver}</span>
              <button
                type="button"
                onClick={() => handleToggleDriver(driver)}
                className="hover:text-destructive rounded-xs p-0.5"
                title="Remove driver"
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Search Input Box */}
      <div className="relative">
        <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={
            selectedDrivers.length === 0
              ? "Search and select drivers involved..."
              : "Search or add more drivers..."
          }
          className={`flex h-9 w-full rounded-lg border bg-background pl-8 pr-3 py-1 text-xs text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 ${
            error ? "border-destructive ring-destructive" : "border-input"
          }`}
        />
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-30 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-lg border border-border bg-card shadow-lg p-1 space-y-0.5">
          {filteredDrivers.length > 0 ? (
            filteredDrivers.map((d) => {
              const isSelected = selectedDrivers.includes(d.fullName);
              return (
                <div
                  key={d.id}
                  onClick={() => handleToggleDriver(d.fullName)}
                  className={`flex items-center justify-between px-3 py-2 rounded-md text-xs cursor-pointer select-none transition-colors ${
                    isSelected
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-foreground hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <User className="size-3.5 text-muted-foreground" />
                    <div>
                      <span>{d.fullName}</span>
                      {d.licenseNo && (
                        <span className="text-[10px] text-muted-foreground ml-1.5 font-mono">
                          ({d.licenseNo})
                        </span>
                      )}
                    </div>
                  </div>
                  {isSelected && <Check className="size-3.5 text-primary" />}
                </div>
              );
            })
          ) : (
            <div className="p-3 text-center text-xs text-muted-foreground">
              No registered drivers found.
            </div>
          )}

          {/* Add custom query option if not already listed */}
          {query.trim() &&
            !selectedDrivers.includes(query.trim()) &&
            !drivers.some((d) => d.fullName.toLowerCase() === query.trim().toLowerCase()) && (
              <div
                onClick={handleAddCustom}
                className="flex items-center gap-2 px-3 py-2 rounded-md text-xs text-primary font-semibold hover:bg-primary/10 cursor-pointer border-t border-border mt-1"
              >
                <Plus className="size-3.5" />
                <span>Add &quot;{query.trim()}&quot; as driver</span>
              </div>
            )}
        </div>
      )}
    </div>
  );
}
