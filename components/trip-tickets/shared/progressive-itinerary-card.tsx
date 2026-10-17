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
} from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { updateTripItineraryAction } from "@/actions/trip-ticket.actions";
import type { ItineraryStopRecord } from "@/types/trip-ticket.types";
import { cn } from "cn";

interface ProgressiveItineraryCardProps {
  tripTicketId: number;
  tripTicketNumber: string;
  initialStops?: ItineraryStopRecord[];
  isEditable?: boolean;
  defaultOrigin?: string;
  defaultDestination?: string;
  defaultPurpose?: string;
  onUpdated?: (stops: ItineraryStopRecord[]) => void;
  className?: string;
}

export function ProgressiveItineraryCard({
  tripTicketId,
  tripTicketNumber,
  initialStops = [],
  isEditable = true,
  defaultOrigin = "Provincial Capitol Motorpool",
  defaultDestination = "",
  defaultPurpose = "Official travel",
  onUpdated,
  className,
}: ProgressiveItineraryCardProps) {
  const [stops, setStops] = useState<ItineraryStopRecord[]>(initialStops);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editStops, setEditStops] = useState<ItineraryStopRecord[]>(stops);

  const totalKm = stops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);
  const editTotalKm = editStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);

  const handleStartEditing = () => {
    if (stops.length === 0) {
      setEditStops([
        {
          orderIndex: 1,
          fromPlace: defaultOrigin || "Provincial Capitol Motorpool",
          toPlace: defaultDestination || "",
          departureTime: "",
          arrivalTime: "",
          kmsTravelled: 0,
          purpose: defaultPurpose || "",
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

  const handleRemoveLeg = (idx: number) => {
    const updated = editStops.filter((_, i) => i !== idx);
    setEditStops(updated.map((s, i) => ({ ...s, orderIndex: i + 1 })));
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
        tripTicketId,
        stops: editStops.map((s, i) => ({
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
            <CardTitle className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
              <span>Field Itinerary &amp; Mileage Tracking</span>
              <Badge variant="outline" className="text-[10px] font-mono font-bold bg-primary/10 text-primary border-primary/20">
                {isEditing ? editTotalKm : totalKm} km Total
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Official Driver&apos;s Trip Ticket travel record with destination stops and distance (km) logged en route.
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
                  <span className="font-mono text-sm font-bold text-primary">
                    {totalKm.toLocaleString()} Kilometers ({stops.length} Waypoints)
                  </span>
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
              <div className="space-y-3">
                {editStops.map((stop, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-border bg-card shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-border/60">
                      <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                        <span className="size-5 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-mono">
                          {idx + 1}
                        </span>
                        <span>Leg {idx + 1} Waypoint</span>
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveLeg(idx)}
                        className="h-6 px-2 text-xs text-destructive hover:bg-destructive/10 cursor-pointer gap-1"
                      >
                        <Trash className="size-3" />
                        <span>Remove Leg</span>
                      </Button>
                    </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[11px] font-semibold text-foreground">
                        From (Origin / Waypoint) <span className="text-destructive">*</span>
                      </label>
                      <Input
                        value={stop.fromPlace}
                        onChange={(e) => handleUpdateField(idx, "fromPlace", e.target.value)}
                        placeholder="e.g. PGSO Motorpool, Daet"
                        className="h-8 text-xs bg-background"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-[11px] font-semibold text-foreground">
                        To (Destination Site) <span className="text-destructive">*</span>
                      </label>
                      <Input
                        value={stop.toPlace}
                        onChange={(e) => handleUpdateField(idx, "toPlace", e.target.value)}
                        placeholder="e.g. Paracale Rural Health Unit"
                        className="h-8 text-xs bg-background"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-foreground">Departure Time</label>
                      <Input
                        value={stop.departureTime || ""}
                        onChange={(e) => handleUpdateField(idx, "departureTime", e.target.value)}
                        placeholder="08:00 AM"
                        className="h-8 text-xs bg-background font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-foreground">Arrival Time</label>
                      <Input
                        value={stop.arrivalTime || ""}
                        onChange={(e) => handleUpdateField(idx, "arrivalTime", e.target.value)}
                        placeholder="09:30 AM"
                        className="h-8 text-xs bg-background font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-foreground">
                        Distance Traveled (km) <span className="text-destructive">*</span>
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
                      <label className="text-[11px] font-semibold text-foreground">Leg Purpose / Notes</label>
                      <Input
                        value={stop.purpose || ""}
                        onChange={(e) => handleUpdateField(idx, "purpose", e.target.value)}
                        placeholder="e.g. Deliver medical kits"
                        className="h-8 text-xs bg-background"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

            <div className="flex items-center justify-between gap-3 pt-2">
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

              <div className="flex items-center gap-2">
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
    </Card>
  );
}
