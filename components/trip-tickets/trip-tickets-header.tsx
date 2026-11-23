"use client";

import Link from "next/link";
import { Plus, Printer } from "@phosphor-icons/react/dist/ssr";

export function TripTicketsHeader() {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Trip Tickets Management
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Review incoming travel bundles, assign pool assets, verify borrowed vehicle attachments, and authorize RIS fuel.
        </p>
      </div>

      <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
        <Link
          href="/trip-tickets/print"
          className="inline-flex items-center justify-center h-10 px-3.5 text-xs sm:text-sm font-semibold rounded-lg border border-border bg-card hover:bg-muted text-foreground gap-1.5 cursor-pointer shadow-2xs transition-colors"
        >
          <Printer className="size-4 text-primary" />
          <span>Print Slips</span>
        </Link>
        <Link
          href="/trip-tickets/new"
          className="inline-flex items-center justify-center h-10 px-4 text-xs sm:text-sm font-semibold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-xs transition-colors"
        >
          <Plus className="size-4" />
          <span>New Walk-In Request</span>
        </Link>
      </div>
    </div>
  );
}
