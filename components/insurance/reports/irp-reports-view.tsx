"use client";

import { useState } from "react";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import { IrpReportsHub, type IrpReportId } from "./irp-reports-hub";
import { IrpPrintableReport } from "./irp-printable-report";

interface IrpReportsViewProps {
  vehicles: VehicleWithDetails[];
}

export function IrpReportsView({ vehicles }: IrpReportsViewProps) {
  const [activeReport, setActiveReport] = useState<IrpReportId | null>(null);

  if (activeReport) {
    return (
      <IrpPrintableReport
        reportId={activeReport}
        vehicles={vehicles}
        onBack={() => setActiveReport(null)}
      />
    );
  }

  return (
    <IrpReportsHub
      vehicles={vehicles}
      onOpenReport={(reportId) => setActiveReport(reportId)}
    />
  );
}
