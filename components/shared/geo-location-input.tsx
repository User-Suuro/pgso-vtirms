"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  MapPin,
  MagnifyingGlass,
  X,
  Compass,
  ArrowsClockwise,
  Check,
  Database,
  Buildings,
} from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { GeoLocationItem } from "@/lib/geo-service";

export type { GeoLocationItem };

export interface GeoLocationInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectLocation?: (location: GeoLocationItem) => void;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "default";
  error?: boolean;
  className?: string;
  id?: string;
  name?: string;
  showPreloadedShortcuts?: boolean;
  autoFocus?: boolean;
}

// 12 Camarines Norte Official Municipalities for quick filtering
const CAMARINES_NORTE_MUNICIPALITIES = [
  "Daet",
  "Basud",
  "Capalonga",
  "Jose Panganiban",
  "Labo",
  "Mercedes",
  "Paracale",
  "San Lorenzo Ruiz",
  "San Vicente",
  "Santa Elena",
  "Talisay",
  "Vinzons",
];

// Client-side cache to eliminate repeated API roundtrips
const clientQueryCache = new Map<string, GeoLocationItem[]>();

export function GeoLocationInput({
  value,
  onChange,
  onSelectLocation,
  placeholder = "Search location, municipality, or landmark...",
  disabled = false,
  size = "default",
  error = false,
  className,
  id,
  name,
  showPreloadedShortcuts = true,
  autoFocus = false,
}: GeoLocationInputProps) {
  const [inputValue, setInputValue] = useState(value || "");
  const [prevValue, setPrevValue] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<GeoLocationItem[]>([]);
  const [selectedMunicipalityFilter, setSelectedMunicipalityFilter] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Synchronize internal input value with controlled prop during render
  if (prevValue !== value) {
    setPrevValue(value);
    setInputValue(value || "");
  }

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch locations from local DB / API with debounce and client caching
  const fetchLocations = useCallback(async (query: string) => {
    const normalizedQuery = query.trim().toLowerCase();
    
    // Check client cache first (0ms latency, zero API calls)
    if (clientQueryCache.has(normalizedQuery)) {
      setResults(clientQueryCache.get(normalizedQuery)!);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`/api/geo/search?q=${encodeURIComponent(query.trim())}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.results)) {
          clientQueryCache.set(normalizedQuery, data.results);
          setResults(data.results);
        }
      }
    } catch {
      // Graceful offline fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch whenever input or open state changes
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      fetchLocations(inputValue);
    }, 220);

    return () => clearTimeout(timer);
  }, [inputValue, isOpen, fetchLocations]);

  const handleSelectLocation = (loc: GeoLocationItem) => {
    setInputValue(loc.name);
    onChange(loc.name);
    setIsOpen(false);
    if (onSelectLocation) {
      onSelectLocation(loc);
    }
  };

  const handleSelectCustomText = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setInputValue(trimmed);
    onChange(trimmed);
    setIsOpen(false);
    if (onSelectLocation) {
      onSelectLocation({
        id: `custom-${Date.now()}`,
        name: trimmed,
        fullAddress: trimmed,
        municipality: "Camarines Norte",
        province: "Camarines Norte",
        lat: 14.1166,
        lon: 122.9553,
        type: "manual",
        isLocalPreset: false,
        fromDatabase: false,
      });
    }
  };

  const handleClear = () => {
    setInputValue("");
    onChange("");
    setResults([]);
    inputRef.current?.focus();
  };

  const handleShortcutClick = (muni: string) => {
    if (selectedMunicipalityFilter === muni) {
      setSelectedMunicipalityFilter(null);
      fetchLocations(inputValue);
    } else {
      setSelectedMunicipalityFilter(muni);
      setInputValue(muni);
      onChange(muni);
      fetchLocations(muni);
    }
  };

  const [openUpward, setOpenUpward] = useState(false);

  // Dynamic flip detection to prevent combobox overflow near bottom of card or viewport
  useEffect(() => {
    if (isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;
      const estimatedHeight = showPreloadedShortcuts ? 280 : 200;
      if (spaceBelow < estimatedHeight && spaceAbove > spaceBelow) {
        setOpenUpward(true);
      } else {
        setOpenUpward(false);
      }
    }
  }, [isOpen, showPreloadedShortcuts]);

  // Filter results if a municipality shortcut was activated
  const displayResults = selectedMunicipalityFilter
    ? results.filter((r) =>
        r.municipality.toLowerCase().includes(selectedMunicipalityFilter.toLowerCase()) ||
        r.name.toLowerCase().includes(selectedMunicipalityFilter.toLowerCase())
      )
    : results;

  const isSmall = size === "sm";

  return (
    <div className={cn("relative w-full", className)} ref={containerRef}>
      <div className="relative">
        <Input
          ref={inputRef}
          id={id}
          name={name}
          disabled={disabled}
          autoFocus={autoFocus}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            onChange(e.target.value);
            setSelectedMunicipalityFilter(null);
            setIsOpen(true);
          }}
          onFocus={() => {
            setIsOpen(true);
            if (results.length === 0) {
              fetchLocations(inputValue);
            }
          }}
          placeholder={placeholder}
          className={cn(
            "bg-background pr-8 transition-colors",
            isSmall ? "h-8 text-xs pl-8" : "h-9 text-xs pl-9",
            error && "border-destructive focus-visible:ring-destructive"
          )}
        />

        <MapPin
          className={cn(
            "absolute top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none transition-colors",
            isSmall ? "left-2.5 size-3.5" : "left-3 size-4"
          )}
        />

        {inputValue && !disabled ? (
          <button
            type="button"
            onClick={handleClear}
            className={cn(
              "absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer",
              isSmall ? "size-4" : "size-5"
            )}
            aria-label="Clear location input"
          >
            <X className={isSmall ? "size-3" : "size-3.5"} />
          </button>
        ) : (
          <MagnifyingGlass
            className={cn(
              "absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/50 pointer-events-none",
              isSmall ? "size-3" : "size-3.5"
            )}
          />
        )}
      </div>

      {/* Suggestion Dropdown Popover with smart flip and overflow prevention */}
      {isOpen && !disabled && (
        <div
          className={cn(
            "absolute left-0 right-0 z-[100] min-w-[280px] rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150",
            openUpward ? "bottom-full mb-1" : "top-full mt-1"
          )}
        >
          {/* Header with Preload Status Indicator */}
          <div className="px-3 py-1.5 border-b border-border/60 bg-muted/20 flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5 font-semibold text-foreground">
              <Compass className="size-3.5 text-primary shrink-0" />
              <span>Location Autocomplete</span>
            </span>

            {isLoading ? (
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground animate-pulse">
                <ArrowsClockwise className="size-3 animate-spin" />
                <span>Checking...</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground font-mono">
                <Database className="size-3 text-emerald-500" />
                <span>DB Preloaded</span>
              </span>
            )}
          </div>

          {/* Results List */}
          <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
            {displayResults.length > 0 ? (
              displayResults.map((loc) => {
                const isFromDb = loc.fromDatabase ?? true;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => handleSelectLocation(loc)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-accent hover:text-accent-foreground text-xs transition-colors flex items-start gap-2.5 group cursor-pointer"
                  >
                    <span className="p-1 rounded-md bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors mt-0.5 shrink-0">
                      {isFromDb ? (
                        <Buildings className="size-3.5" />
                      ) : (
                        <MapPin className="size-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-foreground truncate flex items-center gap-1.5">
                        <span className="truncate">{loc.name}</span>
                        {loc.municipality && (
                          <Badge
                            variant="secondary"
                            className="text-[9px] px-1.5 py-0 font-normal shrink-0"
                          >
                            {loc.municipality}
                          </Badge>
                        )}
                        {isFromDb && (
                          <span className="text-[9px] px-1 rounded bg-emerald-500/10 text-emerald-600 font-medium shrink-0">
                            Preloaded
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                        {loc.fullAddress}
                      </p>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-3 text-center space-y-2">
                <p className="text-xs text-muted-foreground">
                  {inputValue.trim()
                    ? `No landmark found matching "${inputValue}".`
                    : "Type a place or pick an official municipality below."}
                </p>
                {inputValue.trim() && (
                  <button
                    type="button"
                    onClick={() => handleSelectCustomText(inputValue)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-2xs cursor-pointer"
                  >
                    <Check className="size-3" />
                    <span>Use &quot;{inputValue.trim()}&quot;</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Quick Municipal Shortcuts */}
          {showPreloadedShortcuts && (
            <div className="p-2 border-t border-border/60 bg-muted/10 space-y-1">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                Camarines Norte Municipalities:
              </span>
              <div className="flex flex-wrap gap-1">
                {CAMARINES_NORTE_MUNICIPALITIES.map((muni) => {
                  const isSelected = selectedMunicipalityFilter === muni;
                  return (
                    <button
                      key={muni}
                      type="button"
                      onClick={() => handleShortcutClick(muni)}
                      className={cn(
                        "text-[10px] font-medium px-2 py-0.5 rounded-md border transition-colors cursor-pointer",
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border bg-background text-foreground hover:bg-primary/10 hover:text-primary hover:border-primary/30"
                      )}
                    >
                      {muni}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
