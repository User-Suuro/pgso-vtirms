"use client";

import Link from "next/link";
import { ArrowLeft, FileArrowDown, Power } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
      <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs px-3 py-1 font-bold">
        <span className="size-1.5 rounded-full bg-amber-500 mr-1.5" />
        On Leave
      </Badge>
    ) : driver.dutyStatus === "on_duty" ? (
      <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-xs px-3 py-1 font-bold">
        <span className="size-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
        Available / On-Duty
      </Badge>
    ) : (
      <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30 text-xs px-3 py-1 font-bold">
        <span className="size-1.5 rounded-full bg-blue-500 mr-1.5" />
        Standby Pool
      </Badge>
    );

  return (
    <div className="space-y-4">
      {/* Top Bar with Navigation and Status Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/drivers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted/40 transition-colors text-foreground shadow-2xs"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Drivers Directory</span>
          </Link>

          {dutyBadge}

          <Badge variant="outline" className="text-xs px-3 py-1 font-medium bg-muted/40 border-border">
            {driver.capitolOffice || "PGSO Central Pool"}
          </Badge>

          <Badge variant="outline" className="text-xs px-3 py-1 font-medium bg-muted/20 border-border text-muted-foreground">
            {driver.employmentType || "Regular / Plantilla"}
          </Badge>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleDownloadDossier}
            className="h-9 px-3.5 text-xs font-semibold gap-1.5 bg-card hover:bg-muted/40 border-border cursor-pointer shadow-2xs"
          >
            <FileArrowDown className="size-3.5" />
            <span className="hidden sm:inline">Download Dossier (PDF)</span>
            <span className="sm:hidden">Dossier</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onOpenDutyModal}
            className="h-9 px-3.5 text-xs font-semibold gap-1.5 border-border hover:bg-muted/40 cursor-pointer shadow-2xs"
          >
            <Power className="size-3.5 text-primary" />
            <span>Update Duty</span>
          </Button>
        </div>
      </div>

      {/* Main Title & Personnel Metadata */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
          {driver.fullName} — {driver.position || "Driver II"}
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>Employee ID: <strong className="font-mono text-foreground">{driver.employeeId}</strong></span>
          <span>•</span>
          <span>Contact: <strong className="font-mono text-foreground">{driver.contactNumber || "N/A"}</strong></span>
          <span>•</span>
          <span>Station: <strong className="text-foreground">{driver.capitolOffice || "Provincial Motorpool, Daet"}</strong></span>
        </p>
      </div>
    </div>
  );
}
