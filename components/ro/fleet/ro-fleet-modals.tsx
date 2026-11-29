"use client";

import Link from "next/link";
import { Calendar, Car, Plus, Star } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/shared/user-avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  RoFleetBookingRecord,
  RoFleetDriverRecord,
  RoFleetVehicleRecord,
} from "@/types/ro.types";

interface VehicleModalProps {
  vehicle: RoFleetVehicleRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInspectSchedule: (vehicle: RoFleetVehicleRecord) => void;
}

export function RoVehicleDetailsModal({
  vehicle,
  open,
  onOpenChange,
  onInspectSchedule,
}: VehicleModalProps) {
  if (!vehicle) return null;

  const isUnitBlocked =
    vehicle.operationalStatus === "Compliance Hold" ||
    vehicle.operationalStatus === "Under Repair";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
              <Car className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold font-mono">
                {vehicle.plateNo}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {vehicle.brand} {vehicle.model} &bull; {vehicle.vehicleType}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 text-xs py-1">
          {vehicle.currentMissionLabel && (
            <div className="p-3 rounded-lg border border-primary/25 bg-primary/5 text-foreground">
              <span className="font-bold text-primary block">Active / Scheduled Mission</span>
              <span className="text-xs mt-0.5 block">{vehicle.currentMissionLabel}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Operational Status</span>
              <span className="font-semibold text-foreground">{vehicle.operationalStatus}</span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">LTO Compliance</span>
              <span className="font-semibold text-foreground">{vehicle.ltoStatusLabel}</span>
              <span className="text-[11px] text-muted-foreground block mt-0.5">
                {vehicle.ltoExpiryLabel}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">GSIS Insurance</span>
              <span className="font-semibold text-foreground">{vehicle.gsisStatusLabel}</span>
              <span className="text-[11px] text-muted-foreground block mt-0.5">
                {vehicle.gsisExpiryLabel}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Odometer Reading</span>
              <span className="font-mono font-bold text-foreground">
                {vehicle.odometerKm.toLocaleString()} km
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Tank Balance</span>
              <span className="font-mono font-bold text-emerald-700">
                {vehicle.fuelBalanceLiters} L ({vehicle.fuelType})
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Year Model</span>
              <span className="font-mono font-semibold text-foreground">
                {vehicle.yearModel || "N/A"}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Recorded Office Trips</span>
              <span className="font-mono font-semibold text-foreground">
                {vehicle.totalTripsCount}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Chassis No.</span>
              <span className="font-mono font-semibold text-foreground break-all">
                {vehicle.chassisNo}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Engine No.</span>
              <span className="font-mono font-semibold text-foreground break-all">
                {vehicle.engineNo}
              </span>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-wrap sm:justify-between gap-2">
          {isUnitBlocked ? (
            <Button
              type="button"
              size="sm"
              disabled
              title={`Blocked: ${vehicle.operationalStatus}`}
              className="text-xs font-semibold gap-1.5"
            >
              <Plus className="size-3.5" />
              <span>Blocked ({vehicle.operationalStatus})</span>
            </Button>
          ) : (
            <Link
              href={`/ro/requests/new?vehicleId=${vehicle.id}`}
              onClick={() => onOpenChange(false)}
              className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
            >
              <Plus className="size-3.5" />
              <span>Request Trip</span>
            </Link>
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onInspectSchedule(vehicle);
              }}
              className="text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Calendar className="size-4 text-primary" />
              <span>Inspect Schedule</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs font-semibold cursor-pointer"
            >
              Close
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DriverModalProps {
  driver: RoFleetDriverRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInspectSchedule: (driver: RoFleetDriverRecord) => void;
}

export function RoDriverDetailsModal({
  driver,
  open,
  onOpenChange,
  onInspectSchedule,
}: DriverModalProps) {
  if (!driver) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <UserAvatar
              name={driver.fullName}
              avatarText={driver.fullName.slice(0, 2).toUpperCase()}
              avatarUrl={driver.avatarUrl}
              className="size-10 text-xs border border-border"
              fallbackClassName="bg-muted text-muted-foreground"
            />
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold">
                {driver.fullName}
              </DialogTitle>
              <DialogDescription className="text-xs font-mono">
                {driver.employeeId} &bull; {driver.employmentType}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 text-xs py-1">
          {driver.currentMissionLabel && (
            <div className="p-3 rounded-lg border border-primary/25 bg-primary/5 text-foreground">
              <span className="font-bold text-primary block">Current Dispatch</span>
              <span className="mt-0.5 block">{driver.currentMissionLabel}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Duty Status</span>
              <span className="font-semibold text-foreground">{driver.dutyLabel}</span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">License No.</span>
              <span className="font-mono font-semibold text-foreground">{driver.licenseNo}</span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">License Class</span>
              <span className="font-semibold text-foreground">{driver.licenseType}</span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">License Expiry</span>
              <span className="font-semibold text-foreground">{driver.licenseExpiryLabel}</span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Assigned Unit</span>
              <span className="font-mono font-semibold text-foreground">
                {driver.assignedVehiclePlate || "Floating Office Pool"}
              </span>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20">
              <span className="text-[11px] text-muted-foreground block">Post-Trip Rating</span>
              <span className="font-semibold text-foreground inline-flex items-center gap-1">
                {driver.avgRating ? (
                  <>
                    <Star className="size-3.5 text-amber-500" />
                    <span>
                      {driver.avgRating.toFixed(1)} / 5 ({driver.ratedTripsCount} trips)
                    </span>
                  </>
                ) : (
                  `No ratings yet (${driver.totalTripsCount} trips)`
                )}
              </span>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onOpenChange(false);
              onInspectSchedule(driver);
            }}
            className="text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Calendar className="size-4 text-primary" />
            <span>Inspect Schedule</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs font-semibold cursor-pointer"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface BookingModalProps {
  booking: RoFleetBookingRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RoFleetBookingModal({
  booking,
  open,
  onOpenChange,
}: BookingModalProps) {
  if (!booking) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold font-mono">
            {booking.identifier}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {booking.statusLabel} &bull; {booking.timeRangeLabel}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-lg border border-border bg-muted/20 space-y-2">
            <div>
              <span className="text-[11px] text-muted-foreground block">Destination</span>
              <span className="font-semibold text-foreground">{booking.destination}</span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">Vehicle &amp; Driver</span>
              <span className="font-semibold text-foreground">
                {booking.vehicleLabel} &bull; {booking.driverLabel}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">Date Range</span>
              <span className="font-mono font-semibold text-foreground">
                {booking.startDateIso} to {booking.endDateIso}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">Purpose</span>
              <p className="text-foreground">{booking.purpose}</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs font-semibold cursor-pointer"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
