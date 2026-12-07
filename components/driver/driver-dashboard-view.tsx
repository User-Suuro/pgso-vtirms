"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarBlank,
  Car,
  CheckCircle,
  ClipboardText,
  Clock,
  Lock,
  Play,
  Users,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { DriverPwaBridge } from "@/components/driver/driver-pwa-bridge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { startDriverTripAction } from "@/actions/driver-portal.actions";
import {
  enqueueOfflineDriverAction,
  loadDriverPortalSnapshot,
  useNetworkOnlineStatus,
  useOfflineDriverQueue,
} from "@/lib/driver-offline";
import type { DriverPortalData, DriverPortalTrip } from "@/types/driver-portal.types";

interface DriverDashboardViewProps {
  initialData: DriverPortalData;
  userId: number;
}

function getDutyDotBadge(status: DriverPortalData["profile"]["dutyStatus"]): {
  label: string;
  classes: string;
  dot: string;
} {
  if (status === "on_duty") {
    return {
      label: "On Trip",
      classes: "bg-primary/10 text-primary border-primary/20",
      dot: "bg-primary",
    };
  }
  if (status === "on_leave") {
    return {
      label: "On Leave",
      classes: "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300",
      dot: "bg-rose-500",
    };
  }
  return {
    label: "Standby",
    classes: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300",
    dot: "bg-emerald-500",
  };
}

function cleanTripPurpose(raw: string | null | undefined): string {
  return (raw || "")
    .replace(/\s*(?:—|--|-)?\s*\[Urgent(?:\s+Justification)?:\s*[^\]]+\]\s*$/i, "")
    .trim();
}

/**
 * Mobile-first Driver Portal Dashboard matching Figma Screen 2 with clean current styling & offline sync.
 */
