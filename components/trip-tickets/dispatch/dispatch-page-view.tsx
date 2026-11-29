"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import {
  ArrowLeft,
  PaperPlaneRight,
  ShieldCheck,
  WarningCircle,
  FileText,
  GasPump,
  CheckCircle,
  Calendar,
  MapPin,
  Buildings,
  User,
  Users,
  PencilSimple,
  FloppyDisk,
  X,
  Files,
  Speedometer,
  CaretLeft,
  CaretRight,
  Car,
  Lock,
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DISPATCH_DEFICIENCY_REASONS = [
  { value: "unreadable_scan", label: "Unreadable Travel Order Scan" },
  { value: "missing_travel_order", label: "Missing Official Travel Order" },
  { value: "unauthorized_signatory", label: "Unauthorized Signatory / Missing Endorsement" },
  { value: "schedule_conflict", label: "Schedule Conflict / No Available Central Pool Unit" },
  { value: "incomplete_passenger_manifest", label: "Incomplete Passenger Manifest Details" },
];
import {
  dispatchTripTicketSchema,
  deficiencyNoticeSchema,
  type DispatchTripTicketInput,
  type DeficiencyNoticeInput,
} from "@/schemas/trip-ticket.schema";
import {
  dispatchTripTicketAction,
  returnRequestDeficiencyAction,
  updateTripRequestAction,
} from "@/actions/trip-ticket.actions";
import { VehicleComboboxField } from "../new/vehicle-combobox-field";
import { DriverComboboxField } from "../new/driver-combobox-field";
import { TripLifecycleStepper } from "@/components/trip-tickets/shared/trip-lifecycle-stepper";
import { MissionPurposeCard } from "@/components/trip-tickets/shared/mission-purpose-card";
import { ProgressiveItineraryCard } from "@/components/trip-tickets/shared/progressive-itinerary-card";
import { AuditRecordControlCard } from "@/components/trip-tickets/details/audit-record-control-card";
import { getOfficeShortcut } from "@/lib/format-office";
import { formatDate } from "@/lib/format-date";
import type { AvailableVehicleOption, AvailableDriverOption } from "@/types/trip-ticket.types";

interface DispatchPageViewProps {
  request: {
    id: number;
    requestNumber: string;
    requestType: string;
    officeId: number | null;
    requestingOffice: string;
    requesterName: string;
    purpose: string;
    destination: string;
    departureDate: string;
    departureTime: string;
    returnDate: string;
    returnTime: string;
    passengerCount: number;
    passengerNames: string;
    requestedVehicleId: number | null;
    requestedDriverId: number | null;
    assignedPlateNo: string | null;
    assignedVehicleModel: string | null;
    assignedDriverName: string | null;
    travelOrderNo: string;
    travelOrderFileId: number | null;
    travelOrderFileName: string | null;
    estimatedFuelLiters: string;
    fuelType: string;
    isWalkIn: boolean;
    isEmergency: boolean;
    status: string;
  };
  vehicles: AvailableVehicleOption[];
  drivers: AvailableDriverOption[];
}

