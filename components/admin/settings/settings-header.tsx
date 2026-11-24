"use client";

import Link from "next/link";
import { Sliders, Shield, CaretRight } from "@phosphor-icons/react/dist/ssr";

export function SettingsHeader() {
  return (
    <div className="space-y-4">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
        <Link href="/dashboard" className="font-medium text-primary hover:underline transition-colors">
          Dashboard
        </Link>
        <CaretRight className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="font-semibold text-foreground">System Settings</span>
      </nav>

      {/* Main Header Card */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="size-10 rounded-lg bg-muted text-muted-foreground border border-border flex items-center justify-center shrink-0">
              <Sliders className="size-5" />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
                  System Settings &amp; Compliance Configuration
                </h1>
                <span className="text-[11px] font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-md border border-border">
                  Administrator Only
                </span>
              </div>

              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Manage Tuesday Daet fuel rates, LTO/GSIS renewal windows, convoy vehicle limits per Travel Order, and account inactivity rules.
              </p>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 px-3.5 py-2 rounded-lg border border-border shrink-0">
            <Shield className="size-4 text-emerald-600 shrink-0" />
            <span>Provincial General Services Office (PGSO)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
