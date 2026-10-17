"use client";

import Link from "next/link";
import { Sliders, Shield } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";

export function SettingsHeader() {
  return (
    <div className="space-y-4">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link href="/dashboard" className="hover:text-foreground transition-colors">
          Dashboard
        </Link>
        <span>/</span>
        <span className="font-semibold text-foreground">System Settings</span>
      </nav>

      {/* Main Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="size-12 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0 shadow-2xs">
            <Sliders className="size-6" />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                System &amp; Compliance Settings
              </h1>
              <Badge
                variant="outline"
                className="bg-primary/10 text-primary border-primary/20 text-[11px] font-semibold"
              >
                Administrator Only
              </Badge>
            </div>

            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Configure provincial vehicle compliance thresholds, document renewal advance windows, and operational policies.
            </p>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 px-3.5 py-2 rounded-xl border border-border shrink-0">
          <Shield className="size-4 text-emerald-600 shrink-0" />
          <span>Provincial General Services Office (PGSO)</span>
        </div>
      </div>
    </div>
  );
}
