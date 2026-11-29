"use client";

import { Car, Printer, Building, Gauge, Stack, Copy, Check } from "@phosphor-icons/react/dist/ssr";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { openPrintSummaryTab } from "@/lib/export-print";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleSpecsDialogProps {
  vehicle: VehicleWithDetails;
  isOpen: boolean;
  onClose: () => void;
}

function formatDate(val: string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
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

export function VehicleSpecsDialog({
  vehicle,
  isOpen,
  onClose,
}: VehicleSpecsDialogProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!isOpen) return null;

  function handlePrint() {
    const opened = openPrintSummaryTab({
      title: `Vehicle Specifications — ${vehicle.plateNo}`,
      subtitle: `${vehicle.brand} ${vehicle.model} (${vehicle.yearModel || "Current Model"})`,
      metrics: [
        { label: "Assigned Station", value: officeShortcut },
        { label: "Odometer", value: formattedOdometer },
        { label: "Fuel Balance", value: balanceDisplay },
        {
          label: "Compliance Status",
          value: isCompliant ? "Active / Compliant" : isUnderRepair ? "Under Repair" : "Needs Attention",
        },
      ],
      sections: [
        {
          heading: "Vehicle Identification & Assignment",
          rows: [
            { label: "Plate Number", value: vehicle.plateNo },
            { label: "Make / Model", value: `${vehicle.brand} ${vehicle.model}` },
            { label: "Vehicle Class", value: vehicle.vehicleType || "Official Utility" },
            { label: "Ownership", value: ownershipLabel },
            { label: "Assigned Office", value: vehicle.assignedOffice || "PGSO Motorpool" },
            { label: "Chassis No.", value: vehicle.chassisNo || "—" },
            { label: "Engine No.", value: vehicle.engineNo || "—" },
          ],
        },
        {
          heading: "Technical & Compliance Summary",
          rows: [
            { label: "Fuel Specification", value: fuelDisplay },
            { label: "Odometer Reading", value: formattedOdometer },
            { label: "LTO Expiry", value: formatDate(vehicle.latestRegistration?.expiryDate) },
            { label: "GSIS Expiry", value: formatDate(vehicle.latestInsurance?.expiryDate) },
          ],
        },
      ],
      referenceLabel: "Asset Registry Plate",
      referenceCode: vehicle.plateNo,
    });
    if (!opened) {
      toast.info("Pop-ups Blocked", {
        description: "Allow pop-ups for this site to open the printable specification sheet in a new tab.",
      });
    }
  }

  function handleCopy(text: string, label: string) {
    if (!text || text === "—") return;
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    toast.success("Copied to Clipboard", {
      description: `${label} (${text}) copied to clipboard.`,
    });
    setTimeout(() => {
      setCopiedField(null);
    }, 2000);
  }

  const formattedOdometer = vehicle.odometerKm
    ? `${vehicle.odometerKm.toLocaleString()} km`
    : "0 km";

  const fuelDisplay = vehicle.fuelType || "Diesel";

  const balanceDisplay = vehicle.fuelBalanceLiters
    ? `${vehicle.fuelBalanceLiters}L`
    : "0L";

  const ownershipLabel =
    vehicle.ownershipType === "pgcn_owned"
      ? "PGCN Owned"
      : vehicle.ownershipType === "donated"
      ? "Donated Unit"
      : "Leased Fleet";

  const officeShortcut = getOfficeShortcut(vehicle.assignedOffice || "PGSO");

  const isDocsPending =
    vehicle.latestRegistration?.documentStatus === "pending_documents" ||
    vehicle.latestInsurance?.documentStatus === "pending_documents";
  const isCompliant = vehicle.status === "compliant_active" && !isDocsPending;
  const isUnderRepair = vehicle.status === "under_repair";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-3xl max-h-[90vh] overflow-hidden bg-card border-border p-0 flex flex-col gap-0"
      >
        {/* Dialog Header */}
        <DialogHeader className="p-4 pr-12 border-b border-border bg-muted/20 flex flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Car className="size-4" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-sm sm:text-base font-bold text-foreground truncate">
                Vehicle Specifications & Fleet Assignment
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {vehicle.plateNo} — {vehicle.brand} {vehicle.model} ({vehicle.yearModel || "2022"})
              </p>
            </div>
          </div>
        </DialogHeader>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-4 bg-muted/10 overflow-y-auto flex-1">
          <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            {/* Top Quick Status Pill Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
              <div className="flex items-center flex-wrap gap-2">
                <Badge
                  variant="outline"
                  className="font-mono font-bold text-xs px-2 py-0.5 bg-primary/10 text-primary border-primary/20"
                >
                  {vehicle.plateNo}
                </Badge>
                <Badge
                  variant="outline"
                  className="text-xs font-semibold px-2 py-0.5 bg-muted text-foreground border-border"
                >
                  {ownershipLabel}
                </Badge>
                <Badge
                  variant="outline"
                  className="text-xs font-semibold px-2 py-0.5 bg-muted text-foreground border-border"
                >
                  {officeShortcut} Allocation
                </Badge>
              </div>

              <div className="text-xs text-muted-foreground">
                Fleet ID: <span className="font-mono font-bold text-foreground">#{vehicle.id}</span>
              </div>
            </div>

            {/* 1. Vehicle Identification */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Stack className="size-4 text-primary" />
                <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Vehicle Identification & Core Registry
                </h5>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/20 border border-border text-xs">
                <div>
                  <span className="text-muted-foreground font-medium block">
                    Plate Number:
                  </span>
                  <p className="font-mono font-bold text-foreground mt-0.5">{vehicle.plateNo}</p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Chassis / VIN:
                  </span>
                  <div className="flex items-center gap-1 mt-0.5">
                    <p className="font-mono font-bold text-foreground truncate" title={vehicle.chassisNo}>
                      {vehicle.chassisNo}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(vehicle.chassisNo, "Chassis / VIN")}
                      className="text-muted-foreground hover:text-foreground cursor-pointer p-1"
                      title="Copy VIN"
                    >
                      {copiedField === "Chassis / VIN" ? (
                        <Check className="size-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Engine Number:
                  </span>
                  <div className="flex items-center gap-1 mt-0.5">
                    <p className="font-mono font-bold text-foreground truncate" title={vehicle.engineNo}>
                      {vehicle.engineNo}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(vehicle.engineNo, "Engine Number")}
                      className="text-muted-foreground hover:text-foreground cursor-pointer p-1"
                      title="Copy Engine No"
                    >
                      {copiedField === "Engine Number" ? (
                        <Check className="size-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Make & Brand:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">{vehicle.brand}</p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Model:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">{vehicle.model}</p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Model Year:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {vehicle.yearModel ? `${vehicle.yearModel} Model` : "—"}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Vehicle Type:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {vehicle.vehicleType || "Service Vehicle"}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Exterior Color:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {vehicle.color || "Standard Fleet White"}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Date Acquired:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {formatDate(vehicle.dateAcquired)}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Fleet Assignment & Administration */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Building className="size-4 text-primary" />
                <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Fleet Assignment & Operating Allocation
                </h5>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-muted/20 border border-border text-xs">
                <div>
                  <span className="text-muted-foreground font-medium block">
                    Assigned Operating Office / Department:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {vehicle.officeName || vehicle.assignedOffice}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Office Acronym / Department Code:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {officeShortcut}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Fleet Ownership Classification:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {ownershipLabel} (Provincial Government of Camarines Norte)
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Fleet Operational Readiness:
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span
                      className={cn(
                        "size-2 rounded-full",
                        isCompliant
                          ? "bg-emerald-500"
                          : isUnderRepair || isDocsPending || vehicle.status === "expiring_soon"
                          ? "bg-amber-500"
                          : "bg-muted-foreground"
                      )}
                    />
                    <span
                      className={cn(
                        "font-bold",
                        isCompliant
                          ? "text-emerald-600 dark:text-emerald-400"
                          : isUnderRepair
                          ? "text-amber-600 dark:text-amber-400"
                          : isDocsPending
                          ? "text-amber-600 dark:text-amber-400"
                          : vehicle.status === "expiring_soon"
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-foreground"
                      )}
                    >
                      {isCompliant
                        ? "Compliant & Active in Service"
                        : isUnderRepair
                        ? "Under Repair & Maintenance"
                        : isDocsPending
                        ? "Pending Documents & Verification"
                        : vehicle.status === "expiring_soon"
                        ? "Renewal / Compliance Required"
                        : "Active Fleet"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Odometer, Fuel & Record History */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Gauge className="size-4 text-primary" />
                <h5 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Odometer, Fuel &amp; Record History
                </h5>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/20 border border-border text-xs">
                <div>
                  <span className="text-muted-foreground font-medium block">
                    Current Odometer Reading:
                  </span>
                  <p className="font-mono font-bold text-sm text-foreground mt-0.5">
                    {formattedOdometer}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Fuel Type:
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {fuelDisplay}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Current Fuel Balance:
                  </span>
                  <p className="font-mono font-bold text-foreground mt-0.5">
                    {balanceDisplay}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Date Enrolled:
                  </span>
                  <p className="font-medium text-foreground mt-0.5">
                    {formatDate(vehicle.createdAt)}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground font-medium block">
                    Last Updated:
                  </span>
                  <p className="font-medium text-foreground mt-0.5">
                    {formatDate(vehicle.updatedAt)}
                  </p>
                </div>
              </div>
            </div>

            {/* Document Digital Verification Bar */}
            <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Provincial General Services Office (PGSO) Motorpool Archive</span>
              <span className="font-mono truncate">Fleet Record ID: PGSO-VTR-{vehicle.id}</span>
            </div>
          </div>
        </div>

        {/* Dialog Footer */}
        <DialogFooter className="p-4 border-t border-border bg-card flex flex-row items-center justify-between gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold cursor-pointer border-border h-8"
          >
            Close
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="text-xs font-semibold gap-1.5 cursor-pointer border-border h-8"
          >
            <Printer className="size-4" />
            <span>Print Specifications</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
