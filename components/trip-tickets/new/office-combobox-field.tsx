"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Buildings, MagnifyingGlass, Check, CaretUpDown, X } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { ensureDropdownVisible } from "@/lib/ensure-dropdown-visible";

export interface OfficeOptionItem {
  id: number;
  name: string;
  shortCode?: string | null;
}

interface OfficeComboboxFieldProps {
  offices: OfficeOptionItem[];
  value?: number;
  onChange: (officeId: number, officeName: string) => void;
  disabled?: boolean;
  placeholder?: string;
  error?: boolean;
}

export function OfficeComboboxField({
  offices = [],
  value,
  onChange,
  disabled = false,
  placeholder = "Search requesting capitol office or department...",
  error = false,
}: OfficeComboboxFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOffice = useMemo(() => {
    return offices.find((o) => o.id === value);
  }, [offices, value]);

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

  // Filter options
  const filteredOffices = useMemo(() => {
    if (!searchQuery.trim()) return offices;
    const q = searchQuery.toLowerCase().trim();
    return offices.filter((o) => {
      const matchName = o.name.toLowerCase().includes(q);
      const matchCode = (o.shortCode || "").toLowerCase().includes(q);
      return matchName || matchCode;
    });
  }, [offices, searchQuery]);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={cn(
          "w-full h-9 px-3 rounded-md border text-left text-xs flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer bg-background",
          isOpen ? "ring-1 ring-ring border-primary" : "border-input hover:bg-muted/30",
          error && "border-destructive ring-destructive",
          disabled && "opacity-50 cursor-not-allowed"
        )}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2 truncate">
          <Buildings className="size-4 text-primary shrink-0" />
          {selectedOffice ? (
            <div className="flex items-center gap-2 truncate">
              {selectedOffice.shortCode && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 font-mono font-bold bg-muted/50 border-border text-foreground shrink-0"
                >
                  {selectedOffice.shortCode}
                </Badge>
              )}
              <span className="font-medium text-foreground truncate">{selectedOffice.name}</span>
            </div>
          ) : (
            <span className="text-muted-foreground truncate">{placeholder}</span>
          )}
        </div>

        <CaretUpDown className="size-3.5 text-muted-foreground shrink-0" />
      </button>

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
              placeholder="Filter by name or acronym (e.g. PPDO, Health)..."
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
            {filteredOffices.length > 0 ? (
              filteredOffices.map((office) => {
                const isSelected = office.id === value;
                return (
                  <button
                    key={office.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(office.id, office.name);
                      setIsOpen(false);
                      setSearchQuery("");
                    }}
                    className={cn(
                      "w-full p-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer",
                      isSelected
                        ? "bg-primary/10 text-primary font-semibold"
                        : "hover:bg-muted text-foreground"
                    )}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {office.shortCode ? (
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-muted text-foreground border border-border/60 shrink-0">
                          {office.shortCode}
                        </span>
                      ) : (
                        <span className="size-2 rounded-full bg-primary/40 shrink-0" />
                      )}
                      <span className="truncate">{office.name}</span>
                    </div>

                    {isSelected && <Check className="size-3.5 text-primary shrink-0" />}
                  </button>
                );
              })
            ) : (
              <div className="p-3 text-center text-xs text-muted-foreground">
                No matching offices found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
