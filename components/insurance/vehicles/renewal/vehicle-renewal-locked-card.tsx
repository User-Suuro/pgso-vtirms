"use client";

import Link from "next/link";
import { ShieldCheck, Eye, Clock, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleRenewalLockedCardProps {
  vehicle: VehicleWithDetails;
  ltoDaysRemaining?: number;
  gsisDaysRemaining?: number;
  renewalWindowMonths?: number;
}

export function VehicleRenewalLockedCard({
  vehicle,
  ltoDaysRemaining,
  gsisDaysRemaining,
  renewalWindowMonths = 3,
}: VehicleRenewalLockedCardProps) {
  const renewalThresholdDays = renewalWindowMonths * 30;
  const reg = vehicle.latestRegistration;
  const ins = vehicle.latestInsurance;
  const isExemptLto = vehicle.ownershipType === "donated" || vehicle.status === "exempt_active";

  const ltoExpiryFormatted = isExemptLto
    ? "Perpetual (Donated Exempt)"
    : reg?.expiryDate
    ? new Date(reg.expiryDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Valid";

  const gsisExpiryFormatted = ins?.expiryDate
    ? new Date(ins.expiryDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Valid";

  return (
    <Card className="border-border bg-card shadow-2xs rounded-2xl overflow-hidden p-0">
      {/* Top Banner */}
      <div className="p-6 sm:p-8 border-b border-border bg-emerald-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <div className="size-14 rounded-2xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 flex items-center justify-center shrink-0 shadow-xs">
            <ShieldCheck className="size-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                Vehicle Documents Complete & Fully Compliant
              </h2>
              <Badge
                variant="outline"
                className="text-xs font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10 px-2.5 py-0.5"
              >
                No Renewal Required
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-2xl leading-relaxed">
              Official LTO registration credentials and GSIS insurance policies for{" "}
              <span className="font-bold text-foreground">{vehicle.plateNo}</span> are complete and active.
              Renewal is only permitted within {renewalWindowMonths} month{renewalWindowMonths === 1 ? "" : "s"} ({renewalThresholdDays} days) of expiration.
            </p>
          </div>
        </div>
      </div>

      <CardContent className="p-6 sm:p-8 space-y-6">
        {/* Compliance Breakdown Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* LTO Card */}
          <div className="p-4 sm:p-5 rounded-xl border border-border bg-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SealCheck className="size-4 text-emerald-600" />
                <h3 className="font-bold text-sm text-foreground">
                  LTO Registration Status
                </h3>
              </div>
              <Badge className="bg-emerald-600 text-white text-[11px] font-bold">
                Complete
              </Badge>
            </div>

            <div className="space-y-1.5 text-xs text-muted-foreground pt-1">
              <div className="flex justify-between py-1 border-b border-border/60">
                <span>Official Receipt (OR):</span>
                <span className="font-mono font-bold text-foreground">
                  {reg?.registrationOrNo || "Recorded on File"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60">
                <span>Certificate of Reg. (CR):</span>
                <span className="font-mono font-bold text-foreground">
                  {reg?.crNo || "Recorded on File"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60">
                <span>Emission OR:</span>
                <span className="font-mono font-bold text-foreground">
                  {reg?.emissionOrNo || "Recorded on File"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60">
                <span>Expiry Date:</span>
                <span className="font-semibold text-foreground">
                  {ltoExpiryFormatted}
                </span>
              </div>
              <div className="flex justify-between py-1 pt-2">
                <span>Validity Remaining:</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {isExemptLto
                    ? "Perpetual Deed (Exempt)"
                    : `${ltoDaysRemaining ?? "Valid"} Days Left (> ${renewalWindowMonths} month${renewalWindowMonths === 1 ? "" : "s"})`}
                </span>
              </div>
            </div>
          </div>

          {/* GSIS Card */}
          <div className="p-4 sm:p-5 rounded-xl border border-border bg-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600" />
                <h3 className="font-bold text-sm text-foreground">
                  GSIS Insurance Coverage
                </h3>
              </div>
              <Badge className="bg-emerald-600 text-white text-[11px] font-bold">
                Complete
              </Badge>
            </div>

            <div className="space-y-1.5 text-xs text-muted-foreground pt-1">
              <div className="flex justify-between py-1 border-b border-border/60">
                <span>Policy Number:</span>
                <span className="font-mono font-bold text-foreground">
                  {ins?.policyNo || "Recorded on File"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60">
                <span>Certificate of Cover (COC):</span>
                <span className="font-mono font-bold text-foreground">
                  {ins?.cocNo || "Recorded on File"}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/60">
                <span>Expiry Date:</span>
                <span className="font-semibold text-foreground">
                  {gsisExpiryFormatted}
                </span>
              </div>
              <div className="flex justify-between py-1 pt-2">
                <span>Validity Remaining:</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {gsisDaysRemaining ?? "Valid"} Days Left (&gt; {renewalWindowMonths} month{renewalWindowMonths === 1 ? "" : "s"})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Policy Guideline Box */}
        <div className="p-4 rounded-xl bg-muted/40 border border-border flex items-start gap-3">
          <Clock className="size-5 text-primary shrink-0 mt-0.5" />
          <div className="text-xs text-muted-foreground leading-relaxed">
            <span className="font-bold text-foreground">{renewalWindowMonths}-Month Renewal Policy: </span>
            Document renewal for provincial vehicles is permitted starting <strong>{renewalThresholdDays} days ({renewalWindowMonths} month{renewalWindowMonths === 1 ? "" : "s"}) prior</strong> to the scheduled document expiry. This policy prevents early municipal voucher releases and ensures compliance with Philippine LTO and GSIS government audit standards.
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
          <Link
            href="/vehicles"
            className={buttonVariants({
              variant: "outline",
              className: "h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer",
            })}
          >
            Back to Fleet Inventory
          </Link>

          <Link
            href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}`}
            className={buttonVariants({
              variant: "default",
              className: "font-bold h-10 px-5 shadow-sm cursor-pointer",
            })}
          >
            <Eye className="size-4 mr-2" />
            View Vehicle Profile
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
