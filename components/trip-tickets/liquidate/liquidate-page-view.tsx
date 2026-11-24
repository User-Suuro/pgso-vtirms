"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import {
  ArrowLeft,
  Speedometer,
  GasPump,
  CheckCircle,
  Plus,
  Trash,
  Car,
  User,
  MapPin,
  Buildings,
  FileText,
  Files,
  Calendar,
  Users,
  CaretLeft,
  CaretRight,
  ShieldCheck,
  Clock,
  Money,
  Sparkle,
  ArrowsClockwise,
  Lock,
  LockOpen,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { GeoLocationInput } from "@/components/shared/geo-location-input";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { cn } from "@/lib/utils";
import { TripLifecycleStepper } from "@/components/trip-tickets/shared/trip-lifecycle-stepper";
import { TripTicketDocumentPipeline } from "@/components/trip-tickets/details/trip-ticket-document-pipeline";
import { ProgressiveItineraryCard } from "@/components/trip-tickets/shared/progressive-itinerary-card";
import { MissionPurposeCard } from "@/components/trip-tickets/shared/mission-purpose-card";
import { DispatchJourneyBanner } from "@/components/trip-tickets/details/dispatch-journey-banner";
import { PassengerManifestCard } from "@/components/trip-tickets/details/passenger-manifest-card";
import { AssignedVehicleCard } from "@/components/trip-tickets/details/assigned-vehicle-card";
import { AssignedDriverCard } from "@/components/trip-tickets/details/assigned-driver-card";
import { AuditRecordControlCard } from "@/components/trip-tickets/details/audit-record-control-card";
import { FollowUpToCard } from "@/components/trip-tickets/shared/follow-up-to-card";
import {
  liquidateTripTicketSchema,
  type LiquidateTripTicketInput,
} from "@/schemas/trip-ticket.schema";
import { liquidateTripTicketAction } from "@/actions/trip-ticket.actions";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

interface LiquidatePageViewProps {
  record: TripTicketDetailRecord;
  portalMode?: "ttp" | "ro";
}