export function DriverDashboardView({
  initialData,
  userId,
}: DriverDashboardViewProps) {
  const router = useRouter();
  const isOnline = useNetworkOnlineStatus();
  const queue = useOfflineDriverQueue(userId);
  const [startingId, setStartingId] = useState<number | null>(null);

  const cachedFallback = !isOnline ? loadDriverPortalSnapshot(userId) : null;
  const data = cachedFallback || initialData;
  const { profile, activeTrip, upcomingTrips, historyTrips } = data;

  const dutyBadge = getDutyDotBadge(profile.dutyStatus);
  const pendingLiquidationCount = historyTrips.filter(
    (t) => t.status === "completed_awaiting_liquidation"
  ).length;

  const isTripQueuedStarted = (trip: DriverPortalTrip | null) =>
    Boolean(
      trip &&
        queue.some(
          (q) => q.type === "start_trip" && q.tripTicketId === trip.tripTicketId
        )
    );

  const isTripQueuedSubmitted = (trip: DriverPortalTrip | null) =>
    Boolean(
      trip &&
        queue.some(
          (q) =>
            q.type === "submit_field_log" &&
            q.tripTicketId === trip.tripTicketId &&
            q.payload.markCompleted
        )
    );

  const handleStartTrip = async (trip: DriverPortalTrip) => {
    if (trip.isStartLocked) {
      toast.error("Dispatch Window Locked", {
        description:
          trip.scheduleFlagReason ||
          "Coordinate with PGSO TTP to reschedule the travel date before starting.",
      });
      return;
    }

    if (!isOnline) {
      enqueueOfflineDriverAction(userId, {
        id: `start-${trip.tripTicketId}`,
        type: "start_trip",
        tripTicketId: trip.tripTicketId,
        tripTicketNumber: trip.tripTicketNumber,
        createdAt: new Date().toISOString(),
      });
      toast.info("Trip Started Offline", {
        description: `${trip.tripTicketNumber} queued locally and will sync when connected.`,
      });
      return;
    }

    try {
      setStartingId(trip.tripTicketId);
      const res = await startDriverTripAction({ tripTicketId: trip.tripTicketId });
      if (!res.success) {
        toast.error("Unable to Start Trip", { description: res.error });
        return;
      }
      toast.success("Trip Started", { description: res.message });
      router.refresh();
    } finally {
      setStartingId(null);
    }
  };

  const activeIsStarted =
    activeTrip?.status === "in_transit" || isTripQueuedStarted(activeTrip);
  const activeIsQueuedCompleted = isTripQueuedSubmitted(activeTrip);

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-8">
      <DriverPwaBridge userId={userId} portalData={initialData} />

      {/* Driver Summary Strip */}
      <section className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-2xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <UserAvatar
            name={profile.fullName}
            avatarText={profile.avatarText}
            avatarUrl={profile.avatarUrl}
            syncKey={profile.employeeId || profile.email}
            className="size-11 text-sm border border-border shadow-2xs"
            fallbackClassName="bg-primary text-primary-foreground"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm sm:text-base font-bold text-foreground truncate">
                {profile.fullName}
              </p>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${dutyBadge.classes}`}
              >
                <span className={`size-1.5 rounded-full ${dutyBadge.dot}`} />
                <span>{dutyBadge.label}</span>
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-mono truncate mt-0.5">
              {profile.licenseNo ? `Prof Lic #${profile.licenseNo}` : profile.employeeId}
            </p>
          </div>
        </div>

        <Link
          href="/driver/profile"
          className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-primary inline-flex items-center gap-1 shrink-0"
        >
          <span>Profile</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </section>

      {/* Active Assigned Trip Card */}
      {activeTrip ? (
        <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${
                  activeIsQueuedCompleted
                    ? "bg-amber-500/10 text-amber-700 border-amber-500/20"
                    : activeIsStarted
                      ? "bg-primary/10 text-primary border-primary/20"
                      : "bg-emerald-500/10 text-emerald-700 border-emerald-500/20"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    activeIsQueuedCompleted
                      ? "bg-amber-500"
                      : activeIsStarted
                        ? "bg-primary"
                        : "bg-emerald-500"
                  }`}
                />
                <span>
                  {activeIsQueuedCompleted
                    ? "Completed Offline (Pending Sync)"
                    : activeIsStarted
                      ? "In Transit"
                      : "Active Trip"}
                </span>
              </span>
              <span className="font-mono text-xs sm:text-sm font-bold text-foreground">
                {activeTrip.tripTicketNumber}
              </span>
            </div>

            <span className="px-2.5 py-0.5 rounded-full border border-border bg-muted/50 text-xs font-semibold text-foreground">
              {activeTrip.officeShort}
            </span>
          </div>

          <div className="p-4 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                {activeTrip.destination}
              </h2>
              <p className="text-xs text-muted-foreground line-clamp-2">
                {cleanTripPurpose(activeTrip.purpose)}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-border bg-muted/20 flex items-center gap-3">
                <Car className="size-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">Assigned Vehicle &amp; Fuel</p>
                  <p className="font-semibold text-foreground truncate">
                    {activeTrip.vehicleLabel}
                  </p>
                  <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                    {activeTrip.allocatedFuelLabel}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-border bg-muted/20 flex items-center gap-3">
                <Clock className="size-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-muted-foreground">
                    Start and Return Date and Time
                  </p>
                  <p className="font-semibold text-foreground font-mono truncate">
                    Start: {activeTrip.startTimeLabel} &bull; End: {activeTrip.returnTimeLabel}
                  </p>
                  <p className="text-[11px] text-muted-foreground font-mono truncate">
                    {activeTrip.departureDateLabel}
                    {activeTrip.returnDateLabel &&
                    activeTrip.returnDateLabel !== activeTrip.departureDateLabel
                      ? ` – ${activeTrip.returnDateLabel}`
                      : ""}
                  </p>
                </div>
              </div>
            </div>

            {activeTrip.scheduleFlag &&
              activeTrip.scheduleFlag !== "none" &&
              !activeIsStarted && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                    activeTrip.scheduleFlag === "after_hours_locked" ||
                    activeTrip.scheduleFlag === "lapsed_locked"
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                      : "border-primary/25 bg-primary/5 text-foreground"
                  }`}
                >
                  <WarningCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">
                      {activeTrip.scheduleFlagLabel || "Dispatch Schedule Notice"}
                    </p>
                    {activeTrip.scheduleFlagReason && (
                      <p className="text-[11px] leading-relaxed opacity-90">
                        {activeTrip.scheduleFlagReason}
                      </p>
                    )}
                  </div>
                </div>
              )}

            <div className="space-y-2 pt-1">
              {!activeIsStarted && !activeIsQueuedCompleted && (
                <Button
                  type="button"
                  disabled={
                    Boolean(activeTrip.isStartLocked) ||
                    startingId === activeTrip.tripTicketId
                  }
                  onClick={() => void handleStartTrip(activeTrip)}
                  className="w-full h-11 text-xs sm:text-sm font-bold gap-2 cursor-pointer"
                >
                  {activeTrip.isStartLocked ? (
                    <Lock className="size-4" />
                  ) : (
                    <Play className="size-4" />
                  )}
                  <span>
                    {startingId === activeTrip.tripTicketId
                      ? "Starting Trip..."
                      : activeTrip.isStartLocked
                        ? activeTrip.scheduleFlag === "upcoming_future"
                          ? `Scheduled for ${activeTrip.departureDateLabel} (${activeTrip.startTimeLabel})`
                          : "Start Locked — PGSO TTP Reschedule Required"
                        : `Start Trip Now (${activeTrip.startTimeLabel})`}
                  </span>
                </Button>
              )}

              {(activeIsStarted || activeIsQueuedCompleted) && (
                <Link
                  href={`/driver/trips/${encodeURIComponent(activeTrip.tripTicketNumber)}/log?from=dashboard`}
                  className="w-full h-11 px-4 rounded-lg font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                >
                  <ClipboardText className="size-4" />
                  <span>Log Stops, Odometer, Fuel &amp; Signatures</span>
                </Link>
              )}

              <Link
                href={`/driver/trips/${encodeURIComponent(activeTrip.tripTicketNumber)}`}
                className="w-full h-10 px-4 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Users className="size-4 text-muted-foreground" />
                <span>
                  View Trip Details &amp; Passengers ({activeTrip.passengerCount} Pax)
                </span>
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-border bg-card p-6 text-center space-y-2 shadow-2xs">
          <CheckCircle className="size-8 text-primary mx-auto" />
          <p className="text-sm font-bold text-foreground">
            {upcomingTrips.length > 0 ? "No Active Trip Today" : "No Active Trip Right Now"}
          </p>
          <p className="text-xs text-muted-foreground">
            {upcomingTrips.length > 0
              ? `Next scheduled dispatch starts on ${upcomingTrips[0].departureDateLabel} (${upcomingTrips[0].startTimeLabel}). View full trip details under My Upcoming Trips below.`
              : "New Trip Tickets assigned to you by PGSO TTP will appear here automatically."}
          </p>
        </section>
      )}

      {/* 2 Compact KPI Cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Distance (Month)
          </p>
          <p className="text-2xl font-bold font-mono text-emerald-600">
            {profile.stats.monthlyDistanceKm.toLocaleString("en-US")} km
          </p>
          <p className="text-xs text-muted-foreground">
            {profile.stats.tripsCompleted} trip(s) finished
          </p>
        </div>

        <Link
          href="/driver/history"
          className="rounded-xl border border-border bg-card hover:border-primary/40 p-4 shadow-2xs space-y-1 transition-colors"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Pending Follow-Up
          </p>
          <p className="text-2xl font-bold font-mono text-amber-600">
            {pendingLiquidationCount} {pendingLiquidationCount === 1 ? "Trip" : "Trips"}
          </p>
          <p className="text-xs text-muted-foreground truncate">
            Awaiting RO/PGSO close
          </p>
        </Link>
      </div>

      {/* Upcoming Trips List */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">My Upcoming Trips</h2>
          <Link
            href="/driver/history"
            className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
          >
            <span>History</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {upcomingTrips.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            No additional upcoming trips queued after your current assignment.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {upcomingTrips.map((trip) => (
              <Link
                key={trip.tripTicketId}
                href={`/driver/trips/${encodeURIComponent(trip.tripTicketNumber)}`}
                className="p-4 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-primary">
                      {trip.departureDateLabel} &bull; {trip.startTimeLabel}
                    </span>
                    <span className="text-xs font-semibold text-foreground truncate">
                      &bull; {trip.destination}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono truncate">
                    {trip.tripTicketNumber} &bull; {trip.vehiclePlate} &bull; {trip.allocatedFuelLabel}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-muted/40 text-[11px] font-semibold text-muted-foreground shrink-0">
                  {trip.isStartLocked ? (
                    <Lock className="size-3" />
                  ) : (
                    <Clock className="size-3" />
                  )}
                  <span>
                    {trip.isRelayDriver
                      ? "Relay"
                      : trip.scheduleFlag === "upcoming_future"
                        ? `Unlocks ${trip.departureDateLabel}`
                        : "Standby"}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
