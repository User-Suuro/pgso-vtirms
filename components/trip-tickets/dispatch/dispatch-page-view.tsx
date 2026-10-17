"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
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
import { getOfficeShortcut } from "@/lib/format-office";
import { formatDate } from "@/lib/format-date";
import type { AvailableVehicleOption, AvailableDriverOption } from "@/types/trip-ticket.types";

function toInputDateValue(val: string | null | undefined): string {
  if (!val) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const d = new Date(val);
  if (isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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
      toast.error(
        step === 3
          ? "Stage 3 (Dispatch Itinerary & Passengers) unlocks after completing dispatch."
          : "Stage 4 (Audit / Liquidation) is locked until the journey is completed."
      );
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

  const [editForm, setEditForm] = useState({ ...missionData });
  const [isEditingMission, setIsEditingMission] = useState(false);
  const [isSavingMission, setIsSavingMission] = useState(false);

  const handleSaveMission = async () => {
    if (!editForm.requesterName.trim() || !editForm.destination.trim() || !editForm.purpose.trim()) {
      toast.error("Please fill in all required mission fields.");
      return;
    }
    try {
      setIsSavingMission(true);
      const res = await updateTripRequestAction({
        requestId: request.id,
        requesterName: editForm.requesterName,
        destination: editForm.destination,
        purpose: editForm.purpose,
        departureDate: editForm.departureDate,
        departureTime: editForm.departureTime,
        returnDate: editForm.returnDate,
        returnTime: editForm.returnTime,
        passengerNames: editForm.passengerNames,
        passengerCount: editForm.passengerNames
          ? editForm.passengerNames.split(",").filter((s) => s.trim().length > 0).length
          : 1,
      });

      if (res.success) {
        toast.success(res.message);
        setMissionData({
          ...editForm,
          passengerCount: editForm.passengerNames
            ? editForm.passengerNames.split(",").filter((s) => s.trim().length > 0).length
            : 1,
        });
        setIsEditingMission(false);
      } else {
        toast.error(res.error || "Failed to update mission details");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update mission details");
    } finally {
      setIsSavingMission(false);
    }
  };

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
      depotSource: "Motorpool Fuel Depot",
      tankDeductionLiters: "0.0",
      remarks: "",
    },
  });

  const deficiencyForm = useForm<DeficiencyNoticeInput>({
    resolver: zodResolver(deficiencyNoticeSchema),
    defaultValues: {
      requestId: request.id,
      reasonCategory: "unreadable_scan",
      feedbackRemarks: "",
    },
  });

  const travelOrderNoValue = form.watch("travelOrderNo");
  const hasTravelOrder = Boolean(travelOrderNoValue && travelOrderNoValue.trim().length > 0);

  const allocated = parseFloat(form.watch("allocatedLiters") || "0") || 0;
  const deduction = parseFloat(form.watch("tankDeductionLiters") || "0") || 0;
  const netLiters = Math.max(0, allocated - deduction).toFixed(1);

  const onSubmit = async (values: DispatchTripTicketInput) => {
    if (!values.travelOrderNo || values.travelOrderNo.trim() === "") {
      form.setError("travelOrderNo", {
        message: "Travel Order number is mandatory before a vehicle can be dispatched.",
      });
      toast.error("Cannot dispatch: An official Travel Order is required.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await dispatchTripTicketAction(values);

      if (res.success) {
        toast.success(res.message);
        router.push("/trip-tickets");
      } else {
        toast.error(res.error || "Failed to dispatch trip ticket");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onReturnDeficiency = async (values: DeficiencyNoticeInput) => {
    try {
      setIsReturning(true);
      const res = await returnRequestDeficiencyAction(values);
      if (res.success) {
        toast.success(res.message);
        setIsDeficiencyOpen(false);
        router.push("/trip-tickets");
      } else {
        toast.error(res.error || "Failed to return deficiency");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred";
      toast.error(msg);
    } finally {
      setIsReturning(false);
    }
  };

  const renderMissionCard = () => (
    <Card id="request-details-section">
      <CardHeader className="pb-3 flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <Buildings className="size-4 text-primary" />
          <CardTitle className="text-sm font-bold">Requesting Office &amp; Mission</CardTitle>
        </div>
        {!isEditingMission ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setEditForm({
                ...missionData,
                departureDate: toInputDateValue(missionData.departureDate),
                returnDate: toInputDateValue(missionData.returnDate),
              });
              setIsEditingMission(true);
            }}
            className="h-7 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition-colors"
          >
            <PencilSimple className="size-3.5" />
            <span>Edit Mission Details</span>
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsEditingMission(false)}
            className="h-7 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Cancel
          </Button>
        )}
      </CardHeader>
      <CardContent className="pt-0 space-y-4">
        {isEditingMission ? (
          <div className="space-y-4 pt-1">
            <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/20 text-xs text-primary font-medium flex items-center justify-between">
              <span>✏️ Editing Mission In-Page (No popup dialogs — save directly here)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-foreground">
                  Official Requester / Head <span className="text-destructive">*</span>
                </label>
                <Input
                  value={editForm.requesterName}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, requesterName: e.target.value }))}
                  placeholder="e.g. Engr. J. Balce"
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-foreground">
                  Destination Route <span className="text-destructive">*</span>
                </label>
                <Input
                  value={editForm.destination}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, destination: e.target.value }))}
                  placeholder="e.g. Mercedes Port & Coastal Dike Site"
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-semibold text-foreground">
                  Specific Purpose of Travel <span className="text-destructive">*</span>
                </label>
                <Textarea
                  value={editForm.purpose}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, purpose: e.target.value }))}
                  placeholder="State exact official government mission purpose..."
                  rows={2}
                  className="text-xs resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-foreground">
                  Departure Date &amp; Time <span className="text-destructive">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="date"
                    value={editForm.departureDate}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, departureDate: e.target.value }))}
                    className="h-9 text-xs"
                  />
                  <Input
                    type="time"
                    value={editForm.departureTime}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, departureTime: e.target.value }))}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-foreground">
                  Expected Return Date &amp; Time <span className="text-destructive">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="date"
                    value={editForm.returnDate}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, returnDate: e.target.value }))}
                    className="h-9 text-xs"
                  />
                  <Input
                    type="time"
                    value={editForm.returnTime}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, returnTime: e.target.value }))}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-semibold text-foreground">
                  Authorized Passengers (Comma-separated names)
                </label>
                <Input
                  value={editForm.passengerNames}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, passengerNames: e.target.value }))}
                  placeholder="e.g. Engr. Balce, 3 Project Inspectors"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditingMission(false)}
                className="h-8 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSavingMission}
                onClick={handleSaveMission}
                className="h-8 text-xs font-semibold bg-primary text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
              >
                <FloppyDisk className="size-3.5" />
                <span>{isSavingMission ? "Saving..." : "Save Mission Changes"}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Requesting Office
                </span>
                <p className="font-semibold text-foreground">{request.requestingOffice}</p>
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Official Requester
                </span>
                <p className="font-semibold text-foreground">{missionData.requesterName}</p>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Mission Narrative &amp; Destination
                </span>
                <p className="font-medium text-foreground">{missionData.purpose}</p>
                <p className="text-muted-foreground flex items-center gap-1 mt-0.5">
                  <MapPin className="size-3 text-primary shrink-0" />
                  <span>Destination: {missionData.destination}</span>
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Departure Schedule
                </span>
                <p className="font-medium text-foreground flex items-center gap-1">
                  <Calendar className="size-3 text-muted-foreground" />
                  <span>{formatDate(missionData.departureDate)} at {missionData.departureTime}</span>
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Expected Return
                </span>
                <p className="font-medium text-foreground flex items-center gap-1">
                  <Calendar className="size-3 text-muted-foreground" />
                  <span>{formatDate(missionData.returnDate)} at {missionData.returnTime}</span>
                </p>
              </div>
            </div>

            {missionData.passengerNames && (
              <div className="pt-2 border-t border-border space-y-1.5">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Passenger Manifest ({missionData.passengerCount} Pax)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {missionData.passengerNames.split(",").map((name, idx) => (
                    <Badge key={idx} variant="outline" className="text-[11px] bg-muted/40 font-normal">
                      {name.trim()}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );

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

  const renderAuditControlCard = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Audit &amp; Record Control
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-3 space-y-2 text-xs">
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Request Reference</span>
          <span className="font-mono font-semibold text-foreground">{request.requestNumber}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Assigned Trip Ticket #</span>
          <span className="font-mono font-bold text-primary">
            {form.watch("tripTicketNumber") || autoTt}
          </span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Requesting Office</span>
          <span className="text-foreground">{request.requestingOffice}</span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-muted-foreground">Submission Mode</span>
          <span className="text-foreground">{request.isWalkIn ? "Walk-In Paper Request" : "System Submission"}</span>
        </div>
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
      />

      {/* STAGE 1: Trip Request Creation (Requester & Mission Details) */}
      {activeStage === 1 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-card border border-border shadow-2xs">
            <div>
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                <span>Stage 1: Trip Request &amp; Mission Details</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Review official mission details submitted by {request.requestingOffice}. You can edit details in-page before dispatching.
              </p>
            </div>
            {!isEditingMission && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditForm({
                    ...missionData,
                    departureDate: toInputDateValue(missionData.departureDate),
                    returnDate: toInputDateValue(missionData.returnDate),
                  });
                  setIsEditingMission(true);
                }}
                className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition-colors shrink-0"
              >
                <PencilSimple className="size-3.5" />
                <span>Edit Mission Details</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {renderMissionCard()}
              {renderRequestedFleetPreference()}
            </div>
            <div className="space-y-6">
              {renderAuditControlCard()}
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
                  <CardContent className="pt-0">
                    <FormField
                      control={form.control}
                      name="travelOrderNo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">
                            Travel Order / Memo Number <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g. TO-2026-0450"
                              {...field}
                              value={field.value || ""}
                              className="font-mono text-xs h-9 bg-background"
                            />
                          </FormControl>
                          <p className="text-[11px] text-muted-foreground">
                            {hasTravelOrder
                              ? "✓ Travel Order reference is valid. You may proceed with asset dispatch."
                              : "⚠️ You cannot dispatch without providing a valid Travel Order number."}
                          </p>
                          <FormMessage className="text-[11px]" />
                        </FormItem>
                      )}
                    />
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
                      render={({ field, fieldState }) => (
                        <FormItem>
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
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="driverId"
                      render={({ field, fieldState }) => (
                        <FormItem>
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
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </Card>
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
                        <span>Motorpool Depot</span>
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
                              <select
                                className="w-full h-8 px-2.5 text-xs bg-background border border-border rounded-md text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                                value={deficiencyForm.watch("reasonCategory")}
                                onChange={(e) => deficiencyForm.setValue("reasonCategory", e.target.value)}
                              >
                                <option value="unreadable_scan">Unreadable Travel Order Scan</option>
                                <option value="missing_travel_order">Missing Official Travel Order</option>
                                <option value="unauthorized_signatory">Unauthorized Signatory / Missing Endorsement</option>
                                <option value="schedule_conflict">Schedule Conflict / No Available Central Pool Unit</option>
                                <option value="incomplete_passenger_manifest">Incomplete Passenger Manifest Details</option>
                              </select>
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
