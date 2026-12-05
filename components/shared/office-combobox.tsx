"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Image from "next/image";
import { MagnifyingGlass, Buildings, Check, CaretUpDown, X } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ensureDropdownVisible } from "@/lib/ensure-dropdown-visible";

export interface OfficeOption {
  id?: number | string;
  officeName: string;
  shortCode?: string | null;
  logoUrl?: string | null;
}

interface OfficeComboboxProps {
  value: string;
  onChange: (value: string) => void;
  offices?: (OfficeOption | string)[];
  disabled?: boolean;
  placeholder?: string;
  error?: boolean;
  id?: string;
  className?: string;
}

function normalizeOffice(item: OfficeOption | string): OfficeOption {
  if (typeof item === "string") {
    const acronymMatch = item.match(/\(([^)]+)\)/);
    const shortCode = acronymMatch ? acronymMatch[1] : null;
    const isPgso =
      item.includes("PGSO") || item.toLowerCase().includes("general services");
    return {
      officeName: item,
      shortCode,
      logoUrl: isPgso ? "/logo.svg" : null,
    };
  }

  const isPgso =
    item.officeName.includes("PGSO") ||
    item.officeName.toLowerCase().includes("general services");
  return {
    ...item,
    logoUrl: item.logoUrl || (isPgso ? "/logo.svg" : null),
  };
}

export function OfficeCombobox({
  value,
  onChange,
  offices = [],
  disabled = false,
  placeholder = "Search and select Capitol Office...",
  error = false,
  id,
  className = "",
}: OfficeComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const normalizedOptions: OfficeOption[] = useMemo(() => {
    const seen = new Set<string>();
    const list: OfficeOption[] = [];

    for (const item of offices) {
      const normalized = normalizeOffice(item);
      const key = normalized.officeName.toLowerCase().trim();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(normalized);
      }
    }

    return list;
  }, [offices]);

  // Selected office match
  const selectedOffice = useMemo(() => {
    if (!value) return null;
    const directMatch = normalizedOptions.find(
      (opt) => opt.officeName.toLowerCase().trim() === value.toLowerCase().trim()
    );
    if (directMatch) return directMatch;

    return normalizeOffice(value);
  }, [value, normalizedOptions]);

  // Filtered options based on search query
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) {
      return normalizedOptions;
    }
    const q = searchQuery.toLowerCase().trim();
    return normalizedOptions.filter(
      (opt) =>
        opt.officeName.toLowerCase().includes(q) ||
        (opt.shortCode && opt.shortCode.toLowerCase().includes(q))
    );
  }, [searchQuery, normalizedOptions]);

  // Focus search input on open & ensure dropdown menu is visible on smaller screens
  useEffect(() => {
    if (isOpen) {
      ensureDropdownVisible(containerRef.current, 360);
      const timer = setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearchQuery("");
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  function handleSelect(officeName: string) {
    onChange(officeName);
    setIsOpen(false);
    setSearchQuery("");
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    onChange("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setIsOpen(false);
      setSearchQuery("");
    } else if (e.key === "Enter" && isOpen && filteredOptions.length > 0) {
      e.preventDefault();
      handleSelect(filteredOptions[0].officeName);
    }
  }

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full", isOpen && "z-30", className)}
      onKeyDown={handleKeyDown}
    >
      {/* Trigger Button */}
      <button
        type="button"
        id={id}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setIsOpen((prev) => {
              if (prev) setSearchQuery("");
              return !prev;
            });
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        data-invalid={error ? "true" : undefined}
        className={cn(
          "h-10 px-3 w-full rounded-lg border bg-card text-foreground text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 shadow-2xs transition-colors cursor-pointer text-left",
          error
            ? "border-destructive ring-2 ring-destructive/20"
            : "border-input hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          disabled && "opacity-60 pointer-events-none cursor-not-allowed bg-muted"
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {selectedOffice ? (
            <>
              {selectedOffice.logoUrl ? (
                <div className="size-6 rounded-md overflow-hidden border border-border bg-white flex items-center justify-center shrink-0 p-0.5 shadow-2xs">
                  <Image
                    src={selectedOffice.logoUrl}
                    alt={selectedOffice.officeName}
                    width={24}
                    height={24}
                    unoptimized
                    className="size-full object-contain"
                  />
                </div>
              ) : (
                <div className="size-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
                  <Buildings className="size-4" />
                </div>
              )}
              <span className="truncate text-foreground font-semibold">
                {selectedOffice.shortCode
                  ? selectedOffice.officeName.replace(/(\s*\([^)]+\))+$/g, "").trim()
                  : selectedOffice.officeName}
              </span>
              {selectedOffice.shortCode && (
                <Badge
                  variant="secondary"
                  className="hidden sm:inline-flex text-xs font-bold px-2 py-0 uppercase shrink-0"
                >
                  {selectedOffice.shortCode}
                </Badge>
              )}
            </>
          ) : (
            <>
              <div className="size-6 rounded-md bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                <Buildings className="size-4" />
              </div>
              <span className="text-muted-foreground font-normal truncate">
                {placeholder}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {selectedOffice && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleClear(e as unknown as React.MouseEvent);
                }
              }}
              title="Clear selection"
              aria-label="Clear office selection"
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </span>
          )}
          <CaretUpDown className="size-4 text-muted-foreground shrink-0" />
        </div>
      </button>

      {/* Popover Dropdown with generous height (Always opens at bottom) */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-2 z-30 rounded-xl border border-border bg-card shadow-xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-100">
          {/* Search Header */}
          <div className="p-2 border-b border-border bg-muted/20 flex items-center gap-2">
            <MagnifyingGlass className="size-4 text-muted-foreground shrink-0 ml-1" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by office name, acronym, or code..."
              className="w-full bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none h-8 pr-2"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="p-1 text-muted-foreground hover:text-foreground rounded-md cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Options List with comfortable height */}
          <div
            role="listbox"
            className="max-h-72 sm:max-h-80 overflow-y-auto p-2 space-y-1 divide-y-0"
          >
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const isSelected =
                  value.toLowerCase().trim() === opt.officeName.toLowerCase().trim();

                return (
                  <button
                    key={opt.officeName}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.officeName)}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 p-2 rounded-lg text-left text-xs sm:text-sm cursor-pointer transition-colors",
                      isSelected
                        ? "bg-primary/10 text-primary font-bold"
                        : "hover:bg-muted text-foreground"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {opt.logoUrl ? (
                        <div className="size-8 rounded-md overflow-hidden border border-border bg-white flex items-center justify-center shrink-0 p-0.5 shadow-2xs">
                          <Image
                            src={opt.logoUrl}
                            alt={opt.officeName}
                            width={32}
                            height={32}
                            unoptimized
                            className="size-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="size-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
                          <Buildings className="size-4" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate leading-tight">
                          {opt.shortCode
                            ? opt.officeName.replace(/(\s*\([^)]+\))+$/g, "").trim()
                            : opt.officeName}
                        </p>
                        {opt.shortCode && (
                          <span className="text-xs text-muted-foreground font-mono">
                            {opt.shortCode}
                          </span>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <Check className="size-4 text-primary shrink-0" />
                    )}
                  </button>
                );
              })
            ) : (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs text-muted-foreground">
                  No registered department found matching &ldquo;{searchQuery}&rdquo;.
                </p>
                {searchQuery.trim().length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleSelect(searchQuery.trim())}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer shadow-2xs"
                  >
                    <span>Use &ldquo;{searchQuery.trim()}&rdquo;</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
