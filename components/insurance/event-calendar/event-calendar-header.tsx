"use client";

import Link from "next/link";
import { Calendar, FileText, GridFour, Plus } from "@phosphor-icons/react/dist/ssr";

export type EventCalendarPageViewMode = "calendar" | "matrix" | "transmittal";

interface EventCalendarHeaderProps {
  viewMode: EventCalendarPageViewMode;
  onViewModeChange: (mode: EventCalendarPageViewMode) => void;
  renewalHref?: string;
  readOnly?: boolean;
}

export function EventCalendarHeader({
  viewMode,
  onViewModeChange,
  renewalHref = "/vehicles",
  readOnly = false,
}: EventCalendarHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-1">
      <div className="space-y-1 min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Registration &amp; Insurance Validity Schedules
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground truncate">
          Track LTO plate-ending renewal cycles and GSIS policy expirations.
        </p>
      </div>

      {/* View Switcher & Process Renewal Controls */}
      <div className="flex items-center flex-wrap gap-2.5 self-start lg:self-auto shrink-0">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-muted border border-border shadow-2xs">
          <button
            type="button"
            onClick={() => onViewModeChange("calendar")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
              viewMode === "calendar"
                ? "bg-card text-foreground font-bold shadow-xs"
                : "text-muted-foreground hover:text-foreground font-semibold"
            }`}
          >
            <Calendar className={`size-3.5 ${viewMode === "calendar" ? "text-primary" : ""}`} />
            <span>Event Calendar</span>
          </button>

          <button
            type="button"
            onClick={() => onViewModeChange("matrix")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
              viewMode === "matrix"
                ? "bg-card text-foreground font-bold shadow-xs"
                : "text-muted-foreground hover:text-foreground font-semibold"
            }`}
          >
            <GridFour className={`size-3.5 ${viewMode === "matrix" ? "text-primary" : ""}`} />
            <span>Validity Matrix</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              onClick={() => onViewModeChange("transmittal")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                viewMode === "transmittal"
                  ? "bg-card text-foreground font-bold shadow-xs"
                  : "text-muted-foreground hover:text-foreground font-semibold"
              }`}
            >
              <FileText className={`size-3.5 ${viewMode === "transmittal" ? "text-primary" : ""}`} />
              <span>GSIS Transmittal</span>
            </button>
          )}
        </div>

        {!readOnly && (
          <Link
            href={renewalHref}
            className="h-9 px-4 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
          >
            <Plus className="size-3.5" />
            <span>Process Renewal</span>
          </Link>
        )}
      </div>
    </div>
  );
}
