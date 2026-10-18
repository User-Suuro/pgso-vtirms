"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Clock, User, Calendar, Warning, ShieldCheck, Tray } from "@phosphor-icons/react/dist/ssr";
import type { DriverScheduleTimelineItem, HourlyAssignment } from "@/types/driver.types";

interface DispatchHourlyTimelineProps {
  items: DriverScheduleTimelineItem[];
  footer?: React.ReactNode;
  searchQuery?: string;
  onClearSearch?: () => void;
  selectedDate?: string;
  isPending?: boolean;
}

const HOURS = [
  { label: "06:00", hour: 6 },
  { label: "07:00", hour: 7 },
  { label: "08:00", hour: 8 },
  { label: "09:00", hour: 9 },
  { label: "10:00", hour: 10 },
  { label: "11:00", hour: 11 },
  { label: "12:00", hour: 12 },
  { label: "13:00", hour: 13 },
  { label: "14:00", hour: 14 },
  { label: "15:00", hour: 15 },
  { label: "16:00", hour: 16 },
  { label: "17:00+", hour: 17 },
];

export function DispatchHourlyTimeline({
  items,
  footer,
  searchQuery = "",
  onClearSearch,
  selectedDate,
  isPending = false,
}: DispatchHourlyTimelineProps) {
  const [selectedAssignment, setSelectedAssignment] = useState<{
    assignment: HourlyAssignment;
    driverName: string;
    driverEmployeeId: string;
  } | null>(null);

  return (
    <>
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                <th className="py-3 px-4 text-left w-64 font-bold text-foreground">
                  DRIVER PERSONNEL &amp; LICENSE
                </th>
                {HOURS.map((h) => (
                  <th
                    key={h.label}
                    className="py-3 px-2 text-center font-mono font-medium border-l border-border/50 text-[11px]"
                  >
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-border transition-opacity duration-200 ${
                isPending ? "opacity-50 pointer-events-none" : "opacity-100"
              }`}
            >
              {items.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 px-4 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto text-muted-foreground">
                      <Tray className="size-8 text-muted-foreground/60 stroke-1" />
                      <p className="text-sm font-semibold text-foreground">No matching drivers found</p>
                      <p className="text-xs text-muted-foreground">
                        {searchQuery
                          ? `No driver personnel found matching "${searchQuery}".`
                          : selectedDate
                          ? "No driver personnel are currently scheduled for this date."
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
                items.map((row) => {
                const isOnLeave = row.dutyStatus === "on_leave";

                return (
                  <tr key={row.driverEmployeeId} className="hover:bg-muted/10 transition-colors">
                    {/* Driver Personnel Column */}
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

                    {/* 12 Hour Grid Cells */}
                    <td colSpan={12} className="p-0 relative border-l border-border/50 h-14">
                      {/* Background hour grid lines */}
                      <div className="absolute inset-0 grid grid-cols-12 pointer-events-none">
                        {HOURS.map((h, i) => (
                          <div
                            key={h.label}
                            className={`h-full ${i > 0 ? "border-l border-border/40" : ""}`}
                          />
                        ))}
                      </div>

                      {/* Content inside hours */}
                      {isOnLeave ? (
                        <div className="absolute inset-x-2 top-2 bottom-2 z-10 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200 flex items-center justify-center px-3 text-xs font-semibold gap-2 shadow-2xs">
                          <Warning className="size-3.5 text-amber-600" />
                          <span className="truncate">
                            On Official Leave: {row.leavePurpose || "Leave"}
                          </span>
                          {row.leaveReturnDate && (
                            <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                              (Return: {row.leaveReturnDate})
                            </span>
                          )}
                        </div>
                      ) : row.hourlyAssignments && row.hourlyAssignments.length > 0 ? (
                        row.hourlyAssignments.map((a) => {
                          const startOffset = Math.max(0, a.startHour - 6);
                          const duration = Math.min(12 - startOffset, a.durationHours);
                          const leftPercent = (startOffset / 12) * 100;
                          const widthPercent = (duration / 12) * 100;

                          const colorClasses =
                            a.color === "green"
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/25"
                              : "bg-blue-500/15 border-blue-500/40 text-blue-800 dark:text-blue-200 hover:bg-blue-500/25";

                          return (
                            <button
                              key={a.tripRef}
                              type="button"
                              onClick={() =>
                                setSelectedAssignment({
                                  assignment: a,
                                  driverName: row.driverName,
                                  driverEmployeeId: row.driverEmployeeId,
                                })
                              }
                              style={{
                                left: `${leftPercent}%`,
                                width: `${widthPercent}%`,
                              }}
                              className={`absolute top-2 bottom-2 z-10 rounded-lg border px-2.5 flex items-center justify-center text-center cursor-pointer transition-all shadow-2xs font-semibold text-[11px] truncate mx-1 ${colorClasses}`}
                              title={`${a.tripRef} • ${a.title} (${String(a.startHour).padStart(2, "0")}:00 – ${String(a.endHour).padStart(2, "0")}:00)`}
                            >
                              <span className="truncate">
                                {a.tripRef} • {a.title} ({String(a.startHour).padStart(2, "0")}:00 – {String(a.endHour).padStart(2, "0")}:00)
                              </span>
                            </button>
                          );
                        })
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="text-[11px] text-muted-foreground/60 italic flex items-center gap-1.5">
                            <Clock className="size-3 text-primary/40" />
                            <span>Standby Ready at Motorpool • Awaiting Trip Ticket Dispatch</span>
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>
        {footer}
      </div>

      {/* Assignment Details Dialog */}
      <Dialog
        open={!!selectedAssignment}
        onOpenChange={(open) => !open && setSelectedAssignment(null)}
      >
        <DialogContent className="max-w-md p-0 overflow-hidden border border-border">
          <DialogHeader className="p-5 border-b border-border bg-muted/20">
            <div className="flex items-center gap-2 text-xs font-bold text-primary font-mono">
              <Calendar className="size-4" />
              <span>{selectedAssignment?.assignment.tripRef}</span>
            </div>
            <DialogTitle className="text-base font-bold text-foreground mt-1">
              {selectedAssignment?.assignment.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Official PGSO driver dispatch assignment record.
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 space-y-3.5 text-xs">
            <div className="p-3 rounded-lg bg-muted/30 border border-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Clock className="size-3.5 text-primary" />
                  <span>Shift Window:</span>
                </span>
                <span className="font-mono font-bold text-foreground">
                  {String(selectedAssignment?.assignment.startHour).padStart(2, "0")}:00 –{" "}
                  {String(selectedAssignment?.assignment.endHour).padStart(2, "0")}:00 (
                  {selectedAssignment?.assignment.durationHours} hrs)
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <User className="size-3.5 text-primary" />
                  <span>Designated Driver:</span>
                </span>
                <span className="font-bold text-foreground">
                  {selectedAssignment?.driverName} ({selectedAssignment?.driverEmployeeId})
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground">
              <span>Ready for mission execution</span>
              <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                <ShieldCheck className="size-3" />
                <span>Authorized</span>
              </Badge>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
