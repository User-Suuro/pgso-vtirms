"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  ShieldCheck,
  Calendar,
  Building2,
  Car,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getUpcomingMonthsWithEvents } from "@/components/vehicles/calendar/calendar-utils";
import type { CalendarExpirationEvent } from "@/types/calendar.types";

interface VehicleCalendarAgendaViewProps {
  currentDate: Date;
  events: CalendarExpirationEvent[];
  allEvents?: CalendarExpirationEvent[];
  onSelectEvent: (event: CalendarExpirationEvent) => void;
  onSelectDate: (date: Date) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

export function VehicleCalendarAgendaView({
  currentDate,
  events,
  allEvents = [],
  onSelectEvent,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
}: VehicleCalendarAgendaViewProps) {
  const router = useRouter();
  const [showAllMonths, setShowAllMonths] = useState(false);

  // Automatically reset showAllMonths when navigating to a new month (React recommended pattern)
  const [prevDate, setPrevDate] = useState(currentDate);
  if (prevDate !== currentDate) {
    setPrevDate(currentDate);
    setShowAllMonths(false);
  }

  // Extract all months that have scheduled deadlines
  const upcomingMonths = useMemo(() => {
    return getUpcomingMonthsWithEvents(allEvents);
  }, [allEvents]);

  const currentMonthKey = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;

  const displayList = useMemo(() => {
    return showAllMonths ? allEvents : events;
  }, [showAllMonths, allEvents, events]);

  const monthName = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Find next upcoming month with deadlines if current month is empty
  const nextMonthWithEvents = useMemo(() => {
    if (events.length > 0) return null;
    const currentTimestamp = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getTime();
    return upcomingMonths.find((m) => m.date.getTime() > currentTimestamp) || null;
  }, [events, currentDate, upcomingMonths]);

  // Group events by Month for "All Months" mode
  const groupedEvents = useMemo(() => {
    if (!showAllMonths) return null;
    const map = new Map<string, { label: string; items: CalendarExpirationEvent[] }>();
    for (const ev of displayList) {
      const key = `${ev.date.getFullYear()}-${String(ev.date.getMonth() + 1).padStart(2, "0")}`;
      const label = ev.date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      const group = map.get(key) || { label, items: [] };
      group.items.push(ev);
      map.set(key, group);
    }
    return Array.from(map.entries());
  }, [showAllMonths, displayList]);

  return (
    <div className="space-y-3">
      {/* 1. Quick Month Filter Strip */}
      {upcomingMonths.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-3 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Fleet Deadlines by Month
            </span>
            <span className="text-xs text-muted-foreground">
              {allEvents.length} total scheduled expirations across fleet
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {upcomingMonths.map((m) => {
              const isSelected = !showAllMonths && m.key === currentMonthKey;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setShowAllMonths(false);
                    onSelectDate(m.date);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer border shrink-0 ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-muted/40 text-muted-foreground border-border hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span>{m.shortLabel}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isSelected
                        ? "bg-primary-foreground/20 text-white"
                        : "bg-primary/10 text-primary border border-primary/20"
                    }`}
                  >
                    {m.count}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowAllMonths(!showAllMonths)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border shrink-0 ${
                showAllMonths
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-muted/40 text-muted-foreground border-border hover:bg-muted hover:text-foreground"
              }`}
            >
              <Layers className="size-3.5" />
              <span>All Months</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Main Agenda List Card */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        {/* Card Header with Month Controls */}
        <div className="p-4 border-b border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {!showAllMonths && (
              <div className="flex items-center gap-1 border border-border rounded-lg p-0.5 bg-background">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 cursor-pointer text-muted-foreground hover:text-foreground"
                  onClick={onPrevMonth}
                  title="Previous Month"
                >
                  <ChevronLeft className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 cursor-pointer text-muted-foreground hover:text-foreground"
                  onClick={onNextMonth}
                  title="Next Month"
                >
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            )}
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              {showAllMonths
                ? `All Fleet Expirations (${displayList.length} ${displayList.length === 1 ? "entry" : "entries"})`
                : `${monthName} Schedule (${displayList.length} ${displayList.length === 1 ? "entry" : "entries"})`}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {allEvents.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAllMonths(!showAllMonths)}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                {showAllMonths ? `Filter to ${monthName}` : "View All Deadlines"}
              </button>
            )}
          </div>
        </div>

