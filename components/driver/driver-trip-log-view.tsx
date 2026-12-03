"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CaretRight,
  CheckCircle,
  FloppyDisk,
  GasPump,
  Gauge,
  Lock,
  MapPin,
  PenNib,
  Play,
  Plus,
  Trash,
  Users,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DriverPwaBridge } from "@/components/driver/driver-pwa-bridge";
import { DriverOfflinePhotoBox } from "@/components/driver/driver-offline-photo-box";
import { DriverStopModal } from "@/components/driver/driver-stop-modal";
import { DriverSignatureModal } from "@/components/driver/driver-signature-modal";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import {
  startDriverTripAction,
  submitDriverFieldLogAction,
} from "@/actions/driver-portal.actions";
import {
  clearTripDraftLocally,
  enqueueOfflineDriverAction,
  getOfflineDriverQueue,
  loadTripDraftLocally,
  saveTripDraftLocally,
  useNetworkOnlineStatus,
  useOfflineDriverQueue,
} from "@/lib/driver-offline";
import type {
  DriverPassengerSignoff,
  DriverPortalData,
  DriverPortalTrip,
  DriverStopRecord,
} from "@/types/driver-portal.types";

interface DriverTripLogViewProps {
  trip: DriverPortalTrip;
  portalData: DriverPortalData;
  userId: number;
}

interface LocalTripLogDraft {
  departureOdometer: number;
  arrivalOdometer: string;
  odometerDamaged: boolean;
  estimatedDistanceKm: string;
  odometerPhotoFileId: number | null;
  odometerPhotoUrl: string | null;
  odometerPhotoName: string | null;
  offlineOdometerDataUrl: string | null;
  fuelConsumedLiters: string;
  fuelReceiptNo: string;
  fuelReceiptFileId: number | null;
  fuelReceiptUrl: string | null;
  fuelReceiptName: string | null;
  offlineFuelReceiptDataUrl: string | null;
  stops: DriverStopRecord[];
  passengerSignoffs: DriverPassengerSignoff[];
  notes: string;
}

/**
 * Mobile-first Field Trip Log workspace matching Figma Screens 3 & 4
 * with offline capture, fuel receipt upload, extra passengers, and touchscreen signatures.
 */