export function DispatchPageView({ request, vehicles, drivers }: DispatchPageViewProps) {
  const router = useRouter();
  const [activeStage, setActiveStage] = useState<1 | 2>(2);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleStageSwitch = (step: 1 | 2 | 3 | 4) => {
    if (step > 2) {
      toast.info("Stage Locked", {
        description:
          step === 3
            ? "Stage 3 (Dispatch Itinerary & Passengers) unlocks after completing dispatch."
            : "Stage 4 (Audit / Liquidation) is locked until the journey is completed.",
      });
      return;
    }
    setActiveStage(step as 1 | 2);
  };
  const [isDeficiencyOpen, setIsDeficiencyOpen] = useState(false);
  const [isReturning, setIsReturning] = useState(false);

  // In-page mission editing state (no modals!)
  const [missionData, setMissionData] = useState({
    requesterName: request.requesterName,
    destination: request.destination,
    purpose: request.purpose,
    departureDate: request.departureDate,
    departureTime: request.departureTime || "08:00",
    returnDate: request.returnDate,
    returnTime: request.returnTime || "17:00",
    passengerNames: request.passengerNames || "",
    passengerCount: request.passengerCount || 1,
  });


  // Generate official trip ticket identifier mapped directly from request number
  const autoTt = request.requestNumber
    ? request.requestNumber.replace("REQ-", "TT-")
    : `TT-${new Date().getFullYear()}-${String(request.id).padStart(4, "0")}`;

  const form = useForm<DispatchTripTicketInput>({
    resolver: zodResolver(dispatchTripTicketSchema),
    mode: "onTouched",
    shouldUnregister: false,
    defaultValues: {
      requestId: request.id,
      travelOrderNo: request.travelOrderNo || "",
      tripTicketNumber: autoTt,
      vehicleId: request.requestedVehicleId || vehicles[0]?.id || 0,
      driverId: request.requestedDriverId || drivers[0]?.id || 0,
      allocatedLiters: request.estimatedFuelLiters || "",
      fuelType: request.fuelType || "Diesel",
      depotSource: "Partner Gas Station",
      tankDeductionLiters: "0.0",
      remarks: "",
    },
  });
  useSingleFormError(form);

  const deficiencyForm = useForm<DeficiencyNoticeInput>({
    resolver: zodResolver(deficiencyNoticeSchema),
    mode: "onTouched",
    defaultValues: {
      requestId: request.id,
      reasonCategory: "unreadable_scan",
      feedbackRemarks: "",
    },
  });
  useSingleFormError(deficiencyForm);

  const travelOrderNoValue = form.watch("travelOrderNo");
  const hasTravelOrder = Boolean(travelOrderNoValue && travelOrderNoValue.trim().length > 0);

  const allocated = parseFloat(form.watch("allocatedLiters") || "0") || 0;
  const deduction = parseFloat(form.watch("tankDeductionLiters") || "0") || 0;
  const netLiters = Math.max(0, allocated - deduction).toFixed(1);

  const onSubmit = async (values: DispatchTripTicketInput) => {
    if (!request.isEmergency && (!values.travelOrderNo || values.travelOrderNo.trim() === "")) {
      form.setError("travelOrderNo", {
        message: "Travel Order number is mandatory before a vehicle can be dispatched.",
      });
      toast.warning("Travel Order Required", {
        description: "Cannot dispatch: An official Travel Order is required.",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await dispatchTripTicketAction(values);

      if (res.success) {
        toast.success("Trip Ticket Dispatched", {
          description: res.message || "Assigned vehicle and driver authorized for travel.",
        });
        router.push("/trip-tickets");
      } else {
        toast.error("Dispatch Failed", {
          description: res.error || "Failed to dispatch trip ticket",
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

  const onReturnDeficiency = async (values: DeficiencyNoticeInput) => {
    try {
      setIsReturning(true);
      const res = await returnRequestDeficiencyAction(values);
      if (res.success) {
        toast.success("Deficiency Notice Issued", {
          description: res.message || "Request returned to office with compliance instructions.",
        });
        setIsDeficiencyOpen(false);
        router.push("/trip-tickets");
      } else {
        toast.error("Deficiency Return Failed", {
          description: res.error || "Failed to return deficiency",
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred";
      toast.error("Notice Error", {
        description: msg,
      });
    } finally {
      setIsReturning(false);
    }
  };

  const renderRequestedFleetPreference = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
          <Car className="size-4 text-primary" />
          <span>Requested Vehicle &amp; Driver Preferences</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-3 text-xs space-y-2">
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Allocation Category</span>
          <span className="font-semibold text-foreground">
            {request.requestType === "pgso_pool"
              ? "PGSO Central Pool Asset"
              : request.requestType === "borrowed_unit"
              ? "Borrowed Agency Vehicle"
              : request.requestType === "own_vehicle"
              ? "Office Dedicated Unit"
              : request.requestType}
          </span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Priority Rating</span>
          <span className="font-semibold text-foreground">
            {request.isEmergency ? "Emergency Dispatch Priority" : "Standard Provincial Mission"}
          </span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Estimated Fuel</span>
          <span className="font-mono font-bold text-primary">{request.estimatedFuelLiters} Liters ({request.fuelType})</span>
        </div>
        {request.assignedPlateNo && (
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">Requested / Dedicated Unit</span>
            <span className="font-mono font-semibold text-foreground">{request.assignedPlateNo}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* 1. Header with Breadcrumb Back Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div className="space-y-1">
          <Link
            href="/trip-tickets"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer mb-1"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Trip Tickets</span>
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Dispatch &amp; Number Trip Ticket
            </h1>
            <Badge variant="outline" className="font-mono text-xs font-bold border-primary/30 text-primary bg-primary/5">
              {request.requestNumber}
            </Badge>
            <Badge variant="secondary" className="text-xs font-semibold">
              {getOfficeShortcut(request.requestingOffice)}
            </Badge>
            {request.isEmergency && (
              <Badge variant="destructive" className="text-xs font-semibold">
                Emergency Priority
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Verify travel order compliance, allocate pool vehicle and driver, and generate official trip ticket and RIS fuel authorization.
          </p>
        </div>
      </div>

      {/* Progressive Lifecycle Indicator (Trip Request -> Necessary Documents -> Audit/Liquidation) */}
      <TripLifecycleStepper
        currentStep={2}
        activeStep={activeStage}
        onStepClick={handleStageSwitch}
        isEmergency={request.isEmergency}
      />

      {/* STAGE 1: Trip Request Creation (Requester & Mission Details) */}
      {activeStage === 1 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-4 rounded-xl bg-card border border-border shadow-2xs">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <FileText className="size-4 text-primary" />
              <span>Stage 1: Trip Request &amp; Mission Details</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Review official mission details submitted by {request.requestingOffice}. You can edit details in-place before dispatching.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <MissionPurposeCard
                requestId={request.id}
                requesterName={missionData.requesterName}
                requestingOffice={request.requestingOffice}
                destination={missionData.destination}
                purpose={missionData.purpose}
                departureDate={missionData.departureDate}
                departureTime={missionData.departureTime}
                returnDate={missionData.returnDate}
                returnTime={missionData.returnTime}
                passengerCount={missionData.passengerCount}
                passengerNames={missionData.passengerNames}
                isEditable={true}
                onMissionUpdated={(updated) => {
                  setMissionData(updated);
                  router.refresh();
                }}
              />
              {renderRequestedFleetPreference()}
            </div>
            <div className="space-y-6">
              <AuditRecordControlCard
                requestNumber={request.requestNumber}
                tripTicketNumber={form.watch("tripTicketNumber") || autoTt}
                createdAt={new Date().toISOString()}
                requestingOffice={request.requestingOffice}
                submissionMode={request.isWalkIn ? "Walk-In Paper Request" : "System Submission"}
              />
            </div>
          </div>

          {/* Stage 1 Footer Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-border">
            <span className="text-xs text-muted-foreground">
              Stage 1 of 3: Requester &amp; Mission Details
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

      {/* STAGE 2: Necessary Documents (Travel Order, Pool Unit, RIS Fuel Authorization) */}
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className={activeStage === 2 ? "space-y-6 animate-in fade-in duration-200" : "hidden"}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-card border border-border shadow-2xs">
              <div>
                <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                  <Files className="size-4 text-primary" />
                  <span>Stage 2: Travel Authorization &amp; Asset Dispatching</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Verify travel order compliance, allocate PGSO pool asset and chauffeur, and issue RIS fuel release.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveStage(1)}
                className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs hover:bg-muted shrink-0"
              >
                <CaretLeft className="size-3.5" />
                <span>Review Mission (Stage 1)</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              {/* Left 2 Cols: Travel Order Input & Assets */}
              <div className="lg:col-span-2 space-y-6">
                {/* Section 1: Official Travel Order Input */}
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                      <FileText className="size-4 text-primary" />
                      <CardTitle className="text-sm font-bold">1. Travel Authorization Document</CardTitle>
                    </div>
                    <CardDescription className="text-xs">
                      Specify the approved memo or Travel Order reference number.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-3">
                    <FormField
                      control={form.control}
                      name="travelOrderNo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">
                            Travel Order / Memo Number{" "}
                            {request.isEmergency ? (
                              <span className="text-[11px] text-amber-600 font-normal">
                                (Optional for Emergency Mission)
                              </span>
                            ) : (
                              <span className="text-destructive">*</span>
                            )}
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder={
                                request.isEmergency
                                  ? "e.g. TO-2026-0450 (or post-file later)"
                                  : "e.g. TO-2026-0450"
                              }
                              {...field}
                              value={field.value || ""}
                              className="font-mono text-xs h-9 bg-background"
                            />
                          </FormControl>
                          <p className="text-[11px] text-muted-foreground">
                            {request.isEmergency
                              ? "⚡ Emergency dispatch active: Travel Order documents can be post-filed after immediate dispatch."
                              : hasTravelOrder
                              ? "✓ Travel Order reference is valid. You may proceed with asset dispatch."
                              : "⚠️ You cannot dispatch without providing a valid Travel Order number."}
                          </p>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />

                    <div className="space-y-1 pt-2 border-t border-border/60">
                      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                        Official Purpose of Travel (per Travel Order)
                      </span>
                      <p className="text-xs text-foreground bg-muted/30 p-2.5 rounded-lg border border-border">
                        {missionData.purpose || request.purpose || "Official provincial mission"}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Section 2: Pool Asset Assignment */}
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-2">
                      <User className="size-4 text-primary" />
                      <CardTitle className="text-sm font-bold">2. PGSO Pool Asset &amp; Driver Assignment</CardTitle>
                    </div>
                    <CardDescription className="text-xs">
                      Select an active, compliant provincial pool vehicle and an on-duty plantilla driver.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-4">
                    <FormField
                      control={form.control}
                      name="vehicleId"
                      render={({ field, fieldState }) => {
                        const selVeh = vehicles.find((v) => v.id === field.value);
                        return (
                          <FormItem className="space-y-2">
                            <FormLabel className="text-xs font-semibold">
                              Assign PGSO Central Pool Vehicle <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <VehicleComboboxField
                                vehicles={vehicles}
                                value={field.value}
                                onChange={(vId, veh) => {
                                  field.onChange(vId);
                                  if (veh.fuelType) {
                                    form.setValue("fuelType", veh.fuelType);
                                  }
                                }}
                                error={!!fieldState.error}
                              />
                            </FormControl>
                            <FormMessage />

                            {/* Display Current Odometer Reading After Picking */}
                            {selVeh ? (
                              <div className="p-3 rounded-lg bg-card border border-primary/20 shadow-2xs space-y-2 animate-in fade-in">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="p-1.5 rounded-md bg-primary/10 text-primary shrink-0">
                                      <Speedometer className="size-4" />
                                    </span>
                                    <div>
                                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                                        Current Odometer Reading
                                      </span>
                                      <span className="text-sm font-mono font-bold text-foreground">
                                        {selVeh.odometerKm.toLocaleString()} km
                                      </span>
                                    </div>
                                  </div>
                                  <Badge
                                    variant="outline"
                                    className="font-mono text-[11px] font-bold bg-primary/5 text-primary border-primary/30"
                                  >
                                    {selVeh.plateNo}
                                  </Badge>
                                </div>
                                <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-border/60 text-[11px]">
                                  <div>
                                    <span className="text-muted-foreground">Model:</span>{" "}
                                    <span className="font-medium text-foreground">
                                      {selVeh.brand} {selVeh.model}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Depot Tank Balance:</span>{" "}
                                    <span className="font-mono font-bold text-primary">
                                      {selVeh.fuelBalanceLiters} L
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="p-2.5 rounded-lg border border-border/80 bg-muted/20 text-[11px] text-muted-foreground flex items-center gap-2">
                                <Speedometer className="size-3.5 text-muted-foreground/60 shrink-0" />
                                <span>Select a pool vehicle above to display its current odometer reading.</span>
                              </div>
                            )}
                          </FormItem>
                        );
                      }}
                    />

                    <FormField
                      control={form.control}
                      name="driverId"
                      render={({ field, fieldState }) => {
                        const selDrv = drivers.find((d) => d.id === field.value);
                        return (
                          <FormItem className="space-y-2">
                            <FormLabel className="text-xs font-semibold">
                              Assign PGSO Plantilla Pool Driver <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <DriverComboboxField
                                drivers={drivers}
                                value={field.value}
                                onChange={(dId) => {
                                  field.onChange(dId);
                                }}
                                error={!!fieldState.error}
                                label="Assign PGSO Plantilla Pool Driver"
                              />
                            </FormControl>
                            <FormMessage />

                            {selDrv && (
                              <div className="p-3 rounded-lg bg-card border border-border shadow-2xs space-y-1.5 animate-in fade-in text-xs">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-foreground">{selDrv.fullName}</span>
                                  <Badge variant="outline" className="text-[10px] bg-muted/40 font-mono">
                                    {selDrv.employeeId}
                                  </Badge>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                  <span>
                                    License:{" "}
                                    <strong className="font-mono text-foreground">
                                      {selDrv.licenseNo || "D02-11-049281"}
                                    </strong>
                                  </span>
                                  <Badge variant="secondary" className="text-[10px]">
                                    {selDrv.dutyStatus === "standby" ? "Standby Ready" : selDrv.dutyStatus}
                                  </Badge>
                                </div>
                              </div>
                            )}
                          </FormItem>
                        );
                      }}
                    />
                  </CardContent>
                </Card>

                {/* Section 3: Initial Itinerary of Travel */}
                <ProgressiveItineraryCard
                  tripRequestId={request.id}
                  identifier={request.requestNumber}
                  tripTicketNumber={form.watch("tripTicketNumber") || request.requestNumber}
                  title="Initial Itinerary of Travel"
                  description="Official planned waypoint legs from origin to destination, scheduled departure/arrival times, and distance justifying the Travel Order directive and RIS fuel allocation."
                  stageTag="Stage 2: Planned Route"
                  showFuelReference={true}
                  defaultOrigin="Provincial Capitol Motorpool, Daet"
                  defaultDestination={request.destination}
                  defaultPurpose={request.purpose}
                  onUpdated={(stops) => {
                    const totalKm = stops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0);
                    if (totalKm > 0 && !form.getValues("allocatedLiters")) {
                      form.setValue("allocatedLiters", Math.max(5, Math.ceil(totalKm / 7.0)).toFixed(1));
                    }
                  }}
                />
              </div>

              {/* Right 1 Col: Numbering & Fuel Authorization Card */}
              <div className="space-y-6">
                <Card className="sticky top-6">
                  <CardHeader className="pb-3 border-b border-border">
                    <div className="flex items-center gap-2">
                      <GasPump className="size-4 text-primary" />
                      <CardTitle className="text-sm font-bold">Numbering &amp; RIS Fuel</CardTitle>
                    </div>
                    <CardDescription className="text-xs">
                      Official numbering and fuel issuance slip.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-4 space-y-4">
                    <FormField
                      control={form.control}
                      name="tripTicketNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">
                            Assigned Official Trip Ticket # <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              className="h-9 text-xs font-mono font-bold bg-background"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="allocatedLiters"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-[11px] font-semibold">
                              Approved Fuel (L) <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input className="h-9 text-xs font-mono bg-background" {...field} />
                            </FormControl>
                            <FormMessage className="text-[11px]" />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="tankDeductionLiters"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-[11px] font-semibold">Tank Deduction (L)</FormLabel>
                            <FormControl>
                              <Input className="h-9 text-xs font-mono bg-background" {...field} />
                            </FormControl>
                            <FormMessage className="text-[11px]" />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-muted-foreground">Net RIS Release:</span>
                        <span className="text-primary font-mono text-sm">{netLiters} Liters</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Source:</span>
                        <span>Partner Gas Station</span>
                      </div>
                    </div>

                    <FormField
                      control={form.control}
                      name="remarks"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-[11px] font-semibold">Special Instructions / Remarks</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="e.g. Authorized for provincial outreach mission"
                              rows={2}
                              className="text-xs resize-none bg-background"
                              {...field}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Actions */}
                    <div className="pt-2 space-y-2.5">
                      <Button
                        type="submit"
                        disabled={isSubmitting || !hasTravelOrder}
                        className="w-full h-10 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        <PaperPlaneRight className="size-4" />
                        <span>{isSubmitting ? "Dispatching..." : "Confirm Dispatch & Issue Documents"}</span>
                      </Button>

                      {!hasTravelOrder && (
                        <p className="text-[11px] text-destructive text-center font-medium">
                          Enter Travel Order number to unlock dispatch.
                        </p>
                      )}

                      {isDeficiencyOpen ? (
                        <div className="p-3.5 rounded-xl border border-destructive/30 bg-destructive/5 space-y-3 mt-2 animate-in fade-in duration-200">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-destructive flex items-center gap-1.5">
                                <WarningCircle className="size-4 shrink-0" />
                                <span>Return Request with Deficiency</span>
                              </p>
                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                Transmit formal notice back to {request.requestingOffice}.
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setIsDeficiencyOpen(false)}
                              className="size-6 text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              <X className="size-3.5" />
                            </Button>
                          </div>

                          <div className="space-y-3 text-xs">
                            <div>
                              <label className="text-[11px] font-semibold text-foreground block mb-1">
                                Deficiency Reason <span className="text-destructive">*</span>
                              </label>
                              <Select
                                value={deficiencyForm.watch("reasonCategory")}
                                items={DISPATCH_DEFICIENCY_REASONS}
                                onValueChange={(val) => {
                                  if (val !== null) deficiencyForm.setValue("reasonCategory", val);
                                }}
                              >
                                <SelectTrigger size="sm" className="h-8 text-xs">
                                  <SelectValue placeholder="Select deficiency reason" />
                                </SelectTrigger>
                                <SelectContent>
                                  {DISPATCH_DEFICIENCY_REASONS.map((item) => (
                                    <SelectItem key={item.value} value={item.value} className="text-xs">
                                      {item.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            <div>
                              <label className="text-[11px] font-semibold text-foreground block mb-1">
                                Instructions for Rectification <span className="text-destructive">*</span>
                              </label>
                              <Textarea
                                placeholder="Specify what document or detail the requesting office needs to provide..."
                                rows={3}
                                className="text-xs resize-none bg-background"
                                value={deficiencyForm.watch("feedbackRemarks")}
                                onChange={(e) => deficiencyForm.setValue("feedbackRemarks", e.target.value)}
                              />
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsDeficiencyOpen(false)}
                                className="h-8 text-xs flex-1 cursor-pointer font-semibold"
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={isReturning}
                                onClick={deficiencyForm.handleSubmit(onReturnDeficiency)}
                                className="h-8 text-xs flex-1 cursor-pointer font-semibold shadow-xs"
                              >
                                {isReturning ? "Returning..." : "Transmit Notice"}
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isSubmitting}
                          onClick={() => setIsDeficiencyOpen(true)}
                          className="w-full h-9 text-xs font-medium text-destructive hover:bg-destructive/10 border-destructive/30 cursor-pointer gap-1.5"
                        >
                          <WarningCircle className="size-3.5" />
                          <span>Return with Deficiency</span>
                        </Button>
                      )}

                      <Link
                        href="/trip-tickets"
                        className="block text-center text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
                      >
                        Cancel and Return to Queue
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Stage 2 Footer Navigation */}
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
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5 text-muted-foreground/70" />
                <span>Stages 3 &amp; 4 locked until dispatched</span>
              </div>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
