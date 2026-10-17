"use client";

import Link from "next/link";
import { ClipboardText, Download } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";

export function AuditHeader() {
  function handleExport() {
    toast.success("Audit Log Exported", {
      description: "Downloaded CSV compliance audit report for provincial archives.",
    });
  }

  return (
    <div className="space-y-3">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs text-muted-foreground"
      >
        <Link href="/dashboard" className="hover:text-foreground transition-colors">
          Dashboard
        </Link>
        <span>/</span>
        <span className="font-semibold text-foreground">Audit Reports</span>
      </nav>

      {/* Title & Action Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="size-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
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

        <Button
          type="button"
          variant="outline"
          onClick={handleExport}
          className="h-10 px-5 text-xs font-semibold gap-2 border-border bg-card hover:bg-muted text-foreground cursor-pointer shrink-0"
        >
          <Download className="size-4" />
          <span>Export Audit Log (CSV)</span>
        </Button>
      </div>
    </div>
  );
}
