"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DriverHeader } from "@/components/drivers/driver-header";
import { DriverKpis } from "@/components/drivers/driver-kpis";
import { DriverTable } from "@/components/drivers/driver-table";
import { AddDriverModal } from "@/components/drivers/add-driver-modal";
import type { DriverItem } from "@/types/driver.types";

interface DriverManagementViewProps {
  initialDrivers: DriverItem[];
}

export function DriverManagementView({
  initialDrivers,
}: DriverManagementViewProps) {
  const router = useRouter();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  return (
    <div className="space-y-6">
      <DriverHeader onAddDriver={() => setIsAddModalOpen(true)} />
      <DriverKpis drivers={initialDrivers} />
      <DriverTable
        drivers={initialDrivers}
        onRefresh={() => router.refresh()}
      />
      <AddDriverModal
        open={isAddModalOpen}
        onOpenChange={setIsAddModalOpen}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
