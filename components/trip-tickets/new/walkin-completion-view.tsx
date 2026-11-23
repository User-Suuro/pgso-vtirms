"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Eye,
  Plus,
  Printer,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import type { WalkInDoneSummary } from "@/components/trip-tickets/new/walkin-wizard-types";

interface WalkinCompletionViewProps {
  summary: WalkInDoneSummary;
  onEncodeAnother: () => void;
}

export function WalkinCompletionView({
  summary,
  onEncodeAnother,
}: WalkinCompletionViewProps) {
  const reviewHref = summary.immediateDispatched
    ? `/trip-tickets/${encodeURIComponent(summary.primaryIdentifier)}`
    : `/trip-tickets/dispatch/${encodeURIComponent(summary.primaryIdentifier)}`;

  const printHref = summary.immediateDispatched
    ? `/trip-tickets/print/${encodeURIComponent(summary.primaryIdentifier)}`
    : "/trip-tickets/print";

  return (
    <div className="max-w-lg mx-auto py-4 sm:py-8 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/trip-tickets"
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-2xs"
        >
          <ArrowLeft className="size-3.5 text-muted-foreground" />
          <span>Back to TTP Queue</span>
        </Link>

        <div
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
            summary.immediateDispatched
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
              : "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
          }`}
        >
          <span
            className={`size-2 rounded-full ${
              summary.immediateDispatched ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          <span>
            {summary.immediateDispatched
              ? summary.isUrgent
                ? "Urgent Dispatched (Follow-Up TO Due)"
                : "Approved & RIS Issued"
              : "Saved Pending Signatures"}
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs space-y-5 text-center">
        <div
          className={`size-12 rounded-full text-white flex items-center justify-center mx-auto shadow-xs ${
            summary.immediateDispatched ? "bg-emerald-600" : "bg-primary"
          }`}
        >
          <Check className="size-6" />
        </div>

        <div className="space-y-1 max-w-sm mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {summary.immediateDispatched
              ? "Counter Request Issued"
              : "Saved for Physical Signatures"}
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {summary.immediateDispatched
              ? `Trip Ticket ${summary.tripTicketNumbers.join(", ")} issued with sequential RIS ${summary.risNumbers.join(", ")}.`
              : `Recorded under ${summary.requestNumbers.join(", ")}. Print slips for signatures and stamp RIS inside Review Queue when returned.`}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted/30 p-4 text-left text-xs divide-y divide-border/60">
          <div className="flex items-center justify-between py-2 first:pt-0 gap-3">
            <span className="text-muted-foreground font-medium">
              Trip Ticket Control No.
            </span>
            <span className="font-mono font-bold text-primary text-right">
              {summary.tripTicketNumbers.length > 0
                ? summary.tripTicketNumbers.join(", ")
                : summary.requestNumbers.join(", ")}
            </span>
          </div>
          <div className="flex items-center justify-between py-2 gap-3">
            <span className="text-muted-foreground font-medium">
              Sequential RIS No.
            </span>
            <span className="font-mono font-bold text-foreground text-right">
              {summary.risNumbers.length > 0
                ? summary.risNumbers.join(", ")
                : "Pending Stamping (0 RIS)"}
            </span>
          </div>
          <div className="flex items-center justify-between py-2 gap-3">
            <span className="text-muted-foreground font-medium">
              Authorization Ref
            </span>
            <span className="font-mono font-bold text-foreground text-right">
              {summary.travelOrderNo || (summary.isUrgent ? "Follow-Up TO Due" : "Counter Log")}
            </span>
          </div>
          <div className="flex items-start justify-between py-2 gap-3">
            <span className="text-muted-foreground font-medium shrink-0">
              Assigned Vehicle(s)
            </span>
            <div className="text-right font-bold text-foreground space-y-0.5">
              {summary.vehicleSummary.map((v, idx) => (
                <div key={idx}>{v}</div>
              ))}
            </div>
          </div>
          <div className="flex items-start justify-between py-2 gap-3">
            <span className="text-muted-foreground font-medium shrink-0">
              Assigned Driver(s)
            </span>
            <div className="text-right font-bold text-foreground space-y-0.5">
              {summary.driverSummary.map((d, idx) => (
                <div key={idx}>{d}</div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between py-2 last:pb-0 gap-3">
            <span className="text-muted-foreground font-medium">
              Fuel Requisition Total
            </span>
            <span className="font-bold text-foreground text-right font-mono">
              {summary.totalLiters.toFixed(1)} L &bull; ₱
              {summary.totalCost.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <Link
            href={reviewHref}
            className="w-full h-10 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors shadow-xs inline-flex items-center justify-center gap-2"
          >
            <Eye className="size-4" />
            <span>Open in PGSO Review Screen</span>
          </Link>

          <div className="relative flex items-center justify-center py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative bg-card px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Quick Options
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onEncodeAnother}
              className="h-10 text-xs font-bold gap-2 cursor-pointer"
            >
              <Plus className="size-4 text-primary" />
              <span>Encode Another Walk-In</span>
            </Button>

            <Link
              href={printHref}
              className="h-10 px-4 rounded-lg border border-border bg-card text-foreground hover:bg-muted text-xs font-bold transition-colors inline-flex items-center justify-center gap-2 shadow-2xs"
            >
              <Printer className="size-4 text-primary" />
              <span>Print Documents</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
