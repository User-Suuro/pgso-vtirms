"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  Warning,
  CheckCircle,
  GasPump,
  Plus,
  Printer,
  Calendar,
  CaretRight,
  Eye,
  Car,
} from "@phosphor-icons/react/dist/ssr";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { TtpPriorityWorkbench } from "./ttp-priority-workbench";
import { getOfficeShortcut } from "@/lib/format-office";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import type { TripTicketsPageData } from "@/types/trip-ticket.types";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import type { SystemSettings } from "@/types/settings.types";

interface TtpDashboardViewProps {
  tripData: TripTicketsPageData;
  vehicles: VehicleWithDetails[];
  settings: SystemSettings;
}

export function TtpDashboardView({
  tripData,
  vehicles,
  settings,
}: TtpDashboardViewProps) {
  const router = useRouter();
  const { stats, walkInRequests, pendingRequests, activeDispatches, liquidationDues } = tripData;
  const [selectedPoolVehicle, setSelectedPoolVehicle] = useState<VehicleWithDetails | null>(null);

  const totalPending = stats.pendingCount + stats.walkInCount;
  const deficiencyCount = useMemo(
    () => [...walkInRequests, ...pendingRequests].filter((r) => r.status === "deficiency_flagged").length,
    [walkInRequests, pendingRequests]
  );

  const activePlateSet = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of activeDispatches) {
      map.set(d.plateNo, `${d.tripTicketNumber} • ${d.destination}`);
    }
    return map;
  }, [activeDispatches]);

  const kpis: KpiItem[] = useMemo(
    () => [
      {
        label: "For PGSO Review & RIS",
        value: String(totalPending),
        description: `${stats.walkInCount} walk-in • ${stats.pendingCount} digital`,
        icon: FileText,
      },
      {
        label: "Compliance & Follow-Up Holds",
        value: String(deficiencyCount + stats.activeCount),
        description: `${deficiencyCount} deficiency holds • ${stats.activeCount} active trips`,
        icon: Warning,
      },
      {
        label: "For Liquidation Audit",
        value: String(stats.liquidationCount),
        description: "Completed trips awaiting fuel & odo audit",
        icon: CheckCircle,
      },
      {
        label: "Next Sequential RIS #",
        value: `#${settings.nextRisCounter ?? 3206}`,
        description: `Daet Reference: ₱${settings.fuelPriceDiesel || "68.50"}/L Diesel`,
        icon: GasPump,
      },
    ],
    [totalPending, stats, deficiencyCount, settings]
  );

  // Sort PGSO pool vehicles first, followed by other Capitol vehicles
  const sortedPoolVehicles = useMemo(() => {
    return [...vehicles].sort((a, b) => {
      const aPgso = getOfficeShortcut(a.assignedOffice) === "PGSO" ? 0 : 1;
      const bPgso = getOfficeShortcut(b.assignedOffice) === "PGSO" ? 0 : 1;
      if (aPgso !== bPgso) return aPgso - bPgso;
      return a.plateNo.localeCompare(b.plateNo);
    });
  }, [vehicles]);

  const holdCount = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          v.operationalStatus === "compliance_hold" ||
          v.operationalStatus === "under_repair" ||
          v.status === "under_repair" ||
          v.status === "unserviceable" ||
          v.status === "condemned"
      ).length,
    [vehicles]
  );

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
    []
  );

  return (
    <div className="space-y-6">
      {/* Header Banner — keeps live "New Walk-In Request" + "Open Full Queue" buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            PGSO Trip Ticket Officer Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Process Capitol office travel orders, verify fleet compliance, assign sequential RIS numbers, and audit liquidations.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <Link
            href="/trip-tickets"
            className="h-10 px-4 rounded-lg border border-input bg-card hover:bg-muted text-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors"
          >
            <span>Open Full Queue</span>
          </Link>
          <Link
            href="/trip-tickets/new"
            className="h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Plus className="size-4" />
            <span>New Walk-In Request</span>
          </Link>
        </div>
      </div>

      {/* 4 Minimal KPI Cards matching 00-ttp-dashboard.html */}
      <KpiGrid items={kpis} />

      {/* Full-Width Priority Dispatch & Audit Workbench matching 00-ttp-dashboard.html */}
      <TtpPriorityWorkbench
        walkInRequests={walkInRequests}
        pendingRequests={pendingRequests}
        activeDispatches={activeDispatches}
        liquidationDues={liquidationDues}
      />

      {/* Bottom Operational Pulse Grid (50/50 matching 00-ttp-dashboard.html) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: PGSO Motorpool Pool Status (Scrollable & Clickable Vehicles) */}
        <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                PGSO Motorpool Pool Status ({todayFormatted})
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Live operational availability for pool suggestions &amp; emergency swaps — click any unit
              </p>
            </div>
            <Link
              href="/vehicles"
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              Manage Fleet →
            </Link>
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 flex-1 flex flex-col justify-between gap-3">
            <div className="h-[222px] overflow-y-auto minimal-scrollbar space-y-2.5 pr-1.5">
              {sortedPoolVehicles.length > 0 ? (
                sortedPoolVehicles.map((veh) => {
                  const activeRun = activePlateSet.get(veh.plateNo);
                  const isHold =
                    veh.operationalStatus === "compliance_hold" ||
                    veh.operationalStatus === "under_repair" ||
                    veh.status === "under_repair" ||
                    veh.status === "unserviceable" ||
                    veh.status === "condemned";

                  const badgeCls = activeRun
                    ? "bg-primary/10 text-primary border-primary/20"
                    : isHold
                    ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
                    : "bg-emerald-500/10 text-emerald-700 border-emerald-500/20";
                  const dotCls = activeRun
                    ? "bg-primary"
                    : isHold
                    ? "bg-rose-500"
                    : "bg-emerald-500";
                  const statusText = activeRun
                    ? "On Trip"
                    : isHold
                    ? "Hold"
                    : "Standby";

                  return (
                    <button
                      key={veh.id}
                      type="button"
                      onClick={() => setSelectedPoolVehicle(veh)}
                      className="w-full text-left p-3.5 rounded-lg border border-border bg-muted/20 hover:bg-muted/50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-bold font-mono text-xs text-foreground truncate">
                          {veh.plateNo} &bull; {veh.brand} {veh.model}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                          {activeRun
                            ? `Active Run: ${activeRun}`
                            : `${getOfficeShortcut(veh.assignedOffice)} • Tank: ${veh.fuelBalanceLiters || "0.0"}L ${veh.fuelType}`}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 ${badgeCls}`}
                      >
                        <span className={`size-1.5 rounded-full ${dotCls}`} />
                        <span>{statusText}</span>
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                  No fleet vehicles registered yet.
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                Pool Summary:{" "}
                <strong className="text-emerald-700">
                  {Math.max(0, sortedPoolVehicles.length - activePlateSet.size - holdCount)} Standby
                </strong>{" "}
                &bull; <strong className="text-primary">{activePlateSet.size} On Trip</strong> &bull;{" "}
                <strong className="text-rose-600">{holdCount} Holds</strong>
              </span>
              <Link href="/drivers?tab=schedule" className="font-semibold text-primary hover:underline">
                Driver Schedule →
              </Link>
            </div>
          </div>
        </div>

        {/* Right: Counter Desk & Dispatch Shortcuts (2x2 HTML layout with user's preferred live button styling) */}
        <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Counter Desk &amp; Dispatch Shortcuts
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Direct operational entry points for TTP workflow
              </p>
            </div>
            <Link
              href="/dispatch"
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              Open Schedule →
            </Link>
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 grid grid-cols-1 sm:grid-cols-2 sm:auto-rows-fr gap-3 flex-1">
            <Link
              href="/trip-tickets/new"
              className="h-full p-4 rounded-xl border border-border bg-background hover:bg-muted/40 transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Plus className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">Walk-In Counter Request</p>
                  <p className="text-[11px] text-muted-foreground truncate">Encode paper TO &amp; DTS slip</p>
                </div>
              </div>
              <CaretRight className="size-4 text-muted-foreground shrink-0" />
            </Link>

            <Link
              href="/trip-tickets?tab=liquidation"
              className="h-full p-4 rounded-xl border border-border bg-background hover:bg-muted/40 transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                  <CheckCircle className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">Post-Trip Liquidation Audit</p>
                  <p className="text-[11px] text-muted-foreground truncate">Verify odometer &amp; close record</p>
                </div>
              </div>
              <CaretRight className="size-4 text-muted-foreground shrink-0" />
            </Link>

            <Link
              href="/trip-tickets/print"
              className="h-full p-4 rounded-xl border border-border bg-background hover:bg-muted/40 transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-lg bg-muted text-foreground flex items-center justify-center shrink-0">
                  <Printer className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">Print Official TT &amp; RIS</p>
                  <p className="text-[11px] text-muted-foreground truncate">Trip Ticket &amp; COA Appendix 63</p>
                </div>
              </div>
              <CaretRight className="size-4 text-muted-foreground shrink-0" />
            </Link>

            <Link
              href="/dispatch"
              className="h-full p-4 rounded-xl border border-border bg-background hover:bg-muted/40 transition-colors flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-lg bg-muted text-foreground flex items-center justify-center shrink-0">
                  <Calendar className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">Daily Dispatch Schedule</p>
                  <p className="text-[11px] text-muted-foreground truncate">Hourly timeline &amp; swaps</p>
                </div>
              </div>
              <CaretRight className="size-4 text-muted-foreground shrink-0" />
            </Link>
          </div>
        </div>
      </div>

      {/* Vehicle Quick Action Modal */}
      <Dialog
        open={Boolean(selectedPoolVehicle)}
        onOpenChange={(open) => !open && setSelectedPoolVehicle(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono text-base font-bold">
              {selectedPoolVehicle
                ? `${selectedPoolVehicle.plateNo} — ${selectedPoolVehicle.brand} ${selectedPoolVehicle.model}`
                : "Fleet Vehicle"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {selectedPoolVehicle
                ? `${selectedPoolVehicle.assignedOffice} • Odometer: ${selectedPoolVehicle.odometerKm.toLocaleString()} km • Tank: ${selectedPoolVehicle.fuelBalanceLiters} L`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {selectedPoolVehicle && (
            <div className="space-y-2 py-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  const target = `/vehicles/${encodeURIComponent(selectedPoolVehicle.chassisNo)}`;
                  setSelectedPoolVehicle(null);
                  startRouteProgress();
                  router.push(target);
                }}
                className="w-full p-3 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 transition-colors flex items-center gap-3 text-left cursor-pointer"
              >
                <Eye className="size-4 text-primary shrink-0" />
                <div>
                  <p className="font-bold text-primary">View Vehicle Profile &amp; Compliance</p>
                  <p className="text-[11px] text-muted-foreground">
                    Inspect LTO OR/CR, GSIS policy validity, and fuel balance history
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedPoolVehicle(null);
                  startRouteProgress();
                  router.push("/dispatch");
                }}
                className="w-full p-3 rounded-xl border border-border bg-card hover:bg-muted/40 transition-colors flex items-center gap-3 text-left cursor-pointer"
              >
                <Calendar className="size-4 text-foreground shrink-0" />
                <div>
                  <p className="font-bold text-foreground">Check Dispatch Schedule</p>
                  <p className="text-[11px] text-muted-foreground">
                    View hourly and weekly booking timeline for active convoys
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedPoolVehicle(null);
                  startRouteProgress();
                  router.push("/trip-tickets/new");
                }}
                className="w-full p-3 rounded-xl border border-border bg-card hover:bg-muted/40 transition-colors flex items-center gap-3 text-left cursor-pointer"
              >
                <Car className="size-4 text-foreground shrink-0" />
                <div>
                  <p className="font-bold text-foreground">Create Walk-In Request with Pool Unit</p>
                  <p className="text-[11px] text-muted-foreground">
                    Start a counter walk-in Trip Request form
                  </p>
                </div>
              </button>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedPoolVehicle(null)}
              className="text-xs font-semibold cursor-pointer"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
