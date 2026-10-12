"use client";

import Image from "next/image";
import { Car, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { VehicleWithDetails, VehicleStatus } from "@/types/vehicle.types";

interface VehicleTableSectionProps {
  vehicles: VehicleWithDetails[];
  onViewProfile: (vehicle: VehicleWithDetails) => void;
  onRenewVehicle: (vehicle: VehicleWithDetails) => void;
}

function getStatusBadge(status: VehicleStatus) {
  switch (status) {
    case "compliant_active":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
          <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
          Compliant / Active
        </span>
      );
    case "expiring_soon":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
          <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
          Expiring Soon
        </span>
      );
    case "under_repair":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800">
          <span className="size-1.5 rounded-full bg-orange-500 shrink-0" />
          Under Repair
        </span>
      );
    case "exempt_active":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
          <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
          Exempt / Active
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-muted text-muted-foreground border border-border">
          <span className="size-1.5 rounded-full bg-muted-foreground shrink-0" />
          Inactive
        </span>
      );
  }
}

function getCategoryBadge(type: string) {
  switch (type) {
    case "pgcn_owned":
      return (
        <Badge
          variant="secondary"
          className="text-[11px] font-semibold text-primary bg-primary/10 border-primary/20 hover:bg-primary/15"
        >
          PGCN Owned
        </Badge>
      );
    case "donated":
      return (
        <Badge
          variant="outline"
          className="text-[11px] font-semibold text-muted-foreground border-border bg-muted/40"
        >
          Donated (One-Time)
        </Badge>
      );
    case "leased":
      return (
        <Badge
          variant="outline"
          className="text-[11px] font-semibold text-foreground border-border"
        >
          Leased
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-[11px]">
          {type}
        </Badge>
      );
  }
}

export function VehicleTableSection({
  vehicles,
  onViewProfile,
  onRenewVehicle,
}: VehicleTableSectionProps) {
  if (vehicles.length === 0) {
    return (
      <Card className="p-12 text-center border-border bg-card shadow-xs rounded-xl">
        <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3 text-muted-foreground">
          <Car className="size-6" />
        </div>
        <h3 className="text-base font-bold text-foreground">No Vehicles Found</h3>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
          No vehicles in the inventory match the current filter criteria. Try adjusting the search query or status filters.
        </p>
      </Card>
    );
  }

  return (
    <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40 border-b border-border">
              <TableHead className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Vehicle & Plate #
              </TableHead>
              <TableHead className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Category & Allocation
              </TableHead>
              <TableHead className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Odometer & Fuel Balance
              </TableHead>
              <TableHead className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                LTO Registration
              </TableHead>
              <TableHead className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                GSIS Policy
              </TableHead>
              <TableHead className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Vehicle Status
              </TableHead>
              <TableHead className="py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vehicles.map((v) => {
              const fuelNum = parseFloat(v.fuelBalanceLiters) || 0;
              const isFuelAdequate = fuelNum >= 10;
              const isExpiringLto = v.status === "expiring_soon";
              const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";

              return (
                <TableRow
                  key={v.id}
                  className="hover:bg-muted/30 transition-colors border-b border-border/60"
                >
                  {/* Vehicle & Plate # */}
                  <TableCell className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      {/* Vehicle Thumbnail Box */}
                      <div className="relative size-12 rounded-lg bg-muted/80 border border-border flex items-center justify-center shrink-0 text-muted-foreground shadow-2xs overflow-hidden">
                        {v.imageUrl ? (
                          <Image
                            src={v.imageUrl}
                            alt={v.plateNo}
                            fill
                            className="object-cover"
                          />
                        ) : v.vehicleType.toLowerCase().includes("pickup") ||
                          v.vehicleType.toLowerCase().includes("heavy") ? (
                          <Truck className="size-6 text-primary/80" />
                        ) : (
                          <Car className="size-6 text-primary/80" />
                        )}
                      </div>

                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => onViewProfile(v)}
                          className="font-bold text-xs sm:text-sm text-primary hover:underline tracking-wide text-left cursor-pointer"
                        >
                          {v.plateNo}
                        </button>
                        <p className="font-bold text-xs text-foreground leading-tight">
                          {v.model}
                        </p>
                        <p className="text-[11px] text-muted-foreground font-mono leading-tight">
                          {v.yearModel} • {v.fuelType} • Eng: {v.engineNo}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  {/* Category & Allocation */}
                  <TableCell className="py-3.5 px-4">
                    <div className="space-y-1">
                      <p className="font-bold text-xs text-foreground leading-tight">
                        {v.assignedOffice}
                      </p>
                      <div>{getCategoryBadge(v.ownershipType)}</div>
                    </div>
                  </TableCell>

                  {/* Odometer & Fuel Balance */}
                  <TableCell className="py-3.5 px-4">
                    <div className="space-y-0.5">
                      <p
                        className={`text-xs font-bold ${
                          isFuelAdequate
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {v.fuelBalanceLiters} L in Tank
                      </p>
                      <p className="text-[11px] text-muted-foreground font-mono">
                        Odo: {v.odometerKm.toLocaleString()} km
                      </p>
                    </div>
                  </TableCell>

                  {/* LTO Registration */}
                  <TableCell className="py-3.5 px-4">
                    <div className="space-y-0.5">
                      {isExempt ? (
                        <>
                          <p className="text-xs font-bold text-foreground">
                            Perpetual Deed
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Exempt Annual LTO
                          </p>
                        </>
                      ) : isExpiringLto ? (
                        <>
                          <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                            Exp: {v.latestRegistration?.expiryDate || "Pending"}
                          </p>
                          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            {v.latestRegistration?.daysRemaining ?? 18} Days Remaining
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-xs font-semibold text-foreground">
                            Valid ({v.latestRegistration?.expiryDate ? new Date(v.latestRegistration.expiryDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Active"})
                          </p>
                          <p className="text-[11px] text-muted-foreground font-mono">
                            OR: {v.latestRegistration?.registrationOrNo || "Pending"}
                          </p>
                        </>
                      )}
                    </div>
                  </TableCell>

                  {/* GSIS Policy */}
                  <TableCell className="py-3.5 px-4">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-foreground">
                        {isExempt
                          ? "One-Time Initial"
                          : v.latestInsurance?.expiryDate
                          ? new Date(v.latestInsurance.expiryDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                          : "Active"}
                      </p>
                      <p className="text-[11px] text-muted-foreground font-mono">
                        {v.latestInsurance?.policyNo || "#GSIS-AUTO-PENDING"}
                      </p>
                    </div>
                  </TableCell>

                  {/* Vehicle Status */}
                  <TableCell className="py-3.5 px-4">
                    {getStatusBadge(v.status)}
                  </TableCell>

                  {/* Actions */}
                  <TableCell className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onViewProfile(v)}
                        className="h-8 px-3 text-xs font-semibold border-input bg-card hover:bg-muted text-foreground shadow-2xs cursor-pointer"
                      >
                        Profile
                      </Button>

                      <Button
                        variant={isExpiringLto ? "default" : "outline"}
                        size="sm"
                        onClick={() => onRenewVehicle(v)}
                        className={`h-8 px-3 text-xs font-semibold shadow-2xs cursor-pointer ${
                          isExpiringLto
                            ? "bg-primary text-primary-foreground hover:bg-primary/90"
                            : "border-input bg-card hover:bg-muted text-foreground"
                        }`}
                      >
                        {isExempt ? "Update" : "Renew"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
