"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { VehicleHeader } from "@/components/vehicles/vehicle-header";
import { VehicleFilters } from "@/components/vehicles/vehicle-filters";
import { VehicleTableSection } from "@/components/vehicles/vehicle-table-section";
import { VehicleProfileModal } from "@/components/vehicles/vehicle-profile-modal";
import { LogRenewalModal } from "@/components/vehicles/log-renewal-modal";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleManagementViewProps {
  initialVehicles: VehicleWithDetails[];
}

export function VehicleManagementView({
  initialVehicles,
}: VehicleManagementViewProps) {
  const router = useRouter();

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  // Modals State
  const [isRenewalModalOpen, setIsRenewalModalOpen] = useState(false);
  const [selectedVehicleForRenewal, setSelectedVehicleForRenewal] =
    useState<VehicleWithDetails | null>(null);
  const [selectedVehicleForProfile, setSelectedVehicleForProfile] =
    useState<VehicleWithDetails | null>(null);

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

  function handleRenewSpecificVehicle(vehicle: VehicleWithDetails) {
    setSelectedVehicleForRenewal(vehicle);
    setIsRenewalModalOpen(true);
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Header */}
      <VehicleHeader />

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
        onViewProfile={(v) => setSelectedVehicleForProfile(v)}
        onRenewVehicle={handleRenewSpecificVehicle}
      />

      {/* Vehicle Profile Details Modal */}
      <VehicleProfileModal
        vehicle={selectedVehicleForProfile}
        open={!!selectedVehicleForProfile}
        onOpenChange={(open) => !open && setSelectedVehicleForProfile(null)}
        onRenew={handleRenewSpecificVehicle}
      />

      {/* Log Renewal Modal */}
      <LogRenewalModal
        open={isRenewalModalOpen}
        onOpenChange={setIsRenewalModalOpen}
        vehicles={initialVehicles}
        preselectedVehicle={selectedVehicleForRenewal}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
