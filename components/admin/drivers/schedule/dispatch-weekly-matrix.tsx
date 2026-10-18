"use client";

import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Clock,
  Warning,
  Tray,
  Calendar,
  User,
  Car,
  MapPin,
  CheckCircle,
  ShieldCheck,
} from "@phosphor-icons/react/dist/ssr";
import type { DriverScheduleTimelineItem, WeeklyDayAssignment } from "@/types/driver.types";

interface DispatchWeeklyMatrixProps {
  items: DriverScheduleTimelineItem[];
  footer?: React.ReactNode;
  searchQuery?: string;
  onClearSearch?: () => void;
  selectedDate?: string;
}

export function DispatchWeeklyMatrix({
  items,
  footer,
  searchQuery = "",
  onClearSearch,
  selectedDate,
}: DispatchWeeklyMatrixProps) {
  const DAYS = useMemo(() => {
    let baseDate: Date;
    if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      const [y, m, d] = selectedDate.split("-").map(Number);
      baseDate = new Date(y, m - 1, d, 12, 0, 0);
    } else {
      baseDate = new Date(2026, 9, 17, 12, 0, 0);
    }

    const dayOfWeek = baseDate.getDay();
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(baseDate);
    monday.setDate(baseDate.getDate() + diffToMon);

    const now = new Date();
    const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const keys: Array<"mon" | "tue" | "wed" | "thu" | "fri"> = ["mon", "tue", "wed", "thu", "fri"];

    return keys.map((key, idx) => {
      const dayDate = new Date(monday);
      dayDate.setDate(monday.getDate() + idx);
      const iso = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(2, "0")}-${String(dayDate.getDate()).padStart(2, "0")}`;
      const weekdayShort = dayDate.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
      const monthShort = dayDate.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
      const dayNum = dayDate.getDate();
      const fullDate = dayDate.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });

      return {
        key,
        label: `${weekdayShort} (${monthShort} ${dayNum})`,
        fullDate,
        isToday: iso === todayISO || iso === "2026-10-16",
      };
    });
  }, [selectedDate]);

  const [selectedCell, setSelectedCell] = useState<{
    driver: DriverScheduleTimelineItem;
    dayKey: string;
    dayLabel: string;
    fullDate: string;
    assignment?: WeeklyDayAssignment;
    isOnLeave: boolean;
  } | null>(null);

  return (
    <>
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] table-fixed border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-muted-foreground font-semibold">
                {/* Sticky Left Column: Driver Personnel */}
                <th className="sticky left-0 z-20 bg-muted/95 backdrop-blur-xs py-3 px-4 text-left font-bold text-foreground border-r border-border shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] w-[26%] min-w-[210px]">
                  DRIVER PERSONNEL &amp; QUALIFICATIONS
                </th>
                {DAYS.map((d) => (
                  <th
                    key={d.key}
                    className={`py-3 px-3 text-center border-l border-border/50 font-bold w-[14.8%] min-w-[125px] ${
                      d.isToday ? "text-primary bg-primary/5" : "text-muted-foreground"
                    }`}
                  >
                    {d.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto text-muted-foreground">
                      <Tray className="size-8 text-muted-foreground/60 stroke-1" />
                      <p className="text-sm font-semibold text-foreground">No matching drivers found</p>
                      <p className="text-xs text-muted-foreground">
                        {searchQuery
                          ? `No driver personnel found matching "${searchQuery}".`
                          : "No driver personnel are currently scheduled."}
                      </p>
                      {searchQuery && onClearSearch && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={onClearSearch}
                          className="mt-2 h-8 px-3 text-xs font-medium cursor-pointer"
                        >
                          Clear search filter
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.driverEmployeeId} className="hover:bg-muted/10 transition-colors">
                    {/* Sticky Left Driver Identity Column */}
                    <td className="sticky left-0 z-10 bg-card py-3 px-4 align-middle border-r border-border shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)]">
                      <div className="flex items-center gap-2.5">
                        <div className="size-9 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-xs shrink-0">
                          {row.driverName.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-foreground text-xs sm:text-sm truncate">
                            {row.driverName}
                          </p>
                          <p className="text-[11px] text-muted-foreground font-mono truncate">
                            {row.driverEmployeeId} • {row.licenseType || "Codes 1, 2, 3"}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Day Columns */}
                    {DAYS.map((d) => {
                      const assignment = row.weeklyAssignments[d.key];
                      const isOnLeave = row.dutyStatus === "on_leave" || Boolean(assignment?.isOnLeave);

                      return (
                        <td
                          key={d.key}
                          className={`py-3 px-2.5 border-l border-border/50 align-middle ${
                            d.isToday ? "bg-primary/5" : ""
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedCell({
                                driver: row,
                                dayKey: d.key,
                                dayLabel: d.label,
                                fullDate: d.fullDate,
                                assignment,
                                isOnLeave,
                              })
                            }
                            className="w-full text-left transition-transform active:scale-[0.98] cursor-pointer"
                          >
                            {isOnLeave ? (
                              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center space-y-0.5 hover:border-amber-500/40 transition-colors">
                                <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                  <Warning className="size-3 text-amber-600" />
                                  <span>On Leave</span>
                                </div>
                                {row.leaveReturnDate && (
                                  <p className="text-[10px] text-muted-foreground font-mono truncate">
                                    Return: {row.leaveReturnDate}
                                  </p>
                                )}
                              </div>
                            ) : assignment && !assignment.isStandby ? (
                              <div className="p-2.5 rounded-lg border border-border bg-background shadow-2xs space-y-0.5 hover:border-primary/40 hover:shadow-xs transition-all">
                                <div className="flex items-center gap-1.5">
                                  <span className="size-1.5 rounded-full bg-primary" />
                                  <span className="font-mono font-bold text-primary text-[11px] truncate">
                                    {assignment.tripRef}
                                  </span>
                                </div>
                                <p className="text-[11px] font-medium text-foreground truncate" title={assignment.destination}>
                                  • {assignment.destination}
                                </p>
                              </div>
                            ) : (
                              <div className="p-2 rounded-lg bg-blue-500/5 border border-blue-500/15 text-center hover:border-blue-500/30 transition-colors">
                                <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-1">
                                  <Clock className="size-3 text-blue-600" />
                                  <span>Standby Pool</span>
                                </span>
                              </div>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {footer}
      </div>

      {/* Selected Weekly Cell Detail Drawer */}
      <Sheet open={!!selectedCell} onOpenChange={(open) => !open && setSelectedCell(null)}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col h-full bg-card border-l border-border shadow-2xl">
          {selectedCell && (
            <>
              <SheetHeader className="p-5 border-b border-border bg-muted/20 shrink-0">
                <div className="flex items-center gap-2 text-xs font-bold text-primary font-mono">
                  <Calendar className="size-4" />
                  <span>{selectedCell.fullDate}</span>
                </div>
                <SheetTitle className="text-lg font-bold text-foreground mt-1">
                  Driver Schedule &amp; Mission Assignment
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Fleet dispatch schedule for {selectedCell.driver.driverName}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Driver Personnel Card */}
                <div className="p-3.5 rounded-xl border border-border bg-card shadow-2xs space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-sm shrink-0">
                      {selectedCell.driver.driverName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-foreground truncate">
                        {selectedCell.driver.driverName}
                      </p>
                      <p className="text-xs text-muted-foreground font-mono">
                        {selectedCell.driver.driverEmployeeId}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
                    <span>License Qualifications:</span>
                    <span className="font-semibold text-foreground font-mono">
                      {selectedCell.driver.licenseType || "Codes 1, 2, 3"}
                    </span>
                  </div>
                </div>

                {/* Assignment Status Details */}
                {selectedCell.isOnLeave ? (
                  <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                      <Warning className="size-4 text-amber-600" />
                      <span>Official Leave of Absence</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {selectedCell.driver.leavePurpose || "Driver is on approved provincial official leave."}
                    </p>
                    {selectedCell.driver.leaveReturnDate && (
                      <p className="text-xs font-semibold text-foreground pt-1">
                        Expected Return Date: <span className="font-mono text-primary">{selectedCell.driver.leaveReturnDate}</span>
                      </p>
                    )}
                  </div>
                ) : selectedCell.assignment && !selectedCell.assignment.isStandby ? (
                  <div className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-sm text-primary">
                        {selectedCell.assignment.tripRef}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-[10px] font-bold px-1.5 py-0 uppercase border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      >
                        {selectedCell.assignment.status === "completed" ? "Completed" : "In Transit"}
                      </Badge>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-muted-foreground uppercase">Destination / Mission</p>
                      <p className="text-sm font-bold text-foreground">
                        {selectedCell.assignment.destination}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-border/60 space-y-2 text-xs text-muted-foreground">
                      <div className="flex items-center justify-between">
                        <span>Dispatch Window:</span>
                        <span className="font-semibold text-foreground font-mono">08:00 AM – 05:00 PM</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Vehicle Pool:</span>
                        <span className="font-semibold text-foreground font-mono">PGSO Central Motorpool</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-500/5 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                      <Clock className="size-4 text-blue-600" />
                      <span>Standby Ready Pool</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Chauffeur is stationed on standby in the Central Motorpool, available for immediate vehicle assignment and emergency dispatch.
                    </p>
                  </div>
                )}
              </div>

              <SheetFooter className="p-4 border-t border-border bg-muted/20 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedCell(null)}
                  className="w-full h-8 text-xs font-medium cursor-pointer"
                >
                  Close
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
