"use client";

import Link from "next/link";
import { ArrowLeft, FileArrowDown, Power, CaretRight, PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { openPrintSummaryTab } from "@/lib/export-print";
import { toast } from "@/lib/toast";
import type { DriverItem } from "@/types/driver.types";

interface DriverProfileHeaderProps {
  driver: DriverItem;
  canEdit?: boolean;
  onOpenDutyModal: () => void;
}

export function DriverProfileHeader({
  driver,
  canEdit = false,
  onOpenDutyModal,
}: DriverProfileHeaderProps) {
  function handleDownloadDossier() {
    const dutyText =
      driver.dutyStatus === "on_leave"
        ? "On Official Leave"
        : driver.dutyStatus === "on_duty"
        ? "Active On-Duty"
        : "Standby Ready Pool";
    const serviceText = /^\d+$/.test((driver.yearsOfService || "").trim())
      ? `${driver.yearsOfService} ${Number(driver.yearsOfService) === 1 ? "year" : "years"}`
      : driver.yearsOfService || "Provincial Driver";

    const opened = openPrintSummaryTab({
      title: `Certified Driver Dossier — ${driver.fullName}`,
      subtitle: `${driver.position || "Driver II"} • ${driver.capitolOffice}`,
      metrics: [
        { label: "Employee ID", value: driver.employeeId },
        { label: "Duty Status", value: dutyText },
        { label: "LTO License No.", value: driver.licenseNo || "None recorded" },
        { label: "License Expiry", value: driver.licenseExpiry || "N/A" },
      ],
      sections: [
        {
          heading: "Personnel & Assignment Details",
          rows: [
            { label: "Full Name", value: driver.fullName },
            { label: "Designation / Rank", value: driver.position || "Driver II" },
            { label: "Appointment Status", value: driver.employmentType || "Regular / Plantilla" },
            { label: "Years of Service", value: serviceText },
            { label: "Assigned Department", value: driver.capitolOffice || "PGSO" },
            {
              label: "Assigned Dedicated Vehicle",
              value: driver.assignedVehiclePlate
                ? `${driver.assignedVehiclePlate}${driver.assignedVehicleModel ? ` (${driver.assignedVehicleModel})` : ""}`
                : "Central Pool / Unassigned",
            },
            { label: "Official Email", value: driver.email || "—" },
            { label: "Contact Number", value: driver.contactNumber || "—" },
            { label: "Medical Status", value: driver.medicalStatus || "Annual Physical Passed" },
          ],
        },
        {
          heading: "LTO Professional License Credentials",
          rows: [
            { label: "LTO License Number", value: driver.licenseNo || "None recorded" },
            { label: "Restriction / DL Codes", value: driver.licenseType || "—" },
            { label: "Expiration Date", value: driver.licenseExpiry || "—" },
            { label: "License Standing", value: driver.licenseStatus.replace("_", " ").toUpperCase() },
          ],
        },
      ],
      referenceLabel: "Driver Employee ID",
      referenceCode: driver.employeeId,
    });

    if (!opened) {
      toast.info("Pop-ups Blocked", {
        description: "Allow pop-ups to open the printable driver dossier.",
      });
    }
  }

  const dutyBadge =
    driver.dutyStatus === "on_leave" ? (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded-lg border border-amber-500/20 whitespace-nowrap shrink-0">
        <span className="size-1.5 rounded-full bg-amber-500" />
        On Leave
      </span>
    ) : driver.dutyStatus === "on_duty" ? (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 rounded-lg border border-emerald-500/20 whitespace-nowrap shrink-0">
        <span className="size-1.5 rounded-full bg-emerald-500" />
        Available / On-Duty
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-500/10 rounded-lg border border-blue-500/20 whitespace-nowrap shrink-0">
        <span className="size-1.5 rounded-full bg-blue-500" />
        Standby Pool
      </span>
    );

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
        <Link href="/drivers" className="font-medium text-primary hover:underline">
          Driver Management
        </Link>
        <CaretRight className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="font-semibold text-foreground truncate">
          {driver.fullName} ({driver.employeeId})
        </span>
      </nav>

      {/* Top Bar with Navigation and Status Dots */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href="/drivers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted transition-colors text-foreground shadow-2xs"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Drivers Directory</span>
          </Link>

          {dutyBadge}

          <span className="inline-flex items-center px-2.5 py-1 text-xs font-medium text-muted-foreground bg-muted rounded-lg border border-border whitespace-nowrap shrink-0">
            {driver.employmentType || "Regular / Plantilla"}
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <Link
              href={`/drivers/${encodeURIComponent(driver.employeeId)}/edit`}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg border border-border bg-card hover:bg-muted transition-colors text-foreground shadow-2xs"
            >
              <PencilSimple className="size-3.5" />
              <span>Edit Driver Details</span>
            </Link>
          )}

          <Button
            type="button"
            variant="outline"
            onClick={handleDownloadDossier}
            className="h-9 px-3.5 text-xs font-semibold gap-1.5 bg-card hover:bg-muted border-border cursor-pointer shadow-2xs"
          >
            <FileArrowDown className="size-3.5" />
            <span className="hidden sm:inline">Download Dossier (PDF)</span>
            <span className="sm:hidden">Dossier</span>
          </Button>

          <Button
            type="button"
            onClick={onOpenDutyModal}
            className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs"
          >
            <Power className="size-3.5" />
            <span>Update Duty Status</span>
          </Button>
        </div>
      </div>

      {/* Main Title & Station Pill */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
          {driver.fullName}{" "}
          <span className="text-sm font-semibold text-muted-foreground">
            — {driver.position || "Driver II"}
          </span>
        </h1>
        <div className="mt-2">
          <span className="inline-flex items-center px-2.5 py-1 text-xs font-medium text-muted-foreground bg-muted rounded-lg border border-border">
            {driver.capitolOffice || "PGSO Central Pool"}
          </span>
        </div>
      </div>
    </div>
  );
}
