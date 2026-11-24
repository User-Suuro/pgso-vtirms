"use client";

import { useState, useEffect, useRef } from "react";
import {
  MapPin,
  MagnifyingGlass,
  X,
  Compass,
  GasPump,
  Clock,
  ArrowsClockwise,
  Check,
  Sparkle,
  Database,
} from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { GisRouteMap } from "@/components/trip-tickets/new/gis-route-map";
import type { GeoLocationResult } from "@/app/api/geo/search/route";

export interface RouteDistanceInfo {
  distanceKm: number;
  roundTripKm: number;
  durationMinutes: number;
  durationFormatted: string;
  estimatedFuelLiters: {
    oneWay: number;
    roundTrip: number;
    recommended: number;
  };
  calculationMethod: string;
  destinationName: string;
}

interface DestinationSearchFieldProps {
  value: string;
  onChange: (destination: string) => void;
  onDistanceCalculated?: (info: RouteDistanceInfo) => void;
  onApplyFuelEstimate?: (liters: string) => void;
  onCoordinatesChange?: (lat?: number, lon?: number) => void;
  error?: boolean;
}

const POPULAR_DESTINATIONS = [
  { name: "Provincial Capitol Compound, Daet", municipality: "Daet", lat: 14.1166, lon: 122.9553 },
  { name: "Basud Poblacion & Municipal Hall", municipality: "Basud", lat: 14.0622, lon: 122.9628 },
  { name: "Capalonga Municipal Hall & RHU", municipality: "Capalonga", lat: 14.331, lon: 122.4925 },
  { name: "Jose Panganiban Port & Poblacion", municipality: "Jose Panganiban", lat: 14.2982, lon: 122.6953 },
  { name: "Labo Municipal Hall & District Hospital", municipality: "Labo", lat: 14.1568, lon: 122.8306 },
  { name: "Mercedes Fish Port & Municipal Hall", municipality: "Mercedes", lat: 14.1084, lon: 123.0125 },
  { name: "Paracale Municipal Hall & Poblacion", municipality: "Paracale", lat: 14.2801, lon: 122.7884 },
  { name: "San Lorenzo Ruiz Municipal Hall", municipality: "San Lorenzo Ruiz", lat: 14.0754, lon: 122.8712 },
  { name: "San Vicente Municipal Hall", municipality: "San Vicente", lat: 14.1075, lon: 122.8681 },
  { name: "Santa Elena Poblacion & Boundary", municipality: "Santa Elena", lat: 14.1732, lon: 122.3912 },
  { name: "Talisay Municipal Hall", municipality: "Talisay", lat: 14.1378, lon: 122.9234 },
  { name: "Vinzons Municipal Hall & Port", municipality: "Vinzons", lat: 14.1804, lon: 122.9082 },
  { name: "Bicol Medical Center (BMC), Naga City", municipality: "Naga City", lat: 13.6218, lon: 123.1814 },
  { name: "Regional Gov't Center, Legazpi City", municipality: "Legazpi City", lat: 13.1554, lon: 123.7438 },
];

