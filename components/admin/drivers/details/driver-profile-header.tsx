"use client";

import Link from "next/link";
import { ArrowLeft, FileArrowDown, Power, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import type { DriverItem } from "@/types/driver.types";

interface DriverProfileHeaderProps {
  driver: DriverItem;
  onOpenDutyModal: () => void;
}

export function DriverProfileHeader({
  driver,
  onOpenDutyModal,
}: DriverProfileHeaderProps) {
  function handleDownloadDossier() {
    toast.success("Driver Dossier Ready", {
      description: `Official provincial qualification dossier for ${driver.fullName} compiled.`,
    });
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
        <div className="flex items-center gap-2">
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