export function LiquidatePageView({
  record,
  portalMode = "ttp",
}: LiquidatePageViewProps) {
  const router = useRouter();
  const listHref = portalMode === "ro" ? "/ro/requests" : "/trip-tickets";
  const detailBaseHref = portalMode === "ro" ? "/ro/requests" : "/trip-tickets";
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(4);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const baselineOdo = record.vehicle?.odometerKm || 0;
  const allocatedFuel = parseFloat(record.ris?.allocatedLiters || "0") || 0;
  const needsFollowUpTo = Boolean(
    record.isEmergency &&
      (!record.travelOrderNo ||
        record.travelOrderNo === "EMERGENCY-DISPATCH-PENDING")
  );

  // Initial itinerary stops from database
  const initialStops =
    record.itineraryStops && record.itineraryStops.length > 0
      ? record.itineraryStops.map((s) => ({
          fromPlace: s.fromPlace,
          toPlace: s.toPlace,
          departureTime: s.departureTime || "",
          arrivalTime: s.arrivalTime || "",
          kmsTravelled: s.kmsTravelled || 0,
          purpose: s.purpose || record.purpose || "",
        }))
      : [];

  const initialStopsTotalKm = initialStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);

  const form = useForm<LiquidateTripTicketInput>({
    resolver: zodResolver(liquidateTripTicketSchema),
    mode: "onTouched",
    shouldUnregister: false,
    defaultValues: {
      tripTicketId: record.id,
      startingOdometer: baselineOdo,
      endingOdometer: baselineOdo + initialStopsTotalKm,
      actualFuelConsumedLiters: "",
      fuelCost: "",
      excessFuelCreditedLiters: "0.0",
      actualReturnDate: new Date().toISOString().split("T")[0],
      remarks: "",
      stops: initialStops,
      hasOdometerOverride: false,
      odometerDiscrepancyRemarks: "",
      signedCopyReceived: true,
      driverRatingOverall: 5,
      driverRatingPunctuality: 5,
      driverRatingSafety: 5,
      driverRatingProfessionalism: 5,
      driverRatingRemarks: "",
    },
  });
  useSingleFormError(form);

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "stops",
  });

  const hasOdometerOverride = form.watch("hasOdometerOverride") || false;
  const startingOdo = form.watch("startingOdometer") || 0;
  const endingOdo = form.watch("endingOdometer") || 0;
  const totalDistance = Math.max(0, endingOdo - startingOdo);

  const actualConsumed = parseFloat(form.watch("actualFuelConsumedLiters") || "0") || 0;
  const calculatedCredit = Math.max(0, allocatedFuel - actualConsumed).toFixed(1);
  const baselineExpectedFuel =
    totalDistance > 0 ? totalDistance / 8 : allocatedFuel;
  const fuelVariancePct =
    baselineExpectedFuel > 0 && actualConsumed > 0
      ? Math.round(((actualConsumed - baselineExpectedFuel) / baselineExpectedFuel) * 100)
      : 0;
  const isFuelVarianceExceeded = actualConsumed > 0 && Math.abs(fuelVariancePct) > 20;

  // Cumulative km from individual stops
  const watchedStops = form.watch("stops") || [];
  const stopsTotalKm = watchedStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);

  // Auto-sync starting & ending odometer from vehicle baseline and itinerary stops when override is disabled
  useEffect(() => {
    if (!hasOdometerOverride) {
      form.setValue("startingOdometer", baselineOdo, { shouldValidate: true });
      form.setValue("endingOdometer", baselineOdo + stopsTotalKm, { shouldValidate: true });
    }
  }, [hasOdometerOverride, baselineOdo, stopsTotalKm, form]);

  const [calculatingLegIndex, setCalculatingLegIndex] = useState<number | null>(null);
  const [legPendingRemoval, setLegPendingRemoval] = useState<{
    index: number;
    stop: {
      fromPlace?: string;
      toPlace?: string;
      kmsTravelled?: number;
      purpose?: string;
      departureTime?: string;
      arrivalTime?: string;
    };
  } | null>(null);

  const calculateStopDistance = async (
    idx: number,
    fromName: string,
    toName: string,
    originLat?: number,
    originLon?: number,
    destLat?: number,
    destLon?: number
  ) => {
    if (!fromName.trim() || !toName.trim()) return;
    try {
      setCalculatingLegIndex(idx);
      let queryParams = `destName=${encodeURIComponent(toName)}&originName=${encodeURIComponent(fromName)}`;
      if (destLat && destLon) {
        queryParams += `&destLat=${destLat}&destLon=${destLon}`;
      }
      if (originLat && originLon) {
        queryParams += `&originLat=${originLat}&originLon=${originLon}`;
      } else {
        queryParams += `&originLat=14.1166&originLon=122.9553`;
      }
      const res = await fetch(`/api/geo/distance?${queryParams}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && typeof data.distanceKm === "number") {
          form.setValue(`stops.${idx}.kmsTravelled` as const, data.distanceKm, { shouldValidate: true });
          toast.info("Distance Calculated", {
            description: `Auto-calculated ~${data.distanceKm} km for Leg ${idx + 1} (${data.fromDatabase ? "Local Database" : "OSRM Routing"})`,
          });
        }
      }
    } catch {
      // Non-blocking
    } finally {
      setCalculatingLegIndex(null);
    }
  };

  const promptRemoveLeg = (idx: number) => {
    const stop = form.getValues(`stops.${idx}`);
    const hasInfo = Boolean(
      stop?.fromPlace?.trim() ||
      stop?.toPlace?.trim() ||
      (Number(stop?.kmsTravelled) > 0) ||
      stop?.purpose?.trim() ||
      stop?.departureTime?.trim() ||
      stop?.arrivalTime?.trim()
    );

    if (hasInfo) {
      setLegPendingRemoval({ index: idx, stop: stop || {} });
    } else {
      remove(idx);
    }
  };

  const confirmRemoveLeg = () => {
    if (legPendingRemoval !== null) {
      remove(legPendingRemoval.index);
      toast.success("Waypoint Removed", {
        description: `Leg ${legPendingRemoval.index + 1} removed`,
      });
      setLegPendingRemoval(null);
    }
  };

  const handleAddWaypointLeg = () => {
    const lastStop = fields.length > 0 ? form.getValues(`stops.${fields.length - 1}`) : null;
    const prevTo = lastStop?.toPlace || record.destination || "";
    append({
      fromPlace: prevTo,
      toPlace: "",
      departureTime: "",
      arrivalTime: "",
      kmsTravelled: 0,
      purpose: record.purpose || "",
    });
  };

  const handleAddReturnLeg = () => {
    const lastStop = fields.length > 0 ? form.getValues(`stops.${fields.length - 1}`) : null;
    const prevTo = lastStop?.toPlace || record.destination || "";
    append({
      fromPlace: prevTo || record.destination || "Daet",
      toPlace: "Provincial Capitol Motorpool, Daet",
      departureTime: "",
      arrivalTime: "",
      kmsTravelled: 0,
      purpose: "Return to motorpool depot",
    });
  };

  const onSubmit = async (values: LiquidateTripTicketInput) => {
    if (values.endingOdometer < values.startingOdometer) {
      form.setError("endingOdometer", {
        message: "Ending odometer reading must be greater than or equal to starting odometer.",
      });
      toast.warning("Invalid Odometer Reading", {
        description: "Ending odometer cannot be lower than starting odometer.",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await liquidateTripTicketAction({
        ...values,
        tripTicketId: record.id,
        excessFuelCreditedLiters: calculatedCredit,
        fuelVariancePercent: `${fuelVariancePct > 0 ? "+" : ""}${fuelVariancePct}%`,
      });

      if (res.success) {
        toast.success("Trip Ticket Liquidated", {
          description: res.message || "Audit records finalized and excess fuel credited.",
        });
        router.push(`${detailBaseHref}/${encodeURIComponent(record.tripTicketNumber || record.businessIdentifier)}`);
      } else {
        toast.error("Liquidation Failed", {
          description: res.error || "Failed to finalize liquidation audit",
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred";
      toast.error("Submission Error", {
        description: msg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <Link
            href={listHref}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer mb-1"
          >
            <ArrowLeft className="size-3.5" />
            <span>{portalMode === "ro" ? "Back to My Requests" : "Back to Trip Tickets"}</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Post-Trip Liquidation &amp; Odometer Audit
            </h1>
            <Badge variant="outline" className="font-mono text-xs font-bold border-primary/30 text-primary bg-primary/5">
              {record.tripTicketNumber || record.businessIdentifier}
            </Badge>
            <Badge variant="secondary" className="text-xs font-semibold">
              {getOfficeShortcut(record.requestingOffice)}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Finalize mission reconciliation, verify odometer distance, audit fuel consumption per defense feedback, and close COA travel ledger.
          </p>
        </div>
      </div>

      {/* Progressive Stepper (All 4 Cards Clickable to View All Information) */}
      <TripLifecycleStepper
        currentStep={4}
        activeStep={activeStage}
        onStepClick={setActiveStage}
      />

      {/* STAGE 1: Trip Request & Mission Details (Clickable to View) */}
      {activeStage === 1 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-4 rounded-xl bg-card border border-border shadow-2xs">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <FileText className="size-4 text-primary" />
              <span>Stage 1: Trip Request &amp; Mission Details</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Official mission purpose, destination route, and authorized passenger list for this journey.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <MissionPurposeCard
                requestId={record.tripRequestId || (record.isTripTicket ? undefined : record.id)}
                requesterName={record.requesterName}
                requestingOffice={record.requestingOffice}
                destination={record.destination}
                purpose={record.purpose}
                departureDate={record.departureDate}
                departureTime={record.departureTime}
                returnDate={record.returnDate}
                returnTime={record.returnTime}
                passengerCount={record.passengerCount}
                passengerNames={record.passengerNames}
                isEditable={false}
              />
            </div>
            <div className="space-y-6">
              <AuditRecordControlCard
                requestNumber={record.requestNumber}
                tripTicketNumber={record.tripTicketNumber}
                createdAt={record.createdAt}
                liquidatedBy={record.liquidation?.liquidatedBy}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-border">
            <span className="text-xs text-muted-foreground">
              Stage 1 of 4: Requester &amp; Mission Details
            </span>
            <Button
              type="button"
              size="sm"
              onClick={() => setActiveStage(2)}
              className="gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
            >
              <span>Continue to Necessary Documents (Stage 2)</span>
              <CaretRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 2: Necessary Documents (Clickable to View) */}
      {activeStage === 2 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-4 rounded-xl bg-card border border-border shadow-2xs">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <Files className="size-4 text-primary" />
              <span>Stage 2: Necessary Documents &amp; Resource Allocation</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Official Travel Order (TO), Requisition and Issue Slip (RIS), assigned pool unit, and chauffeur.
            </p>
          </div>

          <TripTicketDocumentPipeline
            identifier={record.businessIdentifier}
            documents={record.documents}
            requestType={record.requestType}
            ticketStatus={record.ticketStatus}
            requestStatus={record.requestStatus}
            record={record}
          />

          <div className="flex items-center justify-between pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveStage(1)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-4" />
              <span>View Mission Purpose (Stage 1)</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setActiveStage(3)}
              className="gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
            >
              <span>Continue to Dispatch &amp; Itinerary (Stage 3)</span>
              <CaretRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 3: Dispatch (Itinerary & Passenger Manifest Review) */}
      {activeStage === 3 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-4 rounded-xl bg-card border border-border shadow-2xs">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <Car className="size-4 text-primary" />
              <span>Stage 3: Dispatch (Route Itinerary &amp; Passenger Manifest)</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Review mission route waypoints, intermediate kilometer logs, and passenger manifest before final audit.
            </p>
          </div>

          <DispatchJourneyBanner
            departureDate={record.departureDate}
            departureTime={record.departureTime}
            returnDate={record.returnDate}
            returnTime={record.returnTime}
            vehiclePlateNo={record.vehicle?.plateNo || record.borrowedDetails?.plateNo}
            vehicleModel={
              record.vehicle
                ? `${record.vehicle.brand} ${record.vehicle.model}`
                : record.borrowedDetails?.model
            }
            driverName={record.driver?.fullName || record.borrowedDetails?.driverName}
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              {record.id && record.isTripTicket ? (
                <ProgressiveItineraryCard
                  tripTicketId={record.id}
                  tripTicketNumber={record.tripTicketNumber || record.businessIdentifier}
                  initialStops={record.itineraryStops}
                  isEditable={false}
                  defaultOrigin="Provincial Capitol Motorpool"
                  defaultDestination={record.destination}
                  defaultPurpose={record.purpose}
                />
              ) : (
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border">
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      <MapPin className="size-4 text-primary" />
                      <span>Itinerary Route</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-3 text-xs">
                    <p className="font-semibold">{record.destination}</p>
                    <p className="text-muted-foreground">{record.purpose}</p>
                  </CardContent>
                </Card>
              )}

              <PassengerManifestCard
                requesterName={record.requesterName}
                requestingOffice={record.requestingOffice}
                passengerNames={record.passengerNames}
                passengerCount={record.passengerCount}
                driverFieldLog={record.driverFieldLog}
              />
            </div>

            <div className="space-y-6">
              <AssignedVehicleCard
                vehicle={record.vehicle}
                borrowedDetails={record.borrowedDetails}
              />
              <AssignedDriverCard
                driver={record.driver}
                relayDriver={record.relayDriver}
              />
              <AuditRecordControlCard
                requestNumber={record.requestNumber}
                tripTicketNumber={record.tripTicketNumber}
                createdAt={record.createdAt}
                liquidatedBy={record.liquidation?.liquidatedBy}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveStage(2)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-4" />
              <span>Back to Necessary Documents (Stage 2)</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setActiveStage(4)}
              className="gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
            >
              <span>Continue to Liquidation Form (Stage 4)</span>
              <CaretRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 4: Audit / Liquidation Progressive Form */}
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className={activeStage === 4 ? "space-y-6 animate-in fade-in duration-200" : "hidden"}>
            {needsFollowUpTo && (
              <FollowUpToCard
                tripRequestId={record.tripRequestId || record.id}
                currentTravelOrderNo={record.travelOrderNo}
                onSuccess={() => router.refresh()}
              />
            )}

            <div className="p-4 rounded-xl bg-card border border-border shadow-2xs">
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <Speedometer className="size-4 text-primary" />
                <span>Stage 4: Post-Trip Liquidation &amp; Odometer Audit Form</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Verify ending odometer against vehicle baseline, record actual fuel consumption per defense feedback, reconcile field itinerary stops, and close COA travel audit.
              </p>
            </div>

            {record.driverFieldLog && (
              <PassengerManifestCard
                requesterName={record.requesterName}
                requestingOffice={record.requestingOffice}
                passengerNames={record.passengerNames}
                passengerCount={record.passengerCount}
                driverFieldLog={record.driverFieldLog}
              />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {/* Odometer & Distance Reconciliation */}
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                        <Speedometer className="size-5 text-primary" />
                        <span>Odometer &amp; Distance Audit</span>
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Auto-calculated from itinerary travel and vehicle baseline odometer reading.
                      </CardDescription>
                    </div>
                    {hasOdometerOverride ? (
                      <Badge variant="outline" className="text-xs font-semibold border-amber-500/30 text-amber-600 bg-amber-500/10 gap-1">
                        <LockOpen className="size-3.5" />
                        <span>Manual Override Active</span>
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs font-semibold border-emerald-500/30 text-emerald-600 bg-emerald-500/10 gap-1">
                        <Lock className="size-3.5" />
                        <span>Auto-Synced to Itinerary</span>
                      </Badge>
                    )}
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    {/* Override Toggle Bar */}
                    <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
                      <div className="space-y-0.5 pr-4">
                        <label
                          htmlFor="odo-override-switch"
                          className="text-xs font-semibold text-foreground flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Manual Odometer Override</span>
                        </label>
                        <p className="text-[11px] text-muted-foreground">
                          Enable if the vehicle&apos;s physical odometer is defective, stuck, or replaced, requiring manual adjustment and COA audit explanation.
                        </p>
                      </div>
                      <Switch
                        id="odo-override-switch"
                        checked={hasOdometerOverride}
                        onCheckedChange={(checked) => {
                          form.setValue("hasOdometerOverride", checked, { shouldValidate: true });
                          if (!checked) {
                            form.setValue("startingOdometer", baselineOdo, { shouldValidate: true });
                            form.setValue("endingOdometer", baselineOdo + stopsTotalKm, { shouldValidate: true });
                            form.setValue("odometerDiscrepancyRemarks", "", { shouldValidate: true });
                          }
                        }}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormField
                        control={form.control}
                        name="startingOdometer"
                        render={({ field }) => (
                          <FormItem>
                            <div className="flex items-center justify-between">
                              <FormLabel className="text-xs font-semibold">
                                Starting Odometer (km) <span className="text-destructive">*</span>
                              </FormLabel>
                              {!hasOdometerOverride && (
                                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                  <Lock className="size-2.5" /> Baseline
                                </span>
                              )}
                            </div>
                            <FormControl>
                              <Input
                                type="number"
                                disabled={!hasOdometerOverride}
                                className={cn(
                                  "h-9 text-xs font-mono font-bold bg-background",
                                  !hasOdometerOverride && "bg-muted/40 cursor-not-allowed opacity-80"
                                )}
                                value={field.value}
                                onChange={(e) => field.onChange(Number(e.target.value))}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="endingOdometer"
                        render={({ field }) => (
                          <FormItem>
                            <div className="flex items-center justify-between">
                              <FormLabel className="text-xs font-semibold">
                                Ending Odometer (km) <span className="text-destructive">*</span>
                              </FormLabel>
                              {!hasOdometerOverride && (
                                <span className="text-[10px] text-emerald-600 flex items-center gap-0.5">
                                  <Lock className="size-2.5" /> Auto-calc
                                </span>
                              )}
                            </div>
                            <FormControl>
                              <Input
                                type="number"
                                disabled={!hasOdometerOverride}
                                className={cn(
                                  "h-9 text-xs font-mono font-bold bg-background",
                                  !hasOdometerOverride && "bg-muted/40 cursor-not-allowed opacity-80"
                                )}
                                value={field.value}
                                onChange={(e) => field.onChange(Number(e.target.value))}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-muted-foreground block">
                          Total Distance Traveled
                        </span>
                        <div className="h-9 px-3 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-between font-mono font-bold text-xs text-primary">
                          <span>{totalDistance.toLocaleString()} km</span>
                          <span className="text-[10px] uppercase font-normal text-primary/80">
                            {hasOdometerOverride ? "Odometer Diff" : "Itinerary Synced"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Discrepancy Remarks Section when override is enabled */}
                    {hasOdometerOverride && (
                      <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3 animate-in fade-in duration-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <WarningCircle className="size-4 text-amber-600 shrink-0" />
                            <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                              Odometer Discrepancy Reason Required
                            </span>
                          </div>
                          {totalDistance !== stopsTotalKm ? (
                            <Badge variant="outline" className="text-[10px] font-mono border-amber-500/40 text-amber-700 bg-amber-500/10">
                              Variance: {Math.abs(totalDistance - stopsTotalKm)} km diff ({totalDistance} km Odo vs {stopsTotalKm} km Itinerary)
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] font-mono border-emerald-500/40 text-emerald-700 bg-emerald-500/10">
                              Odometer matches itinerary ({totalDistance} km)
                            </Badge>
                          )}
                        </div>

                        <FormField
                          control={form.control}
                          name="odometerDiscrepancyRemarks"
                          render={({ field }) => (
                            <FormItem className="space-y-1">
                              <FormLabel className="text-xs font-semibold text-foreground">
                                Discrepancy Remarks / Justification <span className="text-destructive">*</span>
                              </FormLabel>
                              <FormControl>
                                <Textarea
                                  placeholder="State reason why the odometer value does not match km traveled (e.g. broken speedometer cable, mechanical odometer stuck, instrument cluster replaced, tire calibration variance)..."
                                  className="text-xs bg-background min-h-[70px] resize-none"
                                  {...field}
                                />
                              </FormControl>
                              <p className="text-[11px] text-muted-foreground">
                                Per COA travel liquidation guidelines, any discrepancy or mechanical defect in the vehicle&apos;s odometer must be documented with an audit remark.
                              </p>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Fuel Consumption Reconciliation (Defense Feedback Item 3) */}
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                        <GasPump className="size-5 text-primary" />
                        <span>Fuel Consumption &amp; Tank Reconciliation</span>
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Per defense panel feedback: Reconcile actual liters consumed against RIS fuel release.
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="text-xs font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10">
                      +{calculatedCredit} L Excess Credit
                    </Badge>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormField
                        control={form.control}
                        name="actualFuelConsumedLiters"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">
                              Actual Fuel Consumed (L) <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g. 28.5"
                                className="h-9 text-xs font-mono font-bold bg-background"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="fuelCost"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Fuel Cost / Amount (₱)</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g. ₱1,250.00"
                                className="h-9 text-xs font-mono bg-background"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="actualReturnDate"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">
                              Actual Return Date <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <DatePicker
                                value={field.value}
                                onChange={field.onChange}
                                placeholder="Select actual return date"
                                className="h-9 text-xs bg-background"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {actualConsumed > 0 && (
                      <div
                        className={cn(
                          "p-3 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2",
                          isFuelVarianceExceeded
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                            : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <WarningCircle className="size-4 shrink-0" />
                          <span>
                            {isFuelVarianceExceeded
                              ? `Fuel variance (${fuelVariancePct > 0 ? "+" : ""}${fuelVariancePct}%) exceeds ±20% COA threshold vs ~${baselineExpectedFuel.toFixed(1)} L distance baseline — document explanation in Audit Notes.`
                              : `Fuel consumption variance (${fuelVariancePct > 0 ? "+" : ""}${fuelVariancePct}%) is within ±20% COA tolerance (~${baselineExpectedFuel.toFixed(1)} L expected).`}
                          </span>
                        </div>
                        <Badge variant="outline" className="font-mono text-[10px] shrink-0 bg-background">
                          {fuelVariancePct > 0 ? "+" : ""}
                          {fuelVariancePct}% Variance
                        </Badge>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Progressive Field Itinerary Stops & Kilometers */}
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                        <MapPin className="size-5 text-primary" />
                        <span>Field Itinerary Stops &amp; Kilometers (Driver&apos;s Trip Ticket)</span>
                      </CardTitle>
                      <CardDescription className="text-xs mt-0.5">
                        Itemize waypoint stops, travel times, and kilometers logged per official Driver&apos;s Trip Ticket.
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="text-xs font-mono font-bold bg-primary/5 text-primary border-primary/20">
                      {stopsTotalKm} km Itinerary Total
                    </Badge>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="space-y-3.5">
                      {fields.map((field, idx) => {
                        const isFirst = idx === 0;
                        const currentFrom = form.watch(`stops.${idx}.fromPlace` as const);
                        const currentTo = form.watch(`stops.${idx}.toPlace` as const);
                        const currentKm = form.watch(`stops.${idx}.kmsTravelled` as const) || 0;
                        const isReturn =
                          currentTo?.toLowerCase().includes("motorpool") ||
                          form.watch(`stops.${idx}.purpose` as const)?.toLowerCase().includes("return");

                        return (
                          <div
                            key={field.id}
                            className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-3 transition-colors hover:border-primary/30"
                          >
                            {/* Leg Header Strip */}
                            <div className="flex items-center justify-between pb-2.5 border-b border-border/60">
                              <div className="flex items-center gap-2">
                                <span className="size-6 rounded-md bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold font-mono shrink-0 shadow-2xs">
                                  {idx + 1}
                                </span>
                                <span className="font-bold text-xs text-foreground flex items-center gap-1.5 flex-wrap">
                                  <span>{isReturn ? "Return Leg" : isFirst ? "Departure Leg" : `Waypoint Leg ${idx + 1}`}</span>
                                  {(currentFrom || currentTo) && (
                                    <span className="text-[11px] font-normal text-muted-foreground truncate max-w-[180px] sm:max-w-xs">
                                      • {currentFrom || "Origin"} → {currentTo || "Destination"}
                                    </span>
                                  )}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                {/* Distance & Calc Button */}
                                <div className="flex items-center gap-1 bg-muted/40 border border-border px-2 py-0.5 rounded-md">
                                  <span className="font-mono font-bold text-xs text-primary">
                                    {currentKm} km
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (currentFrom && currentTo) {
                                        calculateStopDistance(idx, currentFrom, currentTo);
                                      }
                                    }}
                                    disabled={!currentFrom || !currentTo || calculatingLegIndex === idx}
                                    className="text-[10px] text-primary hover:underline flex items-center gap-0.5 cursor-pointer disabled:opacity-40 disabled:no-underline font-medium ml-1"
                                    title="Auto-calculate distance from database or routing"
                                  >
                                    {calculatingLegIndex === idx ? (
                                      <ArrowsClockwise className="size-3 animate-spin" />
                                    ) : (
                                      <Sparkle className="size-3" />
                                    )}
                                    <span>Auto-calc</span>
                                  </button>
                                </div>

                                {/* Remove Button with Confirmation */}
                                {fields.length > 1 && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => promptRemoveLeg(idx)}
                                    className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer gap-1"
                                    title="Remove this leg"
                                  >
                                    <Trash className="size-3.5" />
                                    <span className="hidden sm:inline">Remove</span>
                                  </Button>
                                )}
                              </div>
                            </div>

                            {/* Tier 1: The Journey Route (Origin -> Destination) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                                  <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
                                  <span>From (Origin / Waypoint)</span>
                                  <span className="text-destructive">*</span>
                                </label>
                                <GeoLocationInput
                                  value={form.watch(`stops.${idx}.fromPlace` as const) || ""}
                                  size="sm"
                                  showPreloadedShortcuts={false}
                                  placeholder="Starting location (e.g. PGSO Motorpool, Daet)"
                                  onChange={(val) => form.setValue(`stops.${idx}.fromPlace` as const, val, { shouldValidate: true })}
                                  onSelectLocation={(loc) => {
                                    form.setValue(`stops.${idx}.fromPlace` as const, loc.name, { shouldValidate: true });
                                    const targetTo = form.getValues(`stops.${idx}.toPlace` as const);
                                    if (targetTo) {
                                      calculateStopDistance(idx, loc.name, targetTo, loc.lat, loc.lon);
                                    }
                                  }}
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                                  <span className="size-2 rounded-full bg-primary shrink-0" />
                                  <span>To (Destination Site)</span>
                                  <span className="text-destructive">*</span>
                                </label>
                                <GeoLocationInput
                                  value={form.watch(`stops.${idx}.toPlace` as const) || ""}
                                  size="sm"
                                  showPreloadedShortcuts={false}
                                  placeholder="Destination waypoint (e.g. Paracale RHU)"
                                  onChange={(val) => form.setValue(`stops.${idx}.toPlace` as const, val, { shouldValidate: true })}
                                  onSelectLocation={(loc) => {
                                    form.setValue(`stops.${idx}.toPlace` as const, loc.name, { shouldValidate: true });
                                    const targetFrom = form.getValues(`stops.${idx}.fromPlace` as const);
                                    if (targetFrom) {
                                      calculateStopDistance(idx, targetFrom, loc.name, undefined, undefined, loc.lat, loc.lon);
                                    }
                                  }}
                                />
                              </div>
                            </div>

                            {/* Tier 2: Secondary Schedule & Distance & Purpose Bar */}
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1 text-xs">
                              <div className="space-y-1">
                                <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                                  <Clock className="size-3 text-muted-foreground" />
                                  <span>Departure Time</span>
                                </label>
                                <Input
                                  placeholder="08:00 AM"
                                  className="h-8 text-xs bg-background font-mono"
                                  {...form.register(`stops.${idx}.departureTime` as const)}
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                                  <Clock className="size-3 text-muted-foreground" />
                                  <span>Arrival Time</span>
                                </label>
                                <Input
                                  placeholder="09:30 AM"
                                  className="h-8 text-xs bg-background font-mono"
                                  {...form.register(`stops.${idx}.arrivalTime` as const)}
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                                  <Speedometer className="size-3 text-primary" />
                                  <span>Distance (km)</span>
                                  <span className="text-destructive">*</span>
                                </label>
                                <Input
                                  type="number"
                                  min="0"
                                  step="1"
                                  placeholder="35"
                                  className="h-8 text-xs bg-background font-mono font-bold"
                                  {...form.register(`stops.${idx}.kmsTravelled` as const, {
                                    valueAsNumber: true,
                                  })}
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                                  <FileText className="size-3 text-muted-foreground" />
                                  <span>Mission Purpose</span>
                                </label>
                                <Input
                                  placeholder="e.g. Vaccine turnover"
                                  className="h-8 text-xs bg-background"
                                  {...form.register(`stops.${idx}.purpose` as const)}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {fields.length === 0 && (
                        <div className="p-5 rounded-xl border border-dashed border-border bg-muted/10 text-center space-y-2">
                          <p className="text-xs font-semibold text-foreground">No itinerary waypoint legs recorded</p>
                          <p className="text-[11px] text-muted-foreground">
                            Click &quot;Add Waypoint Leg&quot; below to record stops and travel distances.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleAddWaypointLeg}
                          className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs hover:bg-muted/60"
                        >
                          <Plus className="size-3.5" />
                          <span>Add Waypoint Leg</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleAddReturnLeg}
                          className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs bg-muted/80 hover:bg-muted"
                        >
                          <MapPin className="size-3.5 text-primary" />
                          <span>Add Return Leg to Motorpool</span>
                        </Button>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Auto-fills origin from previous leg&apos;s destination
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* Audit Remarks, Signed Physical Copy & Driver Performance Rating */}
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border">
                    <CardTitle className="text-sm font-bold text-foreground">
                      Audit Remarks, Signed Scan &amp; Driver Performance
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <FormField
                      control={form.control}
                      name="remarks"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Audit Notes</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g. Field itinerary stops validated against official travel order."
                              className="text-xs h-9 bg-background"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Physical Signed Copy Verification */}
                    <FormField
                      control={form.control}
                      name="signedCopyReceived"
                      render={({ field }) => (
                        <FormItem className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-3.5 py-2.5">
                          <div className="space-y-0.5">
                            <FormLabel className="text-xs font-semibold text-foreground cursor-pointer">
                              Signed Physical Trip Ticket Copy Received
                            </FormLabel>
                            <p className="text-[11px] text-muted-foreground">
                              Confirm wet signatures from passenger/requisitioner and driver on hardcopy counter voucher.
                            </p>
                          </div>
                          <FormControl>
                            <Switch
                              checked={Boolean(field.value)}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Multi-Criteria Driver Rating Audit */}
                    <div className="space-y-2.5 pt-2 border-t border-border">
                      <p className="text-xs font-semibold text-foreground">
                        Post-Trip Driver Performance Audit (1–5 Scale)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {(
                          [
                            { name: "driverRatingOverall", label: "Overall" },
                            { name: "driverRatingPunctuality", label: "Punctuality" },
                            { name: "driverRatingSafety", label: "Road Safety" },
                            { name: "driverRatingProfessionalism", label: "Conduct" },
                          ] as const
                        ).map((criterion) => {
                          const currentVal = form.watch(criterion.name) ?? 5;
                          return (
                            <div
                              key={criterion.name}
                              className="p-2.5 rounded-lg border border-border bg-background space-y-1.5"
                            >
                              <span className="text-[11px] font-medium text-muted-foreground block">
                                {criterion.label}
                              </span>
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((score) => (
                                  <button
                                    key={score}
                                    type="button"
                                    onClick={() => form.setValue(criterion.name, score)}
                                    className={cn(
                                      "size-6 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer",
                                      currentVal === score
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-muted text-muted-foreground hover:text-foreground"
                                    )}
                                  >
                                    {score}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <FormField
                        control={form.control}
                        name="driverRatingRemarks"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <Input
                                placeholder="Optional driver performance / passenger feedback notes..."
                                className="text-xs h-9 bg-background"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Sidebar: Summary Cards */}
              <div className="space-y-6">
                <AssignedVehicleCard
                  vehicle={record.vehicle}
                  borrowedDetails={record.borrowedDetails}
                />
                <AssignedDriverCard
                  driver={record.driver}
                  relayDriver={record.relayDriver}
                />
                <AuditRecordControlCard
                  requestNumber={record.requestNumber}
                  tripTicketNumber={record.tripTicketNumber}
                  createdAt={record.createdAt}
                  liquidatedBy={record.liquidation?.liquidatedBy}
                />

                {/* Final Submission Card */}
                <Card className="border-primary/30 bg-primary/5 shadow-xs">
                  <CardHeader className="pb-3 border-b border-primary/20">
                    <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                      <ShieldCheck className="size-4 text-primary" />
                      <span>COA Final Audit Action</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Submitting will close this trip ticket, archive the official itinerary record, and credit excess fuel (+{calculatedCredit} L) to the vehicle depot balance.
                    </p>
                    <Button
                      type="submit"
                      disabled={isSubmitting || needsFollowUpTo}
                      className="w-full h-10 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground gap-2 cursor-pointer shadow-sm disabled:opacity-50"
                    >
                      <CheckCircle className="size-4" />
                      <span>
                        {needsFollowUpTo
                          ? "Follow-Up Travel Order Required"
                          : isSubmitting
                            ? "Finalizing Audit..."
                            : "Approve Liquidation & Close Audit"}
                      </span>
                    </Button>
                    <Link
                      href={listHref}
                      className="block text-center text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
                    >
                      Cancel and Return to {portalMode === "ro" ? "My Requests" : "Queue"}
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Stage 4 Footer Navigation */}
            <div className="flex items-center justify-between pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveStage(3)}
                className="gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <CaretLeft className="size-4" />
                <span>Review Dispatch &amp; Itinerary (Stage 3)</span>
              </Button>
              <span className="text-xs text-muted-foreground">
                Stage 4 of 4: Post-Trip Liquidation Audit
              </span>
            </div>
          </div>
        </form>
      </Form>

      <ConfirmationModal
        isOpen={legPendingRemoval !== null}
        onOpenChange={(open) => !open && setLegPendingRemoval(null)}
        title="Remove Itinerary Leg?"
        description={`Are you sure you want to remove Leg ${
          legPendingRemoval ? legPendingRemoval.index + 1 : ""
        } (${legPendingRemoval?.stop?.fromPlace || "Origin"} → ${
          legPendingRemoval?.stop?.toPlace || "Destination"
        })? This leg contains ${
          legPendingRemoval?.stop?.kmsTravelled || 0
        } km that will be deducted from your itinerary audit.`}
        confirmText="Remove Leg"
        variant="destructive"
        onConfirm={confirmRemoveLeg}
      />
    </div>
  );
}
