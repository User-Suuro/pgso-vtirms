"use client";

import Image from "next/image";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface GsisPolicyTrackingCardProps {
  vehicles: VehicleWithDetails[];
}

export function GsisPolicyTrackingCard({ vehicles }: GsisPolicyTrackingCardProps) {
  // Sort vehicles: put active & expiring soon near top, or those with insurance records
  const displayVehicles = vehicles
    .filter((v) => v.latestInsurance?.policyNo || v.ownershipType === "donated" || v.status === "under_repair")
    .slice(0, 8);

  function formatExpiry(expiryDate: string | null | undefined, ownershipType: string): string {
    if (ownershipType === "donated") {
      return "Perpetual / One-Time";
    }
    if (!expiryDate) return "None recorded";
    const parsed = new Date(expiryDate);
    if (isNaN(parsed.getTime())) return expiryDate;
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  }

  function renderStatusBadge(v: VehicleWithDetails) {
    if (v.ownershipType === "donated") {
      return (
        <Badge className="bg-muted text-foreground border-border text-xs font-semibold px-2 py-0.5">
          Donated
        </Badge>
      );
    }

    if (v.status === "under_repair") {
      return (
        <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 text-xs font-semibold px-2 py-0.5">
          Under Repair
        </Badge>
      );
    }

    const ins = v.latestInsurance;
    if (ins?.status === "expired" || (ins?.daysRemaining !== undefined && ins.daysRemaining < 0)) {
      return (
        <Badge variant="destructive" className="text-xs font-semibold px-2 py-0.5">
          Expired
        </Badge>
      );
    }

    if (ins?.status === "expiring_soon" || (ins?.daysRemaining !== undefined && ins.daysRemaining <= 30)) {
      return (
        <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 text-xs font-semibold px-2 py-0.5">
          Expiring Soon
        </Badge>
      );
    }

    return (
      <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs font-semibold px-2 py-0.5">
        Active
      </Badge>
    );
  }

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden flex flex-col">
      <CardHeader className="p-4 sm:p-6 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative size-6 sm:size-7 rounded-md bg-white p-0.5 border border-border shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
            <Image
              src="/images/logos/gsis-logo.png"
              alt="Government Service Insurance System (GSIS)"
              width={28}
              height={28}
              className="size-full object-contain"
            />
          </div>
          <CardTitle className="text-sm sm:text-base font-bold text-foreground">
            GSIS Vehicle Policy Tracking
          </CardTitle>
        </div>
        <Badge variant="outline" className="text-xs font-semibold border-border bg-background">
          GSIS Comprehensive
        </Badge>
      </CardHeader>

      <CardContent className="p-0 flex-1 flex flex-col">
        {/* Table Header */}
        <div className="grid grid-cols-12 px-4 sm:px-6 py-2 border-b border-border bg-muted/30 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <div className="col-span-4 sm:col-span-4">Vehicle</div>
          <div className="col-span-3 sm:col-span-3">GSIS Policy #</div>
          <div className="col-span-3 sm:col-span-3">Coverage Expiry</div>
          <div className="col-span-2 sm:col-span-2 text-right">Status</div>
        </div>

        {/* Rows */}
        <div className="divide-y divide-border flex-1">
          {displayVehicles.map((v) => {
            const policyNo =
              v.latestInsurance?.policyNo ||
              (v.ownershipType === "donated" ? "GSIS-DON-0012" : "GSIS-AUTO-0000");

            return (
              <div
                key={v.id}
                className="grid grid-cols-12 px-4 sm:px-6 py-3 items-center text-xs hover:bg-muted/20 transition-colors"
              >
                {/* Vehicle */}
                <div className="col-span-4 sm:col-span-4 flex items-center gap-2 font-bold text-foreground truncate">
                  <span className="font-mono">{v.plateNo}</span>
                  <span className="text-muted-foreground font-normal truncate">
                    ({v.model.split(" ")[0]})
                  </span>
                </div>

                {/* GSIS Policy # */}
                <div className="col-span-3 sm:col-span-3 font-mono text-muted-foreground truncate">
                  {policyNo}
                </div>

                {/* Coverage Expiry */}
                <div className="col-span-3 sm:col-span-3 text-muted-foreground truncate">
                  {formatExpiry(v.latestInsurance?.expiryDate, v.ownershipType)}
                </div>

                {/* Status */}
                <div className="col-span-2 sm:col-span-2 flex justify-end">
                  {renderStatusBadge(v)}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
