"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, MagnifyingGlass, Star } from "@phosphor-icons/react/dist/ssr";
import { Input } from "@/components/ui/input";
import { DriverPwaBridge } from "@/components/driver/driver-pwa-bridge";
import {
  loadDriverPortalSnapshot,
  useNetworkOnlineStatus,
} from "@/lib/driver-offline";
import type { DriverPortalData } from "@/types/driver-portal.types";

interface DriverHistoryViewProps {
  initialData: DriverPortalData;
  userId: number;
}

/**
 * Mobile-first My Trip History screen matching Figma Screen 8.
 */
export function DriverHistoryView({
  initialData,
  userId,
}: DriverHistoryViewProps) {
  const isOnline = useNetworkOnlineStatus();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "closed">("all");

  const data = (!isOnline ? loadDriverPortalSnapshot(userId) : null) || initialData;

  const filteredTrips = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.historyTrips.filter((trip) => {
      if (filter === "pending" && trip.status !== "completed_awaiting_liquidation") {
        return false;
      }
      if (filter === "closed" && trip.status !== "liquidated_closed") {
        return false;
      }
      if (!q) return true;
      return (
        trip.tripTicketNumber.toLowerCase().includes(q) ||
        trip.destination.toLowerCase().includes(q) ||
        trip.officeShort.toLowerCase().includes(q) ||
        trip.vehiclePlate.toLowerCase().includes(q)
      );
    });
  }, [data.historyTrips, search, filter]);

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-10">
      <DriverPwaBridge userId={userId} portalData={initialData} />

      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-foreground">
            My Trip History
          </h1>
          <p className="text-xs text-muted-foreground">
            Completed, awaiting liquidation, and closed Trip Tickets
          </p>
        </div>
        <Link
          href="/driver"
          className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          <ArrowLeft className="size-3.5" />
          <span>Trips</span>
        </Link>
      </div>

      {/* Filter & Search */}
      <div className="space-y-3">
        <div className="relative flex items-center">
          <MagnifyingGlass className="absolute left-3 size-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket #, destination, office, plate..."
            className="h-10 pl-9 text-xs bg-card"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "all" as const, label: `All (${data.historyTrips.length})` },
            {
              key: "pending" as const,
              label: `For Liquidation (${
                data.historyTrips.filter(
                  (t) => t.status === "completed_awaiting_liquidation"
                ).length
              })`,
            },
            {
              key: "closed" as const,
              label: `Liquidated (${
                data.historyTrips.filter((t) => t.status === "liquidated_closed")
                  .length
              })`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`h-8 px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.key
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* History List */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        {filteredTrips.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No completed trips match this filter yet.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredTrips.map((trip) => (
              <Link
                key={trip.tripTicketId}
                href={`/driver/trips/${encodeURIComponent(trip.tripTicketNumber)}`}
                className="p-4 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-mono text-xs font-bold text-primary">
                    {trip.tripTicketNumber}
                  </p>
                  <p className="text-sm font-semibold text-foreground truncate">
                    {trip.officeShort} &bull; {trip.destination}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono truncate">
                    {trip.departureDateLabel} &bull; {trip.vehiclePlate}
                    {trip.liquidationSummary
                      ? ` • ${trip.liquidationSummary.totalDistanceKm} km • ${trip.liquidationSummary.actualFuelConsumedLiters} L`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      trip.statusTone === "emerald"
                        ? "text-emerald-600"
                        : trip.statusTone === "amber"
                          ? "text-amber-600"
                          : "text-rose-600"
                    }`}
                  >
                    <span className="size-1.5 rounded-full bg-current" />
                    <span>{trip.statusLabel}</span>
                  </span>

                  {trip.liquidationSummary?.driverRatingOverall && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-amber-600">
                      <Star className="size-3" weight="fill" />
                      <span>{trip.liquidationSummary.driverRatingOverall}/5</span>
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
