"use client";

import { useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Search,
  FileText,
  ShieldCheck,
  Layers,
  CalendarDays,
  ListFilter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { getWeekDays } from "@/components/vehicles/calendar/calendar-utils";
import type { CalendarViewMode, CalendarFilterType } from "@/types/calendar.types";

interface VehicleCalendarHeaderProps {
  currentDate: Date;
  viewMode: CalendarViewMode;
  filterType: CalendarFilterType;
  searchQuery: string;
  totalEventsCount: number;
  ltoCount: number;
  gsisCount: number;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onViewModeChange: (mode: CalendarViewMode) => void;
  onFilterChange: (filter: CalendarFilterType) => void;
  onSearchChange: (query: string) => void;
}

export function VehicleCalendarHeader({
  currentDate,
  viewMode,
  filterType,
  searchQuery,
  totalEventsCount,
  ltoCount,
  gsisCount,
  onPrev,
  onNext,
  onToday,
  onViewModeChange,
  onFilterChange,
  onSearchChange,
}: VehicleCalendarHeaderProps) {
  // Title formatting depending on viewMode (displays week date range for week view)
  const displayTitle = useMemo(() => {
    if (viewMode === "week") {
      const weekDays = getWeekDays(currentDate);
      const start = weekDays[0];
      const end = weekDays[6];
      if (start.getMonth() === end.getMonth()) {
        return `${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${end.getDate()}, ${end.getFullYear()}`;
      }
      return `${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
    }
    return currentDate.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [currentDate, viewMode]);

  return (
    <div className="space-y-4">
      {/* Top Bar: Date Title, Navigation Controls, and View Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card border border-border p-4 rounded-xl shadow-xs">
        {/* Left: Navigation and Month Title */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 border border-border rounded-lg p-1 bg-muted/20">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 cursor-pointer text-muted-foreground hover:text-foreground"
              onClick={onPrev}
              title="Previous"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 cursor-pointer text-muted-foreground hover:text-foreground"
              onClick={onNext}
              title="Next"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <Button
            type="button"
            variant="outline"
            className="h-8 px-3 text-xs font-semibold cursor-pointer border-border"
            onClick={onToday}
          >
            Today
          </Button>

          <div className="flex items-center gap-2 pl-2">
            <h2 className="text-lg md:text-xl font-bold tracking-tight text-foreground">
              {displayTitle}
            </h2>
            <Badge variant="secondary" className="font-mono text-xs px-2 py-0.5 font-semibold">
              {totalEventsCount} {totalEventsCount === 1 ? "Event" : "Events"}
            </Badge>
          </div>
        </div>

        {/* Right: View Mode Switcher (Month / Week / Agenda) */}
        <div className="flex items-center gap-1 border border-border rounded-lg p-1 bg-muted/20 self-start md:self-auto">
          <button
            type="button"
            onClick={() => onViewModeChange("month")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "month"
                ? "bg-background text-foreground shadow-xs border border-border/80"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CalendarIcon className="size-3.5" />
            <span>Month</span>
          </button>

          <button
            type="button"
            onClick={() => onViewModeChange("week")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "week"
                ? "bg-background text-foreground shadow-xs border border-border/80"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CalendarDays className="size-3.5" />
            <span>Week</span>
          </button>

          <button
            type="button"
            onClick={() => onViewModeChange("agenda")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === "agenda"
                ? "bg-background text-foreground shadow-xs border border-border/80"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ListFilter className="size-3.5" />
            <span>Agenda</span>
          </button>
        </div>
      </div>

      {/* Sub Bar: Search Input and Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Filter Pills */}
        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onFilterChange("all")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
              filterType === "all"
                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                : "bg-card text-muted-foreground border-border hover:bg-muted/50 hover:text-foreground"
            }`}
          >
            <Layers className="size-3.5" />
            <span>All Expirations</span>
            <span
              className={`ml-1 text-[11px] px-1.5 py-0.2 rounded-full ${
                filterType === "all" ? "bg-primary-foreground/20 text-white" : "bg-muted text-muted-foreground"
              }`}
            >
              {totalEventsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onFilterChange("lto")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
              filterType === "lto"
                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                : "bg-card text-muted-foreground border-border hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-blue-400"
            }`}
          >
            <FileText className="size-3.5" />
            <span>LTO Registration</span>
            <span
              className={`ml-1 text-[11px] px-1.5 py-0.2 rounded-full ${
                filterType === "lto" ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
              }`}
            >
              {ltoCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onFilterChange("gsis")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
              filterType === "gsis"
                ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                : "bg-card text-muted-foreground border-border hover:bg-purple-500/10 hover:text-purple-600 dark:hover:text-purple-400"
            }`}
          >
            <ShieldCheck className="size-3.5" />
            <span>GSIS Insurance</span>
            <span
              className={`ml-1 text-[11px] px-1.5 py-0.2 rounded-full ${
                filterType === "gsis" ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
              }`}
            >
              {gsisCount}
            </span>
          </button>
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            placeholder="Search plate, model, office..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 text-xs bg-card border-border rounded-lg"
          />
        </div>
      </div>
    </div>
  );
}
