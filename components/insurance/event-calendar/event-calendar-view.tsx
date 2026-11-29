"use client";

import { useState } from "react";
import {
  EventCalendarHeader,
  type EventCalendarPageViewMode,
} from "./event-calendar-header";
import { LtoRenewalCycleMatrixCard } from "./lto-renewal-cycle-matrix-card";
import { GsisPolicyTrackingCard } from "./gsis-policy-tracking-card";
import { BatchTransmittalView } from "./batch-transmittal-view";
import { VehicleCalendarView } from "@/components/insurance/vehicles/calendar/vehicle-calendar-view";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface EventCalendarViewProps {
  vehicles: VehicleWithDetails[];
}

export function EventCalendarView({ vehicles }: EventCalendarViewProps) {
  const [viewMode, setViewMode] = useState<EventCalendarPageViewMode>("calendar");

  const targetVehicle =
    vehicles.find(
      (v) =>
        v.latestRegistration?.status === "expired" ||
        v.latestRegistration?.status === "expiring_soon" ||
        v.latestInsurance?.status === "expired" ||
        v.latestInsurance?.status === "expiring_soon"
    ) || vehicles[0];

  const renewalHref = targetVehicle
    ? `/vehicles/${encodeURIComponent(targetVehicle.chassisNo)}/renewal`
    : "/vehicles";

  return (
    <div className="space-y-6">
      {/* Page Header with Mode Switcher */}
      <EventCalendarHeader
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        renewalHref={renewalHref}
      />

      {viewMode === "calendar" ? (
        <VehicleCalendarView vehicles={vehicles} />
      ) : viewMode === "transmittal" ? (
        <BatchTransmittalView vehicles={vehicles} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
          <LtoRenewalCycleMatrixCard vehicles={vehicles} />
          <GsisPolicyTrackingCard vehicles={vehicles} />
        </div>
      )}
    </div>
  );
}
