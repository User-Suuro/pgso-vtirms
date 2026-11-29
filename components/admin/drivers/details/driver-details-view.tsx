"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DriverProfileHeader } from "./driver-profile-header";
import { DriverProfileCard } from "./driver-profile-card";
import { DriverLicenseCard } from "./driver-license-card";
import { DriverScheduleView } from "./driver-schedule-view";
import { UpdateDutyModal } from "@/components/admin/drivers/update-duty-modal";
import type {
  DriverItem,
  DispatchScheduleItem,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DriverDetailsViewProps {
  driver: DriverItem;
  schedule: DispatchScheduleItem[];
  timelineItem: DriverScheduleTimelineItem;
  monthOverview: MonthOverviewDay[];
  canEdit?: boolean;
}

export function DriverDetailsView({
  driver,
  schedule,
  timelineItem,
  monthOverview,
  canEdit = false,
}: DriverDetailsViewProps) {
  const router = useRouter();
  const [isDutyModalOpen, setIsDutyModalOpen] = useState(false);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header Bar with breadcrumb, badges, and action buttons */}
      <DriverProfileHeader
        driver={driver}
        canEdit={canEdit}
        onOpenDutyModal={() => setIsDutyModalOpen(true)}
      />

      {/* 2. Top Overview: Driver Dossier & License Credentials (Side-by-Side) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <DriverProfileCard driver={driver} />
        <DriverLicenseCard driver={driver} />
      </div>

      {/* 3. Full-Width Driver Dispatch Schedule & Event Calendar */}
      <div className="w-full">
        <DriverScheduleView
          driver={driver}
          schedule={schedule}
          timelineItem={timelineItem}
          monthOverview={monthOverview}
        />
      </div>

      {/* Quick Duty & Leave Status Update Modal */}
      <UpdateDutyModal
        driver={driver}
        open={isDutyModalOpen}
        onOpenChange={setIsDutyModalOpen}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
