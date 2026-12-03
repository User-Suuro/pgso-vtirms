"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { MagnifyingGlass, Check, CaretUpDown, X, Car, Plus } from "@phosphor-icons/react/dist/ssr";
import { cn } from "cn";
import { ensureDropdownVisible } from "@/lib/ensure-dropdown-visible";

interface BrandComboboxProps {
  value: string;
  onChange: (value: string) => void;
  brands: string[];
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  className?: string;
  id?: string;
  onSelectOther?: (customValue?: string) => void;
}

export function BrandCombobox({
  value = "",
  onChange,
  brands = [],
  placeholder = "Select or search vehicle brand...",
  disabled = false,
  error = false,
  className,
  id,
  onSelectOther,
}: BrandComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Clean and deduplicate brands (case-insensitive unique, sorted)
  const cleanedBrands = useMemo(() => {
    const brandMap = new Map<string, string>();
    for (const b of brands) {
      const trimmed = b.trim();
      if (trimmed && !brandMap.has(trimmed.toLowerCase())) {
        brandMap.set(trimmed.toLowerCase(), trimmed);
      }
    }
    // Also include currently selected value if present and non-empty
    if (value && value.trim()) {
      const trimmedVal = value.trim();
      if (!brandMap.has(trimmedVal.toLowerCase())) {
        brandMap.set(trimmedVal.toLowerCase(), trimmedVal);
      }
    }
    return Array.from(brandMap.values()).sort((a, b) => a.localeCompare(b));
  }, [brands, value]);

  // Filtered options based on search query
  const filteredBrands = useMemo(() => {
    if (!searchQuery.trim()) {
      return cleanedBrands;
    }
    const q = searchQuery.toLowerCase().trim();
    return cleanedBrands.filter((b) => b.toLowerCase().includes(q));
  }, [searchQuery, cleanedBrands]);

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

  function handleSelect(brandName: string) {
    onChange(brandName);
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
    } else if (e.key === "Enter" && isOpen) {
      e.preventDefault();
      if (filteredBrands.length > 0) {
        handleSelect(filteredBrands[0]);
      } else if (searchQuery.trim()) {
        // Use custom brand from search query
        handleSelect(searchQuery.trim());
      }
    }
  }

  const isExactMatch = cleanedBrands.some(
    (b) => b.toLowerCase() === searchQuery.trim().toLowerCase()
  );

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
          <div className="size-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
            <Car className="size-4" />
          </div>
          {value ? (
            <span className="truncate text-foreground font-semibold">
              {value}
            </span>
          ) : (
            <span className="text-muted-foreground font-normal truncate">
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {value && !disabled && (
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
              aria-label="Clear brand selection"
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </span>
          )}
          <CaretUpDown className="size-4 text-muted-foreground shrink-0" />
        </div>
      </button>

      {/* Popover Dropdown (Always opens at bottom) */}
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
              placeholder="Search or type brand name..."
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

          {/* Options List */}
          <div
            role="listbox"
            className="max-h-60 sm:max-h-72 overflow-y-auto p-2 space-y-1 divide-y-0"
          >
            {filteredBrands.length > 0 ? (
              filteredBrands.map((b) => {
                const isSelected = value.toLowerCase().trim() === b.toLowerCase().trim();

                return (
                  <button
                    key={b}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(b)}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 p-2 rounded-lg text-left text-xs sm:text-sm cursor-pointer transition-colors",
                      isSelected
                        ? "bg-primary/10 text-primary font-bold"
                        : "hover:bg-muted text-foreground"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className="size-6 rounded-md bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                        <Car className="size-3.5" />
                      </div>
                      <span className="truncate leading-tight">{b}</span>
                    </div>

                    {isSelected && <Check className="size-4 text-primary shrink-0" />}
                  </button>
                );
              })
            ) : (
              <div className="py-4 px-2 text-center text-xs text-muted-foreground space-y-2">
                <p>No matching existing brand found</p>
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => handleSelect(searchQuery.trim())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Plus className="size-3.5" />
                    <span>Use &ldquo;{searchQuery.trim()}&rdquo;</span>
                  </button>
                )}
              </div>
            )}

            {/* Custom Brand Prompt if user typed something new not in list */}
            {searchQuery.trim() && !isExactMatch && filteredBrands.length > 0 && (
              <div className="pt-1 mt-1 border-t border-border">
                <button
                  type="button"
                  onClick={() => handleSelect(searchQuery.trim())}
                  className="w-full flex items-center gap-2 p-2 rounded-lg text-left text-xs text-primary font-bold hover:bg-primary/5 transition-colors cursor-pointer"
                >
                  <Plus className="size-4 shrink-0" />
                  <span>Use custom &ldquo;{searchQuery.trim()}&rdquo;</span>
                </button>
              </div>
            )}

            {/* Other option trigger */}
            {onSelectOther && (
              <div className="pt-1 mt-1 border-t border-border">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onSelectOther(searchQuery.trim());
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-lg text-left text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer font-medium"
                >
                  <div className="flex items-center gap-2">
                    <Plus className="size-4 text-primary" />
                    <span>Other (Type custom brand)</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground uppercase font-mono">
                    Custom
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
