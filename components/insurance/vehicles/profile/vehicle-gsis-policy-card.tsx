"use client";

import Image from "next/image";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleGsisPolicyCardProps {
  vehicle: VehicleWithDetails;
  onViewCertificate: () => void;
}

export function VehicleGsisPolicyCard({ vehicle, onViewCertificate }: VehicleGsisPolicyCardProps) {
  const ins = vehicle.latestInsurance;

  let formattedExpiry = "None recorded";
  let isExpired = false;
  let isDueSoon = false;

  if (ins?.expiryDate) {
    const parsed = new Date(ins.expiryDate);
    if (!isNaN(parsed.getTime())) {
      formattedExpiry = parsed.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
    } else {
      formattedExpiry = ins.expiryDate;
    }
  }

  if (ins?.status === "expired" || (ins?.daysRemaining !== undefined && ins.daysRemaining <= 0)) {
    isExpired = true;
  } else if (ins?.status === "expiring_soon" || (ins?.daysRemaining !== undefined && ins.daysRemaining <= 30)) {
    isDueSoon = true;
  }

  const policyNumber = ins?.policyNo || "None recorded";
  const coverageType = "Comprehensive + CTPL";
  const insuredSum = ins?.gsisAmount ? `PHP ${Number(ins.gsisAmount).toLocaleString()}` : "—";

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden flex flex-col h-full">
      {/* Card Header */}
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
            GSIS Insurance Policy
          </CardTitle>
        </div>

        {/* Status Badge */}
        {isExpired ? (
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

          <div className="flex items-center justify-between py-2">
            <span className="text-muted-foreground font-medium">Insured Sum:</span>
            <span className="font-mono font-bold text-foreground">{insuredSum}</span>
          </div>
        </div>

        {/* Bottom Action Button */}
        <div className="pt-4 mt-2">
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
