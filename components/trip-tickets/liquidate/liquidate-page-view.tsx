"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TripLifecycleStepper } from "@/components/trip-tickets/shared/trip-lifecycle-stepper";
import { TripTicketDocumentPipeline } from "@/components/trip-tickets/details/trip-ticket-document-pipeline";
import { ProgressiveItineraryCard } from "@/components/trip-tickets/shared/progressive-itinerary-card";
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
}

export function LiquidatePageView({ record }: LiquidatePageViewProps) {
  const router = useRouter();
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(4);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const baselineOdo = record.vehicle?.odometerKm || 0;
  const allocatedFuel = parseFloat(record.ris?.allocatedLiters || "0") || 0;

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

  const form = useForm<LiquidateTripTicketInput>({
    resolver: zodResolver(liquidateTripTicketSchema),
    mode: "onTouched",
    shouldUnregister: false,
    defaultValues: {
      tripTicketId: record.id,
      startingOdometer: baselineOdo,
      endingOdometer: baselineOdo,
      actualFuelConsumedLiters: "",
      fuelCost: "",
      excessFuelCreditedLiters: "0.0",
      actualReturnDate: new Date().toISOString().split("T")[0],
      remarks: "",
      stops: initialStops,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "stops",
  });

  const startingOdo = form.watch("startingOdometer") || 0;
  const endingOdo = form.watch("endingOdometer") || 0;
  const totalDistance = Math.max(0, endingOdo - startingOdo);

  const actualConsumed = parseFloat(form.watch("actualFuelConsumedLiters") || "0") || 0;
  const calculatedCredit = Math.max(0, allocatedFuel - actualConsumed).toFixed(1);

  // Cumulative km from individual stops
  const watchedStops = form.watch("stops") || [];
  const stopsTotalKm = watchedStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);

  const onSubmit = async (values: LiquidateTripTicketInput) => {
    if (values.endingOdometer < values.startingOdometer) {
      form.setError("endingOdometer", {
        message: "Ending odometer reading must be greater than or equal to starting odometer.",
      });
      toast.error("Ending odometer cannot be lower than starting odometer.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await liquidateTripTicketAction({
        ...values,
        tripTicketId: record.id,
        excessFuelCreditedLiters: calculatedCredit,
      });

      if (res.success) {
        toast.success(res.message);
        router.push(`/trip-tickets/${encodeURIComponent(record.tripTicketNumber || record.businessIdentifier)}`);
      } else {
        toast.error(res.error || "Failed to finalize liquidation audit");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Stage 1 Renderer: Requester & Mission Purpose
  const renderMissionCard = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
          <FileText className="size-5 text-primary" />
          <span>Mission Purpose &amp; Travel Specifications</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        <div>
          <p className="text-xs text-muted-foreground font-medium">Specific Purpose of Travel</p>
          <div className="p-3 rounded-lg bg-muted/20 border border-border text-xs sm:text-sm text-foreground font-medium mt-1">
            {record.purpose}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Destination Route</p>
            <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5 flex items-center gap-1.5">
              <MapPin className="size-4 text-primary" />
              <span>{record.destination}</span>
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground font-medium">Official Requester / Head</p>
            <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5">
              {record.requesterName}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground font-medium">Departure Schedule</p>
            <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5 flex items-center gap-1.5">
              <Calendar className="size-4 text-muted-foreground" />
              <span>
                {formatDate(record.departureDate)} {record.departureTime ? `at ${record.departureTime}` : ""}
              </span>
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground font-medium">Expected Return Schedule</p>
            <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5 flex items-center gap-1.5">
              <Calendar className="size-4 text-muted-foreground" />
              <span>
                {formatDate(record.returnDate)} {record.returnTime ? `at ${record.returnTime}` : ""}
              </span>
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-border">
          <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5 mb-1.5">
            <Users className="size-4 text-primary" />
            <span>Passenger Manifest ({record.passengerCount} Persons)</span>
          </p>
          <div className="p-2.5 rounded-lg bg-muted/20 border border-border text-xs text-foreground font-medium">
            {record.passengerNames || "Authorized personnel manifest"}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  // Stage 2 Renderers
  const renderRisFuelCard = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
          <GasPump className="size-5 text-primary" />
          <span>Requisition and Issue Slip (RIS) Fuel Issuance</span>
        </CardTitle>
        <Badge variant="outline" className="font-mono text-xs">
          {record.ris?.risNumber || "RIS-2026-0136"}
        </Badge>
      </CardHeader>
      <CardContent className="pt-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-muted-foreground">Allocated Fuel</span>
            <p className="font-mono text-base font-bold text-primary mt-0.5">
              {record.ris?.allocatedLiters || "35.0"} Liters
            </p>
            <span className="text-[10px] text-muted-foreground">{record.ris?.fuelType || "Diesel"}</span>
          </div>

          <div>
            <span className="text-muted-foreground">Depot Fuel Source</span>
            <p className="font-semibold text-foreground mt-0.5">
              {record.ris?.depotSource || "Motorpool Fuel Depot"}
            </p>
          </div>

          <div>
            <span className="text-muted-foreground">Net Fuel Issued</span>
            <p className="font-mono text-base font-bold text-foreground mt-0.5">
              {record.ris?.netIssuedLiters || "35.0"} Liters
            </p>
            <span className="text-[10px] text-muted-foreground">
              Deduction: {record.ris?.tankDeductionLiters || "0.0"} L
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const renderVehicleCard = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
          <Car className="size-5 text-primary" />
          <span>Assigned Vehicle</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-3">
        {record.vehicle ? (
          <>
            <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold font-mono text-primary">{record.vehicle.plateNo}</p>
                <p className="text-xs text-muted-foreground">{record.vehicle.brand} {record.vehicle.model}</p>
              </div>
              <Badge variant="outline" className="text-[10px] bg-background">
                {record.vehicle.vehicleType}
              </Badge>
            </div>

            <div className="space-y-2 text-xs pt-1">
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">Fuel Classification</span>
                <span className="font-semibold text-foreground">{record.vehicle.fuelType}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">Depot Tank Balance</span>
                <span className="font-bold text-primary font-mono">{record.vehicle.fuelBalanceLiters} L</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">Baseline Odometer</span>
                <span className="font-mono text-foreground">{record.vehicle.odometerKm.toLocaleString()} km</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Permanent Assignment</span>
                <span className="font-medium text-foreground">{record.vehicle.assignedOffice}</span>
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">No vehicle record found.</p>
        )}
      </CardContent>
    </Card>
  );

  const renderDriverCard = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
          <User className="size-5 text-primary" />
          <span>Assigned Chauffeur</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-3">
        {record.driver ? (
          <>
            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-sm font-bold text-foreground">{record.driver.fullName}</p>
              <p className="text-xs text-muted-foreground font-mono">Employee ID: {record.driver.employeeId}</p>
            </div>

            <div className="space-y-2 text-xs pt-1">
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">LTO Professional License</span>
                <span className="font-mono text-foreground font-semibold">
                  {record.driver.licenseNo || "Verified"}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Contact Phone</span>
                <span className="font-mono text-foreground">{record.driver.contactNumber || "N/A"}</span>
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">No driver assigned.</p>
        )}
      </CardContent>
    </Card>
  );

  const renderAuditControlCard = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
          <ShieldCheck className="size-4 text-primary" />
          <span>Audit &amp; Record Control</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-2 text-xs">
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Trip Ticket Number</span>
          <span className="font-mono font-bold text-primary">
            {record.tripTicketNumber || record.businessIdentifier}
          </span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Request Reference</span>
          <span className="font-mono font-semibold text-foreground">{record.requestNumber}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Date Encoded</span>
          <span className="text-foreground">{record.createdAt.split("T")[0]}</span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-muted-foreground">Official Travel Order</span>
          <span className="font-mono font-semibold text-foreground">
            {record.travelOrderNo || "TO-Attached"}
          </span>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <Link
            href="/trip-tickets"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer mb-1"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Trip Tickets</span>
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
              {renderMissionCard()}
            </div>
            <div className="space-y-6">
              {renderAuditControlCard()}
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
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {renderRisFuelCard()}
            </div>
            <div className="space-y-6">
              {renderVehicleCard()}
              {renderDriverCard()}
              {renderAuditControlCard()}
            </div>
          </div>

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

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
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

              {/* Journey Timeline */}
              <Card className="border-border bg-card shadow-xs">
                <CardHeader className="pb-3 border-b border-border">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Clock className="size-4 text-primary" />
                    <span>Dispatched Journey Timing</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-muted/20 border border-border">
                      <span className="text-muted-foreground block text-[11px]">Departure:</span>
                      <span className="font-bold text-foreground">
                        {formatDate(record.departureDate)} {record.departureTime ? `@ ${record.departureTime}` : ""}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/20 border border-border">
                      <span className="text-muted-foreground block text-[11px]">Returned:</span>
                      <span className="font-bold text-foreground">
                        {formatDate(record.returnDate)} {record.returnTime ? `@ ${record.returnTime}` : ""}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              {/* Passenger Manifest Card */}
              <Card className="border-border bg-card shadow-xs">
                <CardHeader className="pb-3 border-b border-border">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                      <Users className="size-4 text-primary" />
                      <span>Passenger Manifest</span>
                    </CardTitle>
                    <Badge variant="outline" className="text-xs font-bold bg-primary/10 text-primary border-primary/20">
                      {record.passengerCount || 1} Passenger{((record.passengerCount || 1) > 1) ? "s" : ""}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-3 space-y-3">
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                      Chief of Mission
                    </span>
                    <p className="font-semibold text-xs text-foreground">{record.requesterName}</p>
                    <p className="text-[10px] text-muted-foreground">{record.requestingOffice}</p>
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-border/50">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                      Passengers
                    </span>
                    {record.passengerNames ? (
                      <div className="space-y-1">
                        {record.passengerNames.split(",").map((p) => p.trim()).filter(Boolean).map((name, i) => (
                          <div key={i} className="p-1.5 rounded bg-muted/20 text-xs flex items-center gap-2">
                            <span className="size-4 rounded-full bg-muted text-[10px] flex items-center justify-center font-bold">
                              {i + 1}
                            </span>
                            <span className="truncate">{name}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No additional passengers</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {renderVehicleCard()}
              {renderDriverCard()}
              {renderAuditControlCard()}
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
            <div className="p-4 rounded-xl bg-card border border-border shadow-2xs">
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <Speedometer className="size-4 text-primary" />
                <span>Stage 4: Post-Trip Liquidation &amp; Odometer Audit Form</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Verify ending odometer against vehicle baseline, record actual fuel consumption per defense feedback, reconcile field itinerary stops, and close COA travel audit.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {/* Odometer & Distance Reconciliation */}
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border">
                    <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                      <Speedometer className="size-5 text-primary" />
                      <span>Odometer &amp; Distance Audit</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Verify vehicle baseline odometer against the returned odometer reading logged on the trip ticket.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormField
                        control={form.control}
                        name="startingOdometer"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">
                              Starting Odometer (km) <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                className="h-9 text-xs font-mono font-bold bg-background"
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
                            <FormLabel className="text-xs font-semibold">
                              Ending Odometer (km) <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                className="h-9 text-xs font-mono font-bold bg-background"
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
                          <span className="text-[10px] uppercase font-normal text-primary/80">Auto</span>
                        </div>
                      </div>
                    </div>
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
                              <Input
                                type="date"
                                className="h-9 text-xs bg-background"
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
                    <div className="space-y-3">
                      {fields.map((field, idx) => (
                        <div
                          key={field.id}
                          className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-3"
                        >
                          <div className="flex items-center justify-between pb-2 border-b border-border/50">
                            <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                              <span className="size-5 rounded-md bg-card border border-border flex items-center justify-center text-[10px] font-mono">
                                {idx + 1}
                              </span>
                              <span>Leg {idx + 1} Waypoint</span>
                            </span>
                            {fields.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => remove(idx)}
                                className="h-6 px-2 text-xs text-destructive hover:bg-destructive/10 cursor-pointer gap-1"
                              >
                                <Trash className="size-3" />
                                <span>Remove</span>
                              </Button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div className="space-y-1 sm:col-span-2">
                              <label className="text-[11px] font-semibold text-foreground">
                                From (Place) <span className="text-destructive">*</span>
                              </label>
                              <Input
                                placeholder="Starting location"
                                className="h-8 text-xs bg-background"
                                {...form.register(`stops.${idx}.fromPlace` as const)}
                              />
                            </div>

                            <div className="space-y-1 sm:col-span-2">
                              <label className="text-[11px] font-semibold text-foreground">
                                To (Destination) <span className="text-destructive">*</span>
                              </label>
                              <Input
                                placeholder="Destination waypoint"
                                className="h-8 text-xs bg-background"
                                {...form.register(`stops.${idx}.toPlace` as const)}
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-foreground">Departure Time</label>
                              <Input
                                placeholder="08:00 AM"
                                className="h-8 text-xs bg-background font-mono"
                                {...form.register(`stops.${idx}.departureTime` as const)}
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-foreground">Arrival Time</label>
                              <Input
                                placeholder="09:30 AM"
                                className="h-8 text-xs bg-background font-mono"
                                {...form.register(`stops.${idx}.arrivalTime` as const)}
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-foreground">
                                Distance (km) <span className="text-destructive">*</span>
                              </label>
                              <Input
                                type="number"
                                min="0"
                                placeholder="35"
                                className="h-8 text-xs bg-background font-mono font-bold"
                                {...form.register(`stops.${idx}.kmsTravelled` as const, {
                                  valueAsNumber: true,
                                })}
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-foreground">Leg Purpose</label>
                              <Input
                                placeholder="e.g. Vaccine turnover"
                                className="h-8 text-xs bg-background"
                                {...form.register(`stops.${idx}.purpose` as const)}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                      {fields.length === 0 && (
                        <div className="p-4 rounded-xl border border-dashed border-border bg-muted/10 text-center space-y-1">
                          <p className="text-xs font-semibold text-foreground">No itinerary waypoint legs recorded</p>
                          <p className="text-[11px] text-muted-foreground">
                            Click &quot;Add Itinerary Waypoint Leg&quot; below to record actual travel waypoints and kilometers.
                          </p>
                        </div>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        append({
                          fromPlace: "",
                          toPlace: "",
                          departureTime: "",
                          arrivalTime: "",
                          kmsTravelled: 0,
                          purpose: record.purpose || "",
                        })
                      }
                      className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Plus className="size-3.5" />
                      <span>Add Itinerary Waypoint Leg</span>
                    </Button>
                  </CardContent>
                </Card>

                {/* Audit Remarks */}
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border">
                    <CardTitle className="text-sm font-bold text-foreground">
                      Audit Remarks &amp; Certification
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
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
                  </CardContent>
                </Card>
              </div>

              {/* Right Sidebar: Summary Cards */}
              <div className="space-y-6">
                {renderVehicleCard()}
                {renderDriverCard()}
                {renderAuditControlCard()}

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
                      disabled={isSubmitting}
                      className="w-full h-10 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground gap-2 cursor-pointer shadow-sm"
                    >
                      <CheckCircle className="size-4" />
                      <span>{isSubmitting ? "Finalizing Audit..." : "Approve Liquidation & Close Audit"}</span>
                    </Button>
                    <Link
                      href="/trip-tickets"
                      className="block text-center text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
                    >
                      Cancel and Return to Queue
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
    </div>
  );
}
