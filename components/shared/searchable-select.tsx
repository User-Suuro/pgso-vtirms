"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CaretUpDown, Check, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/utils";

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badgeText?: string;
  badgeTone?: "emerald" | "amber" | "rose" | "muted";
  disabled?: boolean;
  searchText?: string;
}

interface SearchableSelectProps {
  value?: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Full-width searchable dropdown matching the system's OfficeCombobox design:
 * dropdown panel always matches 100% of the trigger input width.
 */
export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select an option...",
  searchPlaceholder = "Search...",
  emptyText = "No matching options found.",
  disabled = false,
  className,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      `${o.label} ${o.sublabel || ""} ${o.searchText || ""}`.toLowerCase().includes(q)
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const badgeClasses = (tone?: SearchableSelectOption["badgeTone"]) => {
    switch (tone) {
      case "emerald":
        return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
      case "amber":
        return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
      case "rose":
        return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-xs text-left shadow-2xs transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
          open && "ring-2 ring-primary/30 border-primary",
          className
        )}
      >
        <span
          className={cn(
            "truncate",
            selectedOption ? "text-foreground font-medium" : "text-muted-foreground"
          )}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <CaretUpDown className="size-3.5 text-muted-foreground shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 w-full rounded-xl border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden">
          {/* Search Input matching OfficeCombobox */}
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border bg-muted/20">
            <MagnifyingGlass className="size-4 text-muted-foreground shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.length === 0 ? (
              <p className="py-5 text-center text-xs text-muted-foreground">{emptyText}</p>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => {
                      if (opt.disabled) return;
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors",
                      opt.disabled
                        ? "opacity-50 cursor-not-allowed bg-muted/20"
                        : isSelected
                          ? "bg-primary/10 text-primary font-semibold cursor-pointer"
                          : "hover:bg-muted/60 text-foreground cursor-pointer"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate leading-tight">{opt.label}</p>
                      {opt.sublabel && (
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          {opt.sublabel}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badgeText && (
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap",
                            badgeClasses(opt.badgeTone)
                          )}
                        >
                          {opt.badgeText}
                        </span>
                      )}
                      {isSelected && (
                        <Check className="size-3.5 text-primary shrink-0" weight="bold" />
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
