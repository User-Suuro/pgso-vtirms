"use client";

import Link from "next/link";
import { ClipboardText, Download, CaretRight, ChartBar } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { exportCsvAndOpenPrintTab } from "@/lib/export-print";
import { toast } from "@/lib/toast";
import type { AuditEventItem } from "@/types/audit.types";

interface AuditHeaderProps {
  events?: AuditEventItem[];
}

export function AuditHeader({ events = [] }: AuditHeaderProps) {
  function handleExport() {
    if (events.length === 0) {
      toast.info("No Audit Events to Export", {
        description: "There are currently no recorded audit entries.",
      });
      return;
    }

    const headers = ["Event ID", "Timestamp", "Module", "Severity", "Action", "Performed By", "Target Entity", "Details"];
    const rows = events.map((event) => [
      event.id,
      event.timestamp,
      event.module,
      event.severity,
      event.action,
      event.performedBy,
      event.targetEntity,
      event.details,
    ]);

    const { openedPrintTab } = exportCsvAndOpenPrintTab({
      filename: `pgso-vtirms-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      title: "System Audit Reports & Security Ledger",
      subtitle: `${events.length} recorded administrative and compliance operations`,
      headers,
      rows,
      orientation: "landscape",
    });

    if (openedPrintTab) {
      toast.success("Audit Report Preview Opened", {
        description: `Opened ${events.length} audit log records in a new tab with Download PDF and Download CSV options.`,
      });
    } else {
      toast.info("Pop-ups Blocked", {
        description: "Allow pop-ups for this site to open the audit report preview tab.",
      });
    }
  }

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

          <Button
            type="button"
            variant="outline"
            onClick={handleExport}
            className="h-10 px-4 text-xs font-semibold gap-2 border-border bg-card hover:bg-muted text-foreground cursor-pointer shrink-0"
          >
            <Download className="size-4" />
            <span>Export Report</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
