"use client";

import { useState } from "react";
import { MapPin, Plus } from "@phosphor-icons/react/dist/ssr";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { DriverStopRecord } from "@/types/driver-portal.types";

const STOP_CATEGORIES = [
  "Departure Origin",
  "Main Destination",
  "Interim / Relay Stop",
  "Fuel Refill Stop",
  "Return Arrival",
] as const;

interface DriverStopModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultFromPlace: string;
  nextOrderIndex: number;
  onAddStop: (stop: DriverStopRecord) => void;
}

/**
 * Mobile-friendly dialog matching Figma Screen 4 for adding a field itinerary stop.
 */
export function DriverStopModal({
  open,
  onOpenChange,
  defaultFromPlace,
  nextOrderIndex,
  onAddStop,
}: DriverStopModalProps) {
  const [stopCategory, setStopCategory] = useState<string>("Main Destination");
  const [fromPlace, setFromPlace] = useState(defaultFromPlace);
  const [toPlace, setToPlace] = useState("");
  const [departureTime, setDepartureTime] = useState("08:00");
  const [arrivalTime, setArrivalTime] = useState("09:30");
  const [kmsTravelled, setKmsTravelled] = useState("0");
  const [purpose, setPurpose] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setFromPlace(defaultFromPlace || "Provincial Capitol Motorpool, Daet");
      setToPlace("");
      setKmsTravelled("0");
      setPurpose("");
      setErrorMsg(null);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fromPlace.trim().length < 2) {
      setErrorMsg("Enter the starting place for this leg.");
      return;
    }
    if (toPlace.trim().length < 2) {
      setErrorMsg("Enter the establishment, municipality, or stop destination.");
      return;
    }
    const kmNum = Math.max(0, parseInt(kmsTravelled || "0", 10) || 0);

    onAddStop({
      orderIndex: nextOrderIndex,
      stopCategory,
      fromPlace: fromPlace.trim(),
      toPlace: toPlace.trim(),
      departureTime: departureTime.trim(),
      arrivalTime: arrivalTime.trim(),
      kmsTravelled: kmNum,
      purpose: purpose.trim() || stopCategory,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <MapPin className="size-5 text-primary shrink-0" />
            <span>Add Field Itinerary Stop</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Record departure/arrival stop times and route segment distance.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {errorMsg && (
            <div className="p-2.5 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive font-medium">
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-foreground">
              Stop Category / Type
            </label>
            <Select value={stopCategory} onValueChange={(v) => v && setStopCategory(v)}>
              <SelectTrigger className="h-10 text-xs">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {STOP_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat} className="text-xs">
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stop-from" className="block text-xs font-bold text-foreground">
              From / Origin <span className="text-destructive">*</span>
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
              Destination / Stop Location <span className="text-destructive">*</span>
            </label>
            <Input
              id="stop-to"
              value={toPlace}
              maxLength={200}
              onChange={(e) => {
                setToPlace(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="e.g., Labo RHU / Shell Station"
              className="h-10 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-2">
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
            <div className="space-y-2">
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
            <div className="space-y-2">
              <label htmlFor="stop-km" className="block text-xs font-bold text-foreground">
                Leg (km)
              </label>
              <Input
                id="stop-km"
                type="number"
                min={0}
                max={10000}
                value={kmsTravelled}
                onChange={(e) => setKmsTravelled(e.target.value)}
                className="h-10 text-xs font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stop-purpose" className="block text-xs font-bold text-foreground">
              Purpose / Remarks
            </label>
            <Textarea
              id="stop-purpose"
              rows={2}
              maxLength={250}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Optional note (e.g., passenger drop-off, fuel refill, shift relay)"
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
              <Plus className="size-4" />
              <span>Confirm &amp; Add Stop</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
