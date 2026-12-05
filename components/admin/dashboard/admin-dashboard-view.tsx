"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { NavigationArrow, Buildings, Warning, Users, GasPump, CaretRight, X } from "@phosphor-icons/react/dist/ssr";
import { ExecutiveHeader } from "./executive-header";
import { DispatchesTable } from "./dispatches-table";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import type { DashboardStats } from "@/actions/dashboard.actions";
import {
  type SystemSettings,
  DEFAULT_FUEL_PRICE_DIESEL,
  DEFAULT_FUEL_PRICE_GASOLINE,
} from "@/types/settings.types";

interface AdminDashboardViewProps {
  stats: DashboardStats;
  settings?: SystemSettings;
  isLoading?: boolean;
}

const TUESDAY_BANNER_EVENT = "pgso-tuesday-banner-dismissed";

function getLocalTodayIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function subscribeTuesdayBanner(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(TUESDAY_BANNER_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(TUESDAY_BANNER_EVENT, callback);
  };
}

export function AdminDashboardView({
  stats,
  settings,
  isLoading = false,
}: AdminDashboardViewProps) {
  const fuelPriceUpdatedAt = settings?.fuelPriceUpdatedAt;

  const getSnapshot = () => {
    const now = new Date();
    if (now.getDay() !== 2) return false;
    const todayIso = getLocalTodayIso(now);
    const updatedToday = fuelPriceUpdatedAt
      ? getLocalTodayIso(new Date(fuelPriceUpdatedAt)) === todayIso
      : false;
    if (updatedToday) return false;
    return window.localStorage.getItem(`pgso_tuesday_fuel_dismissed_${todayIso}`) !== "1";
  };

  const showTuesdayBanner = useSyncExternalStore(
    subscribeTuesdayBanner,
    getSnapshot,
    () => false
  );

  function handleDismissTuesdayBanner() {
    const todayIso = getLocalTodayIso(new Date());
    if (typeof window !== "undefined") {
      window.localStorage.setItem(`pgso_tuesday_fuel_dismissed_${todayIso}`, "1");
      window.dispatchEvent(new Event(TUESDAY_BANNER_EVENT));
    }
  }

  const dieselRate = settings?.fuelPriceDiesel ?? DEFAULT_FUEL_PRICE_DIESEL;
  const gasRate = settings?.fuelPriceGasoline ?? DEFAULT_FUEL_PRICE_GASOLINE;
  const kpis: KpiItem[] = [
    {
      label: "Active Trips",
      value: String(stats.activeDispatches),
      description:
        stats.activeDispatches > 0
          ? `${stats.activeDispatches} trip(s) currently on the road`
          : "No active trips right now",
      href: "/trip-tickets",
      icon: NavigationArrow,
      hasIconBox: true,
    },
    {
      label: "Capitol Offices",
      value: String(stats.totalOffices),
      description:
        stats.totalOffices > 0
          ? `${stats.totalOffices} registered requesting offices`
          : "No requesting offices yet",
      href: "/users?tab=offices",
      icon: Buildings,
      hasIconBox: true,
    },
    {
      label: "LTO & GSIS Alerts",
      value: String(stats.pendingAlerts),
      description:
        stats.pendingAlerts > 0
          ? `${stats.pendingAlerts} vehicle(s) expiring or expired`
          : "All vehicles up to date",
      href: "/vehicles",
      icon: Warning,
      isAlert: stats.pendingAlerts > 0,
      hasIconBox: true,
    },
    {
      label: "User Accounts",
      value: String(stats.totalUsers),
      description:
        stats.totalUsers > 0
          ? `${stats.totalUsers} registered staff accounts`
          : "No user accounts yet",
      href: "/users",
      icon: Users,
      hasIconBox: true,
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <ExecutiveHeader />

      {/* Tuesday Daet Weekly Fuel Benchmark Notice (Visible on Tuesdays until updated or dismissed) */}
      {showTuesdayBanner && (
        <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <GasPump className="size-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300">
                Tuesday Daet Fuel Price Calibration Check
              </p>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                Current benchmark for RIS &amp; COA Form 48 liquidation: Diesel ₱{dieselRate}/L • Gasoline ₱{gasRate}/L.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-amber-500/30 bg-card hover:bg-muted text-amber-900 dark:text-amber-200 font-semibold text-xs transition-colors"
            >
              <span>Update Fuel Rates</span>
              <CaretRight className="size-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={handleDismissTuesdayBanner}
              aria-label="Dismiss Tuesday fuel notice"
              title="Dismiss for today"
              className="size-8 rounded-lg border border-amber-500/20 bg-card/70 hover:bg-muted text-amber-800 dark:text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      <KpiGrid items={kpis} isLoading={isLoading} />
      <DispatchesTable records={stats.recentDispatches} isLoading={isLoading} />
    </div>
  );
}
