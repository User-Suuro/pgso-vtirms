"use client";

import { Buildings, ShieldCheck, Clock, SealCheck } from "@phosphor-icons/react/dist/ssr";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import type { SystemSettings } from "@/types/settings.types";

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

  return (
    <Card className="border-border bg-card shadow-xs rounded-2xl overflow-hidden p-0">
      <CardHeader className="p-4 sm:p-6 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <Buildings className="size-5 text-primary" />
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              Provincial Compliance Authority
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Provincial Government of Camarines Norte • General Services Office
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground font-medium block">
              Active Regulatory Body:
            </span>
            <div className="flex items-center gap-1.5 font-bold text-foreground">
              <ShieldCheck className="size-4 text-emerald-600" />
              <span>Land Transportation Office (LTO) &amp; GSIS</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Registration renewal complies with Region V LTO Daet District Office.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
            <span className="text-muted-foreground font-medium block">
              Policy Standards:
            </span>
            <div className="flex items-center gap-1.5 font-bold text-foreground">
              <SealCheck className="size-4 text-primary" />
              <span>COA Circular &amp; Provincial Ordinance</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Disbursement vouchers require verified Certificate of Registration.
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
