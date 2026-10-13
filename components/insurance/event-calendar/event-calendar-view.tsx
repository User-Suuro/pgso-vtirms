"use client";

import { useState } from "react";
import {
  EventCalendarHeader,
  type EventCalendarPageViewMode,
} from "./event-calendar-header";
import { LtoRenewalCycleMatrixCard } from "./lto-renewal-cycle-matrix-card";
import { GsisPolicyTrackingCard } from "./gsis-policy-tracking-card";
import { VehicleCalendarView } from "@/components/insurance/vehicles/calendar/vehicle-calendar-view";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface EventCalendarViewProps {
  vehicles: VehicleWithDetails[];
}

export function EventCalendarView({ vehicles }: EventCalendarViewProps) {
  // Default to matrix view matching the screenshot concept
  const [viewMode, setViewMode] = useState<EventCalendarPageViewMode>("matrix");

  return (
    <div className="space-y-6">
      {/* Page Header with Mode Switcher */}
      <EventCalendarHeader
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {/* Validity Schedules & Policy Tracking Cards (Screenshot concept) */}
      {viewMode === "matrix" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
          <LtoRenewalCycleMatrixCard vehicles={vehicles} />
          <GsisPolicyTrackingCard vehicles={vehicles} />
        </div>
      ) : (
        /* Interactive Expiration Event Calendar */
        <VehicleCalendarView vehicles={vehicles} />
      )}
    </div>
  );
}
