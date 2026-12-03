"use client";

import Link from "next/link";
import { ClipboardText, CaretRight, ChartBar } from "@phosphor-icons/react/dist/ssr";

export function AuditHeader() {
  return (
    <div className="space-y-3">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground"
      >
        <Link href="/dashboard" className="font-semibold text-muted-foreground hover:text-foreground transition-colors">
          Dashboard
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="font-bold text-foreground">Audit Reports</span>
      </nav>

      {/* Title & Action Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="size-10 rounded-xl bg-muted text-muted-foreground border border-border flex items-center justify-center shrink-0">
            <ClipboardText className="size-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
              System Audit Reports
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Immutable ledger of administrative actions, user provisioning, requester offices, and compliance operations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <Link
            href="/audit-reports/coa"
            className="inline-flex items-center gap-2 h-10 px-4 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs transition-colors"
          >
            <ChartBar className="size-4" />
            <span>COA Fuel &amp; Operations Report</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
