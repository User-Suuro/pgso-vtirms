"use client";

import Link from "next/link";
import { UserCheck, Plus } from "@phosphor-icons/react/dist/ssr";

interface DriverHeaderProps {
  isReadOnly?: boolean;
}

export function DriverHeader({ isReadOnly = false }: DriverHeaderProps) {
  return (
    <div className="space-y-4">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs text-muted-foreground"
      >
        <Link href="/dashboard" className="hover:text-foreground transition-colors">
          Dashboard
        </Link>
        <span>/</span>
        <span className="font-semibold text-foreground">Driver Management</span>
      </nav>

      {/* Title & Action Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="size-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
            <UserCheck className="size-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
              Driver Management
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Certified PGSO motorpool and provincial department chauffeurs authorized for trip dispatches.
            </p>
          </div>
        </div>

        {!isReadOnly && (
          <div className="flex items-center gap-2.5">
            <Link
              href="/drivers/new"
              className="h-10 px-5 text-xs font-bold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm inline-flex items-center rounded-md cursor-pointer shrink-0"
            >
              <Plus className="size-4" />
              <span>Register Certified Driver</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
