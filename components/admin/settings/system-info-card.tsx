"use client";

import { Buildings, ShieldCheck, Clock, SealCheck, HardDrives } from "@phosphor-icons/react/dist/ssr";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  type SystemSettings,
  DEFAULT_MAX_CONVOY_VEHICLES,
  DEFAULT_NEXT_RIS_COUNTER,
  DEFAULT_LIQUIDATION_VARIANCE_PERCENT,
  DEFAULT_EMERGENCY_GRACE_DAYS,
} from "@/types/settings.types";

interface SystemInfoCardProps {
  settings: SystemSettings;
}

export function SystemInfoCard({ settings }: SystemInfoCardProps) {
  const lastUpdatedFormatted = settings.updatedAt
    ? new Date(settings.updatedAt).toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "System Default Initialized";

  const nextRisCounter = settings.nextRisCounter ?? DEFAULT_NEXT_RIS_COUNTER;
  const variancePct = settings.liquidationVariancePercent ?? DEFAULT_LIQUIDATION_VARIANCE_PERCENT;
  const emergencyGraceDays = settings.emergencyGraceDays ?? DEFAULT_EMERGENCY_GRACE_DAYS;
  const maxConvoyVehicles = settings.maxConvoyVehicles ?? DEFAULT_MAX_CONVOY_VEHICLES;

  return (
    <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
      <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border bg-card">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-muted text-muted-foreground border border-border flex items-center justify-center shrink-0">
            <Buildings className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              Operational Rules &amp; Compliance Authority
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-1">
              Provincial Government of Camarines Norte • PGSO Dispatch &amp; Workstation Policy Telemetry
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 pt-6 pb-6 space-y-5 text-xs">
        {/* PGSO Dispatch & COA Policy Baseline */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <p className="text-muted-foreground font-medium">Next RIS Sequence</p>
            <p className="font-bold text-foreground font-mono">#{nextRisCounter}</p>
            <p className="text-[11px] text-muted-foreground">Auto-stamped by PGSO only</p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <p className="text-muted-foreground font-medium">Convoy Vehicle Cap</p>
            <p className="font-bold text-foreground font-mono">
              {maxConvoyVehicles} {maxConvoyVehicles === 1 ? "Unit" : "Units"} / TO
            </p>
            <p className="text-[11px] text-muted-foreground">
              {maxConvoyVehicles === 1
                ? "Single-unit policy active"
                : "Bounded by live motorpool"}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <p className="text-muted-foreground font-medium">Liquidation Variance</p>
            <p className="font-bold text-foreground font-mono">±{variancePct}%</p>
            <p className="text-[11px] text-muted-foreground">COA itinerary leg audit threshold</p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
            <p className="text-muted-foreground font-medium">Emergency TO Grace</p>
            <p className="font-bold text-foreground font-mono">{emergencyGraceDays} Working Day</p>
            <p className="text-[11px] text-muted-foreground">Locks close-out without signed TO</p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1 col-span-2 sm:col-span-1">
            <p className="text-muted-foreground font-medium">Civilian Lending</p>
            <p className="font-bold text-emerald-700 dark:text-emerald-400">● GO Endorsement</p>
            <p className="text-[11px] text-muted-foreground">Governor/PA approval required</p>
          </div>
        </div>

        {/* Regulatory & Host Info */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground font-medium block">
              Active Regulatory Body:
            </span>
            <div className="flex items-center gap-1.5 font-bold text-foreground">
              <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
              <span>LTO Region V &amp; GSIS</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Daet District Office registration &amp; policy renewals.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground font-medium block">
              Policy Standards:
            </span>
            <div className="flex items-center gap-1.5 font-bold text-foreground">
              <SealCheck className="size-4 text-muted-foreground shrink-0" />
              <span>COA Form 48 &amp; Ordinance</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Verified CR &amp; historical Tuesday fuel snapshots locked.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground font-medium block">
              Workstation Node:
            </span>
            <div className="flex items-center gap-1.5 font-bold text-foreground font-mono">
              <HardDrives className="size-4 text-muted-foreground shrink-0" />
              <span>PGSO-WORKSTATION-01</span>
            </div>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
              ● MySQL 8.4 • Tailscale Gateway
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-border text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Clock className="size-3.5" />
            <span>Last Settings Update:</span>
            <strong className="text-foreground font-semibold">{lastUpdatedFormatted}</strong>
          </div>
          <span className="text-[11px]">PGSO-VTIRMS v0.1.0</span>
        </div>
      </CardContent>
    </Card>
  );
}
