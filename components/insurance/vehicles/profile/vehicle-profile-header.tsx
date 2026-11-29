"use client";

import Link from "next/link";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { CaretLeft, FilePlus, PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleProfileHeaderProps {
  vehicle: VehicleWithDetails;
  isReadOnly?: boolean;
  canEdit?: boolean;
}

function getOfficeShortcut(office: string): string {
  const norm = office.toLowerCase();
  if (norm.includes("governor") || norm.includes("pgo")) return "PGO";
  if (norm.includes("health") || norm.includes("pho")) return "PHO";
  if (norm.includes("planning") || norm.includes("ppdo")) return "PPDO";
  if (norm.includes("agricultur") || norm.includes("opag")) return "OPAg";
  if (norm.includes("general services") || norm.includes("pgso")) return "PGSO";
  if (norm.includes("disaster") || norm.includes("pdrrmo")) return "PDRRMO";
  if (norm.includes("social") || norm.includes("pswdo")) return "PSWDO";
  if (norm.includes("treasurer") || norm.includes("pto")) return "PTO";
  if (norm.includes("assessor") || norm.includes("passo")) return "PASSO";
  if (norm.includes("pool")) return "Central Pool";
  return office;
}

export function VehicleProfileHeader({
  vehicle,
  isReadOnly = false,
  canEdit = false,
}: VehicleProfileHeaderProps) {
  const reg = vehicle.latestRegistration;
  const expiringReg = vehicle.expiringRegistration || reg;
  const ins = vehicle.latestInsurance;
  const expiringIns = vehicle.expiringInsurance || ins;
  const isExempt = vehicle.ownershipType === "donated" || vehicle.status === "exempt_active";

  // 1. LTO Status Pill
  const isLtoDueSoon = !isExempt && (expiringReg?.daysRemaining ?? 0) <= 30 && (expiringReg?.daysRemaining ?? 0) > 0;
  const isLtoExpired = !isExempt && (expiringReg?.status === "expired" || (expiringReg?.daysRemaining ?? 0) <= 0);
  const isLtoEligibleForRenewal =
    !isExempt &&
    (!reg ||
      reg.documentStatus === "pending_documents" ||
      isLtoExpired ||
      (expiringReg?.daysRemaining !== undefined && expiringReg.daysRemaining <= 90) ||
      expiringReg?.status === "expiring_soon");

  let ltoBadgeText = isExempt ? "LTO Perpetual Exempt" : "LTO Compliant";
  let ltoBadgeStyle = "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
  let ltoDotColor = "bg-emerald-500";

  if (isExempt) {
    ltoBadgeText = "LTO Perpetual Exempt";
  } else if (!reg) {
    ltoBadgeText = "LTO Unregistered";
    ltoBadgeStyle = "bg-muted text-muted-foreground border-border";
    ltoDotColor = "bg-muted-foreground";
  } else if (reg.documentStatus === "pending_documents") {
    ltoBadgeText = "LTO Pending Docs";
    ltoBadgeStyle = "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
    ltoDotColor = "bg-amber-500";
  } else if (isLtoExpired) {
    ltoBadgeText = "LTO Expired";
    ltoBadgeStyle = "bg-destructive/10 text-destructive border-destructive/20";
    ltoDotColor = "bg-destructive";
  } else if (isLtoDueSoon) {
    ltoBadgeText = "LTO Due Soon";
    ltoBadgeStyle = "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
    ltoDotColor = "bg-amber-500";
  }

  // 2. GSIS Status Pill
  const isInsDueSoon = (expiringIns?.daysRemaining ?? 0) <= 30 && (expiringIns?.daysRemaining ?? 0) > 0;
  const isInsExpired = expiringIns?.status === "expired" || (expiringIns?.daysRemaining ?? 0) <= 0;
  const isInsEligibleForRenewal =
    !ins ||
    ins.documentStatus === "pending_documents" ||
    isInsExpired ||
    (expiringIns?.daysRemaining !== undefined && expiringIns.daysRemaining <= 90) ||
    expiringIns?.status === "expiring_soon";

  const canShowLogRenewal = isLtoEligibleForRenewal || isInsEligibleForRenewal;

  let gsisBadgeText = "GSIS Insured";
  let gsisBadgeStyle = "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";

  if (!ins) {
    gsisBadgeText = "GSIS Uninsured";
    gsisBadgeStyle = "bg-muted text-muted-foreground border-border";
  } else if (ins.documentStatus === "pending_documents") {
    gsisBadgeText = "GSIS Pending Docs";
    gsisBadgeStyle = "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
  } else if (isInsExpired) {
    gsisBadgeText = "GSIS Expired";
    gsisBadgeStyle = "bg-destructive/10 text-destructive border-destructive/20";
  } else if (isInsDueSoon) {
    gsisBadgeText = "GSIS Due Soon";
    gsisBadgeStyle = "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
  }

  // 3. Office Allocation Badge
  const officeShortcut = getOfficeShortcut(vehicle.assignedOffice || "PGSO");

  // 4. Operational Status Badge (for flagged conditions)
  const operationalBadge =
    vehicle.status === "under_repair"
      ? {
          label: "Under Repair",
          style: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
        }
      : vehicle.status === "inactive"
      ? {
          label: "Inactive / Parked",
          style: "bg-muted text-muted-foreground border-border",
        }
      : vehicle.status === "unserviceable"
      ? {
          label: "Unserviceable",
          style: "bg-destructive/10 text-destructive border-destructive/20",
        }
      : vehicle.status === "condemned"
      ? {
          label: "Condemned",
          style: "bg-destructive/10 text-destructive border-destructive/20",
        }
      : null;

  // 5. Ownership Category Label
  const ownershipLabel =
    vehicle.ownershipType === "pgcn_owned"
      ? "PGCN Owned"
      : vehicle.ownershipType === "donated"
      ? "Donated Unit"
      : "Leased Fleet";

  return (
    <div className="space-y-4">
      {/* Top Bar: Back Button, Status Badges, and Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left: Back Link and Status Badges */}
        <div className="flex items-center flex-wrap gap-2">
          <Link
            href="/vehicles"
            onClick={() => startRouteProgress()}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors cursor-pointer shadow-2xs h-8"
          >
            <CaretLeft className="size-4" />
            <span>Back to Vehicle Management</span>
          </Link>

          {/* LTO Status Badge with bullet */}
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${ltoBadgeStyle}`}
          >
            <span className={`size-2 rounded-full ${ltoDotColor}`} />
            <span>{ltoBadgeText}</span>
          </span>

          {/* GSIS Status Badge */}
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${gsisBadgeStyle}`}
          >
            <span>{gsisBadgeText}</span>
          </span>

          {/* Office Allocation Badge */}
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-muted text-foreground border border-border">
            <span>{officeShortcut} Allocation</span>
          </span>

          {/* Operational Condition Badge (when flagged) */}
          {operationalBadge && (
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${operationalBadge.style}`}
            >
              <span>{operationalBadge.label}</span>
            </span>
          )}
        </div>

        {/* Right: Edit & Renewal Buttons */}
        {(canEdit || !isReadOnly) && (
          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            {canEdit && (
              <Link
                href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/edit`}
                onClick={() => startRouteProgress()}
              >
                <Button
                  variant={isReadOnly ? "default" : "outline"}
                  className={
                    isReadOnly
                      ? "h-8 px-4 text-xs font-semibold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs rounded-lg"
                      : "h-8 px-4 text-xs font-semibold gap-2 border-border bg-card hover:bg-muted text-foreground cursor-pointer shadow-2xs rounded-lg"
                  }
                >
                  <PencilSimple className="size-4" />
                  <span>Edit Vehicle Info</span>
                </Button>
              </Link>
            )}
            {!isReadOnly && canShowLogRenewal && (
              <Link
                href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/renewal`}
                onClick={() => startRouteProgress()}
              >
                <Button className="h-8 px-4 text-xs font-semibold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs rounded-lg">
                  <FilePlus className="size-4" />
                  <span>Log New Renewal</span>
                </Button>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Vehicle Heading & Assignment Subtext */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {vehicle.plateNo} — {vehicle.brand} {vehicle.model}
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          Category:{" "}
          <span className="font-semibold text-foreground">{ownershipLabel}</span> •
          Permanent Assignment:{" "}
          <span className="font-semibold text-foreground">{vehicle.assignedOffice}</span>
        </p>
      </div>
    </div>
  );
}
