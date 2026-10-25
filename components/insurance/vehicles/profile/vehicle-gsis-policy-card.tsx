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

interface VehicleGsisPolicyCardProps {
  vehicle: VehicleWithDetails;
  onViewCertificate: () => void;
}

export function VehicleGsisPolicyCard({ vehicle, onViewCertificate }: VehicleGsisPolicyCardProps) {
  const ins = vehicle.latestInsurance;
  const isPending = ins?.documentStatus === "pending_documents";
  const activeRecord = isPending ? (vehicle.expiringInsurance || ins) : ins;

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

  const policyNumber = activeRecord?.policyNo || "None recorded";
  const coverageType = "Comprehensive + CTPL";

  // Clean numerical parsing for insured sum to prevent NaN
  let insuredSum = "—";
  if (activeRecord?.gsisAmount) {
    const numericVal = parseFloat(String(activeRecord.gsisAmount).replace(/[^0-9.]/g, ""));
    if (!isNaN(numericVal)) {
      insuredSum = `PHP ${numericVal.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    } else {
      insuredSum = String(activeRecord.gsisAmount);
    }
  }

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden flex flex-col h-full">
      {/* Card Header */}
      <CardHeader className="p-4 sm:p-6 border-b border-border bg-muted/20 flex flex-row items-center justify-between gap-2">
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
            GSIS Insurance Policy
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
              Active Policy
            </Badge>
          )}
        </div>
      </CardHeader>

      {/* Card Body: Specification Rows */}
      <CardContent className="p-4 sm:p-6 flex-1 flex flex-col justify-between text-xs divide-y divide-border/60">
        <div className="space-y-0 divide-y divide-border/60">
          <div className="flex items-center justify-between py-2 first:pt-0">
            <span className="text-muted-foreground font-medium">Policy Number:</span>
            <span className="font-mono font-bold text-foreground">
              {policyNumber}
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Coverage Type:</span>
            <span className="font-bold text-foreground">{coverageType}</span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Policy Expiry:</span>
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
            <span className="text-muted-foreground font-medium">Insured Sum:</span>
            <span className="font-mono font-bold text-foreground">{insuredSum}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 mt-2 flex flex-col gap-2">
          {canRenew && (
            <Link
              href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/renewal?type=gsis`}
              onClick={() => startRouteProgress()}
              className={cn(
                buttonVariants({ variant: "default", size: "sm" }),
                "w-full h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs"
              )}
            >
              <ArrowsClockwise className="size-3.5 shrink-0" />
              {isPending ? "Continue Renewal" : "Renew Policy"}
            </Link>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={onViewCertificate}
            className="w-full h-8 text-xs font-semibold cursor-pointer border-border hover:bg-muted/60 transition-colors"
          >
            View GSIS Policy Certificate
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

