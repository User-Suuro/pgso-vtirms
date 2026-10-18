"use client";

import { useState, useMemo, useEffect } from "react";
import { toast } from "@/lib/toast";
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
import { TimePicker } from "@/components/ui/time-picker";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { DataGrid, type DataGridColumn, type DataGridRowAction } from "@/components/shared/data-grid";
import { GeoLocationInput } from "@/components/shared/geo-location-input";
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

const EMPTY_STOPS: ItineraryStopRecord[] = [];

export function ProgressiveItineraryCard({
  tripTicketId,
  tripRequestId,
  identifier,
  tripTicketNumber = "",
  title = "Field Itinerary & Mileage Tracking",
  description = "Official Driver's Trip Ticket travel record with destination stops and distance (km) logged en route.",
  badgeLabel,
  stageTag,
  initialStops = EMPTY_STOPS,
  isEditable = true,
  defaultOrigin = "Provincial Capitol Motorpool, Daet",
  defaultDestination = "",
  defaultPurpose = "Official travel",
  onUpdated,
  className,
  showFuelReference = false,
}: ProgressiveItineraryCardProps) {
  const [stops, setStops] = useState<ItineraryStopRecord[]>(initialStops);

  // Synchronize state when initialStops updates from parent/server without infinite loops
  useEffect(() => {
    if (!initialStops || initialStops.length === 0) {
      setStops((prev) => (prev.length === 0 ? prev : EMPTY_STOPS));
      return;
    }

    setStops((prev) => {
      if (prev === initialStops) return prev;
      if (prev.length !== initialStops.length) return initialStops;
      const isIdentical = prev.every(
        (p, i) =>
          p.id === initialStops[i].id &&
          p.orderIndex === initialStops[i].orderIndex &&
          p.fromPlace === initialStops[i].fromPlace &&
          p.toPlace === initialStops[i].toPlace &&
          p.kmsTravelled === initialStops[i].kmsTravelled &&
          p.departureTime === initialStops[i].departureTime &&
          p.arrivalTime === initialStops[i].arrivalTime &&
          p.purpose === initialStops[i].purpose
      );
      return isIdentical ? prev : initialStops;
    });
  }, [initialStops]);

  // Modal State for Adding or Editing Waypoint Legs
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [modalIndex, setModalIndex] = useState<number | null>(null);

  // Form fields inside modal
  const [modalFromPlace, setModalFromPlace] = useState("");
  const [modalToPlace, setModalToPlace] = useState("");
  const [modalDepartureTime, setModalDepartureTime] = useState("");
  const [modalArrivalTime, setModalArrivalTime] = useState("");
  const [modalKms, setModalKms] = useState<number | "">("");
  const [modalPurpose, setModalPurpose] = useState("");
  const [modalCoords, setModalCoords] = useState<{
    origin?: { lat: number; lon: number };
    dest?: { lat: number; lon: number };
  }>({});

  const [isCalculatingDistance, setIsCalculatingDistance] = useState(false);
  const [isSavingModal, setIsSavingModal] = useState(false);

  // Removal confirmation state
  const [legPendingRemoval, setLegPendingRemoval] = useState<{
    index: number;
    stop: ItineraryStopRecord;
  } | null>(null);

  const totalKm = useMemo(() => {
    return stops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);
  }, [stops]);

  // Open modal in "Add" mode
  const handleOpenAddModal = () => {
    const lastStop = stops[stops.length - 1];
    const prevTo = lastStop ? lastStop.toPlace : defaultOrigin;
    setModalMode("add");
    setModalIndex(null);
    setModalFromPlace(prevTo || defaultOrigin || "Provincial Capitol Motorpool, Daet");
    setModalToPlace(stops.length === 0 ? defaultDestination || "" : "");
    setModalDepartureTime(stops.length === 0 ? "08:00 AM" : "");
    setModalArrivalTime("");
    setModalKms("");
    setModalPurpose(defaultPurpose || "Official government mission");
    setModalCoords({});
    setIsModalOpen(true);
  };

  // Open modal in "Add Return" mode
  const handleOpenAddReturnModal = () => {
    const lastStop = stops[stops.length - 1];
    const prevTo = lastStop ? lastStop.toPlace : defaultDestination;
    setModalMode("add");
    setModalIndex(null);
    setModalFromPlace(prevTo || defaultDestination || "Provincial Capitol Motorpool, Daet");
    setModalToPlace(defaultOrigin || "Provincial Capitol Motorpool, Daet");
    setModalDepartureTime("");
    setModalArrivalTime("");
    setModalKms("");
    setModalPurpose("Return to motorpool depot");
    setModalCoords({});
    setIsModalOpen(true);
  };

  // Open modal in "Edit" mode
  const handleOpenEditModal = (stop: ItineraryStopRecord, idx: number) => {
    setModalMode("edit");
    setModalIndex(idx);
    setModalFromPlace(stop.fromPlace);
    setModalToPlace(stop.toPlace);
    setModalDepartureTime(stop.departureTime || "");
    setModalArrivalTime(stop.arrivalTime || "");
    setModalKms(stop.kmsTravelled);
    setModalPurpose(stop.purpose || "");
    setModalCoords({});
    setIsModalOpen(true);
  };

  // Auto-calculate distance within the modal
  const handleAutoCalcInModal = async () => {
    if (!modalFromPlace.trim() || !modalToPlace.trim()) {
      toast.warning("Incomplete Route", {
        description: "Enter both origin and destination before calculating distance.",
      });
      return;
    }

    setIsCalculatingDistance(true);
    try {
      let queryParams = `destName=${encodeURIComponent(modalToPlace)}&originName=${encodeURIComponent(modalFromPlace)}`;
      if (modalCoords.dest?.lat && modalCoords.dest?.lon) {
        queryParams += `&destLat=${modalCoords.dest.lat}&destLon=${modalCoords.dest.lon}`;
      }
      if (modalCoords.origin?.lat && modalCoords.origin?.lon) {
        queryParams += `&originLat=${modalCoords.origin.lat}&originLon=${modalCoords.origin.lon}`;
      } else {
        queryParams += `&originLat=14.1166&originLon=122.9553`;
      }
      const res = await fetch(`/api/geo/distance?${queryParams}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && typeof data.distanceKm === "number") {
          setModalKms(data.distanceKm);
          toast.info("Distance Calculated", {
            description: `Auto-calculated ~${data.distanceKm} km (${data.fromDatabase ? "Local Database Cache" : "OSRM Routing"})`,
          });
        } else {
          toast.warning("Route Undetermined", {
            description: "Could not determine route distance. Please input kilometers manually.",
          });
        }
      } else {
        toast.error("Service Unreachable", {
          description: "Distance service unreachable. Please input kilometers manually.",
        });
      }
    } catch {
      toast.error("Calculation Error", {
        description: "Could not calculate distance. Please input kilometers manually.",
      });
    } finally {
      setIsCalculatingDistance(false);
    }
  };

  // Save changes from the Add/Edit modal
  const handleSaveModal = async () => {
    if (!modalFromPlace.trim() || !modalToPlace.trim()) {
      toast.warning("Missing Route Details", {
        description: "Origin and destination places are required.",
      });
      return;
    }
    const numKm = Number(modalKms) || 0;
    if (numKm < 0) {
      toast.warning("Invalid Distance", {
        description: "Distance must be a valid positive number.",
      });
      return;
    }

    const newLeg: ItineraryStopRecord = {
      orderIndex: modalMode === "edit" && modalIndex !== null ? modalIndex + 1 : stops.length + 1,
      fromPlace: modalFromPlace.trim(),
      toPlace: modalToPlace.trim(),
      departureTime: modalDepartureTime.trim() || undefined,
      arrivalTime: modalArrivalTime.trim() || undefined,
      kmsTravelled: numKm,
      purpose: modalPurpose.trim() || undefined,
    };

    let updatedStops: ItineraryStopRecord[];
    if (modalMode === "edit" && modalIndex !== null) {
      updatedStops = stops.map((s, i) => (i === modalIndex ? { ...s, ...newLeg } : s));
    } else {
      updatedStops = [...stops, newLeg];
    }
    updatedStops = updatedStops.map((s, i) => ({ ...s, orderIndex: i + 1 }));

    setIsSavingModal(true);
    try {
      const res = await updateTripItineraryAction({
        tripTicketId: tripTicketId || undefined,
        tripRequestId: tripRequestId || undefined,
        identifier: identifier || tripTicketNumber,
        stops: updatedStops.map((s) => ({
          fromPlace: s.fromPlace.trim(),
          toPlace: s.toPlace.trim(),
          departureTime: s.departureTime?.trim() || undefined,
          arrivalTime: s.arrivalTime?.trim() || undefined,
          kmsTravelled: Number(s.kmsTravelled) || 0,
          purpose: s.purpose?.trim() || undefined,
        })),
      });

      if (res.success) {
        setStops(updatedStops);
        onUpdated?.(updatedStops);
        toast.success(
          modalMode === "edit" ? "Waypoint Updated" : "Waypoint Added",
          {
            description:
              modalMode === "edit"
                ? `Leg ${modalIndex! + 1} updated successfully.`
                : "New waypoint leg added.",
          }
        );
        setIsModalOpen(false);
      } else {
        toast.error("Save Failed", {
          description: res.error || "Failed to save itinerary.",
        });
      }
    } catch (err: unknown) {
      toast.error("Save Error", {
        description: err instanceof Error ? err.message : "Error saving itinerary.",
      });
    } finally {
      setIsSavingModal(false);
    }
  };

  // Prompt leg removal
  const promptRemoveLeg = (stop: ItineraryStopRecord, idx: number) => {
    setLegPendingRemoval({ index: idx, stop });
  };

  // Confirm removal and persist
  const confirmRemoveLeg = async () => {
    if (!legPendingRemoval) return;

    const updated = stops.filter((_, i) => i !== legPendingRemoval.index);
    const reindexed = updated.map((s, i) => ({ ...s, orderIndex: i + 1 }));

    try {
      const res = await updateTripItineraryAction({
        tripTicketId: tripTicketId || undefined,
        tripRequestId: tripRequestId || undefined,
        identifier: identifier || tripTicketNumber,
        stops: reindexed.map((s) => ({
          fromPlace: s.fromPlace.trim(),
          toPlace: s.toPlace.trim(),
          departureTime: s.departureTime?.trim() || undefined,
          arrivalTime: s.arrivalTime?.trim() || undefined,
          kmsTravelled: Number(s.kmsTravelled) || 0,
          purpose: s.purpose?.trim() || undefined,
        })),
      });

      if (res.success) {
        setStops(reindexed);
        onUpdated?.(reindexed);
        toast.success("Waypoint Removed", {
          description: `Leg ${legPendingRemoval.index + 1} removed.`,
        });
      } else {
        toast.error("Removal Failed", {
          description: res.error || "Failed to remove waypoint leg.",
        });
      }
    } catch (err: unknown) {
      toast.error("Delete Error", {
        description: err instanceof Error ? err.message : "Error deleting leg.",
      });
    } finally {
      setLegPendingRemoval(null);
    }
  };

  // DataGrid Columns Definition
  const columns: DataGridColumn<ItineraryStopRecord>[] = [
    {
      id: "orderIndex",
      header: "Leg",
      className: "w-20 sm:w-28",
      cell: (item, idx) => {
        const isFirst = idx === 0;
        const isReturn =
          item.toPlace?.toLowerCase().includes("motorpool") ||
          item.purpose?.toLowerCase().includes("return");

        return (
          <div className="flex items-center gap-2">
            <span className="size-6 rounded-md bg-card border border-border flex items-center justify-center font-bold text-xs text-foreground font-mono shadow-2xs">
              {item.orderIndex || idx + 1}
            </span>
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] font-semibold hidden sm:inline-flex",
                isReturn
                  ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                  : isFirst
                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                  : "bg-muted/40 text-muted-foreground"
              )}
            >
              {isReturn ? "Return" : isFirst ? "Departure" : `Leg ${item.orderIndex || idx + 1}`}
            </Badge>
          </div>
        );
      },
    },
    {
      id: "route",
      header: "Route & Schedule",
      cell: (item) => (
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-foreground text-xs">{item.fromPlace}</span>
            <ArrowRight className="size-3 text-muted-foreground shrink-0" />
            <span className="font-bold text-primary text-xs">{item.toPlace}</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground flex-wrap">
            {(item.departureTime || item.arrivalTime) && (
              <span className="inline-flex items-center gap-1 font-mono text-foreground/80">
                <Clock className="size-3 text-muted-foreground" />
                <span>
                  {item.departureTime || "--:--"} → {item.arrivalTime || "--:--"}
                </span>
              </span>
            )}
            {item.purpose && (
              <span className="truncate max-w-sm sm:max-w-md">
                {(item.departureTime || item.arrivalTime) ? "• " : ""}{item.purpose}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      id: "kmsTravelled",
      header: "Distance",
      align: "right",
      className: "w-28 text-right",
      cell: (item) => (
        <Badge
          variant="outline"
          className="font-mono font-bold text-xs text-foreground bg-muted/20 border-border inline-flex items-center gap-1"
        >
          <Speedometer className="size-3 text-primary shrink-0" />
          <span>{item.kmsTravelled} km</span>
        </Badge>
      ),
    },
    ...(isEditable
      ? [
          {
            id: "actions",
            header: "",
            align: "right" as const,
            className: "w-20 text-right",
            cell: (item: ItineraryStopRecord, index: number) => (
              <div className="flex items-center justify-end gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenEditModal(item, index);
                  }}
                  className="size-7 text-muted-foreground hover:text-primary hover:bg-primary/10 cursor-pointer"
                  title="Edit Waypoint Leg"
                >
                  <PencilSimple className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    promptRemoveLeg(item, index);
                  }}
                  className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                  title="Remove Waypoint Leg"
                >
                  <Trash className="size-3.5" />
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  // DataGrid Row Actions (on item click)
  const rowActions: DataGridRowAction<ItineraryStopRecord>[] = [
    ...(isEditable
      ? [
          {
            id: "edit",
            label: "Edit Waypoint Leg",
            description: "Update origin, destination, scheduled times, or distance for this leg.",
            icon: PencilSimple,
            onClick: (stop: ItineraryStopRecord) => {
              const idx = stops.findIndex(
                (s, i) =>
                  (s.id && s.id === stop.id) ||
                  (s.orderIndex === stop.orderIndex && s.fromPlace === stop.fromPlace) ||
                  i === (stop.orderIndex ? stop.orderIndex - 1 : 0)
              );
              handleOpenEditModal(stop, idx >= 0 ? idx : 0);
            },
          },
          {
            id: "delete",
            label: "Remove Waypoint Leg",
            description: "Delete this leg from the itinerary and recalculate total distance.",
            icon: Trash,
            variant: "destructive" as const,
            onClick: (stop: ItineraryStopRecord) => {
              const idx = stops.findIndex(
                (s, i) =>
                  (s.id && s.id === stop.id) ||
                  (s.orderIndex === stop.orderIndex && s.fromPlace === stop.fromPlace) ||
                  i === (stop.orderIndex ? stop.orderIndex - 1 : 0)
              );
              promptRemoveLeg(stop, idx >= 0 ? idx : 0);
            },
          },
        ]
      : []),
  ];

  // DataGrid Toolbar Action Buttons
  const toolbarActions = isEditable ? (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        size="sm"
        onClick={handleOpenAddModal}
        className="h-8 text-xs font-semibold gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-2xs"
      >
        <Plus className="size-3.5" />
        <span>Add Waypoint Leg</span>
      </Button>
      {stops.length > 0 &&
        stops[stops.length - 1]?.toPlace?.toLowerCase() !==
          (defaultOrigin || "Provincial Capitol Motorpool, Daet").toLowerCase() && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenAddReturnModal}
            className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs border-primary/30 text-primary hover:bg-primary/10 hidden sm:inline-flex"
          >
            <Path className="size-3.5" />
            <span>Add Return to Motorpool</span>
          </Button>
        )}
    </div>
  ) : null;

  return (
    <Card className={cn("border-border bg-card shadow-xs", className)}>
      <CardHeader className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="size-5 text-primary shrink-0" />
          <div>
            <CardTitle className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2 flex-wrap">
              <span>{title}</span>
              <Badge
                variant="outline"
                className="text-[10px] font-mono font-bold bg-primary/10 text-primary border-primary/20"
              >
                {badgeLabel || `${totalKm} km Total`}
              </Badge>
              {stageTag && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold text-muted-foreground border-border bg-muted/30"
                >
                  {stageTag}
                </Badge>
              )}
              {showFuelReference && totalKm > 0 && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-medium text-emerald-600 bg-emerald-500/10 border-emerald-500/30"
                >
                  ~{(totalKm / 7.0).toFixed(1)} L Est. Fuel
                </Badge>
              )}
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              {description}
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* DataGrid with Pagination and Row Actions */}
        <DataGrid<ItineraryStopRecord>
          data={stops}
          columns={columns}
          getRowKey={(item, index) => item.id || `stop-${item.orderIndex || index}-${index}`}
          searchKey={(s) => `${s.fromPlace} ${s.toPlace} ${s.purpose || ""}`}
          searchPlaceholder="Search waypoint places or mission purpose..."
          pageSize={5}
          pageSizeOptions={[5, 10, 20]}
          emptyMessage="No itinerary waypoint legs recorded."
          emptySubMessage={
            isEditable
              ? "Click 'Add Waypoint Leg' to log route milestones and distance."
              : "No waypoint logs recorded for this mission."
          }
          toolbarActions={toolbarActions}
          rowActions={rowActions}
          rowActionTitle={(stop) =>
            `Leg ${stop.orderIndex}: ${stop.fromPlace} → ${stop.toPlace}`
          }
          rowActionSubtitle="Choose an action to update or remove this waypoint leg"
        />

        {/* Verified Itinerary Total Distance Footer Banner */}
        <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
            <Speedometer className="size-4 text-primary" />
            <span>Verified Cumulative Route Distance:</span>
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
      </CardContent>

      {/* Add / Edit Waypoint Leg Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-lg sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="p-1 rounded-md bg-primary/10 text-primary">
                {modalMode === "edit" ? <PencilSimple className="size-4" /> : <Plus className="size-4" />}
              </span>
              <span>
                {modalMode === "edit"
                  ? `Edit Itinerary Waypoint Leg #${modalIndex !== null ? modalIndex + 1 : ""}`
                  : "Add Itinerary Waypoint Leg"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Define the origin, destination site, travel times, and distance justifying the official travel route.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Journey Origin & Destination */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>From (Origin / Waypoint)</span>
                  <span className="text-destructive">*</span>
                </label>
                <GeoLocationInput
                  value={modalFromPlace}
                  size="sm"
                  showPreloadedShortcuts={true}
                  onChange={(val) => setModalFromPlace(val)}
                  onSelectLocation={(loc) => {
                    setModalFromPlace(loc.name);
                    const updatedCoords = {
                      ...modalCoords,
                      origin: loc.lat && loc.lon ? { lat: loc.lat, lon: loc.lon } : undefined,
                    };
                    setModalCoords(updatedCoords);
                  }}
                  placeholder="e.g. Provincial Capitol Motorpool, Daet"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-primary shrink-0" />
                  <span>To (Destination Site)</span>
                  <span className="text-destructive">*</span>
                </label>
                <GeoLocationInput
                  value={modalToPlace}
                  size="sm"
                  showPreloadedShortcuts={true}
                  onChange={(val) => setModalToPlace(val)}
                  onSelectLocation={(loc) => {
                    setModalToPlace(loc.name);
                    const updatedCoords = {
                      ...modalCoords,
                      dest: loc.lat && loc.lon ? { lat: loc.lat, lon: loc.lon } : undefined,
                    };
                    setModalCoords(updatedCoords);
                  }}
                  placeholder="e.g. Paracale Rural Health Unit"
                />
              </div>
            </div>

            {/* Distance & Auto-Calculate Button */}
            <div className="space-y-1.5 p-3 rounded-xl bg-muted/20 border border-border">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  <Speedometer className="size-3.5 text-primary" />
                  <span>Leg Distance (km)</span>
                  <span className="text-destructive">*</span>
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAutoCalcInModal}
                  disabled={!modalFromPlace || !modalToPlace || isCalculatingDistance}
                  className="h-7 px-2.5 text-xs text-primary border-primary/30 hover:bg-primary/10 gap-1.5 cursor-pointer font-semibold shadow-2xs"
                  title="Auto-calculate distance from local database or routing API"
                >
                  {isCalculatingDistance ? (
                    <ArrowsClockwise className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkle className="size-3.5" />
                  )}
                  <span>{isCalculatingDistance ? "Calculating..." : "Auto-Calculate KM"}</span>
                </Button>
              </div>

              <Input
                type="number"
                min="0"
                step="1"
                value={modalKms}
                onChange={(e) =>
                  setModalKms(e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))
                }
                placeholder="e.g. 28"
                className="h-9 font-mono font-bold text-sm bg-background"
              />
              <p className="text-[11px] text-muted-foreground">
                Enter traveled distance in kilometers or use Auto-Calculate based on geological waypoints.
              </p>
            </div>

            {/* Time Window (Departure / Arrival) */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                  <Clock className="size-3 text-muted-foreground" />
                  <span>Departure Time</span>
                </label>
                <TimePicker
                  value={modalDepartureTime}
                  onChange={setModalDepartureTime}
                  placeholder="Select departure"
                  className="h-8 text-xs bg-background"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                  <Clock className="size-3 text-muted-foreground" />
                  <span>Arrival Time</span>
                </label>
                <TimePicker
                  value={modalArrivalTime}
                  onChange={setModalArrivalTime}
                  placeholder="Select arrival"
                  className="h-8 text-xs bg-background"
                />
              </div>
            </div>

            {/* Mission Purpose / Notes */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                <FileText className="size-3 text-muted-foreground" />
                <span>Leg Mission Purpose / Remarks</span>
              </label>
              <Input
                value={modalPurpose}
                onChange={(e) => setModalPurpose(e.target.value)}
                placeholder="e.g. Cold-chain vaccine turnover and inventory check"
                className="h-8 text-xs bg-background"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              disabled={isSavingModal}
              className="text-xs h-8 cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSaveModal}
              disabled={isSavingModal}
              className="text-xs h-8 bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
            >
              <FloppyDisk className="size-3.5" />
              <span>{isSavingModal ? "Saving Leg..." : modalMode === "edit" ? "Update Leg" : "Add Leg"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Modal for Removing Leg */}
      <ConfirmationModal
        isOpen={Boolean(legPendingRemoval)}
        onOpenChange={(open) => !open && setLegPendingRemoval(null)}
        title="Remove Itinerary Waypoint Leg?"
        description={
          legPendingRemoval
            ? `Are you sure you want to remove Leg ${legPendingRemoval.index + 1} (${legPendingRemoval.stop.fromPlace || "Origin"} → ${legPendingRemoval.stop.toPlace || "Destination"})? Logged distance (${legPendingRemoval.stop.kmsTravelled || 0} km) and scheduled times will be removed.`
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
