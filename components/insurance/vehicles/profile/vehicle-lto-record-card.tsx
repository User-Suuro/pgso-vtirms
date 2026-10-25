"use client";

import Image from "next/image";
import Link from "next/link";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { ArrowsClockwise } from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDeadlineDuration } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleLtoRecordCardProps {
  vehicle: VehicleWithDetails;
  onViewScan: () => void;
}

export function VehicleLtoRecordCard({ vehicle, onViewScan }: VehicleLtoRecordCardProps) {
  const reg = vehicle.latestRegistration;
  const isPending = reg?.documentStatus === "pending_documents";
  const activeRecord = isPending ? (vehicle.expiringRegistration || reg) : reg;

  // Format expiry date cleanly (e.g. "October 18, 2026")
  let formattedExpiry = "None recorded";
  if (activeRecord?.expiryDate) {
    const parsed = new Date(activeRecord.expiryDate);
    if (!isNaN(parsed.getTime())) {
      formattedExpiry = parsed.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
    } else {
      formattedExpiry = activeRecord.expiryDate;
    }
  }

  const deadline = formatDeadlineDuration(activeRecord?.expiryDate, activeRecord?.daysRemaining);
  const isExpired = deadline.isExpired || activeRecord?.status === "expired";
  const isDueSoon = deadline.isDueSoon || activeRecord?.status === "expiring_soon";
  const canRenew = isPending || isExpired || isDueSoon || !activeRecord;

  const orNumber = activeRecord?.registrationOrNo || "None recorded";
  const crNumber = activeRecord?.crNo || "None recorded";
  const districtOffice = "Daet District Office (RO5)";

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden flex flex-col h-full">
      {/* Card Header */}
      <CardHeader className="p-4 sm:p-6 border-b border-border bg-muted/20 flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="relative size-6 sm:size-7 rounded-md bg-white p-0.5 border border-border shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
            <Image
              src="/images/logos/lto-logo.png"
              alt="Land Transportation Office (LTO)"
              width={28}
              height={28}
              className="size-full object-contain"
            />
          </div>
          <CardTitle className="text-sm sm:text-base font-bold text-foreground">
            LTO Registration Record
          </CardTitle>
        </div>

        {/* Status Badge & Urgency Duration */}
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          {isPending ? (
            <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 text-xs font-semibold px-2 py-0.5">
              Pending Documents
            </Badge>
          ) : isExpired ? (
            <Badge variant="destructive" className="text-xs font-semibold px-2 py-0.5">
              Expired
            </Badge>
          ) : isDueSoon ? (
            <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 text-xs font-semibold px-2 py-0.5">
              Expiring Soon
            </Badge>
          ) : (
            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs font-semibold px-2 py-0.5">
              Valid
            </Badge>
          )}
        </div>
      </CardHeader>

      {/* Card Body: Specification Rows */}
      <CardContent className="p-4 sm:p-6 flex-1 flex flex-col justify-between text-xs divide-y divide-border/60">
        <div className="space-y-0 divide-y divide-border/60">
          <div className="flex items-center justify-between py-2 first:pt-0">
            <span className="text-muted-foreground font-medium">Official Receipt (OR) #:</span>
            <span className="font-mono font-bold text-foreground">
              {orNumber}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Certificate (CR) #:</span>
            <span className="font-mono font-bold text-foreground">
              {crNumber}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Emission OR #:</span>
            <span className="font-mono font-bold text-foreground">
              {activeRecord?.emissionOrNo || "None recorded"}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Registration Expiry:</span>
            <span
              className={cn(
                "font-bold font-mono",
                isExpired
                  ? "text-destructive"
                  : isDueSoon
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
              )}
            >
              {formattedExpiry}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Deadline Duration:</span>
            <span className={cn("font-bold font-mono", deadline.colorClass)}>
              {deadline.durationText}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">LTO District Office:</span>
            <span className="font-bold text-foreground">{districtOffice}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 mt-2 flex flex-col gap-2">
          {canRenew && (
            <Link
              href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/renewal?type=lto`}
              onClick={() => startRouteProgress()}
              className={cn(
                buttonVariants({ variant: "default", size: "sm" }),
                "w-full h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs"
              )}
            >
              <ArrowsClockwise className="size-3.5 shrink-0" />
              {isPending ? "Continue Renewal" : "Renew Registration"}
            </Link>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={onViewScan}
            className="w-full h-8 text-xs font-semibold cursor-pointer border-border hover:bg-muted/60 transition-colors"
          >
            View Scanned LTO OR/CR
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}


