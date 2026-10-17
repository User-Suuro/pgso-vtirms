"use client";

import Link from "next/link";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";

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

      <div className="flex items-center gap-2.5 shrink-0">
        <Link
          href="/trip-tickets/new"
          className="inline-flex items-center justify-center h-10 px-4 text-xs sm:text-sm font-semibold rounded-md bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-2xs transition-colors"
        >
          <Plus className="size-4" />
          <span>New Trip Ticket</span>
        </Link>
      </div>
    </div>
  );
}
