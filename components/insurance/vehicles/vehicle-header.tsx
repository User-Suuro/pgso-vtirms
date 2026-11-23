"use client";

import Link from "next/link";
import { Plus, Calendar } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";

interface VehicleHeaderProps {
  totalCount?: number;
  isReadOnly?: boolean;
  showEventCalendar?: boolean;
}

export function VehicleHeader({
  totalCount,
  isReadOnly = false,
  showEventCalendar = true,
}: VehicleHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {isReadOnly ? "Fleet Vehicles" : "Vehicle Management"}
          </h1>
          {typeof totalCount === "number" && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-muted text-muted-foreground border border-border">
              {totalCount}
            </span>
          )}
          {isReadOnly && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground border border-border">
              View-Only • Registration Managed by IRP
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground">
          {isReadOnly
            ? "Check PGSO Central Pool units, department-assigned fleet compliance, tank carryovers, and per-vehicle dispatch schedules."
            : "Manage fleet inventory, acquisition categories, maintenance statuses, and registration records."}
        </p>
      </div>

      {!isReadOnly ? (
        <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
          {showEventCalendar && (
            <Link href="/event-calendar">
              <Button
                variant="outline"
                className="h-10 px-4 text-xs sm:text-sm font-semibold gap-2 border-border cursor-pointer shadow-2xs"
              >
                <Calendar className="size-4 text-primary" />
                <span>Event Calendar</span>
              </Button>
            </Link>
          )}

          <Link href="/vehicles/new">
            <Button className="h-10 px-5 text-xs sm:text-sm font-semibold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 shadow-xs cursor-pointer">
              <Plus className="size-4" />
              <span>Add Vehicle</span>
            </Button>
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <Link
            href="/dispatch"
            className="h-10 px-4 text-xs sm:text-sm font-semibold rounded-lg border border-border bg-card hover:bg-muted text-foreground inline-flex items-center gap-2 transition-colors shadow-2xs"
          >
            <Calendar className="size-4 text-primary" />
            <span>Trip Tickets Calendar</span>
          </Link>
          <Link
            href="/trip-tickets/new"
            className="h-10 px-4 text-xs sm:text-sm font-semibold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs inline-flex items-center rounded-lg cursor-pointer transition-colors"
          >
            <Plus className="size-4" />
            <span>New Walk-In Request</span>
          </Link>
        </div>
      )}
    </div>
  );
}

