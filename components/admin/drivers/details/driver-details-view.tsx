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
}

export function DriverDetailsView({
  driver,
  schedule,
  timelineItem,
  monthOverview,
}: DriverDetailsViewProps) {
  const router = useRouter();
  const [isDutyModalOpen, setIsDutyModalOpen] = useState(false);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header Bar with breadcrumb, badges, and action buttons */}
      <DriverProfileHeader
        driver={driver}
        onOpenDutyModal={() => setIsDutyModalOpen(true)}
      />

      {/* 2. Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Driver Identity Specs + LTO Professional License */}
        <div className="lg:col-span-4 space-y-6">
          <DriverProfileCard driver={driver} />
          <DriverLicenseCard driver={driver} />
        </div>

        {/* Right Column: Driver Schedule DGV & Event Calendar */}
        <div className="lg:col-span-8">
          <DriverScheduleView
            driver={driver}
            schedule={schedule}
            timelineItem={timelineItem}
            monthOverview={monthOverview}
          />
        </div>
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
