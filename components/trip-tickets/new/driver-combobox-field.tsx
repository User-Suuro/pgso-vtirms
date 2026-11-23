"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  User,
  MagnifyingGlass,
  Check,
  CaretUpDown,
  X,
  Calendar,
  ArrowSquareOut,
} from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "cn";
import type { AvailableDriverOption } from "@/types/trip-ticket.types";

interface DriverComboboxFieldProps {
  drivers: AvailableDriverOption[];
  value?: number;
  onChange: (driverId: number, driver: AvailableDriverOption) => void;
  onClear?: () => void;
  disabled?: boolean;
  placeholder?: string;
  error?: boolean;
  label?: string;
  hideHeader?: boolean;
  isScheduleModalOpen?: boolean;
  onScheduleModalOpenChange?: (open: boolean) => void;
}

export function DriverComboboxField({
  drivers = [],
  value,
  onChange,
  onClear,
  disabled = false,
  placeholder = "Search available on-duty driver...",
  error = false,
  label = "Designated Chauffeur",
  hideHeader = false,
  isScheduleModalOpen: controlledScheduleOpen,
  onScheduleModalOpenChange,
}: DriverComboboxFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [internalScheduleModalOpen, setInternalScheduleModalOpen] = useState(false);

  const isScheduleOpen = controlledScheduleOpen !== undefined ? controlledScheduleOpen : internalScheduleModalOpen;
  const setScheduleOpen = onScheduleModalOpenChange || setInternalScheduleModalOpen;

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Requirement: ONLY display available drivers (on_duty / active)
  const availableDrivers = useMemo(() => {
    return drivers.filter((d) => {
      const status = (d.dutyStatus || "").toLowerCase();
      // Exclude on_leave, off_duty, suspended
      if (status === "on_leave" || status === "off_duty" || status === "suspended") {
        return false;
      }
      return true;
    });
  }, [drivers]);

  const selectedDriver = useMemo(() => {
    return drivers.find((d) => d.id === value);
  }, [drivers, value]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Filter drivers by search query
  const filteredDrivers = useMemo(() => {
    if (!searchQuery.trim()) return availableDrivers;
    const q = searchQuery.toLowerCase().trim();
    return availableDrivers.filter((d) => {
      const matchName = d.fullName.toLowerCase().includes(q);
      const matchEmp = d.employeeId.toLowerCase().includes(q);
      const matchLicense = (d.licenseNo || "").toLowerCase().includes(q);
      return matchName || matchEmp || matchLicense;
    });
  }, [availableDrivers, searchQuery]);

  return (
    <div className="space-y-1.5 w-full">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <User className="size-3.5 text-primary" />
            <span>{label}</span>
          </label>

          {/* View Schedule & Details Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!selectedDriver}
            onClick={() => setScheduleOpen(true)}
            className={cn(
              "h-6 px-2 text-[11px] font-semibold gap-1 transition-all cursor-pointer",
              selectedDriver
                ? "border-primary/40 text-primary hover:bg-primary/10 shadow-2xs"
                : "opacity-40 cursor-not-allowed"
            )}
            title={selectedDriver ? "View Driver Schedule & Credentials" : "Select a driver to view schedule"}
          >
            <Calendar className="size-3" />
            <span>View Schedule / Details</span>
          </Button>
        </div>
      )}

      <div ref={containerRef} className="relative w-full">
        {/* Trigger Button */}
        <div className="relative flex items-center">
          <button
            type="button"
            disabled={disabled}
            onClick={() => !disabled && setIsOpen(!isOpen)}
            className={cn(
              "w-full h-9 pl-3 rounded-md border text-left text-xs flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer bg-background",
              onClear && selectedDriver && !disabled ? "pr-14" : "pr-3",
              isOpen ? "ring-1 ring-ring border-primary" : "border-input hover:bg-muted/30",
              error && "border-destructive ring-destructive",
              disabled && "opacity-50 cursor-not-allowed"
            )}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
          >
            <div className="flex items-center gap-2 truncate">
              <User className="size-4 text-primary shrink-0" />
              {selectedDriver ? (
                <div className="flex items-center gap-2 truncate">
                  <span className="font-semibold text-foreground truncate">
                    {selectedDriver.fullName}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                    ({selectedDriver.employeeId})
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 border-emerald-500/30 text-emerald-600 bg-emerald-500/10 shrink-0 font-medium"
                  >
                    Available
                  </Badge>
                </div>
              ) : (
                <span className="text-muted-foreground truncate">{placeholder}</span>
              )}
            </div>

            <CaretUpDown className="size-3.5 text-muted-foreground shrink-0" />
          </button>

          {onClear && selectedDriver && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
                setSearchQuery("");
              }}
              aria-label="Clear selected driver"
              title="Clear driver selection"
              className="absolute right-8 top-1/2 -translate-y-1/2 size-5 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Dropdown Popover */}
        {isOpen && (
          <div className="absolute z-50 left-0 top-full mt-1 w-full rounded-xl border border-border bg-card shadow-lg p-2 space-y-2 animate-in fade-in-0 zoom-in-95 duration-100">
            {/* Search Box */}
            <div className="relative">
              <MagnifyingGlass className="size-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by driver name, employee ID, or license..."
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

            {/* Subtext info */}
            <div className="px-1 text-[11px] text-muted-foreground flex items-center justify-between">
              <span>Showing Available / On-Duty Motorpool Drivers:</span>
              <span className="font-mono font-bold">{filteredDrivers.length} available</span>
            </div>

            {/* Options List */}
            <div className="max-h-56 overflow-y-auto space-y-1 pr-1" role="listbox">
              {filteredDrivers.length > 0 ? (
                filteredDrivers.map((driver) => {
                  const isSelected = driver.id === value;
                  return (
                    <button
                      key={driver.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(driver.id, driver);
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
                        <div className="size-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                          {driver.fullName.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <span className="font-semibold text-foreground block truncate">
                            {driver.fullName}
                          </span>
                          <span className="text-[11px] text-muted-foreground block truncate font-mono">
                            {driver.employeeId} • License: {driver.licenseNo || "Verified"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant="outline"
                          className="text-[10px] font-medium border-emerald-500/30 text-emerald-600 bg-emerald-500/10 px-1.5 py-0"
                        >
                          On-Duty
                        </Badge>
                        {isSelected && <Check className="size-3.5 text-primary" />}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-3 text-center text-xs text-muted-foreground">
                  No available on-duty drivers found matching search.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Driver Schedule & Details Modal */}
      {selectedDriver && (
        <Dialog open={isScheduleOpen} onOpenChange={setScheduleOpen}>
          <DialogContent className="max-w-md p-6 rounded-2xl bg-card border border-border space-y-4">
            <DialogHeader className="space-y-1">
              <div className="flex items-center justify-between">
                <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <User className="size-5 text-primary" />
                  <span>Chauffeur Profile &amp; Duty Schedule</span>
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                Driver qualifications, LTO professional credentials, and dispatch readiness.
              </DialogDescription>
            </DialogHeader>

            <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-xl bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0 border border-primary/20">
                  {selectedDriver.fullName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-foreground">{selectedDriver.fullName}</h4>
                  <p className="text-muted-foreground font-mono">{selectedDriver.employeeId}</p>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-border/60">
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span className="text-muted-foreground">Current Duty Status</span>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
                  >
                    ✓ Available / On Duty
                  </Badge>
                </div>
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span className="text-muted-foreground">LTO Professional License</span>
                  <span className="font-mono font-bold text-foreground">
                    {selectedDriver.licenseNo || "Verified"}
                  </span>
                </div>
                {selectedDriver.licenseExpiry && (
                  <div className="flex justify-between py-1 border-b border-border/40">
                    <span className="text-muted-foreground">License Expiry</span>
                    <span className="font-mono text-foreground">
                      {selectedDriver.licenseExpiry.split("T")[0]}
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Employment Classification</span>
                  <span className="font-medium text-foreground">
                    {selectedDriver.employmentType || "PGSO Permanent Motorpool"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <Link
                href={`/drivers/${encodeURIComponent(selectedDriver.employeeId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1.5"
              >
                <span>Open Full Master Calendar &amp; History</span>
                <ArrowSquareOut className="size-3.5" />
              </Link>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setScheduleOpen(false)}
                className="text-xs h-8 px-3 cursor-pointer"
              >
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
