"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DriverHeader } from "./driver-header";
import { DriverKpis } from "./driver-kpis";
import { DriverTable } from "./driver-table";
import { AddDriverModal } from "./add-driver-modal";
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
