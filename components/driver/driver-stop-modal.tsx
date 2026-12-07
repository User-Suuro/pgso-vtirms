"use client";

import { useEffect, useState } from "react";
import { Check, MapPin, Plus } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DriverStopRecord } from "@/types/driver-portal.types";

function sanitizeKm(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const dotIdx = cleaned.indexOf(".");
  if (dotIdx === -1) return cleaned.replace(/^0+(?=\d)/, "");
  const intPart = cleaned.slice(0, dotIdx).replace(/^0+(?=\d)/, "") || "0";
  const decPart = cleaned.slice(dotIdx + 1).replace(/\./g, "").slice(0, 1);
  return `${intPart}.${decPart}`;
}

interface DriverStopModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultFromPlace: string;
  nextOrderIndex: number;
  editingStop?: DriverStopRecord | null;
  insertBetweenStop?: DriverStopRecord | null;
  onSaveStop: (stop: DriverStopRecord) => void;
}

/**
 * Mobile-friendly dialog for adding, editing, or inserting a field itinerary stop.
 */
export function DriverStopModal({
  open,
  onOpenChange,
  defaultFromPlace,
  nextOrderIndex,
  editingStop = null,
  insertBetweenStop = null,
  onSaveStop,
}: DriverStopModalProps) {
  const [fromPlace, setFromPlace] = useState(defaultFromPlace);
  const [toPlace, setToPlace] = useState("");
  const [departureTime, setDepartureTime] = useState("08:00");
  const [arrivalTime, setArrivalTime] = useState("09:30");
  const [kmsTravelled, setKmsTravelled] = useState("");
  const [purpose, setPurpose] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingStop) {
      setFromPlace(editingStop.fromPlace || "");
      setToPlace(editingStop.toPlace || "");
      setDepartureTime(editingStop.departureTime || "08:00");
      setArrivalTime(editingStop.arrivalTime || "09:30");
      setKmsTravelled(
        editingStop.kmsTravelled && editingStop.kmsTravelled > 0
          ? String(editingStop.kmsTravelled)
          : ""
      );
      setPurpose(editingStop.purpose || "");
    } else if (insertBetweenStop) {
      setFromPlace(insertBetweenStop.fromPlace || defaultFromPlace);
      setToPlace("");
      setDepartureTime(insertBetweenStop.departureTime || "08:00");
      setArrivalTime("08:30");
      setKmsTravelled("");
      setPurpose("");
    } else {
      setFromPlace(defaultFromPlace || "Provincial Capitol Motorpool, Daet");
      setToPlace("");
      setDepartureTime("08:00");
      setArrivalTime("09:30");
      setKmsTravelled("");
      setPurpose("");
    }
    setErrorMsg(null);
  }, [open, editingStop, insertBetweenStop, defaultFromPlace]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fromPlace.trim().length < 2) {
      setErrorMsg("Enter the starting place for this leg.");
      return;
    }
    if (toPlace.trim().length < 2) {
      setErrorMsg("Enter the destination or stop location.");
      return;
    }
    const kmNum = Math.max(0, parseFloat(kmsTravelled || "0") || 0);

    onSaveStop({
      orderIndex: editingStop ? editingStop.orderIndex : nextOrderIndex,
      fromPlace: fromPlace.trim(),
      toPlace: toPlace.trim(),
      departureTime: departureTime.trim(),
      arrivalTime: arrivalTime.trim(),
      kmsTravelled: kmNum,
      purpose: purpose.trim(),
    });
    onOpenChange(false);
  };

  const isEditing = Boolean(editingStop);
  const isInserting = Boolean(insertBetweenStop);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <MapPin className="size-5 text-primary shrink-0" />
            <span>
              {isEditing
                ? "Edit Itinerary Stop"
                : isInserting
                  ? "Insert Stop in Between"
                  : "Add Itinerary Stop"}
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {isInserting && insertBetweenStop
              ? `Splits "${insertBetweenStop.fromPlace} → ${insertBetweenStop.toPlace}" into two connected legs.`
              : "Record departure/arrival times and distance for this leg."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {errorMsg && (
            <div className="p-2.5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive font-medium">
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="stop-from" className="block text-xs font-bold text-foreground">
              From <span className="text-destructive">*</span>
            </label>
            <Input
              id="stop-from"
              value={fromPlace}
              maxLength={200}
              onChange={(e) => {
                setFromPlace(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="e.g., Capitol Motorpool, Daet"
              className="h-10 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stop-to" className="block text-xs font-bold text-foreground">
              {isInserting ? "Stop in Between" : "To"} <span className="text-destructive">*</span>
            </label>
            <Input
              id="stop-to"
              value={toPlace}
              maxLength={200}
              onChange={(e) => {
                setToPlace(e.target.value);
                setErrorMsg(null);
              }}
              placeholder={
                isInserting
                  ? "e.g., Shell Station Daet / Drop-off Point"
                  : "e.g., Labo RHU / Shell Station"
              }
              className="h-10 text-xs"
            />
            {isInserting && insertBetweenStop && (
              <p className="text-[11px] text-muted-foreground">
                Next leg will automatically continue from this stop to{" "}
                <strong className="text-foreground">{insertBetweenStop.toPlace}</strong>.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <label htmlFor="stop-dep" className="block text-xs font-bold text-foreground">
                Departure
              </label>
              <Input
                id="stop-dep"
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="h-10 text-xs font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="stop-arr" className="block text-xs font-bold text-foreground">
                Arrival
              </label>
              <Input
                id="stop-arr"
                type="time"
                value={arrivalTime}
                onChange={(e) => setArrivalTime(e.target.value)}
                className="h-10 text-xs font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="stop-km" className="block text-xs font-bold text-foreground">
                Distance (km)
              </label>
              <Input
                id="stop-km"
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={kmsTravelled}
                onChange={(e) => setKmsTravelled(sanitizeKm(e.target.value))}
                className="h-10 text-xs font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stop-purpose" className="block text-xs font-bold text-foreground">
              Remarks (Optional)
            </label>
            <Textarea
              id="stop-purpose"
              rows={2}
              maxLength={250}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Add optional note..."
              className="text-xs"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-10 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              className="h-10 text-xs font-bold gap-1.5 cursor-pointer"
            >
              {isEditing ? <Check className="size-4" /> : <Plus className="size-4" />}
              <span>
                {isEditing ? "Save Changes" : isInserting ? "Insert Stop" : "Add Stop"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
