"use client";

import Link from "next/link";
import { Plus, Calendar } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";

interface VehicleHeaderProps {
  isReadOnly?: boolean;
}

export function VehicleHeader({ isReadOnly = false }: VehicleHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Vehicle Management
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Manage fleet inventory, acquisition categories, maintenance statuses, and registration records.
        </p>
      </div>

      {!isReadOnly && (
        <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
          <Link href="/event-calendar">
            <Button
              variant="outline"
              className="h-10 px-4 text-xs sm:text-sm font-semibold gap-2 border-border cursor-pointer shadow-2xs"
            >
              <Calendar className="size-4 text-primary" />
              <span>Event Calendar</span>
            </Button>
          </Link>

          <Link href="/vehicles/new">
            <Button className="h-10 px-5 text-xs sm:text-sm font-semibold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 shadow-xs cursor-pointer">
              <Plus className="size-4" />
              <span>Add Vehicle</span>
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}

