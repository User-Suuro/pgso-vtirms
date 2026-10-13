"use client";

import { useState, useMemo } from "react";
import { extractExpirationEvents, getWeekDays } from "@/components/vehicles/calendar/calendar-utils";
import { VehicleCalendarHeader } from "@/components/vehicles/calendar/vehicle-calendar-header";
import { VehicleCalendarMonthView } from "@/components/vehicles/calendar/vehicle-calendar-month-view";
import { VehicleCalendarWeekView } from "@/components/vehicles/calendar/vehicle-calendar-week-view";
import { VehicleCalendarAgendaView } from "@/components/vehicles/calendar/vehicle-calendar-agenda-view";
import { VehicleEventDetailsDialog } from "@/components/vehicles/calendar/vehicle-event-details-dialog";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import type { CalendarViewMode, CalendarFilterType, CalendarExpirationEvent } from "@/types/calendar.types";

interface VehicleCalendarViewProps {
  vehicles: VehicleWithDetails[];
}

export function VehicleCalendarView({ vehicles }: VehicleCalendarViewProps) {
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [filterType, setFilterType] = useState<CalendarFilterType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<CalendarExpirationEvent | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  // 1. Extract all expiration events from vehicles
  const allEvents = useMemo(() => {
    return extractExpirationEvents(vehicles);
  }, [vehicles]);

  // 2. Filter events by type (all/lto/gsis) and search query
  const filteredEvents = useMemo(() => {
    return allEvents.filter((ev) => {
      // Type filter
      if (filterType === "lto" && ev.type !== "lto") return false;
      if (filterType === "gsis" && ev.type !== "gsis") return false;

      // Search filter
      if (searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase();
        const matchesPlate = ev.plateNo.toLowerCase().includes(query);
        const matchesModel = ev.model.toLowerCase().includes(query);
        const matchesBrand = ev.brand.toLowerCase().includes(query);
        const matchesOffice = ev.assignedOffice.toLowerCase().includes(query);
        const matchesDoc = ev.documentNo?.toLowerCase().includes(query);

        if (!matchesPlate && !matchesModel && !matchesBrand && !matchesOffice && !matchesDoc) {
          return false;
        }
      }

      return true;
    });
  }, [allEvents, filterType, searchQuery]);

  // Active month agenda events: dynamically updates when month changes
  const monthAgendaEvents = useMemo(() => {
    const y = currentDate.getFullYear();
    const m = currentDate.getMonth();
    return filteredEvents.filter((ev) => {
      return ev.date.getFullYear() === y && ev.date.getMonth() === m;
    });
  }, [filteredEvents, currentDate]);

  // Event count matching currently active timeframe (week range or month)
  const currentViewEventsCount = useMemo(() => {
    if (viewMode === "week") {
      const weekDays = getWeekDays(currentDate);
      const start = new Date(weekDays[0].getFullYear(), weekDays[0].getMonth(), weekDays[0].getDate()).getTime();
      const end = new Date(weekDays[6].getFullYear(), weekDays[6].getMonth(), weekDays[6].getDate(), 23, 59, 59).getTime();
      return filteredEvents.filter((ev) => {
        const t = ev.date.getTime();
        return t >= start && t <= end;
      }).length;
    }
    const y = currentDate.getFullYear();
    const m = currentDate.getMonth();
    return filteredEvents.filter((ev) => {
      return ev.date.getFullYear() === y && ev.date.getMonth() === m;
    }).length;
  }, [filteredEvents, currentDate, viewMode]);

  // Counts for header badges matching the active timeframe
  const { currentLtoCount, currentGsisCount } = useMemo(() => {
    let list: CalendarExpirationEvent[] = [];
    if (viewMode === "week") {
      const weekDays = getWeekDays(currentDate);
      const start = new Date(weekDays[0].getFullYear(), weekDays[0].getMonth(), weekDays[0].getDate()).getTime();
      const end = new Date(weekDays[6].getFullYear(), weekDays[6].getMonth(), weekDays[6].getDate(), 23, 59, 59).getTime();
      list = allEvents.filter((ev) => {
        const t = ev.date.getTime();
        return t >= start && t <= end;
      });
    } else {
      const y = currentDate.getFullYear();
      const m = currentDate.getMonth();
      list = allEvents.filter((ev) => ev.date.getFullYear() === y && ev.date.getMonth() === m);
    }
    return {
      currentLtoCount: list.filter((ev) => ev.type === "lto").length,
      currentGsisCount: list.filter((ev) => ev.type === "gsis").length,
    };
  }, [allEvents, currentDate, viewMode]);

  // Navigation handlers
  function handlePrev() {
    if (viewMode === "week") {
      const prevWeek = new Date(currentDate);
      prevWeek.setDate(currentDate.getDate() - 7);
      setCurrentDate(prevWeek);
    } else {
      const prevMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
      setCurrentDate(prevMonth);
    }
  }

  function handleNext() {
    if (viewMode === "week") {
      const nextWeek = new Date(currentDate);
      nextWeek.setDate(currentDate.getDate() + 7);
      setCurrentDate(nextWeek);
    } else {
      const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
      setCurrentDate(nextMonth);
    }
  }

  function handleToday() {
    setCurrentDate(new Date());
  }

  function handleSelectEvent(event: CalendarExpirationEvent) {
    setSelectedEvent(event);
    setIsDetailsOpen(true);
  }

  // Smart view mode switcher: when switching to week view, auto-anchor to a week with events if current week is empty
  function handleViewModeChange(newMode: CalendarViewMode) {
    if (newMode === "week") {
      const weekDays = getWeekDays(currentDate);
      const start = new Date(weekDays[0].getFullYear(), weekDays[0].getMonth(), weekDays[0].getDate()).getTime();
      const end = new Date(weekDays[6].getFullYear(), weekDays[6].getMonth(), weekDays[6].getDate(), 23, 59, 59).getTime();
      const hasEventsInCurrentWeek = filteredEvents.some((ev) => {
        const t = ev.date.getTime();
        return t >= start && t <= end;
      });

      if (!hasEventsInCurrentWeek) {
        // Find first event in the active month
        const y = currentDate.getFullYear();
        const m = currentDate.getMonth();
        const firstEventInMonth = filteredEvents.find(
          (ev) => ev.date.getFullYear() === y && ev.date.getMonth() === m
        );
        if (firstEventInMonth) {
          setCurrentDate(firstEventInMonth.date);
        }
      }
    }
    setViewMode(newMode);
  }

  function handleSwitchToWeek(date: Date) {
    setCurrentDate(date);
    setViewMode("week");
  }

  return (
    <div className="space-y-4">
      {/* Calendar Header with Controls */}
      <VehicleCalendarHeader
        currentDate={currentDate}
        viewMode={viewMode}
        filterType={filterType}
        searchQuery={searchQuery}
        totalEventsCount={currentViewEventsCount}
        ltoCount={currentLtoCount}
        gsisCount={currentGsisCount}
        onPrev={handlePrev}
        onNext={handleNext}
        onToday={handleToday}
        onViewModeChange={handleViewModeChange}
        onFilterChange={setFilterType}
        onSearchChange={setSearchQuery}
      />

      {/* Main Calendar View Section */}
      {viewMode === "month" && (
        <VehicleCalendarMonthView
          currentDate={currentDate}
          events={filteredEvents}
          onSelectEvent={handleSelectEvent}
          onSelectDate={setCurrentDate}
          onSwitchToWeek={handleSwitchToWeek}
        />
      )}

      {viewMode === "week" && (
        <VehicleCalendarWeekView
          currentDate={currentDate}
          events={filteredEvents}
          onSelectEvent={handleSelectEvent}
          onSelectDate={setCurrentDate}
        />
      )}

      {viewMode === "agenda" && (
        <VehicleCalendarAgendaView
          currentDate={currentDate}
          events={monthAgendaEvents}
          allEvents={filteredEvents}
          onSelectEvent={handleSelectEvent}
          onSelectDate={setCurrentDate}
          onPrevMonth={handlePrev}
          onNextMonth={handleNext}
        />
      )}

      {/* Selected Event Details Dialog */}
      <VehicleEventDetailsDialog
        event={selectedEvent}
        open={isDetailsOpen}
        onOpenChange={setIsDetailsOpen}
      />
    </div>
  );
}
