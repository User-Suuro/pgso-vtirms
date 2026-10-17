"use client";

import { Calendar, GridFour } from "@phosphor-icons/react/dist/ssr";

export type EventCalendarPageViewMode = "matrix" | "calendar";

interface EventCalendarHeaderProps {
  viewMode: EventCalendarPageViewMode;
  onViewModeChange: (mode: EventCalendarPageViewMode) => void;
}

export function EventCalendarHeader({
  viewMode,
  onViewModeChange,
}: EventCalendarHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Registration & Insurance Validity Schedules
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
          LTO renewal cycles organized by plate ending digits (1–0). Click any row to expand the specific vehicles due for renewal.
        </p>
      </div>

      {/* View Switcher Controls */}
      <div className="flex items-center gap-1 border border-border rounded-lg p-1 bg-muted/20 self-start sm:self-auto shrink-0">
        <button
          type="button"
          onClick={() => onViewModeChange("matrix")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            viewMode === "matrix"
              ? "bg-background text-foreground shadow-xs border border-border/80"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <GridFour className="size-3.5" />
          <span>Validity Matrix</span>
        </button>

        <button
          type="button"
          onClick={() => onViewModeChange("calendar")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            viewMode === "calendar"
              ? "bg-background text-foreground shadow-xs border border-border/80"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Calendar className="size-3.5" />
          <span>Event Calendar</span>
        </button>
      </div>
    </div>
  );
}