export function DestinationSearchField({
  value,
  onChange,
  onDistanceCalculated,
  onApplyFuelEstimate,
  onCoordinatesChange,
  error = false,
}: DestinationSearchFieldProps) {
  const [inputValue, setInputValue] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<GeoLocationResult[]>([]);
  const [distanceInfo, setDistanceInfo] = useState<RouteDistanceInfo | null>(null);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [isCalculatingDistance, setIsCalculatingDistance] = useState(false);
  const [isRoundTrip, setIsRoundTrip] = useState(true);
  const [fuelApplied, setFuelApplied] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // Sync external value without cascading render effect
  if (prevValue !== value) {
    setPrevValue(value);
    setInputValue(value);
  }

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search API fetch with debounce
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/geo/search?q=${encodeURIComponent(inputValue.trim())}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.results)) {
            setResults(data.results);
          }
        }
      } catch {
        // Silently handle offline/error
      } finally {
        setIsLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [inputValue, isOpen]);

  // Fetch route distance calculation
  const fetchRouteDistance = async (lat: number, lon: number, destName: string) => {
    setIsCalculatingDistance(true);
    setFuelApplied(false);
    try {
      const res = await fetch(
        `/api/geo/distance?lat=${lat}&lon=${lon}&destName=${encodeURIComponent(destName)}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          const info: RouteDistanceInfo = {
            distanceKm: data.distanceKm,
            roundTripKm: data.roundTripKm,
            durationMinutes: data.durationMinutes,
            durationFormatted: data.durationFormatted,
            estimatedFuelLiters: data.estimatedFuelLiters,
            calculationMethod: data.calculationMethod,
            destinationName: destName,
          };
          setDistanceInfo(info);
          if (onDistanceCalculated) {
            onDistanceCalculated(info);
          }
        }
      }
    } catch {
      // Non-blocking distance calculation
    } finally {
      setIsCalculatingDistance(false);
    }
  };

  const handleSelectLocation = (loc: { name: string; fullAddress?: string; municipality?: string; lat?: number; lon?: number }) => {
    const label =
      loc.municipality && !loc.name.toLowerCase().includes(loc.municipality.toLowerCase())
        ? `${loc.name}, ${loc.municipality}`
        : loc.name;
    const chosenName = label.slice(0, 200);
    setInputValue(chosenName);
    onChange(chosenName);
    setIsOpen(false);

    if (loc.lat && loc.lon) {
      setSelectedCoords({ lat: loc.lat, lon: loc.lon });
      onCoordinatesChange?.(loc.lat, loc.lon);
      fetchRouteDistance(loc.lat, loc.lon, chosenName);
    } else {
      setSelectedCoords(null);
      onCoordinatesChange?.(undefined, undefined);
    }
  };

  const handleClear = () => {
    setInputValue("");
    onChange("");
    setDistanceInfo(null);
    setSelectedCoords(null);
    onCoordinatesChange?.(undefined, undefined);
    setFuelApplied(false);
  };

  const handleApplyFuel = () => {
    if (!distanceInfo || !onApplyFuelEstimate) return;
    const liters = isRoundTrip
      ? distanceInfo.estimatedFuelLiters.roundTrip.toFixed(1)
      : distanceInfo.estimatedFuelLiters.oneWay.toFixed(1);
    onApplyFuelEstimate(liters);
    setFuelApplied(true);
  };

  return (
    <div className="space-y-2.5" ref={containerRef}>
      <div className="relative">
        <div className="relative">
          <Input
            name="destination"
            value={inputValue}
            maxLength={200}
            aria-invalid={error}
            onChange={(e) => {
              const nextVal = e.target.value.slice(0, 200);
              setInputValue(nextVal);
              onChange(nextVal);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder="Search destination (municipality, barangay, city, hospital, or landmark)..."
            className={cn(
              "text-xs h-10 pl-9 pr-9 bg-background",
              error && "border-destructive focus-visible:ring-destructive"
            )}
          />
          <MapPin className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />

          {inputValue ? (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 size-5 flex items-center justify-center rounded-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              aria-label="Clear destination"
            >
              <X className="size-3.5" />
            </button>
          ) : (
            <MagnifyingGlass className="size-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 pointer-events-none" />
          )}
        </div>

        {/* Autocomplete Dropdown */}
        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg overflow-hidden animate-in fade-in-50 zoom-in-95 duration-150">
            <div className="p-2 border-b border-border/60 bg-muted/20 flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1 font-semibold text-foreground">
                <Compass className="size-3.5 text-primary" />
                <span>Geolocated Route Search (OpenStreetMap)</span>
              </span>
              {isLoading ? (
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground animate-pulse">
                  <ArrowsClockwise className="size-3 animate-spin" />
                  Searching...
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground font-mono">
                  <Database className="size-3 text-emerald-500" />
                  <span>DB Preloaded</span>
                </span>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
              {results.length > 0 ? (
                results.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => handleSelectLocation(loc)}
                    className="w-full text-left p-2 rounded-lg hover:bg-accent hover:text-accent-foreground text-xs transition-colors flex items-start gap-2.5 group cursor-pointer"
                  >
                    <span className="p-1 rounded-md bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors mt-0.5 shrink-0">
                      <MapPin className="size-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-foreground truncate flex items-center gap-1.5">
                        <span>{loc.name}</span>
                        {loc.municipality && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] px-1.5 py-0 font-normal shrink-0"
                          >
                            {loc.municipality}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {loc.fullAddress}
                      </p>
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-3 text-center space-y-2">
                  <p className="text-xs text-muted-foreground">
                    {inputValue.trim()
                      ? `No geocoded place found for "${inputValue}". You can still use this as custom destination.`
                      : "Type a place name or choose from standard provincial routes below:"}
                  </p>
                  {inputValue.trim() && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-xs h-7 gap-1"
                      onClick={() => handleSelectLocation({ name: inputValue.trim() })}
                    >
                      <Check className="size-3" />
                      <span>Use &quot;{inputValue.trim()}&quot;</span>
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Quick Municipal Shortcuts */}
            <div className="p-2 border-t border-border/60 bg-muted/10 space-y-1.5">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                Official Camarines Norte Municipalities:
              </span>
              <div className="flex flex-wrap gap-1">
                {POPULAR_DESTINATIONS.map((dest) => (
                  <button
                    key={dest.name}
                    type="button"
                    onClick={() => handleSelectLocation(dest)}
                    className="text-[10px] font-medium px-2 py-0.5 rounded-md border border-border bg-background hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-colors cursor-pointer"
                  >
                    {dest.municipality}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span>Search across all Camarines Norte barangays, Bicol cities, or type a custom multi-stop route.</span>
        <span className="font-mono">{inputValue.length}/200</span>
      </div>

      {/* Interactive Camarines Norte GIS Route Vector Map (always visible in TO Details) */}
      <GisRouteMap
        destinationName={inputValue}
        lat={selectedCoords?.lat}
        lon={selectedCoords?.lon}
        title="Route Distance Matrix (GIS & Road Graph)"
      />

      {/* Live Distance & Route Matrix Calculation Banner */}
      {isCalculatingDistance && (
        <div className="p-3 rounded-xl border border-primary/20 bg-primary/5 flex items-center gap-2.5 text-xs text-primary animate-pulse">
          <ArrowsClockwise className="size-4 animate-spin shrink-0" />
          <span>Calculating accurate driving distance &amp; travel itinerary from Provincial Capitol...</span>
        </div>
      )}

      {distanceInfo && !isCalculatingDistance && (
        <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/5 shadow-2xs space-y-3 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-primary/15 pb-2">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-primary text-primary-foreground shadow-xs shrink-0">
                <Compass className="size-4" />
              </span>
              <div>
                <span className="text-xs font-bold text-foreground block">
                  Route Distance Matrix (from Daet Capitol)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Estimated road distance to {distanceInfo.destinationName}
                </span>
              </div>
            </div>

            {/* One-Way / Round-Trip Mode Toggle */}
            <div className="inline-flex items-center p-0.5 rounded-lg border border-border bg-background text-[11px] font-semibold self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setIsRoundTrip(true)}
                className={cn(
                  "px-2.5 py-1 rounded-md transition-colors cursor-pointer",
                  isRoundTrip
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Round-Trip
              </button>
              <button
                type="button"
                onClick={() => setIsRoundTrip(false)}
                className={cn(
                  "px-2.5 py-1 rounded-md transition-colors cursor-pointer",
                  !isRoundTrip
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                One-Way
              </button>
            </div>
          </div>

          {/* Metric Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {/* 1. Distance */}
            <div className="p-2.5 rounded-lg bg-card border border-border shadow-2xs">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                {isRoundTrip ? "Total Round-Trip" : "One-Way Distance"}
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-base font-bold font-mono text-foreground">
                  {isRoundTrip ? distanceInfo.roundTripKm : distanceInfo.distanceKm}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">km</span>
              </div>
              <span className="text-[10px] text-muted-foreground block mt-0.5">
                {isRoundTrip ? `(${distanceInfo.distanceKm} km each way)` : "Single trip leg"}
              </span>
            </div>

            {/* 2. Duration */}
            <div className="p-2.5 rounded-lg bg-card border border-border shadow-2xs">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                Estimated Driving Time
              </span>
              <div className="flex items-center gap-1 mt-0.5">
                <Clock className="size-3.5 text-primary shrink-0" />
                <span className="text-xs font-bold text-foreground">
                  {isRoundTrip
                    ? `~${Math.round(distanceInfo.durationMinutes * 2 / 60)} hrs (${distanceInfo.durationFormatted} x2)`
                    : distanceInfo.durationFormatted}
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground block mt-0.5">
                Normal traffic conditions
              </span>
            </div>

            {/* 3. Fuel Requirement */}
            <div className="col-span-2 sm:col-span-1 p-2.5 rounded-lg bg-card border border-border shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Est. Fuel Requirement
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <GasPump className="size-3.5 text-primary shrink-0 self-center" />
                  <span className="text-base font-bold font-mono text-foreground">
                    ~{isRoundTrip
                      ? distanceInfo.estimatedFuelLiters.roundTrip
                      : distanceInfo.estimatedFuelLiters.oneWay}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">Liters</span>
                </div>
              </div>

              {onApplyFuelEstimate && (
                <Button
                  type="button"
                  size="sm"
                  variant={fuelApplied ? "outline" : "default"}
                  onClick={handleApplyFuel}
                  className={cn(
                    "text-[10px] h-6 px-2 mt-1 gap-1 font-semibold cursor-pointer transition-colors",
                    fuelApplied
                      ? "border-emerald-500/40 text-emerald-600 bg-emerald-500/10 hover:bg-emerald-500/20"
                      : "bg-primary text-primary-foreground hover:bg-primary/90"
                  )}
                >
                  {fuelApplied ? (
                    <>
                      <Check className="size-3" />
                      <span>Applied to Fuel Slip</span>
                    </>
                  ) : (
                    <>
                      <Sparkle className="size-3" />
                      <span>Apply to Request</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
