"use client";

import { FileText } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleLtoRecordCardProps {
  vehicle: VehicleWithDetails;
  onViewScan: () => void;
}

export function VehicleLtoRecordCard({ vehicle, onViewScan }: VehicleLtoRecordCardProps) {
  const reg = vehicle.latestRegistration;

  // Format expiry date cleanly (e.g. "October 18, 2026")
  let formattedExpiry = "None recorded";
  let isExpired = false;
  let isDueSoon = false;

  if (reg?.expiryDate) {
    const parsed = new Date(reg.expiryDate);
    if (!isNaN(parsed.getTime())) {
      formattedExpiry = parsed.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
    } else {
      formattedExpiry = reg.expiryDate;
    }
  }

  if (reg?.status === "expired" || (reg?.daysRemaining !== undefined && reg.daysRemaining <= 0)) {
    isExpired = true;
  } else if (reg?.status === "expiring_soon" || (reg?.daysRemaining !== undefined && reg.daysRemaining <= 30)) {
    isDueSoon = true;
  }

  const orNumber = reg?.registrationOrNo || "None recorded";
  const crNumber = reg?.crNo || "None recorded";
  const districtOffice = "Daet District Office (RO5)";

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden flex flex-col h-full">
      {/* Card Header */}
      <CardHeader className="p-4 sm:p-5 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2.5">
          <FileText className="size-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <CardTitle className="text-sm sm:text-base font-bold text-foreground">
            LTO Registration Record
          </CardTitle>
        </div>

        {/* Status Badge */}
        {isExpired ? (
          <Badge variant="destructive" className="text-[11px] font-semibold px-2 py-0.5">
            Expired
          </Badge>
        ) : isDueSoon ? (
          <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 text-[11px] font-semibold px-2 py-0.5">
            Expiring Soon
          </Badge>
        ) : (
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-semibold px-2 py-0.5">
            Valid
          </Badge>
        )}
      </CardHeader>

      {/* Card Body: Specification Rows */}
      <CardContent className="p-4 sm:p-5 flex-1 flex flex-col justify-between text-xs divide-y divide-border/60">
        <div className="space-y-0 divide-y divide-border/60">
          <div className="flex items-center justify-between py-2.5 first:pt-0">
            <span className="text-muted-foreground font-medium">Official Receipt (OR) #:</span>
            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
              {orNumber}
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="text-muted-foreground font-medium">Certificate (CR) #:</span>
            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
              {crNumber}
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="text-muted-foreground font-medium">Registration Expiry:</span>
            <span
              className={`font-bold ${
                isExpired
                  ? "text-destructive font-mono"
                  : isDueSoon
                  ? "text-amber-600 dark:text-amber-400 font-mono"
                  : "text-emerald-600 dark:text-emerald-400 font-mono"
              }`}
            >
              {formattedExpiry}
            </span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="text-muted-foreground font-medium">LTO District Office:</span>
            <span className="font-bold text-foreground">{districtOffice}</span>
          </div>
        </div>

        {/* Bottom Action Button */}
        <div className="pt-4 mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onViewScan}
            className="w-full h-9 text-xs font-semibold cursor-pointer border-border hover:bg-muted/60 transition-colors"
          >
            View Scanned LTO OR/CR
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
