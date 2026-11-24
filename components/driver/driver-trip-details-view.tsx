"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CaretRight,
  Car,
  CheckCircle,
  ClipboardText,
  Clock,
  GasPump,
  Lock,
  MapPin,
  Users,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { DriverPwaBridge } from "@/components/driver/driver-pwa-bridge";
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
  const isLockedClosed =
    trip.status === "liquidated_closed" ||
    trip.status === "cancelled_pre_issuance" ||
    trip.status === "voided_post_issuance";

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

          <div className="grid grid-cols-2 gap-3 p-3 rounded-lg border border-border bg-muted/20">
            <div>
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Clock className="size-3.5 text-primary" />
                <span>Authorized Start Time</span>
              </span>
              <span className="font-mono font-bold text-foreground text-sm block mt-0.5">
                {trip.startTimeLabel}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground block">
                Expected Return Time
              </span>
              <span className="font-mono font-bold text-foreground text-sm block mt-0.5">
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
            <span className="text-muted-foreground">Vehicle Unit</span>
            <span className="font-semibold text-foreground text-right">
              {trip.vehicleLabel}
            </span>
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <GasPump className="size-3.5" />
              <span>Fuel (RIS {trip.risNumber ? `#${trip.risNumber}` : "Issued"})</span>
            </span>
            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
              {trip.allocatedFuelLabel}
            </span>
          </div>
          <div className="pt-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Starting Odometer</span>
            <span className="font-mono font-bold text-foreground">
              {trip.startingOdometer.toLocaleString("en-US")} km
            </span>
          </div>
        </div>
      </section>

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
          (trip.status === "scheduled" && trip.isStartLocked ? (
            <div className="w-full h-11 px-4 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 font-bold text-xs inline-flex items-center justify-center gap-2">
              <Lock className="size-4 shrink-0" />
              <span>Field Trip Log Locked — PGSO TTP Reschedule Required</span>
            </div>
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
    </div>
  );
}
