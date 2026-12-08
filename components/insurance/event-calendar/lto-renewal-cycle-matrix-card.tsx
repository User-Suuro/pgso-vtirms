"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { Calendar, CaretDown, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface LtoRenewalCycleMatrixCardProps {
  vehicles: VehicleWithDetails[];
  readOnly?: boolean;
}

interface CycleRow {
  key: string;
  digits: string[];
  label: string;
  renewalMonth: string;
}

const CYCLE_DEFINITIONS: CycleRow[] = [
  {
    key: "1",
    digits: ["1"],
    label: "Ending in 1",
    renewalMonth: "January / Q1",
  },
  {
    key: "2",
    digits: ["2"],
    label: "Ending in 2",
    renewalMonth: "February",
  },
  {
    key: "3",
    digits: ["3"],
    label: "Ending in 3",
    renewalMonth: "March (Current Target)",
  },
  {
    key: "4",
    digits: ["4"],
    label: "Ending in 4",
    renewalMonth: "April (Upcoming)",
  },
  {
    key: "5-0",
    digits: ["5", "6", "7", "8", "9", "0"],
    label: "Ending in 5–0",
    renewalMonth: "May – October",
  },
];

// Helper to determine whether a vehicle has a valid, active renewed registration
function checkIsVehicleRenewed(v: VehicleWithDetails): boolean {
  return (
    v.latestRegistration?.status === "valid" &&
    v.latestRegistration?.daysRemaining !== undefined &&
    v.latestRegistration.daysRemaining > 60
  );
}

// Compute dynamic status of cycle row based on vehicles' actual registration state
function computeCycleStatus(cycleVehicles: VehicleWithDetails[], cycleKey: string) {
  const totalCount = cycleVehicles.length;

  if (totalCount === 0) {
    if (cycleKey === "4") return { status: "scheduled" as const, label: "Scheduled", hasDue: false, dueCount: 0, completedCount: 0 };
    if (cycleKey === "5-0") return { status: "future" as const, label: "Future Cycles", hasDue: false, dueCount: 0, completedCount: 0 };
    return { status: "completed" as const, label: "Completed", hasDue: false, dueCount: 0, completedCount: 0 };
  }

  let dueCount = 0;
  let completedCount = 0;

  for (const v of cycleVehicles) {
    if (checkIsVehicleRenewed(v)) {
      completedCount++;
    } else {
      dueCount++;
    }
  }

  // If ANY vehicle is due for renewal or expired, the renewal cycle is In Progress!
  if (dueCount > 0) {
    return {
      status: "in_progress" as const,
      label: "In Progress",
      hasDue: true,
      dueCount,
      completedCount,
    };
  }

  // If all vehicles are renewed and valid, cycle is Completed!
  return {
    status: "completed" as const,
    label: "Completed",
    hasDue: false,
    dueCount: 0,
    completedCount,
  };
}

