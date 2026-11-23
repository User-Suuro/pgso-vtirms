"use client";

import Link from "next/link";
import {
  CaretRight,
  ChartBar,
  ClipboardText,
  Download,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";

interface CoaHeaderProps {
  onExportCsv: () => void;
}

export function CoaHeader({ onExportCsv }: CoaHeaderProps) {
  function handleExportClick() {
    onExportCsv();
    toast.success("COA Compliance Report Exported", {
      description: "Downloaded CSV ledger formatted for COA Circular 75-6 review.",
    });
  }

  return (
    <div className="space-y-4">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground"
      >
        <Link
          href="/dashboard"
          className="font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          Dashboard
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
        <Link
          href="/audit-reports"
          className="font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          Audit Reports
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="font-bold text-foreground">COA Fleet Compliance</span>
      </nav>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="size-10 rounded-xl bg-muted text-muted-foreground border border-border flex items-center justify-center shrink-0">
            <ChartBar className="size-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
                COA Fuel &amp; Operations Reports
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20 whitespace-nowrap">
                COA Circular 75-6
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Official provincial fleet fuel consumption, statutory LTO/GSIS renewal forecasts, office dispatch frequency, and driver operational logs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <Link
            href="/audit-reports"
            className="inline-flex items-center gap-2 h-10 px-4 text-xs font-semibold rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors"
          >
            <ClipboardText className="size-4 text-muted-foreground" />
            <span>View Security Event Logs</span>
          </Link>

          <Button
            type="button"
            onClick={handleExportClick}
            className="h-10 px-4 text-xs font-semibold gap-2 cursor-pointer"
          >
            <Download className="size-4" />
            <span>Batch Export CSV</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
