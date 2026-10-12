"use client";

import Image from "next/image";
import {
  Car,
  FileText,
  ShieldCheck,
  Building2,
  Gauge,
  Fuel,
  Hash,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleProfileModalProps {
  vehicle: VehicleWithDetails | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRenew: (vehicle: VehicleWithDetails) => void;
}

export function VehicleProfileModal({
  vehicle,
  open,
  onOpenChange,
  onRenew,
}: VehicleProfileModalProps) {
  if (!vehicle) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b border-border pb-3">
          <div className="flex items-center justify-between gap-3 pr-6">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                <Car className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-foreground">
                  {vehicle.plateNo} — {vehicle.brand} {vehicle.model}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground font-mono">
                  VIN / Chassis: {vehicle.chassisNo}
                </DialogDescription>
              </div>
            </div>

            <Badge variant="outline" className="font-semibold text-xs capitalize">
              {vehicle.status.replace("_", " ")}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {/* Vehicle Photo Banner */}
          {vehicle.imageUrl && (
            <div className="relative w-full h-44 sm:h-56 rounded-xl overflow-hidden border border-border bg-muted/20">
              <Image
                src={vehicle.imageUrl}
                alt={`${vehicle.brand} ${vehicle.model}`}
                fill
                className="object-cover"
              />
            </div>
          )}

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-0.5">
              <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Gauge className="size-3 text-muted-foreground" />
                Odometer
              </p>
              <p className="text-sm font-bold text-foreground font-mono">
                {vehicle.odometerKm.toLocaleString()} km
              </p>
            </div>

            <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-0.5">
              <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Fuel className="size-3 text-muted-foreground" />
                Fuel in Tank
              </p>
              <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                {vehicle.fuelBalanceLiters} Liters
              </p>
            </div>

            <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-0.5">
              <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Hash className="size-3 text-muted-foreground" />
                Year / Fuel
              </p>
              <p className="text-sm font-bold text-foreground">
                {vehicle.yearModel} · {vehicle.fuelType}
              </p>
            </div>

            <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-0.5">
              <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                <Building2 className="size-3 text-muted-foreground" />
                Ownership
              </p>
              <p className="text-sm font-bold text-foreground capitalize">
                {vehicle.ownershipType.replace("_", " ")}
              </p>
            </div>
          </div>

          {/* Allocation & Identification */}
          <div className="p-4 rounded-xl border border-border bg-card space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Building2 className="size-3.5 text-primary" />
              Allocation & Physical Identification
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <span className="text-muted-foreground">Assigned Provincial Office:</span>
                <p className="font-semibold text-foreground">{vehicle.assignedOffice}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Engine Number:</span>
                <p className="font-semibold text-foreground font-mono">{vehicle.engineNo}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Vehicle Classification:</span>
                <p className="font-semibold text-foreground">{vehicle.vehicleType}</p>
              </div>

              <div>
                <span className="text-muted-foreground">Body Color / Finish:</span>
                <p className="font-semibold text-foreground">{vehicle.color || "Standard Factory"}</p>
              </div>
            </div>
          </div>

          {/* LTO Registration Record */}
          <div className="p-4 rounded-xl border border-border bg-card space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <FileText className="size-3.5 text-primary" />
              Land Transportation Office (LTO) Record
            </h4>

            {vehicle.latestRegistration ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="text-muted-foreground">Official Receipt (OR):</span>
                  <p className="font-semibold text-foreground font-mono">
                    {vehicle.latestRegistration.registrationOrNo}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground">Certificate of Reg. (CR):</span>
                  <p className="font-semibold text-foreground font-mono">
                    {vehicle.latestRegistration.crNo || "On File"}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground">Registration Expiry:</span>
                  <p className="font-semibold text-foreground">
                    {vehicle.latestRegistration.expiryDate || "Perpetual / Exempt"}
                  </p>
                </div>

                {vehicle.latestRegistration.ltoAmount && (
                  <div>
                    <span className="text-muted-foreground">LTO Registration Fee:</span>
                    <p className="font-semibold text-foreground">
                      ₱{parseFloat(vehicle.latestRegistration.ltoAmount).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                )}

                {vehicle.latestRegistration.dateRegistered && (
                  <div>
                    <span className="text-muted-foreground">Date Registered:</span>
                    <p className="font-semibold text-foreground">
                      {vehicle.latestRegistration.dateRegistered}
                    </p>
                  </div>
                )}

                <div>
                  <span className="text-muted-foreground">LTO Status:</span>
                  <p className="font-semibold text-foreground capitalize">
                    {vehicle.latestRegistration.status.replace("_", " ")}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground italic">No LTO registration recorded yet.</p>
            )}
          </div>

          {/* GSIS Insurance Policy Record */}
          <div className="p-4 rounded-xl border border-border bg-card space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" />
              Government Service Insurance System (GSIS) Policy
            </h4>

            {vehicle.latestInsurance ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="text-muted-foreground">Policy Number:</span>
                  <p className="font-semibold text-foreground font-mono">
                    {vehicle.latestInsurance.policyNo}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground">Certificate of Cover (COC):</span>
                  <p className="font-semibold text-foreground font-mono">
                    {vehicle.latestInsurance.cocNo || "On File"}
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground">Policy Expiration:</span>
                  <p className="font-semibold text-foreground">
                    {vehicle.latestInsurance.expiryDate || "Perpetual / Active"}
                  </p>
                </div>

                {vehicle.latestInsurance.gsisAmount && (
                  <div>
                    <span className="text-muted-foreground">Premium Paid:</span>
                    <p className="font-semibold text-foreground">
                      ₱{parseFloat(vehicle.latestInsurance.gsisAmount).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                )}

                {vehicle.latestInsurance.dateInsured && (
                  <div>
                    <span className="text-muted-foreground">Issue Date:</span>
                    <p className="font-semibold text-foreground">
                      {vehicle.latestInsurance.dateInsured}
                    </p>
                  </div>
                )}

                <div>
                  <span className="text-muted-foreground">Coverage Status:</span>
                  <p className="font-semibold text-foreground capitalize">
                    {vehicle.latestInsurance.status.replace("_", " ")}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground italic">No GSIS insurance policy recorded yet.</p>
            )}
          </div>
        </div>

        <DialogFooter className="border-t border-border pt-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Close Profile
          </Button>

          <Button
            onClick={() => {
              onOpenChange(false);
              onRenew(vehicle);
            }}
            className="h-10 px-4 gap-2 text-xs sm:text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs"
          >
            <span>Renew / Update Records</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