export function DriverTripLogView({
  trip,
  portalData,
  userId,
}: DriverTripLogViewProps) {
  const router = useRouter();
  const isOnline = useNetworkOnlineStatus();
  const queue = useOfflineDriverQueue(userId);
  const [isStartingTrip, setIsStartingTrip] = useState(false);
  const isStartedOffline = queue.some(
    (q) => q.type === "start_trip" && q.tripTicketId === trip.tripTicketId
  );
  const isTripFinished =
    trip.status === "completed_awaiting_liquidation" ||
    trip.status === "liquidated_closed" ||
    trip.status === "cancelled_pre_issuance" ||
    trip.status === "voided_post_issuance";
  const canLogFieldTrip =
    !isTripFinished && (trip.status !== "scheduled" || isStartedOffline);

  const initialDraft = useMemo<LocalTripLogDraft>(() => {
    const saved = loadTripDraftLocally<LocalTripLogDraft>(userId, trip.tripTicketId);
    if (saved) return saved;

    const queuedSubmission = getOfflineDriverQueue(userId).find(
      (q) => q.type === "submit_field_log" && q.tripTicketId === trip.tripTicketId
    );
    if (queuedSubmission && queuedSubmission.type === "submit_field_log") {
      const p = queuedSubmission.payload;
      return {
        departureOdometer: p.departureOdometer,
        arrivalOdometer: p.arrivalOdometer !== null ? String(p.arrivalOdometer) : "",
        odometerDamaged: p.odometerDamaged,
        estimatedDistanceKm:
          p.estimatedDistanceKm !== null ? String(p.estimatedDistanceKm) : "",
        odometerPhotoFileId: p.odometerPhotoFileId,
        odometerPhotoUrl: trip.fieldLog.odometerPhotoUrl,
        odometerPhotoName:
          queuedSubmission.offlineOdometerFilename || trip.fieldLog.odometerPhotoName,
        offlineOdometerDataUrl: queuedSubmission.offlineOdometerDataUrl || null,
        fuelConsumedLiters: p.fuelConsumedLiters || "",
        fuelReceiptNo: p.fuelReceiptNo || "",
        fuelReceiptFileId: p.fuelReceiptFileId,
        fuelReceiptUrl: trip.fieldLog.fuelReceiptUrl,
        fuelReceiptName:
          queuedSubmission.offlineFuelReceiptFilename || trip.fieldLog.fuelReceiptName,
        offlineFuelReceiptDataUrl:
          queuedSubmission.offlineFuelReceiptDataUrl || null,
        stops: p.stops.map((s) => ({
          orderIndex: s.orderIndex,
          stopCategory: s.stopCategory,
          fromPlace: s.fromPlace,
          toPlace: s.toPlace,
          departureTime: s.departureTime || "",
          arrivalTime: s.arrivalTime || "",
          kmsTravelled: s.kmsTravelled,
          purpose: s.purpose || "",
        })),
        passengerSignoffs: p.passengerSignoffs,
        notes: p.notes || "",
      };
    }

    return {
      departureOdometer: trip.fieldLog.departureOdometer,
      arrivalOdometer:
        trip.fieldLog.arrivalOdometer !== null
          ? String(trip.fieldLog.arrivalOdometer)
          : "",
      odometerDamaged: trip.fieldLog.odometerDamaged,
      estimatedDistanceKm:
        trip.fieldLog.estimatedDistanceKm !== null
          ? String(trip.fieldLog.estimatedDistanceKm)
          : "",
      odometerPhotoFileId: trip.fieldLog.odometerPhotoFileId,
      odometerPhotoUrl: trip.fieldLog.odometerPhotoUrl,
      odometerPhotoName: trip.fieldLog.odometerPhotoName,
      offlineOdometerDataUrl: null,
      fuelConsumedLiters: trip.fieldLog.fuelConsumedLiters,
      fuelReceiptNo: trip.fieldLog.fuelReceiptNo,
      fuelReceiptFileId: trip.fieldLog.fuelReceiptFileId,
      fuelReceiptUrl: trip.fieldLog.fuelReceiptUrl,
      fuelReceiptName: trip.fieldLog.fuelReceiptName,
      offlineFuelReceiptDataUrl: null,
      stops: trip.stops,
      passengerSignoffs: trip.fieldLog.passengerSignoffs,
      notes: trip.fieldLog.notes,
    };
  }, [trip, userId]);

  const [departureOdometer, setDepartureOdometer] = useState(initialDraft.departureOdometer);
  const [arrivalOdometer, setArrivalOdometer] = useState(initialDraft.arrivalOdometer);
  const [odometerDamaged, setOdometerDamaged] = useState(initialDraft.odometerDamaged);
  const [estimatedDistanceKm, setEstimatedDistanceKm] = useState(initialDraft.estimatedDistanceKm);
  const [odometerPhotoFileId, setOdometerPhotoFileId] = useState<number | null>(
    initialDraft.odometerPhotoFileId
  );
  const [odometerPhotoUrl, setOdometerPhotoUrl] = useState<string | null>(
    initialDraft.odometerPhotoUrl
  );
  const [odometerPhotoName, setOdometerPhotoName] = useState<string | null>(
    initialDraft.odometerPhotoName
  );
  const [offlineOdometerDataUrl, setOfflineOdometerDataUrl] = useState<string | null>(
    initialDraft.offlineOdometerDataUrl
  );

  const [fuelConsumedLiters, setFuelConsumedLiters] = useState(initialDraft.fuelConsumedLiters);
  const [fuelReceiptNo, setFuelReceiptNo] = useState(initialDraft.fuelReceiptNo);
  const [fuelReceiptFileId, setFuelReceiptFileId] = useState<number | null>(
    initialDraft.fuelReceiptFileId
  );
  const [fuelReceiptUrl, setFuelReceiptUrl] = useState<string | null>(
    initialDraft.fuelReceiptUrl
  );
  const [fuelReceiptName, setFuelReceiptName] = useState<string | null>(
    initialDraft.fuelReceiptName
  );
  const [offlineFuelReceiptDataUrl, setOfflineFuelReceiptDataUrl] = useState<string | null>(
    initialDraft.offlineFuelReceiptDataUrl
  );

  const [stops, setStops] = useState<DriverStopRecord[]>(initialDraft.stops);
  const [passengerSignoffs, setPassengerSignoffs] = useState<DriverPassengerSignoff[]>(
    initialDraft.passengerSignoffs
  );
  const [notes, setNotes] = useState(initialDraft.notes);

  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [sigTargetName, setSigTargetName] = useState<string | null>(null);
  const [sigModalOpen, setSigModalOpen] = useState(false);
  const [newPassengerName, setNewPassengerName] = useState("");
  const [newPassengerRole, setNewPassengerRole] = useState("");
  const [showAddPassenger, setShowAddPassenger] = useState(false);
  const [isConfirmCompleteOpen, setIsConfirmCompleteOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-persist local working draft on device
  useEffect(() => {
    saveTripDraftLocally(userId, trip.tripTicketId, {
      departureOdometer,
      arrivalOdometer,
      odometerDamaged,
      estimatedDistanceKm,
      odometerPhotoFileId,
      odometerPhotoUrl,
      odometerPhotoName,
      offlineOdometerDataUrl,
      fuelConsumedLiters,
      fuelReceiptNo,
      fuelReceiptFileId,
      fuelReceiptUrl,
      fuelReceiptName,
      offlineFuelReceiptDataUrl,
      stops,
      passengerSignoffs,
      notes,
    } satisfies LocalTripLogDraft);
  }, [
    userId,
    trip.tripTicketId,
    departureOdometer,
    arrivalOdometer,
    odometerDamaged,
    estimatedDistanceKm,
    odometerPhotoFileId,
    odometerPhotoUrl,
    odometerPhotoName,
    offlineOdometerDataUrl,
    fuelConsumedLiters,
    fuelReceiptNo,
    fuelReceiptFileId,
    fuelReceiptUrl,
    fuelReceiptName,
    offlineFuelReceiptDataUrl,
    stops,
    passengerSignoffs,
    notes,
  ]);

  const arrivalNum = arrivalOdometer.trim() ? parseInt(arrivalOdometer, 10) : null;
  const estKmNum = estimatedDistanceKm.trim() ? parseInt(estimatedDistanceKm, 10) : null;
  const netDistanceKm = odometerDamaged
    ? Math.max(0, estKmNum || 0)
    : arrivalNum !== null && !Number.isNaN(arrivalNum)
      ? Math.max(0, arrivalNum - departureOdometer)
      : 0;

  const handleAddPassenger = () => {
    const cleanName = newPassengerName.trim();
    if (cleanName.length < 2) {
      toast.error("Enter passenger name", {
        description: "Name must be at least 2 characters.",
      });
      return;
    }
    if (passengerSignoffs.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
      toast.error("Passenger already listed");
      return;
    }
    setPassengerSignoffs((prev) => [
      ...prev,
      {
        name: cleanName,
        role: newPassengerRole.trim() || "Authorized Field Passenger",
        isExtra: true,
        signedAt: null,
        signatureDataUrl: null,
      },
    ]);
    setNewPassengerName("");
    setNewPassengerRole("");
    setShowAddPassenger(false);
  };

  const handleSubmit = async (markCompleted: boolean) => {
    if (markCompleted && !odometerDamaged) {
      if (arrivalNum === null || Number.isNaN(arrivalNum) || arrivalNum < departureOdometer) {
        toast.error("Check Return Odometer", {
          description: "Enter a return odometer reading greater than or equal to departure.",
        });
        return;
      }
    }

    const payload = {
      tripTicketId: trip.tripTicketId,
      departureOdometer,
      arrivalOdometer: odometerDamaged ? null : arrivalNum,
      odometerDamaged,
      estimatedDistanceKm: odometerDamaged ? estKmNum || 0 : null,
      odometerPhotoFileId,
      fuelConsumedLiters: fuelConsumedLiters.trim(),
      fuelReceiptNo: fuelReceiptNo.trim(),
      fuelReceiptFileId,
      passengerSignoffs,
      stops: stops.map((s, idx) => ({ ...s, orderIndex: idx + 1 })),
      notes: notes.trim(),
      markCompleted,
    };

    const queueOffline = () => {
      enqueueOfflineDriverAction(userId, {
        id: `log-${trip.tripTicketId}`,
        type: "submit_field_log",
        tripTicketId: trip.tripTicketId,
        tripTicketNumber: trip.tripTicketNumber,
        payload,
        offlineOdometerDataUrl,
        offlineOdometerFilename: odometerPhotoName,
        offlineFuelReceiptDataUrl,
        offlineFuelReceiptFilename: fuelReceiptName,
        createdAt: new Date().toISOString(),
      });
      clearTripDraftLocally(userId, trip.tripTicketId);
      toast.info("Saved Offline", {
        description: `${trip.tripTicketNumber} queued locally and will auto-sync automatically once your signal returns.`,
      });
      // Stay safely on this already-hydrated page while offline so DriverPwaBridge
      // keeps listening for the 'online' event and auto-syncs immediately when reconnected.
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    if (!isOnline) {
      queueOffline();
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await submitDriverFieldLogAction(payload);
      if (!res.success) {
        toast.error("Save Failed", { description: res.error });
        return;
      }
      clearTripDraftLocally(userId, trip.tripTicketId);
      toast.success(markCompleted ? "Field Log Synced" : "Draft Saved", {
        description: res.message,
      });
      router.push("/driver");
      router.refresh();
    } catch {
      queueOffline();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartTripNow = async () => {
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
        description: `${trip.tripTicketNumber} queued locally. Field log is now unlocked.`,
      });
      return;
    }

    try {
      setIsStartingTrip(true);
      const res = await startDriverTripAction({ tripTicketId: trip.tripTicketId });
      if (!res.success) {
        toast.error("Unable to Start Trip", { description: res.error });
        return;
      }
      toast.success("Trip Started", { description: res.message });
      router.refresh();
    } finally {
      setIsStartingTrip(false);
    }
  };

  if (!canLogFieldTrip) {
    return (
      <div className="max-w-2xl mx-auto space-y-5 pb-12">
        <DriverPwaBridge userId={userId} portalData={portalData} />

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
          <Link href="/driver" className="font-bold text-primary hover:underline">
            My Trips
          </Link>
          <CaretRight className="size-4 text-muted-foreground shrink-0" />
          <Link
            href={`/driver/trips/${encodeURIComponent(trip.tripTicketNumber)}`}
            className="font-mono font-bold text-primary hover:underline truncate"
          >
            {trip.tripTicketNumber}
          </Link>
          <CaretRight className="size-4 text-muted-foreground shrink-0" />
          <span className="font-bold text-foreground truncate">Field Log</span>
        </nav>

        <section className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4 text-xs">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
              {isTripFinished || trip.isStartLocked ? (
                <Lock className="size-5" />
              ) : (
                <Play className="size-5" />
              )}
            </div>
            <div className="space-y-1">
              <h1 className="text-base font-bold text-foreground">
                {isTripFinished
                  ? "Field Trip Log Closed"
                  : trip.isStartLocked
                    ? "Field Trip Log Locked"
                    : "Start Trip Before Logging Field Updates"}
              </h1>
              <p className="text-muted-foreground leading-relaxed">
                {isTripFinished
                  ? "This trip has already been completed and submitted for RO / PGSO liquidation."
                  : trip.isStartLocked
                    ? trip.scheduleFlagReason ||
                      "Starting this trip is locked until PGSO TTP updates the travel schedule."
                    : "Tap Start Trip Now to begin your mission and unlock itinerary stops, arrival odometer, fuel receipts, and passenger signatures."}
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {!isTripFinished && !trip.isStartLocked && (
              <Button
                type="button"
                disabled={isStartingTrip}
                onClick={() => void handleStartTripNow()}
                className="w-full h-11 text-xs sm:text-sm font-bold gap-2 cursor-pointer"
              >
                <Play className="size-4" />
                <span>
                  {isStartingTrip
                    ? "Starting Trip..."
                    : `Start Trip Now (${trip.startTimeLabel})`}
                </span>
              </Button>
            )}
            <Link
              href="/driver"
              className="w-full h-10 px-4 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="size-4" />
              <span>Back to My Trips</span>
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-12">
      <DriverPwaBridge userId={userId} portalData={portalData} />

      {/* Breadcrumb & Header */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
        <Link href="/driver" className="font-bold text-primary hover:underline">
          My Trips
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" />
        <Link
          href={`/driver/trips/${encodeURIComponent(trip.tripTicketNumber)}`}
          className="font-mono font-bold text-primary hover:underline truncate"
        >
          {trip.tripTicketNumber}
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" />
        <span className="font-bold text-foreground truncate">Field Log</span>
      </nav>

      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-foreground">
            Post-Trip &amp; Field Log
          </h1>
          <p className="text-xs text-muted-foreground">
            {trip.destination} &bull; {trip.vehiclePlate}
          </p>
        </div>
        <Link
          href={`/driver/trips/${encodeURIComponent(trip.tripTicketNumber)}`}
          className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          <ArrowLeft className="size-3.5" />
          <span>Details</span>
        </Link>
      </div>

      {/* 1. Return Odometer & Photo */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <Gauge className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">
            1. Return Odometer &amp; Distance
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-muted/20">
            <div>
              <p className="font-semibold text-foreground">
                Odometer Damaged / Not Working
              </p>
              <p className="text-[11px] text-muted-foreground">
                Enable if the dashboard odometer failed during travel
              </p>
            </div>
            <Switch
              checked={odometerDamaged}
              onCheckedChange={setOdometerDamaged}
              aria-label="Odometer damaged"
            />
          </div>

          {!odometerDamaged ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-2">
                <label htmlFor="dep-odom" className="block text-xs font-bold text-foreground">
                  Departure Odometer (km)
                </label>
                <Input
                  id="dep-odom"
                  type="number"
                  min={0}
                  value={departureOdometer}
                  onChange={(e) =>
                    setDepartureOdometer(Math.max(0, parseInt(e.target.value || "0", 10) || 0))
                  }
                  className="h-10 text-xs font-mono"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="arr-odom" className="block text-xs font-bold text-foreground">
                  Return Odometer (km) <span className="text-destructive">*</span>
                </label>
                <Input
                  id="arr-odom"
                  type="number"
                  min={departureOdometer}
                  value={arrivalOdometer}
                  onChange={(e) => setArrivalOdometer(e.target.value)}
                  placeholder="Enter reading"
                  className="h-10 text-xs font-mono"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="est-km" className="block text-xs font-bold text-foreground">
                Estimated Distance Traveled (km)
              </label>
              <Input
                id="est-km"
                type="number"
                min={0}
                value={estimatedDistanceKm}
                onChange={(e) => setEstimatedDistanceKm(e.target.value)}
                placeholder="Estimated km from itinerary"
                className="h-10 text-xs font-mono"
              />
            </div>
          )}

          <div className="px-3.5 py-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 flex items-center justify-between">
            <span className="font-semibold text-emerald-800 dark:text-emerald-300">
              Calculated Net Distance
            </span>
            <span className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-300">
              {netDistanceKm.toLocaleString("en-US")} km
            </span>
          </div>

          <DriverOfflinePhotoBox
            label="Return Odometer Cluster Photo"
            placeholder="Capture or upload dashboard odometer photo"
            fileUrl={odometerPhotoUrl}
            fileName={odometerPhotoName}
            offlineDataUrl={offlineOdometerDataUrl}
            isOnline={isOnline}
            onOnlineUploaded={(meta) => {
              setOdometerPhotoFileId(meta.fileId);
              setOdometerPhotoUrl(meta.url);
              setOdometerPhotoName(meta.filename);
              setOfflineOdometerDataUrl(null);
            }}
            onOfflineCaptured={(meta) => {
              setOfflineOdometerDataUrl(meta.dataUrl);
              setOdometerPhotoName(meta.filename);
              setOdometerPhotoFileId(null);
              setOdometerPhotoUrl(null);
            }}
            onClear={() => {
              setOdometerPhotoFileId(null);
              setOdometerPhotoUrl(null);
              setOdometerPhotoName(null);
              setOfflineOdometerDataUrl(null);
            }}
          />
        </div>
      </section>

      {/* 2. Field Itinerary Stops Traveled */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="size-4 text-primary" />
            <h2 className="text-sm font-bold text-foreground">
              2. Field Itinerary Stops ({stops.length})
            </h2>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setStopModalOpen(true)}
            className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Plus className="size-3.5 text-primary" />
            <span>Add Stop</span>
          </Button>
        </div>

        {stops.length === 0 ? (
          <div className="p-5 text-center text-xs text-muted-foreground space-y-2">
            <p>No itinerary stops logged yet.</p>
            <p>Tap <strong>Add Stop</strong> to record departure, arrival, and field stops.</p>
          </div>
        ) : (
          <div className="divide-y divide-border text-xs">
            {stops.map((stop, idx) => (
              <div
                key={`${stop.toPlace}-${idx}`}
                className="px-4 sm:px-6 py-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-primary">Leg {idx + 1}</span>
                    {stop.stopCategory && (
                      <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[10px] font-semibold">
                        {stop.stopCategory}
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-foreground">
                    {stop.fromPlace} &rarr; {stop.toPlace}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {stop.departureTime || "—"} to {stop.arrivalTime || "—"} &bull;{" "}
                    {stop.kmsTravelled} km{stop.purpose ? ` • ${stop.purpose}` : ""}
                  </p>
                </div>

                <button
                  type="button"
                  aria-label={`Remove leg ${idx + 1}`}
                  onClick={() =>
                    setStops((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                  }
                  className="size-8 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash className="size-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Fuel Consumed & Receipt Stub */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center gap-2">
          <GasPump className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">
            3. Fuel Consumed &amp; Receipt Stub
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-xs">
          <div className="p-3 rounded-lg border border-border bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
            <span className="text-[11px] font-medium text-muted-foreground">
              Authorized RIS {trip.risNumber ? `#${trip.risNumber}` : ""}
            </span>
            <span className="font-mono font-bold text-foreground">
              {trip.allocatedFuelLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="space-y-2">
              <label htmlFor="actual-fuel" className="block text-xs font-bold text-foreground">
                Fuel Consumed / Pumped (L)
              </label>
              <Input
                id="actual-fuel"
                type="number"
                step="0.1"
                min={0}
                value={fuelConsumedLiters}
                onChange={(e) => setFuelConsumedLiters(e.target.value)}
                placeholder="e.g., 42.5"
                className="h-10 text-xs font-mono"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="fuel-stub" className="block text-xs font-bold text-foreground">
                Fuel Station Receipt / Stub #
              </label>
              <Input
                id="fuel-stub"
                maxLength={80}
                value={fuelReceiptNo}
                onChange={(e) => setFuelReceiptNo(e.target.value)}
                placeholder="e.g., OR-101, OR-102"
                className="h-10 text-xs font-mono"
              />
            </div>
          </div>

          <DriverOfflinePhotoBox
            label="Fuel Receipt / Pump Stub Photo"
            placeholder="Take photo of gas station receipt or RIS stub"
            fileUrl={fuelReceiptUrl}
            fileName={fuelReceiptName}
            offlineDataUrl={offlineFuelReceiptDataUrl}
            isOnline={isOnline}
            onOnlineUploaded={(meta) => {
              setFuelReceiptFileId(meta.fileId);
              setFuelReceiptUrl(meta.url);
              setFuelReceiptName(meta.filename);
              setOfflineFuelReceiptDataUrl(null);
            }}
            onOfflineCaptured={(meta) => {
              setOfflineFuelReceiptDataUrl(meta.dataUrl);
              setFuelReceiptName(meta.filename);
              setFuelReceiptFileId(null);
              setFuelReceiptUrl(null);
            }}
            onClear={() => {
              setFuelReceiptFileId(null);
              setFuelReceiptUrl(null);
              setFuelReceiptName(null);
              setOfflineFuelReceiptDataUrl(null);
            }}
          />
        </div>
      </section>

      {/* 4. Passengers & Touchscreen Signatures */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-primary" />
            <h2 className="text-sm font-bold text-foreground">
              4. Passengers &amp; Signatures ({passengerSignoffs.length})
            </h2>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAddPassenger((prev) => !prev)}
            className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Plus className="size-3.5 text-primary" />
            <span>Add Passenger</span>
          </Button>
        </div>

        <div className="divide-y divide-border text-xs">
          {showAddPassenger && (
            <div className="p-4 bg-muted/20 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  value={newPassengerName}
                  maxLength={120}
                  onChange={(e) => setNewPassengerName(e.target.value)}
                  placeholder="Passenger full name *"
                  className="h-10 text-xs bg-card"
                />
                <Input
                  value={newPassengerRole}
                  maxLength={80}
                  onChange={(e) => setNewPassengerRole(e.target.value)}
                  placeholder="Office / Role (optional)"
                  className="h-10 text-xs bg-card"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddPassenger(false)}
                  className="h-9 text-xs cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddPassenger}
                  className="h-9 text-xs font-semibold cursor-pointer"
                >
                  Add to Manifest
                </Button>
              </div>
            </div>
          )}

          {passengerSignoffs.length === 0 ? (
            <div className="p-5 text-center text-muted-foreground">
              No passengers listed yet. Tap <strong>Add Passenger</strong> to add travelers and capture touchscreen signatures.
            </div>
          ) : (
            passengerSignoffs.map((pax, idx) => (
              <div
                key={`${pax.name}-${idx}`}
                className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-foreground truncate">{pax.name}</p>
                    {pax.isExtra && (
                      <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold">
                        Added on field
                      </span>
                    )}
                  </div>
                  {pax.role && (
                    <p className="text-[11px] text-muted-foreground truncate">{pax.role}</p>
                  )}
                  {pax.signatureDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pax.signatureDataUrl}
                      alt={`${pax.name} signature`}
                      className="h-8 bg-white rounded border border-border px-1.5 object-contain mt-1"
                    />
                  )}
                </div>

                <Button
                  type="button"
                  variant={pax.signatureDataUrl ? "outline" : "default"}
                  size="sm"
                  onClick={() => {
                    setSigTargetName(pax.name);
                    setSigModalOpen(true);
                  }}
                  className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
                >
                  <PenNib className="size-3.5" />
                  <span>{pax.signatureDataUrl ? "Re-sign" : "Sign"}</span>
                </Button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Notes & Actions */}
      <section className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-xs space-y-3 text-xs">
        <label htmlFor="driver-notes" className="block text-xs font-bold text-foreground">
          Trip Notes / Road Remarks (Optional)
        </label>
        <Textarea
          id="driver-notes"
          rows={2}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Record traffic delays, road conditions, or vehicle notes..."
          className="text-xs"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => void handleSubmit(false)}
            className="h-11 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <FloppyDisk className="size-4" />
            <span>Save Progress</span>
          </Button>
          <Button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              if (!odometerDamaged && (arrivalNum === null || Number.isNaN(arrivalNum) || arrivalNum < departureOdometer)) {
                toast.error("Check Return Odometer", {
                  description: "Enter a return odometer reading greater than or equal to departure.",
                });
                return;
              }
              setIsConfirmCompleteOpen(true);
            }}
            className="h-11 text-xs sm:text-sm font-bold gap-1.5 cursor-pointer"
          >
            <CheckCircle className="size-4" />
            <span>
              {isSubmitting
                ? "Submitting..."
                : isOnline
                  ? "Submit Completed Trip"
                  : "Save Offline & Queue Sync"}
            </span>
          </Button>
        </div>
      </section>

      <DriverStopModal
        open={stopModalOpen}
        onOpenChange={setStopModalOpen}
        defaultFromPlace={
          stops[stops.length - 1]?.toPlace || "Provincial Capitol Motorpool, Daet"
        }
        nextOrderIndex={stops.length + 1}
        onAddStop={(stop) => setStops((prev) => [...prev, stop])}
      />

      <DriverSignatureModal
        open={sigModalOpen}
        onOpenChange={setSigModalOpen}
        passengerName={sigTargetName || "Passenger"}
        onSaveSignature={(dataUrl) => {
          if (!sigTargetName) return;
          setPassengerSignoffs((prev) =>
            prev.map((p) =>
              p.name === sigTargetName
                ? { ...p, signatureDataUrl: dataUrl, signedAt: new Date().toISOString() }
                : p
            )
          );
        }}
      />

      <ConfirmationModal
        isOpen={isConfirmCompleteOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setIsConfirmCompleteOpen(false);
        }}
        title={isOnline ? "Submit Completed Trip Log?" : "Queue Offline Field Log?"}
        description={
          isOnline
            ? `Submit completed trip log for ${trip.tripTicketNumber} and mark vehicle return for PGSO/RO post-trip liquidation?`
            : `Save completed trip log for ${trip.tripTicketNumber} offline and sync automatically once internet connection returns?`
        }
        confirmText={isOnline ? "Confirm & Submit Trip" : "Confirm Offline Queue"}
        variant="primary"
        isLoading={isSubmitting}
        onConfirm={async () => {
          setIsConfirmCompleteOpen(false);
          await handleSubmit(true);
        }}
      />
    </div>
  );
}
