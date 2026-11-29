"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CaretRight,
  Car,
  CheckCircle,
  ClipboardText,
  Clock,
  Eye,
  GasPump,
  Lock,
  MapPin,
  Play,
  Users,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { DriverPwaBridge } from "@/components/driver/driver-pwa-bridge";
import { startDriverTripAction } from "@/actions/driver-portal.actions";
import {
  enqueueOfflineDriverAction,
  useNetworkOnlineStatus,
  useOfflineDriverQueue,
} from "@/lib/driver-offline";
import type { DriverPortalData, DriverPortalTrip } from "@/types/driver-portal.types";

interface DriverTripDetailsViewProps {
  trip: DriverPortalTrip;
  portalData: DriverPortalData;
  userId: number;
}

/**
 * Clean mobile-first Trip Ticket Details screen matching Figma Screen 6.
 */
export function DriverTripDetailsView({
  trip,
  portalData,
  userId,
}: DriverTripDetailsViewProps) {
  const router = useRouter();
  const isOnline = useNetworkOnlineStatus();
  const queue = useOfflineDriverQueue(userId);
  const [isStarting, setIsStarting] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    url: string;
    fileName?: string | null;
  } | null>(null);

  const isStartedOffline = queue.some(
    (q) => q.type === "start_trip" && q.tripTicketId === trip.tripTicketId
  );
  const canLogFieldTrip = trip.status !== "scheduled" || isStartedOffline;
  const isLockedClosed =
    trip.status === "completed_awaiting_liquidation" ||
    trip.status === "liquidated_closed" ||
    trip.status === "cancelled_pre_issuance" ||
    trip.status === "voided_post_issuance";

  const handleStartTrip = async () => {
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
        description: `${trip.tripTicketNumber} queued locally. You can now log stops, odometer, fuel, and signatures.`,
      });
      return;
    }

    try {
      setIsStarting(true);
      const res = await startDriverTripAction({ tripTicketId: trip.tripTicketId });
      if (!res.success) {
        toast.error("Unable to Start Trip", { description: res.error });
        return;
      }
      toast.success("Trip Started", { description: res.message });
      router.refresh();
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-10">
      <DriverPwaBridge userId={userId} portalData={portalData} />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
        <Link href="/driver" className="font-bold text-primary hover:underline">
          My Trips
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" />
        <span className="font-bold text-foreground font-mono truncate">
          {trip.tripTicketNumber}
        </span>
      </nav>

      {/* Official Trip Ticket Card */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold">
              Official Trip Ticket
            </span>
            <span className="font-mono text-xs sm:text-sm font-bold text-foreground">
              {trip.tripTicketNumber}
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              trip.statusTone === "emerald"
                ? "text-emerald-600"
                : trip.statusTone === "amber"
                  ? "text-amber-600"
                  : trip.statusTone === "destructive"
                    ? "text-rose-600"
                    : "text-primary"
            }`}
          >
            <span className="size-1.5 rounded-full bg-current" />
            <span>{trip.statusLabel}</span>
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-3 text-xs">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-foreground">
              {trip.officeShort} &bull; {trip.destination}
            </h1>
            <p className="text-muted-foreground font-mono mt-1">
              {trip.travelOrderNo} &bull; {trip.departureDateLabel}
              {trip.returnDateLabel && trip.returnDateLabel !== trip.departureDateLabel
                ? ` – ${trip.returnDateLabel}`
                : ""}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg border border-border bg-muted/20">
            <div className="flex flex-col justify-between gap-1">
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Clock className="size-3.5 text-primary shrink-0" />
                <span>Authorized Start Time</span>
              </span>
              <span className="font-mono font-bold text-foreground text-sm">
                {trip.startTimeLabel}
              </span>
            </div>
            <div className="flex flex-col justify-between gap-1">
              <span className="text-[11px] text-muted-foreground">
                Expected Return Time
              </span>
              <span className="font-mono font-bold text-foreground text-sm">
                {trip.returnTimeLabel}
              </span>
            </div>
          </div>

          {trip.scheduleFlag &&
            trip.scheduleFlag !== "none" &&
            trip.status === "scheduled" && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  trip.scheduleFlag === "after_hours_locked" ||
                  trip.scheduleFlag === "lapsed_locked"
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                    : "border-primary/25 bg-primary/5 text-foreground"
                }`}
              >
                <WarningCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">
                    {trip.scheduleFlagLabel || "Dispatch Schedule Notice"}
                  </p>
                  {trip.scheduleFlagReason && (
                    <p className="text-[11px] leading-relaxed opacity-90">
                      {trip.scheduleFlagReason}
                    </p>
                  )}
                </div>
              </div>
            )}

          <p className="text-foreground leading-relaxed pt-1 border-t border-border">
            {trip.purpose}
          </p>
        </div>
      </section>

      {/* Assigned Vehicle & Fuel Card */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <Car className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">Assigned Vehicle &amp; Fuel</h2>
        </div>

        <div className="p-4 sm:p-6 divide-y divide-border text-xs">
          <div className="pb-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground shrink-0">Vehicle Unit</span>
            <span className="font-semibold text-foreground text-right min-w-0 truncate">
              {trip.vehicleLabel}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground flex items-center gap-1.5 min-w-0">
              <GasPump className="size-3.5 shrink-0" />
              <span className="truncate">
                Fuel ({trip.risNumber ? trip.risNumber : "RIS Issued"})
              </span>
            </span>
            <div className="text-right shrink-0">
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap block">
                {trip.allocatedFuelLabel}
              </span>
              {trip.risNetIssuedNote && (
                <span className="text-[11px] text-muted-foreground block">
                  {trip.risNetIssuedNote}
                </span>
              )}
            </div>
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground shrink-0">Starting Odometer</span>
            <span className="font-mono font-bold text-foreground text-right whitespace-nowrap shrink-0">
              {trip.startingOdometer.toLocaleString("en-US")} km
            </span>
          </div>
          {trip.primaryDriverName && (
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">Main Driver</span>
              <span className="font-semibold text-foreground text-right min-w-0 truncate">
                {trip.primaryDriverName}
              </span>
            </div>
          )}
          {trip.relayDriverName && (
            <div className="pt-3 flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">Relief / Alternate Driver</span>
              <span className="font-semibold text-foreground text-right min-w-0 truncate">
                {trip.relayDriverName}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Companion Convoy Notice Card */}
      {trip.convoyCompanions && trip.convoyCompanions.length > 0 && (
        <section className="rounded-xl border border-primary/25 bg-primary/5 shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 py-3.5 border-b border-primary/15 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-primary flex items-center gap-2">
              <Car className="size-4 shrink-0" />
              <span>Convoy Companion ({trip.convoyCompanions.length})</span>
            </h2>
            <span className="text-[11px] font-mono font-semibold text-primary">
              {trip.travelOrderNo}
            </span>
          </div>
          <div className="p-4 sm:px-6 space-y-2 text-xs">
            <p className="text-[11px] text-muted-foreground">
              You are traveling in a convoy with {trip.convoyCompanions.length} other vehicle
              {trip.convoyCompanions.length > 1 ? "s" : ""} on this Travel Order:
            </p>
            <div className="space-y-1.5">
              {trip.convoyCompanions.map((comp) => (
                <div
                  key={comp.tripTicketNumber}
                  className="p-2.5 rounded-lg border border-border bg-card flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">
                      {comp.vehicleLabel}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      Driver: {comp.driverName}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-primary shrink-0">
                    {comp.tripTicketNumber}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Completed / Pending Liquidation Field Summary */}
      {(trip.status === "completed_awaiting_liquidation" ||
        trip.status === "liquidated_closed") && (
        <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <ClipboardText className="size-4 text-primary" />
              <span>Submitted Trip &amp; Field Log Summary</span>
            </h2>
          </div>

          <div className="p-4 sm:p-6 divide-y divide-border text-xs">
            <div className="pb-3 flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">Actual Departure</span>
              <span className="font-mono font-semibold text-foreground text-right">
                {trip.actualDepartureLabel || `${trip.departureDateLabel} • ${trip.startTimeLabel}`}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">Actual Arrival</span>
              <span className="font-mono font-semibold text-foreground text-right">
                {trip.actualArrivalLabel || `${trip.returnDateLabel} • ${trip.returnTimeLabel}`}
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <span className="text-muted-foreground shrink-0">Ending Odometer</span>
              <span className="font-mono font-bold text-foreground text-right">
                {trip.fieldLog.odometerDamaged
                  ? `Override (${trip.fieldLog.estimatedDistanceKm ?? trip.liquidationSummary?.totalDistanceKm ?? 0} km est.)`
                  : trip.fieldLog.arrivalOdometer !== null
                    ? `${trip.fieldLog.arrivalOdometer.toLocaleString("en-US")} km`
                    : "Not recorded"}
              </span>
            </div>
            {trip.fieldLog.fuelConsumedLiters && (
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-muted-foreground shrink-0">Fuel Logged</span>
                <span className="font-mono font-semibold text-foreground text-right">
                  {trip.fieldLog.fuelConsumedLiters} L
                  {trip.fieldLog.fuelReceiptNo ? ` • OR #${trip.fieldLog.fuelReceiptNo}` : ""}
                </span>
              </div>
            )}
            {(trip.fieldLog.odometerPhotoUrl || trip.fieldLog.fuelReceiptUrl) && (
              <div className="pt-3 space-y-2">
                <p className="text-muted-foreground font-medium">Submitted Field Photos</p>
                <div className="flex flex-wrap gap-2">
                  {trip.fieldLog.odometerPhotoUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setPreviewDoc({
                          title: "Submitted Odometer Photo",
                          url: trip.fieldLog.odometerPhotoUrl as string,
                          fileName: trip.fieldLog.odometerPhotoName,
                        })
                      }
                      className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
                    >
                      <Eye className="size-4 text-primary" />
                      <span>View Odometer Photo</span>
                    </Button>
                  )}
                  {trip.fieldLog.fuelReceiptUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setPreviewDoc({
                          title: "Submitted Fuel Receipt Photo",
                          url: trip.fieldLog.fuelReceiptUrl as string,
                          fileName: trip.fieldLog.fuelReceiptName,
                        })
                      }
                      className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
                    >
                      <Eye className="size-4 text-primary" />
                      <span>View Fuel Receipt</span>
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Authorized Passengers & Sign-Off Status */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Users className="size-4 text-primary" />
            <span>Authorized Passengers ({trip.passengerCount})</span>
          </h2>
        </div>

        {trip.fieldLog.passengerSignoffs.length === 0 ? (
          <div className="p-4 sm:p-6 text-xs text-muted-foreground">
            {trip.passengerCount} authorized personnel on this mission. Drivers can add passenger names or capture signatures on the trip log screen.
          </div>
        ) : (
          <div className="divide-y divide-border text-xs">
            {trip.fieldLog.passengerSignoffs.map((pax, idx) => (
              <div
                key={`${pax.name}-${idx}`}
                className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground truncate">
                    {idx + 1}. {pax.name}
                  </p>
                  {pax.role && (
                    <p className="text-[11px] text-muted-foreground truncate">
                      {pax.role}
                    </p>
                  )}
                </div>
                {pax.signatureDataUrl ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 shrink-0">
                    <CheckCircle className="size-3.5" />
                    <span>Signed</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {pax.isExtra ? "Added on field" : "Listed"}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recorded Stops Preview */}
      {trip.stops.length > 0 && (
        <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
            <MapPin className="size-4 text-primary" />
            <h2 className="text-sm font-bold text-foreground">
              Recorded Itinerary Stops ({trip.stops.length})
            </h2>
          </div>
          <div className="divide-y divide-border text-xs">
            {trip.stops.map((stop, idx) => (
              <div
                key={stop.id || idx}
                className="px-4 sm:px-6 py-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-foreground">
                    Leg {idx + 1}: {stop.fromPlace} &rarr; {stop.toPlace}
                  </p>
                  {stop.purpose && (
                    <p className="text-[11px] text-muted-foreground truncate">
                      {stop.purpose}
                    </p>
                  )}
                </div>
                <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                  {stop.arrivalTime || stop.departureTime || `${stop.kmsTravelled} km`}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Actions */}
      <div className="space-y-2 pt-1">
        {!isLockedClosed &&
          (!canLogFieldTrip ? (
            trip.isStartLocked ? (
              <div className="w-full h-11 px-4 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 font-bold text-xs inline-flex items-center justify-center gap-2">
                <Lock className="size-4 shrink-0" />
                <span>Field Trip Log Locked — PGSO TTP Reschedule Required</span>
              </div>
            ) : (
              <div className="space-y-2">
                <Button
                  type="button"
                  disabled={isStarting}
                  onClick={() => void handleStartTrip()}
                  className="w-full h-11 text-xs sm:text-sm font-bold gap-2 cursor-pointer"
                >
                  <Play className="size-4" />
                  <span>
                    {isStarting
                      ? "Starting Trip..."
                      : `Start Trip Now (${trip.startTimeLabel})`}
                  </span>
                </Button>
                <p className="text-[11px] text-center text-muted-foreground">
                  Start this trip first to unlock stops, odometer, fuel, and passenger signatures.
                </p>
              </div>
            )
          ) : (
            <Link
              href={`/driver/trips/${encodeURIComponent(trip.tripTicketNumber)}/log`}
              className="w-full h-11 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              <ClipboardText className="size-4" />
              <span>Proceed to Field Trip Log &amp; Stops</span>
              <ArrowRight className="size-4" />
            </Link>
          ))}

        <Link
          href="/driver"
          className="w-full h-10 px-4 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Dashboard</span>
        </Link>
      </div>

      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
        title={previewDoc?.title || "Submitted Photo"}
        url={previewDoc?.url || null}
        fileName={previewDoc?.fileName}
      />
    </div>
  );
}
