"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle,
  Clock,
  PencilSimple,
  Plus,
  UserCheck,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import { RoQueueSection } from "@/components/ro/dashboard/ro-queue-section";
import type { RoDashboardData } from "@/types/ro.types";

interface RoHeadDashboardViewProps {
  data: RoDashboardData;
}

export function RoHeadDashboardView({ data }: RoHeadDashboardViewProps) {
  const kpis: KpiItem[] = useMemo(
    () => [
      {
        label: "For My Approval",
        value: String(data.kpis.forHeadApprovalCount),
        description: `Pending ${data.officeShort} staff sign-offs`,
        icon: CheckCircle,
        isAlert: data.kpis.forHeadApprovalCount > 0,
      },
      {
        label: "Endorsed This Month",
        value: String(data.kpis.endorsedThisMonthCount),
        description: `${data.fuelSummary.monthLabel} signed ${data.officeShort} tickets`,
        icon: CheckCircle,
      },
      {
        label: "Office Action Needed",
        value: String(data.kpis.actionRequiredCount),
        description: `${data.kpis.dueLiquidationCount} due liquidation • ${data.kpis.needsRevisionCount} returned`,
        icon: Clock,
      },
      {
        label: "Signatory Mode",
        value: data.actingAsOic ? "Acting OIC" : "Head Active",
        description: data.actingAsOic
          ? "Delegated Office Head clearance active"
          : data.activeOicSummary
            ? `OIC: ${data.activeOicSummary.oicName}`
            : "No active OIC delegation • Stamp ready",
        icon: PencilSimple,
      },
    ],
    [data]
  );

  const urgentPending =
    data.approvalQueue.find(
      (item) => item.isEmergency || item.statusLabel.toLowerCase().includes("urgent")
    ) ||
    data.officeRequests.find(
      (item) =>
        item.isEmergency &&
        item.requestStatus !== "cancelled" &&
        item.requestStatus !== "liquidated" &&
        item.canEdit
    );

  return (
    <div className="space-y-6">
      {/* Executive Header matching 01-head-dashboard.html */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-1 min-w-0 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Office Head Portal &mdash; {data.officeName}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Sign off staff Trip Tickets &amp; RIS endorsements, monitor {data.officeShort} fleet readiness, and delegate Acting OIC authority when away.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {data.isPermanentHead && (
            <Link
              href="/ro/oic"
              className="h-10 px-4 rounded-lg border border-input bg-card hover:bg-muted text-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors"
            >
              <UserCheck className="size-4 text-muted-foreground" />
              <span>Appoint Acting OIC</span>
            </Link>
          )}
          <Link
            href="/ro/approvals"
            className="h-10 px-4 rounded-lg border border-input bg-card hover:bg-muted text-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition-colors"
          >
            <span>Approval Queue &rarr;</span>
          </Link>
          <Link
            href="/ro/requests/new"
            className="h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Plus className="size-4" />
            <span>New Request</span>
          </Link>
        </div>
      </div>

      {/* Acting OIC Context Banner */}
      {data.actingAsOic && (
        <div className="p-4 rounded-xl border border-primary/25 bg-primary/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-bold text-primary">
              Acting Office Head (OIC) Authority Active
            </p>
            <p className="text-muted-foreground mt-0.5">
              You are temporarily authorized to review, endorse, and return {data.officeShort} staff travel requests.
            </p>
          </div>
          <Link
            href="/ro/approvals"
            className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground font-semibold inline-flex items-center justify-center shrink-0"
          >
            Review Pending Queue
          </Link>
        </div>
      )}

      {/* Conditional Urgent Notice */}
      {urgentPending && (
        <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Warning className="size-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-amber-900">
                Urgent Emergency Request Requires Sign-Off
              </p>
              <p className="mt-0.5 leading-relaxed">
                <span className="font-mono font-bold">{urgentPending.identifier}</span> (
                {urgentPending.destination}) awaits Office Head endorsement.
              </p>
            </div>
          </div>
          <Link
            href={`/ro/requests/${encodeURIComponent(urgentPending.identifier)}`}
            className="h-9 px-3.5 rounded-lg bg-card border border-amber-500/30 text-amber-900 hover:bg-amber-50 font-semibold text-xs inline-flex items-center justify-center shrink-0"
          >
            Review Request
          </Link>
        </div>
      )}

      {/* 4 KPI Cards */}
      <KpiGrid items={kpis} />

      {/* Dual Queue Workspace (For My Approval & Office Requests) */}
      <RoQueueSection
        officeRequests={data.officeRequests}
        approvalQueue={data.approvalQueue}
        isOfficeHead={data.isOfficeHead}
        defaultTab={data.approvalQueue.length > 0 ? "approve" : "office"}
      />

      {/* Bottom 2-Column Summary: Acting OIC + Digital Stamp | Office Fuel Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Acting OIC &amp; Digital Signature Stamp
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Manage temporary OIC delegation and TT/RIS printout signature
              </p>
            </div>
            {data.isPermanentHead && (
              <Link
                href="/ro/oic"
                className="text-xs font-semibold text-primary hover:underline shrink-0"
              >
                Manage OIC &rarr;
              </Link>
            )}
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 space-y-4 text-xs flex-1">
            <div className="p-4 rounded-xl border border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-bold text-foreground">Current Signatory</p>
                <p className="text-muted-foreground">
                  {data.userName} &bull; {data.userPosition} ({data.officeShort})
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                <span className="size-1.5 rounded-full bg-emerald-600" />
                <span>{data.actingAsOic ? "Acting OIC" : "Active Signatory"}</span>
              </span>
            </div>

            {data.activeOicSummary && (
              <div className="p-3.5 rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-900 space-y-0.5">
                <p className="font-bold">
                  OIC Delegation ({data.activeOicSummary.status.toUpperCase()}):{" "}
                  {data.activeOicSummary.oicName}
                </p>
                <p className="text-[11px] font-mono">
                  {data.activeOicSummary.windowLabel} &bull; {data.activeOicSummary.reason}
                </p>
              </div>
            )}

            <div className="p-4 rounded-xl border border-dashed border-border bg-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Digital Approval Printout Preview
                </span>
                {data.isPermanentHead && (
                  <Link
                    href="/ro/oic#signature-stamp"
                    className="text-[11px] font-semibold text-primary hover:underline"
                  >
                    Configure Stamp
                  </Link>
                )}
              </div>
              <div className="pt-1 text-foreground">
                {data.signatureImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.signatureImageUrl}
                    alt="Digital signature stamp"
                    className="h-10 object-contain mb-1"
                  />
                ) : (
                  <p className="font-semibold italic text-sm text-primary">{data.userName}</p>
                )}
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Digitally Signed &bull; {data.userPosition} ({data.officeShort})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {data.isPermanentHead && (
                <Link
                  href="/ro/oic"
                  className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted font-semibold text-xs inline-flex items-center justify-center transition-colors"
                >
                  Schedule Leave / OIC Dates
                </Link>
              )}
              <Link
                href="/ro/approvals"
                className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs inline-flex items-center justify-center transition-colors"
              >
                Open Pending Approvals ({data.kpis.forHeadApprovalCount})
              </Link>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                {data.officeShort} Fuel &amp; Fleet Readiness ({data.fuelSummary.monthLabel})
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Isolated consumption at Daet Rate (₱{data.fuelSummary.dieselRate.toFixed(2)}/L)
              </p>
            </div>
            <Link
              href="/ro/fleet"
              className="text-xs font-semibold text-primary hover:underline shrink-0"
            >
              My Fleet &rarr;
            </Link>
          </div>

          <div className="px-4 sm:px-6 pt-6 pb-6 space-y-4 flex-1 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1">
                <p className="text-muted-foreground">Month Trips</p>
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
                <p className="text-muted-foreground">{data.officeShort} Outlay</p>
                <p className="text-lg font-bold font-mono text-primary">
                  ₱
                  {data.fuelSummary.totalCostPeso.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>
            </div>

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
                      className="p-3 rounded-lg border border-border bg-muted/20 hover:bg-muted/50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold font-mono text-primary truncate">
                          {v.plateNo}{" "}
                          <span className="text-foreground font-sans font-medium">
                            &bull; {v.model}
                          </span>
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {v.vehicleType} &bull; {v.ltoStatusLabel} ({v.fuelBalanceLiters} L)
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                          v.operationalStatus === "On Trip"
                            ? "text-primary"
                            : isHold
                              ? "text-rose-600"
                              : "text-emerald-600"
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
              <div className="p-4 rounded-lg border border-dashed border-border text-center text-muted-foreground">
                No dedicated vehicles assigned to {data.officeShort}. Staff may request PGSO Central Pool units.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
