"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  Car,
  CheckCircle,
  PaperPlaneTilt,
  Plus,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import { RoQueueSection } from "@/components/ro/dashboard/ro-queue-section";
import type { RoDashboardData } from "@/types/ro.types";

interface RoDashboardViewProps {
  data: RoDashboardData;
}

export function RoDashboardView({ data }: RoDashboardViewProps) {
  const kpis: KpiItem[] = useMemo(
    () => [
      {
        label: "Active & Scheduled Trips",
        value: String(data.kpis.activeScheduledCount),
        description: `Approved and ongoing ${data.officeShort} trips`,
        icon: PaperPlaneTilt,
        href: "/ro/requests",
      },
      {
        label: "Needs Action",
        value: String(data.kpis.actionRequiredCount),
        description: `${data.kpis.dueLiquidationCount} to liquidate • ${data.kpis.needsRevisionCount} returned`,
        icon: Warning,
        isAlert: data.kpis.actionRequiredCount > 0,
        href: "/ro/requests",
      },
      {
        label: "For Office Head Approval",
        value: String(data.kpis.forHeadApprovalCount),
        description: `Waiting for ${data.officeShort} Head`,
        icon: CheckCircle,
        href: data.isOfficeHead ? "/ro/approvals" : "/ro/requests",
      },
      {
        label: "My Drivers & Vehicles",
        value: String(data.kpis.dedicatedFleetCount),
        description: `${data.kpis.standbyFleetCount} Available • ${data.kpis.dispatchedFleetCount} On Trip`,
        icon: Car,
        href: "/ro/fleet",
      },
    ],
    [data]
  );

  return (
    <div className="space-y-6">
      {/* Header matching 01-ro-dashboard.html */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-1 min-w-0 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Requesting Office Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Manage {data.officeName} travel requests, monitor dedicated vehicles, and track approvals.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <Link
            href="/ro/requests"
            className="h-10 px-4 rounded-lg border border-input bg-card hover:bg-muted text-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors"
          >
            <span>View All Requests</span>
          </Link>
          <Link
            href="/ro/requests/new"
            prefetch={false}
            className="h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Plus className="size-4" />
            <span>New Request</span>
          </Link>
        </div>
      </div>

      {/* 4 Minimal KPI Cards */}
      <KpiGrid items={kpis} />

      {/* Department Request Queue & Approvals DataGrid */}
      <RoQueueSection
        officeRequests={data.officeRequests}
        approvalQueue={data.approvalQueue}
        isOfficeHead={data.isOfficeHead}
      />

      {/* Bottom 50/50 Grid: Dedicated Fleet Snapshot + Isolated Office Fuel Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: Office Dedicated Fleet Status */}
        <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                My Drivers &amp; Vehicles
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Vehicles assigned to your office
              </p>
            </div>
            <Link
              href="/ro/fleet"
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              Open My Drivers &amp; Vehicles &rarr;
            </Link>
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 flex-1">
            {data.dedicatedFleet.length > 0 ? (
              <div className="h-[222px] overflow-y-auto minimal-scrollbar space-y-2.5 pr-1.5">
                {data.dedicatedFleet.map((v) => {
                  const isHold =
                    v.ltoStatusLabel === "Compliance Hold" ||
                    v.operationalStatus === "Under Repair";
                  return (
                    <Link
                      key={v.id}
                      href="/ro/fleet"
                      className="p-3.5 rounded-lg border border-border bg-muted/20 hover:bg-muted/50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold font-mono text-primary text-xs truncate">
                          {v.plateNo}{" "}
                          <span className="text-foreground font-sans font-medium">
                            &bull; {v.model}
                          </span>
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                          {v.vehicleType} &bull; {v.ltoStatusLabel} ({v.fuelBalanceLiters} L)
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                          v.operationalStatus === "On Trip"
                            ? "bg-primary/10 text-primary border-primary/20"
                            : isHold
                              ? "bg-rose-500/10 text-rose-700 border-rose-500/20"
                              : "bg-emerald-500/10 text-emerald-700 border-emerald-500/20"
                        }`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${
                            v.operationalStatus === "On Trip"
                              ? "bg-primary"
                              : isHold
                                ? "bg-rose-500"
                                : "bg-emerald-500"
                          }`}
                        />
                        <span>{isHold && v.operationalStatus !== "Under Repair" ? "Hold" : v.operationalStatus}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 rounded-lg border border-dashed border-border text-center text-xs text-muted-foreground">
                No dedicated vehicles currently assigned to {data.officeShort}. Use PGSO Central Pool in New Request.
              </div>
            )}
          </div>
        </div>

        {/* Right: Isolated Office Fuel & Travel Summary */}
        <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                {data.officeShort} Fuel &amp; Travel Summary ({data.fuelSummary.monthLabel})
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Department-isolated consumption at Daet Weekly Diesel Rate (₱
                {data.fuelSummary.dieselRate.toFixed(2)}/L)
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
              &#9679; Within Quota
            </span>
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 space-y-4 flex-1">
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">Month Dispatches</p>
                <p className="text-lg font-bold font-mono text-foreground">
                  {data.fuelSummary.dispatchesCount} Trips
                </p>
              </div>
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">Fuel Consumed</p>
                <p className="text-lg font-bold font-mono text-foreground">
                  {data.fuelSummary.litersConsumed.toFixed(1)} L
                </p>
              </div>
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">{data.officeShort} Fuel Outlay</p>
                <p className="text-lg font-bold font-mono text-primary">
                  ₱
                  {data.fuelSummary.totalCostPeso.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>
            </div>

            {data.fuelSummary.pendingLiquidationTicketNo ? (
              <div className="p-3.5 rounded-lg border border-border bg-card text-xs space-y-1">
                <p className="font-semibold text-foreground">
                  Post-Trip Liquidation Reminder
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  Trip{" "}
                  <strong className="font-mono text-foreground">
                    {data.fuelSummary.pendingLiquidationTicketNo}
                  </strong>{" "}
                  ({data.fuelSummary.pendingLiquidationDestination}) requires submitted fuel consumption &amp; driver rating to close out {data.officeShort}&apos;s ledger.
                </p>
                <Link
                  href={`/ro/liquidate/${encodeURIComponent(
                    data.fuelSummary.pendingLiquidationTicketNo
                  )}`}
                  className="inline-block font-semibold text-primary hover:underline pt-1"
                >
                  Submit Liquidation Now &rarr;
                </Link>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 text-xs text-muted-foreground">
                All returned {data.officeShort} trips have settled post-trip liquidations for {data.fuelSummary.monthLabel}.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
