"use client";

import { useRouter } from "next/navigation";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { ScheduleHeader } from "./schedule-header";
import { LtoCycleMatrix } from "./lto-cycle-matrix";
import { GsisPolicyTable } from "./gsis-policy-table";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface RegistrationScheduleViewProps {
  vehicles: VehicleWithDetails[];
  isLoading?: boolean;
}

export function RegistrationScheduleView({
  vehicles,
  isLoading = false,
}: RegistrationScheduleViewProps) {
  const router = useRouter();

  function handleRenew(vehicle: VehicleWithDetails) {
    startRouteProgress();
    router.push(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/renewal`);
  }

  function handleViewProfile(vehicle: VehicleWithDetails) {
    startRouteProgress();
    router.push(`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`);
  }

  function handleOpenRenewal() {
    startRouteProgress();
    if (vehicles[0]) {
      router.push(`/vehicles/${encodeURIComponent(vehicles[0].chassisNo)}/renewal`);
    } else {
      router.push("/vehicles");
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Title & Action Bar */}
      <ScheduleHeader onLogRenewal={handleOpenRenewal} />

      {/* Main Two-Column Validity Schedules Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column: LTO Annual Renewal Cycle Matrix */}
        <LtoCycleMatrix
          vehicles={vehicles}
          isLoading={isLoading}
          onRenewVehicle={handleRenew}
          onViewProfile={handleViewProfile}
        />

        {/* Right Column: GSIS Vehicle Policy Tracking */}
        <GsisPolicyTable
          vehicles={vehicles}
          isLoading={isLoading}
          onViewProfile={handleViewProfile}
          onRenewVehicle={handleRenew}
        />
      </div>
    </div>
  );
}
