"use client";

import Link from "next/link";
import { Plus } from "@phosphor-icons/react/dist/ssr";

interface DriverHeaderProps {
  isReadOnly?: boolean;
  totalDrivers?: number;
}

export function DriverHeader({ isReadOnly = false, totalDrivers }: DriverHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
            Driver Management
          </h1>
          {typeof totalDrivers === "number" && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20 whitespace-nowrap shrink-0">
              {totalDrivers} {totalDrivers === 1 ? "Certified Driver" : "Certified Drivers"}
            </span>
          )}
          {isReadOnly && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground border border-border whitespace-nowrap shrink-0">
              View-Only • Roster &amp; Attendance Managed by Admin
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Certified PGSO motorpool and department chauffeurs, duty &amp; leave attendance logs, and schedules.
        </p>
      </div>

      {!isReadOnly ? (
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <Link
            href="/drivers/new"
            className="h-10 px-4 text-xs sm:text-sm font-semibold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs inline-flex items-center rounded-lg cursor-pointer transition-colors"
          >
            <Plus className="size-4" />
            <span>Register Certified Driver</span>
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <Link
            href="/dispatch"
            className="h-10 px-4 text-xs sm:text-sm font-semibold rounded-lg border border-border bg-card hover:bg-muted text-foreground inline-flex items-center transition-colors shadow-2xs"
          >
            Dispatch Schedule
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
