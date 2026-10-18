"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  MapPin,
  Plus,
  Trash,
  FloppyDisk,
  PencilSimple,
  ArrowRight,
  Clock,
  Speedometer,
  Path,
  ArrowsClockwise,
  Sparkle,
  FileText,
} from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { GeoLocationInput, type GeoLocationItem } from "@/components/shared/geo-location-input";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { updateTripItineraryAction } from "@/actions/trip-ticket.actions";
import type { ItineraryStopRecord } from "@/types/trip-ticket.types";
import { cn } from "@/lib/utils";

export interface ProgressiveItineraryCardProps {
  tripTicketId?: number;
  tripRequestId?: number;
  identifier?: string;
  tripTicketNumber?: string;
  title?: string;
  description?: string;
  badgeLabel?: string;
  stageTag?: string;
  initialStops?: ItineraryStopRecord[];
  isEditable?: boolean;
  defaultOrigin?: string;
  defaultDestination?: string;
  defaultPurpose?: string;
  onUpdated?: (stops: ItineraryStopRecord[]) => void;
  className?: string;
  showFuelReference?: boolean;
}

export function ProgressiveItineraryCard({
  tripTicketId,
  tripRequestId,
  identifier,
  tripTicketNumber = "",
  title = "Field Itinerary & Mileage Tracking",
  description = "Official Driver's Trip Ticket travel record with destination stops and distance (km) logged en route.",
  badgeLabel,
  stageTag,
  initialStops = [],
  isEditable = true,
  defaultOrigin = "Provincial Capitol Motorpool, Daet",
  defaultDestination = "",
  defaultPurpose = "Official travel",
  onUpdated,
  className,
  showFuelReference = false,
}: ProgressiveItineraryCardProps) {
  const [stops, setStops] = useState<ItineraryStopRecord[]>(initialStops);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editStops, setEditStops] = useState<ItineraryStopRecord[]>(stops);
  const [legCoords, setLegCoords] = useState<
    Record<number, { origin?: { lat: number; lon: number }; dest?: { lat: number; lon: number } }>
  >({});
  const [calculatingLegIndex, setCalculatingLegIndex] = useState<number | null>(null);
  const [legPendingRemoval, setLegPendingRemoval] = useState<{
    index: number;
    stop: ItineraryStopRecord;
  } | null>(null);

  const totalKm = stops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);
  const editTotalKm = editStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);

  const calculateDistanceForLeg = async (
    idx: number,
    fromName: string,
    toName: string,
    originLat?: number,
    originLon?: number,
    destLat?: number,
    destLon?: number
  ) => {
    if (!fromName.trim() || !toName.trim()) return;
    setCalculatingLegIndex(idx);
    try {
      let queryParams = `destName=${encodeURIComponent(toName)}&originName=${encodeURIComponent(fromName)}`;
      if (destLat && destLon) {
        queryParams += `&destLat=${destLat}&destLon=${destLon}`;
      }
      if (originLat && originLon) {
        queryParams += `&originLat=${originLat}&originLon=${originLon}`;
      } else {
        // Fallback default to Daet Capitol Compound
        queryParams += `&originLat=14.1166&originLon=122.9553`;
      }
      const res = await fetch(`/api/geo/distance?${queryParams}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && typeof data.distanceKm === "number") {
          handleUpdateField(idx, "kmsTravelled", data.distanceKm);
          toast.success(
            `Auto-calculated ~${data.distanceKm} km for Leg ${idx + 1} (${data.fromDatabase ? "Local Database" : "OSRM Routing"})`
          );
        }
      }
    } catch {
      // Non-blocking calculation error
    } finally {
      setCalculatingLegIndex(null);
    }
  };

  const handleStartEditing = () => {
    if (stops.length === 0) {
      setEditStops([
        {
          orderIndex: 1,
          fromPlace: defaultOrigin || "Provincial Capitol Motorpool, Daet",
          toPlace: defaultDestination || "",
          departureTime: "08:00 AM",
          arrivalTime: "",
          kmsTravelled: 0,
          purpose: defaultPurpose || "Official government mission",
        },
      ]);
    } else {
      setEditStops(stops.map((s) => ({ ...s })));
    }
    setIsEditing(true);
  };

  const handleCancelEditing = () => {
    setEditStops(stops);
    setIsEditing(false);
  };

  const handleAddLeg = () => {
    const lastStop = editStops[editStops.length - 1];
    const prevTo = lastStop ? lastStop.toPlace : defaultOrigin;
    setEditStops([
      ...editStops,
      {
        orderIndex: editStops.length + 1,
        fromPlace: prevTo,
        toPlace: "",
        departureTime: "",
        arrivalTime: "",
        kmsTravelled: 0,
        purpose: defaultPurpose || "",
      },
    ]);
  };

  const handleAddReturnLeg = () => {
    const lastStop = editStops[editStops.length - 1];
    const prevTo = lastStop ? lastStop.toPlace : defaultDestination;
    setEditStops([
      ...editStops,
      {
        orderIndex: editStops.length + 1,
        fromPlace: prevTo || defaultDestination,
        toPlace: defaultOrigin || "Provincial Capitol Motorpool, Daet",
        departureTime: "",
        arrivalTime: "",
        kmsTravelled: 0,
        purpose: "Return to motorpool depot",
      },
    ]);
  };

  const handleRemoveLeg = (idx: number) => {
    const updated = editStops.filter((_, i) => i !== idx);
    setEditStops(updated.map((s, i) => ({ ...s, orderIndex: i + 1 })));
  };

  const promptRemoveLeg = (idx: number) => {
    const stop = editStops[idx];
    const hasInfo = Boolean(
      stop.fromPlace?.trim() ||
      stop.toPlace?.trim() ||
      (Number(stop.kmsTravelled) > 0) ||
      stop.purpose?.trim() ||
      stop.departureTime?.trim() ||
      stop.arrivalTime?.trim()
    );

    if (hasInfo) {
      setLegPendingRemoval({ index: idx, stop });
    } else {
      handleRemoveLeg(idx);
    }
  };

  const confirmRemoveLeg = () => {
    if (legPendingRemoval !== null) {
      handleRemoveLeg(legPendingRemoval.index);
      setLegPendingRemoval(null);
      toast.success(`Leg ${legPendingRemoval.index + 1} removed`);
    }
  };

  const handleUpdateField = (idx: number, field: keyof ItineraryStopRecord, value: any) => {
    const updated = [...editStops];
    updated[idx] = { ...updated[idx], [field]: value };
    setEditStops(updated);
  };

  const handleSave = async () => {
    // Basic validation
    for (let i = 0; i < editStops.length; i++) {
      const leg = editStops[i];
      if (!leg.fromPlace.trim() || !leg.toPlace.trim()) {
        toast.error(`Leg ${i + 1} requires both origin and destination places.`);
        return;
      }
      if (isNaN(Number(leg.kmsTravelled)) || Number(leg.kmsTravelled) < 0) {
        toast.error(`Leg ${i + 1} requires a valid positive distance in km.`);
        return;
      }
    }

    try {
      setIsSaving(true);
      const res = await updateTripItineraryAction({
        tripTicketId: tripTicketId || undefined,
        tripRequestId: tripRequestId || undefined,
        identifier: identifier || tripTicketNumber,
        stops: editStops.map((s) => ({
          fromPlace: s.fromPlace.trim(),
          toPlace: s.toPlace.trim(),
          departureTime: s.departureTime?.trim() || undefined,
          arrivalTime: s.arrivalTime?.trim() || undefined,
          kmsTravelled: Number(s.kmsTravelled) || 0,
          purpose: s.purpose?.trim() || undefined,
        })),
      });

      if (res.success) {
        toast.success(res.message);
        setStops(editStops);
        setIsEditing(false);
        onUpdated?.(editStops);
      } else {
        toast.error(res.error || "Failed to save itinerary stops.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "An error occurred while saving.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className={cn("border-border bg-card shadow-xs", className)}>
      <CardHeader className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="size-5 text-primary shrink-0" />
          <div>
            <CardTitle className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2 flex-wrap">
              <span>{title}</span>
              <Badge variant="outline" className="text-[10px] font-mono font-bold bg-primary/10 text-primary border-primary/20">
                {badgeLabel || `${isEditing ? editTotalKm : totalKm} km Total`}
              </Badge>
              {stageTag && (
                <Badge variant="outline" className="text-[10px] font-semibold text-muted-foreground border-border bg-muted/30">
                  {stageTag}
                </Badge>
              )}
              {showFuelReference && (isEditing ? editTotalKm : totalKm) > 0 && (
                <Badge variant="outline" className="text-[10px] font-medium text-emerald-600 bg-emerald-500/10 border-emerald-500/30">
                  ~{(((isEditing ? editTotalKm : totalKm) / 7.0)).toFixed(1)} L Est. Fuel
                </Badge>
              )}
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              {description}
            </CardDescription>
          </div>
        </div>

        {isEditable && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {!isEditing ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleStartEditing}
                className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition-colors"
              >
                <PencilSimple className="size-3.5" />
                <span>Update Itinerary &amp; KM</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancelEditing}
                disabled={isSaving}
                className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Cancel
              </Button>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* VIEW MODE: Progressive Stop Cards */}
        {!isEditing ? (
          <div className="space-y-3">
            {stops.length === 0 ? (
              <div className="p-5 rounded-xl border border-dashed border-border bg-muted/10 text-center space-y-2">
                <p className="text-xs font-semibold text-foreground">No itinerary waypoint stops logged yet</p>
                <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
                  No waypoint legs have been recorded for this trip ticket. Log departure and destination milestones with distance traveled.
                </p>
                {isEditable && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleStartEditing}
                    className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs mt-1"
                  >
                    <Plus className="size-3.5" />
                    <span>Log Itinerary Milestones</span>
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2.5">
                  {stops.map((stop, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-border bg-muted/20 hover:bg-muted/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                        <span className="size-6 rounded-md bg-card border border-border flex items-center justify-center font-bold text-[11px] text-foreground shrink-0 shadow-2xs font-mono">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-foreground text-xs">
                              {stop.fromPlace}
                            </span>
                            <ArrowRight className="size-3 text-muted-foreground shrink-0" />
                            <span className="font-bold text-primary text-xs">
                              {stop.toPlace}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-0.5 flex-wrap">
                            {(stop.departureTime || stop.arrivalTime) && (
                              <span className="flex items-center gap-1">
                                <Clock className="size-3 text-muted-foreground" />
                                <span>
                                  {stop.departureTime || "--:--"} → {stop.arrivalTime || "--:--"}
                                </span>
                              </span>
                            )}
                            {stop.purpose && (
                              <span className="truncate max-w-xs">
                                • {stop.purpose}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                        <div className="px-2.5 py-1 rounded-md bg-background border border-border font-mono font-bold text-xs text-foreground flex items-center gap-1">
                          <Speedometer className="size-3.5 text-primary" />
                          <span>{stop.kmsTravelled} km</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Total Cumulative Milestone Footer */}
                <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
                    <Speedometer className="size-4 text-primary" />
                    <span>Verified Itinerary Cumulative Distance:</span>
                  </span>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                    <span className="font-mono text-sm font-bold text-primary">
                      {totalKm.toLocaleString()} Kilometers ({stops.length} Waypoints)
                    </span>
                    {showFuelReference && totalKm > 0 && (
                      <span className="text-[11px] text-muted-foreground font-medium">
                        • approx. <strong className="text-foreground">{(totalKm / 7.0).toFixed(1)} L</strong> fuel demand (at 7 km/L)
                      </span>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          /* EDIT MODE: Progressive Inputs for Each Leg */
          <div className="space-y-4">
            <div className="p-2.5 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary font-medium flex items-center justify-between">
              <span>✏️ Editing field itinerary stops &amp; kilometers for trip ticket {tripTicketNumber}</span>
              <span className="font-mono font-bold">{editTotalKm} km Total</span>
            </div>

            {editStops.length === 0 ? (
              <div className="p-5 rounded-xl border border-dashed border-border bg-muted/10 text-center space-y-2">
                <p className="text-xs font-semibold text-foreground">No itinerary waypoint legs added</p>
                <p className="text-[11px] text-muted-foreground">
                  Click &quot;Add Waypoint Leg&quot; below to record stops and travel distances.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {editStops.map((stop, idx) => {
                  const isFirst = idx === 0;
                  const isReturn =
                    stop.toPlace?.toLowerCase().includes("motorpool") ||
                    stop.purpose?.toLowerCase().includes("return");

                  return (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-3 transition-colors hover:border-primary/30"
                    >
                      {/* Leg Header Strip */}
                      <div className="flex items-center justify-between pb-2.5 border-b border-border/60">
                        <div className="flex items-center gap-2">
                          <span className="size-6 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold font-mono shrink-0 shadow-2xs">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-xs text-foreground flex items-center gap-1.5 flex-wrap">
                            <span>{isReturn ? "Return Leg" : isFirst ? "Departure Leg" : `Waypoint Leg ${idx + 1}`}</span>
                            {(stop.fromPlace || stop.toPlace) && (
                              <span className="text-[11px] font-normal text-muted-foreground truncate max-w-[180px] sm:max-w-xs">
                                • {stop.fromPlace || "Origin"} → {stop.toPlace || "Destination"}
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {/* Distance & Calc Button */}
                          <div className="flex items-center gap-1 bg-muted/40 border border-border px-2 py-0.5 rounded-md">
                            <span className="font-mono font-bold text-xs text-primary">
                              {stop.kmsTravelled || 0} km
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                calculateDistanceForLeg(
                                  idx,
                                  stop.fromPlace,
                                  stop.toPlace,
                                  legCoords[idx]?.origin?.lat,
                                  legCoords[idx]?.origin?.lon,
                                  legCoords[idx]?.dest?.lat,
                                  legCoords[idx]?.dest?.lon
                                )
                              }
                              disabled={!stop.fromPlace || !stop.toPlace || calculatingLegIndex === idx}
                              className="text-[10px] text-primary hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:no-underline font-medium ml-1"
                              title="Auto-calculate distance from database or routing"
                            >
                              {calculatingLegIndex === idx ? (
                                <ArrowsClockwise className="size-3 animate-spin" />
                              ) : (
                                <Sparkle className="size-3" />
                              )}
                              <span>Auto-calc</span>
                            </button>
                          </div>

                          {/* Remove Button with Confirmation */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => promptRemoveLeg(idx)}
                            className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer gap-1"
                            title="Remove this leg"
                          >
                            <Trash className="size-3.5" />
                            <span className="hidden sm:inline">Remove</span>
                          </Button>
                        </div>
                      </div>

                      {/* Tier 1: The Journey Route (Origin -> Destination) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                            <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
                            <span>From (Origin / Waypoint)</span>
                            <span className="text-destructive">*</span>
                          </label>
                          <GeoLocationInput
                            value={stop.fromPlace}
                            size="sm"
                            showPreloadedShortcuts={false}
                            onChange={(val) => handleUpdateField(idx, "fromPlace", val)}
                            onSelectLocation={(loc) => {
                              handleUpdateField(idx, "fromPlace", loc.name);
                              const updated = {
                                ...legCoords,
                                [idx]: {
                                  ...legCoords[idx],
                                  origin: loc.lat && loc.lon ? { lat: loc.lat, lon: loc.lon } : undefined,
                                },
                              };
                              setLegCoords(updated);
                              if (stop.toPlace) {
                                calculateDistanceForLeg(
                                  idx,
                                  loc.name,
                                  stop.toPlace,
                                  loc.lat,
                                  loc.lon,
                                  updated[idx]?.dest?.lat,
                                  updated[idx]?.dest?.lon
                                );
                              }
                            }}
                            placeholder="e.g. PGSO Motorpool, Daet"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                            <span className="size-2 rounded-full bg-primary shrink-0" />
                            <span>To (Destination Site)</span>
                            <span className="text-destructive">*</span>
                          </label>
                          <GeoLocationInput
                            value={stop.toPlace}
                            size="sm"
                            showPreloadedShortcuts={false}
                            onChange={(val) => handleUpdateField(idx, "toPlace", val)}
                            onSelectLocation={(loc) => {
                              handleUpdateField(idx, "toPlace", loc.name);
                              const updated = {
                                ...legCoords,
                                [idx]: {
                                  ...legCoords[idx],
                                  dest: loc.lat && loc.lon ? { lat: loc.lat, lon: loc.lon } : undefined,
                                },
                              };
                              setLegCoords(updated);
                              if (stop.fromPlace) {
                                calculateDistanceForLeg(
                                  idx,
                                  stop.fromPlace,
                                  loc.name,
                                  updated[idx]?.origin?.lat,
                                  updated[idx]?.origin?.lon,
                                  loc.lat,
                                  loc.lon
                                );
                              }
                            }}
                            placeholder="e.g. Paracale Rural Health Unit"
                          />
                        </div>
                      </div>

                      {/* Tier 2: Secondary Schedule & Distance & Purpose Bar */}
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1 text-xs">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                            <Clock className="size-3 text-muted-foreground" />
                            <span>Departure Time</span>
                          </label>
                          <Input
                            value={stop.departureTime || ""}
                            onChange={(e) => handleUpdateField(idx, "departureTime", e.target.value)}
                            placeholder="08:00 AM"
                            className="h-8 text-xs bg-background font-mono"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                            <Clock className="size-3 text-muted-foreground" />
                            <span>Arrival Time</span>
                          </label>
                          <Input
                            value={stop.arrivalTime || ""}
                            onChange={(e) => handleUpdateField(idx, "arrivalTime", e.target.value)}
                            placeholder="09:30 AM"
                            className="h-8 text-xs bg-background font-mono"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                            <Speedometer className="size-3 text-primary" />
                            <span>Distance (km)</span>
                            <span className="text-destructive">*</span>
                          </label>
                          <Input
                            type="number"
                            min="0"
                            step="1"
                            value={stop.kmsTravelled}
                            onChange={(e) =>
                              handleUpdateField(idx, "kmsTravelled", Math.max(0, Number(e.target.value)))
                            }
                            placeholder="35"
                            className="h-8 text-xs bg-background font-mono font-bold"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                            <FileText className="size-3 text-muted-foreground" />
                            <span>Mission Purpose</span>
                          </label>
                          <Input
                            value={stop.purpose || ""}
                            onChange={(e) => handleUpdateField(idx, "purpose", e.target.value)}
                            placeholder="e.g. Deliver medical kits"
                            className="h-8 text-xs bg-background"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddLeg}
                  className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs hover:bg-muted/60"
                >
                  <Plus className="size-3.5" />
                  <span>Add Waypoint Leg</span>
                </Button>
                {editStops.length > 0 &&
                  editStops[editStops.length - 1]?.toPlace?.toLowerCase() !==
                    (defaultOrigin || "Provincial Capitol Motorpool, Daet").toLowerCase() && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddReturnLeg}
                      className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs border-primary/30 text-primary hover:bg-primary/10"
                    >
                      <Path className="size-3.5" />
                      <span>Add Return to Motorpool</span>
                    </Button>
                  )}
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancelEditing}
                  disabled={isSaving}
                  className="h-8 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
                >
                  <FloppyDisk className="size-3.5" />
                  <span>{isSaving ? "Saving..." : "Save Itinerary & KM"}</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>

      {/* Confirmation Modal when removing a leg that has information */}
      <ConfirmationModal
        isOpen={Boolean(legPendingRemoval)}
        onOpenChange={(open) => !open && setLegPendingRemoval(null)}
        title="Remove Itinerary Waypoint Leg?"
        description={
          legPendingRemoval
            ? `Are you sure you want to remove Leg ${legPendingRemoval.index + 1} (${legPendingRemoval.stop.fromPlace || "Origin"} → ${legPendingRemoval.stop.toPlace || "Destination"})? Logged distance (${legPendingRemoval.stop.kmsTravelled || 0} km), times, and purpose notes will be permanently removed.`
            : ""
        }
        confirmText="Remove Leg"
        cancelText="Keep Leg"
        variant="destructive"
        onConfirm={confirmRemoveLeg}
      />
    </Card>
  );
}