export function LtoRenewalCycleMatrixCard({
  vehicles,
  readOnly = false,
}: LtoRenewalCycleMatrixCardProps) {
  // By default, expand cycle "1" if it has due vehicles, or "3"
  const [expandedRow, setExpandedRow] = useState<string | null>("1");

  // Helper to extract the last digit of a plate number
  function getLastDigit(plateNo: string): string {
    const digitsOnly = plateNo.replace(/\D/g, "");
    return digitsOnly.length > 0 ? digitsOnly[digitsOnly.length - 1] : "";
  }

  // Group vehicles by cycle key
  const vehiclesByCycle = useMemo(() => {
    const map = new Map<string, VehicleWithDetails[]>();

    for (const cycle of CYCLE_DEFINITIONS) {
      map.set(cycle.key, []);
    }

    for (const v of vehicles) {
      const lastDigit = getLastDigit(v.plateNo);
      for (const cycle of CYCLE_DEFINITIONS) {
        if (cycle.digits.includes(lastDigit)) {
          map.get(cycle.key)?.push(v);
          break;
        }
      }
    }

    return map;
  }, [vehicles]);

  function toggleRow(key: string) {
    setExpandedRow((prev) => (prev === key ? null : key));
  }

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden flex flex-col">
      <CardHeader className="p-4 sm:p-5 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Calendar className="size-4 text-primary shrink-0" />
          <CardTitle className="text-sm sm:text-base font-bold text-foreground">
            LTO Annual Renewal Cycle Matrix
          </CardTitle>
        </div>
        <Badge variant="outline" className="text-[11px] font-semibold border-border bg-background">
          Plate Ending (1–0)
        </Badge>
      </CardHeader>

      <CardContent className="p-0 flex-1 flex flex-col">
        {/* Table Header */}
        <div className="grid grid-cols-12 px-4 sm:px-6 py-2.5 border-b border-border bg-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <div className="col-span-4 sm:col-span-3">Plate Ending</div>
          <div className="col-span-4 sm:col-span-4">Renewal Month</div>
          <div className="col-span-2 sm:col-span-3 text-center sm:text-left">Fleet Units</div>
          <div className="col-span-2 sm:col-span-2 text-right">Status</div>
        </div>

        {/* Rows */}
        <div className="divide-y divide-border flex-1">
          {CYCLE_DEFINITIONS.map((cycle) => {
            const isExpanded = expandedRow === cycle.key;
            const cycleVehicles = vehiclesByCycle.get(cycle.key) || [];
            const statusInfo = computeCycleStatus(cycleVehicles, cycle.key);

            // Sort vehicles so those due for renewal appear first
            const sortedVehicles = [...cycleVehicles].sort((a, b) => {
              const aRenewed = checkIsVehicleRenewed(a);
              const bRenewed = checkIsVehicleRenewed(b);
              if (!aRenewed && bRenewed) return -1;
              if (aRenewed && !bRenewed) return 1;
              return 0;
            });

            return (
              <div key={cycle.key} className="flex flex-col">
                {/* Row Header Button */}
                <div
                  onClick={() => toggleRow(cycle.key)}
                  className={`grid grid-cols-12 px-4 sm:px-6 py-3.5 items-center text-xs transition-colors cursor-pointer select-none ${
                    isExpanded ? "bg-muted/30" : "hover:bg-muted/20"
                  }`}
                >
                  {/* Plate Ending */}
                  <div className="col-span-4 sm:col-span-3 flex items-center gap-1.5 font-bold text-foreground">
                    {isExpanded ? (
                      <CaretDown className="size-3.5 text-primary shrink-0" />
                    ) : (
                      <CaretRight className="size-3.5 text-muted-foreground shrink-0" />
                    )}
                    <span>{cycle.label}</span>
                  </div>

                  {/* Renewal Month */}
                  <div className="col-span-4 sm:col-span-4 text-muted-foreground font-medium truncate">
                    {cycle.renewalMonth}
                  </div>

                  {/* Fleet Units */}
                  <div className="col-span-2 sm:col-span-3 text-center sm:text-left font-mono font-medium text-foreground">
                    {cycleVehicles.length} {cycleVehicles.length === 1 ? "Unit" : "Units"}
                  </div>

                  {/* Dynamic Status Badge */}
                  <div className="col-span-2 sm:col-span-2 flex justify-end">
                    {statusInfo.status === "completed" && (
                      <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] font-semibold px-2 py-0.5">
                        Completed
                      </Badge>
                    )}
                    {statusInfo.status === "in_progress" && (
                      <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[11px] font-semibold px-2 py-0.5">
                        In Progress
                      </Badge>
                    )}
                    {statusInfo.status === "scheduled" && (
                      <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 text-[11px] font-semibold px-2 py-0.5">
                        Scheduled
                      </Badge>
                    )}
                    {statusInfo.status === "future" && (
                      <Badge variant="outline" className="text-muted-foreground text-[11px] font-semibold px-2 py-0.5 border-border">
                        Future Cycles
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Expanded Vehicles Container */}
                {isExpanded && (
                  <div className="px-4 sm:px-6 py-4 bg-muted/20 border-t border-border/60 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="text-xs font-semibold text-primary">
                        Vehicles {cycle.label} Due for Renewal {cycle.renewalMonth.split(" ")[0]}:
                      </div>
                      {statusInfo.hasDue ? (
                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          {statusInfo.dueCount} {statusInfo.dueCount === 1 ? "unit due for renewal" : "units due for renewal"}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          All {cycleVehicles.length} {cycleVehicles.length === 1 ? "unit renewed" : "units renewed"}
                        </span>
                      )}
                    </div>

                    {cycleVehicles.length === 0 ? (
                      <div className="p-3 bg-card border border-border rounded-lg text-xs text-muted-foreground text-center">
                        No active vehicles found ending in {cycle.label}.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sortedVehicles.map((v) => {
                          const isRenewed = checkIsVehicleRenewed(v);

                          return (
                            <div
                              key={v.id}
                              className="p-3 bg-card border border-border rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs hover:border-primary/40 transition-colors"
                            >
                              {/* Left info */}
                              <div className="flex items-start gap-3">
                                <div className="font-bold font-mono text-xs text-primary pt-0.5 shrink-0">
                                  {v.plateNo}
                                </div>
                                <div className="space-y-0.5">
                                  <div className="text-xs font-semibold text-foreground">
                                    {v.brand} {v.model} ({v.assignedOffice})
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {isRenewed ? (
                                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                        Renewed (Valid until {v.latestRegistration?.expiryDate}) • OR on file
                                      </span>
                                    ) : (
                                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                                        Expires: {v.latestRegistration?.expiryDate || "Pending"} • Emission Test Passed
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Right Action */}
                              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                                {isRenewed ? (
                                  <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-semibold px-2.5 py-1 text-xs">
                                    Done
                                  </Badge>
                                ) : readOnly ? (
                                  <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 font-semibold px-2.5 py-1 text-xs">
                                    Due for Renewal
                                  </Badge>
                                ) : (
                                  <Link
                                    href={`/vehicles/${encodeURIComponent(v.chassisNo)}/renewal`}
                                    onClick={() => startRouteProgress()}
                                  >
                                    <Button
                                      size="sm"
                                      className="h-8 px-3 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs"
                                    >
                                      Renew Now
                                    </Button>
                                  </Link>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
