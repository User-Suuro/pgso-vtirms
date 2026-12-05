"use client";

import { useState } from "react";
import { VehicleProfileHeader } from "./vehicle-profile-header";
import { VehiclePhotographicRecord } from "./vehicle-photographic-record";
import { VehicleSpecsCard } from "./vehicle-specs-card";
import { VehicleSpecsDialog } from "./vehicle-specs-dialog";
import { VehicleLtoRecordCard } from "./vehicle-lto-record-card";
import { VehicleGsisPolicyCard } from "./vehicle-gsis-policy-card";
import { VehicleActivityLogCard } from "./vehicle-activity-log-card";
import {
  VehicleTripHistoryCard,
  type VehicleTripHistoryItem,
} from "./vehicle-trip-history-card";
import {
  VehicleDocumentDialog,
  type DocumentDialogType,
} from "./vehicle-document-dialog";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleProfilePageViewProps {
  vehicle: VehicleWithDetails;
  tripHistory?: VehicleTripHistoryItem[];
  isReadOnly?: boolean;
  canEdit?: boolean;
  isIrp?: boolean;
}

export function VehicleProfilePageView({
  vehicle,
  tripHistory = [],
  isReadOnly = false,
  canEdit = false,
  isIrp = false,
}: VehicleProfilePageViewProps) {
  const [activeDocumentDialog, setActiveDocumentDialog] = useState<DocumentDialogType>(null);
  const [isSpecsDialogOpen, setIsSpecsDialogOpen] = useState(false);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header with Back Button, Badges, Title, and Action Buttons */}
      <VehicleProfileHeader
        vehicle={vehicle}
        isReadOnly={isReadOnly}
        canEdit={canEdit}
      />

      {/* 2. Vehicle Photographic Record (4 Exterior Angles) */}
      <VehiclePhotographicRecord vehicle={vehicle} />

      {/* 3. Three-Column Specs, LTO Registration, and GSIS Policy Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {/* Card 1: Vehicle Specifications */}
        <VehicleSpecsCard
          vehicle={vehicle}
          onViewDetails={() => setIsSpecsDialogOpen(true)}
        />

        {/* Card 2: LTO Registration Record */}
        <VehicleLtoRecordCard
          vehicle={vehicle}
          onViewScan={() => setActiveDocumentDialog("lto")}
        />

        {/* Card 3: GSIS Insurance Policy */}
        <VehicleGsisPolicyCard
          vehicle={vehicle}
          onViewCertificate={() => setActiveDocumentDialog("gsis")}
        />
      </div>

      {/* 4. Trip & Fuel History (Past & Upcoming Trips) */}
      <VehicleTripHistoryCard trips={tripHistory} plateNo={vehicle.plateNo} />

      {/* 5. Shared Edit & Compliance History (Admin & IRP) */}
      <VehicleActivityLogCard logs={vehicle.activityLogs ?? []} />

      {/* 5. Vehicle Specifications & Fleet Allocation Modal */}
      <VehicleSpecsDialog
        vehicle={vehicle}
        isOpen={isSpecsDialogOpen}
        onClose={() => setIsSpecsDialogOpen(false)}
      />

      {/* 6. Scanned Document Inspection Dialog */}
      <VehicleDocumentDialog
        vehicle={vehicle}
        dialogType={activeDocumentDialog}
        canEdit={canEdit}
        isIrp={isIrp}
        onClose={() => setActiveDocumentDialog(null)}
      />
    </div>
  );
}