        {/* Empty State when no events in the active month */}
        {displayList.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center space-y-3">
            <div className="size-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
              <Calendar className="size-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                No Expirations in {monthName}
              </h3>
              <p className="text-xs text-muted-foreground max-w-sm">
                There are no vehicle registrations or insurance policies scheduled to expire during {monthName}.
              </p>
            </div>
            {nextMonthWithEvents && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelectDate(nextMonthWithEvents.date)}
                className="text-xs font-semibold cursor-pointer border-border mt-2"
              >
                Jump to Next Deadlines: {nextMonthWithEvents.label} ({nextMonthWithEvents.count} {nextMonthWithEvents.count === 1 ? "due" : "dues"}) →
              </Button>
            )}
          </div>
        ) : showAllMonths && groupedEvents ? (
          /* Render grouped by month when viewing all months */
          <div className="divide-y divide-border">
            {groupedEvents.map(([monthKey, group]) => (
              <div key={monthKey} className="divide-y divide-border/60">
                <div className="p-3 bg-muted/40 font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                  <span>{group.label}</span>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-border">
                    {group.items.length} {group.items.length === 1 ? "due" : "dues"}
                  </Badge>
                </div>
                {group.items.map((ev) => (
                  <AgendaEventRow
                    key={ev.id}
                    event={ev}
                    onSelectEvent={onSelectEvent}
                    router={router}
                  />
                ))}
              </div>
            ))}
          </div>
        ) : (
          /* Render single month active list */
          <div className="divide-y divide-border">
            {displayList.map((ev) => (
              <AgendaEventRow
                key={ev.id}
                event={ev}
                onSelectEvent={onSelectEvent}
                router={router}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface AgendaEventRowProps {
  event: CalendarExpirationEvent;
  onSelectEvent: (event: CalendarExpirationEvent) => void;
  router: ReturnType<typeof useRouter>;
}

function AgendaEventRow({ event: ev, onSelectEvent, router }: AgendaEventRowProps) {
  const isLto = ev.type === "lto";
  const isExpired = ev.status === "expired";
  const isSoon = ev.status === "expiring_soon";
  const days = ev.daysRemaining ?? 0;

  return (
    <div
      onClick={() => onSelectEvent(ev)}
      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/30 transition-colors cursor-pointer"
    >
      {/* Left Details: Date Box + Vehicle Info */}
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        {/* Date Box */}
        <div
          className={`size-12 rounded-lg flex flex-col items-center justify-center shrink-0 border ${
            isExpired
              ? "bg-destructive/10 border-destructive/20 text-destructive"
              : isSoon
              ? "bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400"
              : "bg-muted/50 border-border text-foreground"
          }`}
        >
          <span className="text-[10px] font-semibold uppercase leading-none">
            {ev.date.toLocaleDateString("en-US", { month: "short" })}
          </span>
          <span className="text-base font-bold leading-tight">
            {ev.date.getDate()}
          </span>
        </div>

        {/* Details */}
        <div className="space-y-1 min-w-0">
          <div className="flex items-center flex-wrap gap-2">
            <span className="font-bold text-sm text-foreground">{ev.plateNo}</span>
            <Badge
              variant="outline"
              className={`text-[10px] font-semibold px-2 py-0.5 gap-1 border ${
                isLto
                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20"
                  : "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20"
              }`}
            >
              {isLto ? <FileText className="size-3" /> : <ShieldCheck className="size-3" />}
              <span>{isLto ? "LTO Registration" : "GSIS Insurance"}</span>
            </Badge>

            {isExpired ? (
              <Badge variant="destructive" className="text-[10px] px-2 py-0.5 gap-1 font-semibold">
                <XCircle className="size-3" />
                <span>Expired ({Math.abs(days)}d ago)</span>
              </Badge>
            ) : isSoon ? (
              <Badge className="bg-amber-500 text-white dark:bg-amber-600 text-[10px] px-2 py-0.5 gap-1 font-semibold">
                <AlertTriangle className="size-3" />
                <span>{days === 0 ? "Expires today" : `${days}d left`}</span>
              </Badge>
            ) : (
              <Badge className="bg-emerald-600 text-white dark:bg-emerald-700 text-[10px] px-2 py-0.5 gap-1 font-semibold">
                <CheckCircle2 className="size-3" />
                <span>Active ({days}d)</span>
              </Badge>
            )}
          </div>

          <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Car className="size-3.5" />
              <span>{ev.brand} {ev.model}</span>
            </span>
            <span className="flex items-center gap-1">
              <Building2 className="size-3.5" />
              <span>{ev.assignedOffice}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Right Action Buttons */}
      <div
        className="flex items-center gap-2 self-end sm:self-center shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer border-border"
          onClick={() => router.push(`/vehicles/${encodeURIComponent(ev.chassisNo)}`)}
        >
          <ExternalLink className="size-3.5" />
          <span>Profile</span>
        </Button>

        <Button
          type="button"
          size="sm"
          className="h-8 px-3 text-xs font-semibold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
          onClick={() => router.push(`/vehicles/${encodeURIComponent(ev.chassisNo)}/renewal`)}
        >
          <RefreshCw className="size-3.5" />
          <span>Renew</span>
        </Button>
      </div>
    </div>
  );
}
