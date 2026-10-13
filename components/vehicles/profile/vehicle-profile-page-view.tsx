"use client";

import { useState } from "react";
import { VehicleProfileHeader } from "./vehicle-profile-header";
import { VehiclePhotographicRecord } from "./vehicle-photographic-record";
import { VehicleSpecsCard } from "./vehicle-specs-card";
import { VehicleLtoRecordCard } from "./vehicle-lto-record-card";
import { VehicleGsisPolicyCard } from "./vehicle-gsis-policy-card";
import {
  VehicleDocumentDialog,
  type DocumentDialogType,
} from "./vehicle-document-dialog";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleProfilePageViewProps {
  vehicle: VehicleWithDetails;
}

export function VehicleProfilePageView({ vehicle }: VehicleProfilePageViewProps) {
  const [activeDocumentDialog, setActiveDocumentDialog] = useState<DocumentDialogType>(null);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header with Back Button, Badges, Title, and Log New Renewal */}
      <VehicleProfileHeader vehicle={vehicle} />

      {/* 2. Vehicle Photographic Record (4 Exterior Angles) */}
      <VehiclePhotographicRecord vehicle={vehicle} />

      {/* 3. Three-Column Specs, LTO Registration, and GSIS Policy Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {/* Card 1: Vehicle Specifications */}
        <VehicleSpecsCard vehicle={vehicle} />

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

      {/* 4. Scanned Document Inspection Dialog */}
      <VehicleDocumentDialog
        vehicle={vehicle}
        dialogType={activeDocumentDialog}
        onClose={() => setActiveDocumentDialog(null)}
      />
    </div>
  );
}
