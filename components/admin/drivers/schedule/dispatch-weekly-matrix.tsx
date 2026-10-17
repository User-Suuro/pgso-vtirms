"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Clock, Warning, Tray } from "@phosphor-icons/react/dist/ssr";
import type { DriverScheduleTimelineItem } from "@/types/driver.types";

interface DispatchWeeklyMatrixProps {
  items: DriverScheduleTimelineItem[];
  footer?: React.ReactNode;
  searchQuery?: string;
  onClearSearch?: () => void;
}

export function DispatchWeeklyMatrix({
  items,
  footer,
  searchQuery = "",
  onClearSearch,
}: DispatchWeeklyMatrixProps) {
  const DAYS = [
    { key: "mon", label: "MON (MAR 23)", isToday: false },
    { key: "tue", label: "TUE (MAR 24)", isToday: false },
    { key: "wed", label: "WED (MAR 25)", isToday: false },
    { key: "thu", label: "THU (MAR 26)", isToday: false },
    { key: "fri", label: "FRI (MAR 27 – TODAY)", isToday: true },
  ] as const;

  return (
    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
              <th className="py-3 px-4 text-left w-64 font-bold text-foreground">
                DRIVER PERSONNEL &amp; QUALIFICATIONS
              </th>
              {DAYS.map((d) => (
                <th
                  key={d.key}
                  className={`py-3 px-3 text-center border-l border-border/50 font-bold ${
                    d.isToday
                      ? "text-primary bg-primary/5"
                      : "text-muted-foreground"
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
                {/* Driver Identity Column */}
                <td className="py-3.5 px-4 align-middle">
                  <div className="flex items-center gap-3">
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
                  const isOnLeave = row.dutyStatus === "on_leave" || assignment?.isOnLeave;

                  return (
                    <td
                      key={d.key}
                      className={`py-3 px-3 border-l border-border/50 align-middle ${
                        d.isToday ? "bg-primary/5" : ""
                      }`}
                    >
                      {isOnLeave ? (
                        <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center space-y-0.5">
                          <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                            <Warning className="size-3 text-amber-600" />
                            <span>On Leave</span>
                          </div>
                          {row.leaveReturnDate && (
                            <p className="text-[10px] text-muted-foreground font-mono">
                              Return: {row.leaveReturnDate}
                            </p>
                          )}
                        </div>
                      ) : assignment && !assignment.isStandby ? (
                        <div className="p-2.5 rounded-lg border border-border bg-background shadow-2xs space-y-0.5 hover:border-primary/40 transition-colors">
                          <div className="flex items-center gap-1.5">
                            <span className="size-1.5 rounded-full bg-primary" />
                            <span className="font-mono font-bold text-primary text-[11px]">
                              {assignment.tripRef}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium text-foreground truncate">
                            • {assignment.destination}
                          </p>
                        </div>
                      ) : (
                        <div className="p-2 rounded-lg bg-blue-500/5 border border-blue-500/15 text-center">
                          <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-1">
                            <Clock className="size-3 text-blue-600" />
                            <span>Standby Pool</span>
                          </span>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            )))}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}
