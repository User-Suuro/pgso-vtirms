"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { VehicleHeader } from "./vehicle-header";
import { VehicleFilters } from "./vehicle-filters";
import { VehicleTableSection } from "./vehicle-table-section";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleManagementViewProps {
  initialVehicles: VehicleWithDetails[];
  isLoading?: boolean;
  isReadOnly?: boolean;
}

export function VehicleManagementView({
  initialVehicles,
  isLoading = false,
  isReadOnly = false,
}: VehicleManagementViewProps) {
  const router = useRouter();

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  // Filtered Vehicles
  const filteredVehicles = useMemo(() => {
    return initialVehicles.filter((v) => {
      // Search filter
      if (searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase();
        const matchesPlate = v.plateNo.toLowerCase().includes(query);
        const matchesModel = v.model.toLowerCase().includes(query);
        const matchesEngine = v.engineNo.toLowerCase().includes(query);
        const matchesOffice = v.assignedOffice.toLowerCase().includes(query);
        const matchesBrand = v.brand.toLowerCase().includes(query);

        if (
          !matchesPlate &&
          !matchesModel &&
          !matchesEngine &&
          !matchesOffice &&
          !matchesBrand
        ) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory !== "all" && v.ownershipType !== selectedCategory) {
        return false;
      }

      // Status filter
      if (selectedStatus !== "all" && v.status !== selectedStatus) {
        return false;
      }

      return true;
    });
  }, [initialVehicles, searchQuery, selectedCategory, selectedStatus]);

  function handleResetFilters() {
    setSearchQuery("");
    setSelectedCategory("all");
    setSelectedStatus("all");
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Header */}
      <VehicleHeader isReadOnly={isReadOnly} />

      {/* Filter and Search Bar */}
      <VehicleFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        onResetFilters={handleResetFilters}
      />

      {/* Vehicle Inventory Table */}
      <VehicleTableSection
        vehicles={filteredVehicles}
        isLoading={isLoading}
        isReadOnly={isReadOnly}
        onViewProfile={(v) => {
          startRouteProgress();
          router.push(`/vehicles/${encodeURIComponent(v.chassisNo)}`);
        }}
        onRenewVehicle={(v) => {
          startRouteProgress();
          router.push(`/vehicles/${encodeURIComponent(v.chassisNo)}/renewal`);
        }}
      />
    </div>
  );
}

