"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Printer,
  Car,
  User,
  GasPump,
  Calendar,
  MapPin,
  Buildings,
  FileText,
  Files,
  Users,
  ShieldCheck,
  Clock,
  WarningCircle,
  Speedometer,
  Money,
  PencilSimple,
  FloppyDisk,
  CaretLeft,
  CaretRight,
  Check,
  Lock,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TripTicketDocumentPipeline } from "./trip-ticket-document-pipeline";
import { TripLifecycleStepper } from "@/components/trip-tickets/shared/trip-lifecycle-stepper";
import { ProgressiveItineraryCard } from "@/components/trip-tickets/shared/progressive-itinerary-card";
import { updateTripRequestAction } from "@/actions/trip-ticket.actions";
import { formatDate } from "@/lib/format-date";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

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

interface TripTicketDetailsViewProps {
  record: TripTicketDetailRecord;
}

export function TripTicketDetailsView({ record }: TripTicketDetailsViewProps) {
  const router = useRouter();

  const isArchivedOrLiquidated =
    record.ticketStatus === "liquidated_closed" ||
    record.requestStatus === "liquidated" ||
    Boolean(record.liquidation) ||
    record.ticketStatus === "cancelled_pre_issuance" ||
    record.ticketStatus === "voided_post_issuance";

  const currentStep: 1 | 2 | 3 | 4 = isArchivedOrLiquidated
    ? 4
    : record.ticketStatus === "completed_awaiting_liquidation"
    ? 4
    : record.isTripTicket
    ? 3
    : 1;

  // View switching state (strictly clamped to current lifecycle step)
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(currentStep);

  const handleStageSwitch = (step: 1 | 2 | 3 | 4) => {
    if (!isArchivedOrLiquidated && step > currentStep) {
      toast.error(
        step === 2
          ? "Stage 2 (Necessary Documents) is locked until the trip request is processed."
          : step === 3
          ? "Stage 3 (Dispatch) is locked until vehicle and driver are dispatched."
          : "Stage 4 (Audit / Liquidation) is locked until the trip has been completed."
      );
      return;
    }
    setActiveStage(step);
  };

  // Safe active stage fallback guaranteeing locked stages cannot render
  const safeActiveStage =
    !isArchivedOrLiquidated && activeStage > currentStep ? currentStep : activeStage;

  // In-page mission editing state (no modals!)
  const [missionState, setMissionState] = useState({
    requesterName: record.requesterName,
    destination: record.destination,
    purpose: record.purpose,
    departureDate: record.departureDate,
    departureTime: record.departureTime || "",
    returnDate: record.returnDate,
    returnTime: record.returnTime || "",
    passengerNames: record.passengerNames || "",
    passengerCount: record.passengerCount || 1,
  });
  const [isEditingMission, setIsEditingMission] = useState(false);
  const [isSavingMission, setIsSavingMission] = useState(false);
  const [editForm, setEditForm] = useState({ ...missionState });

  const handleSaveMission = async () => {
    if (!editForm.requesterName.trim() || !editForm.destination.trim() || !editForm.purpose.trim()) {
      toast.error("Please fill in all required mission fields.");
      return;
    }
    const requestId = record.tripRequestId || (record.isTripTicket ? undefined : record.id);
    if (!requestId) {
      toast.error("Request reference not found for updating.");
      return;
    }
    try {
      setIsSavingMission(true);
      const res = await updateTripRequestAction({
        requestId,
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
        setMissionState({
          ...editForm,
          passengerCount: editForm.passengerNames
            ? editForm.passengerNames.split(",").filter((s) => s.trim().length > 0).length
            : 1,
        });
        setIsEditingMission(false);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update mission details");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update mission details");
    } finally {
      setIsSavingMission(false);
    }
  };

  const getStatusBadge = () => {
    if (record.ticketStatus) {
      switch (record.ticketStatus) {
        case "in_transit":
          return (
            <Badge className="bg-primary/10 text-primary border-primary/20 text-xs px-2.5 py-0.5 font-bold">
              In-Transit on Mission
            </Badge>
          );
        case "scheduled":
          return (
            <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs px-2.5 py-0.5 font-bold">
              Scheduled Dispatch
            </Badge>
          );
        case "completed_awaiting_liquidation":
          return (
            <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs px-2.5 py-0.5 font-bold">
              Returned • Liquidation Due
            </Badge>
          );
        case "liquidated_closed":
          return (
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs px-2.5 py-0.5 font-bold">
              Liquidated & Closed
            </Badge>
          );
        case "cancelled_pre_issuance":
        case "voided_post_issuance":
          return (
            <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-xs px-2.5 py-0.5 font-bold">
              Cancelled / Voided
            </Badge>
          );
        default:
          return <Badge variant="outline">{record.ticketStatus}</Badge>;
      }
    }

    switch (record.requestStatus) {
      case "pending_dispatch":
        return (
          <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs px-2.5 py-0.5 font-bold">
            Pending Numbering & Dispatch
          </Badge>
        );
      case "deficiency_flagged":
        return (
          <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-xs px-2.5 py-0.5 font-bold">
            Deficiency Returned
          </Badge>
        );
      default:
        return <Badge variant="outline">{record.requestStatus}</Badge>;
    }
  };

  const getCategoryLabel = () => {
    switch (record.requestType) {
      case "pgso_pool":
        return "PGSO Central Pool Asset";
      case "borrowed_unit":
        return "Borrowed Agency Vehicle";
      case "own_vehicle":
        return "Office Dedicated Unit";
      case "convoy":
        return "Multi-Vehicle Convoy";
      case "emergency":
        return "Emergency Priority";
      default:
        return record.requestType;
    }
  };  const renderMissionCard = () => (
    <Card className="border-border bg-card shadow-xs" id="request-details-section">
      <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
          <FileText className="size-5 text-primary" />
          <span>Mission Purpose &amp; Authorization</span>
        </CardTitle>
        {!isArchivedOrLiquidated && (
          !isEditingMission ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditForm({
                  ...missionState,
                  departureDate: toInputDateValue(missionState.departureDate),
                  returnDate: toInputDateValue(missionState.returnDate),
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
          )
        )}
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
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
          <>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Specific Purpose of Travel</p>
              <p className="text-sm text-foreground font-semibold mt-1 bg-muted/30 p-3 rounded-lg border border-border">
                {missionState.purpose}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Destination</p>
                <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5 flex items-center gap-1.5">
                  <MapPin className="size-4 text-primary shrink-0" />
                  <span>{missionState.destination}</span>
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground font-medium">Official Requester</p>
                <p className="text-xs sm:text-sm text-foreground font-semibold mt-0.5">
                  {missionState.requesterName}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground font-medium">Departure Schedule</p>
                <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5 flex items-center gap-1.5">
                  <Calendar className="size-4 text-muted-foreground" />
                  <span>
                    {formatDate(missionState.departureDate)} {missionState.departureTime ? `at ${missionState.departureTime}` : ""}
                  </span>
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground font-medium">Expected Return Schedule</p>
                <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5 flex items-center gap-1.5">
                  <Calendar className="size-4 text-muted-foreground" />
                  <span>
                    {formatDate(missionState.returnDate)} {missionState.returnTime ? `at ${missionState.returnTime}` : ""}
                  </span>
                </p>
              </div>
            </div>

            {/* Passenger Manifest */}
            <div className="pt-2 border-t border-border">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                  <Users className="size-4 text-primary" />
                  <span>Passenger Manifest ({missionState.passengerCount} Persons)</span>
                </p>
              </div>
              <div className="p-3 rounded-lg bg-muted/20 border border-border text-xs text-foreground font-medium">
                {missionState.passengerNames || "No itemized passenger names provided."}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );

  const renderRequestedFleetPreference = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
          <Car className="size-4 text-primary" />
          <span>Requested Fleet Allocation Category</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-3 text-xs space-y-2">
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Allocation Category</span>
          <span className="font-semibold text-foreground">{getCategoryLabel()}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Request Priority</span>
          <span className="font-semibold text-foreground">
            {record.isEmergency ? "Emergency Dispatch Priority" : "Standard Provincial Mission"}
          </span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-muted-foreground">Requesting Office</span>
          <span className="font-medium text-foreground">{record.requestingOffice}</span>
        </div>
      </CardContent>
    </Card>
  );

  const renderRisFuelCard = () => (
    record.ris ? (
      <Card className="border-border bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <GasPump className="size-5 text-primary" />
              <span>Requisition and Issue Slip (RIS) Fuel Issuance</span>
            </CardTitle>
            <Badge variant="outline" className="font-mono text-xs">
              {record.ris.risNumber}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Allocated Fuel</p>
            <p className="text-base font-bold text-primary font-mono mt-0.5">
              {record.ris.allocatedLiters} Liters
            </p>
            <span className="text-[11px] text-muted-foreground">{record.ris.fuelType}</span>
          </div>

          <div>
            <p className="text-xs text-muted-foreground font-medium">Depot Fuel Source</p>
            <p className="text-xs sm:text-sm font-semibold text-foreground mt-0.5">
              {record.ris.depotSource}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground font-medium">Net Fuel Issued</p>
            <p className="text-xs sm:text-sm font-mono font-bold text-foreground mt-0.5">
              {record.ris.netIssuedLiters} Liters
            </p>
            <span className="text-[11px] text-muted-foreground">
              Deduction: {record.ris.tankDeductionLiters} L
            </span>
          </div>
        </CardContent>
      </Card>
    ) : (
      <Card className="border-border bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <GasPump className="size-5 text-muted-foreground" />
            <span>Requisition and Issue Slip (RIS)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 text-xs text-muted-foreground">
          Official fuel requisition slip not yet generated. Will be authorized upon numbering and dispatch.
        </CardContent>
      </Card>
    )
  );

  const renderLiquidationCard = () => (
    record.liquidation ? (
      <Card className="border-border bg-card shadow-xs border-emerald-500/30">
        <CardHeader className="pb-3 border-b border-border bg-emerald-500/5">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <Speedometer className="size-5 text-emerald-600" />
              <span>Post-Trip Liquidation Audit</span>
            </CardTitle>
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs font-bold">
              COA Audit Passed
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-[11px] text-muted-foreground font-medium">Starting Odometer</p>
              <p className="text-sm font-mono font-bold text-foreground mt-0.5">
                {record.liquidation.startingOdometer.toLocaleString()} km
              </p>
            </div>

            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-[11px] text-muted-foreground font-medium">Ending Odometer</p>
              <p className="text-sm font-mono font-bold text-foreground mt-0.5">
                {record.liquidation.endingOdometer.toLocaleString()} km
              </p>
            </div>

            <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
              <p className="text-[11px] text-primary font-medium">Distance Traveled</p>
              <p className="text-sm font-mono font-bold text-primary mt-0.5">
                {record.liquidation.totalDistanceKm} km
              </p>
            </div>

            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-[11px] text-muted-foreground font-medium">Actual Fuel Consumed</p>
              <p className="text-sm font-mono font-bold text-foreground mt-0.5">
                {record.liquidation.actualFuelConsumedLiters} L
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Fuel Cost (PHP)</p>
              <p className="text-base font-bold text-foreground font-mono mt-0.5">
                {record.liquidation.fuelCost || "N/A"}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground font-medium">Excess Fuel Credited to Tank</p>
              <p className="text-sm font-bold text-emerald-600 font-mono mt-0.5">
                +{record.liquidation.excessFuelCreditedLiters || "0.0"} Liters
              </p>
            </div>
          </div>

          {record.itineraryStops.length > 0 && (
            <div className="pt-2 border-t border-border">
              <p className="text-xs font-semibold text-foreground mb-2">Itemized Itinerary Stops</p>
              <div className="divide-y divide-border rounded-lg border border-border text-xs">
                {record.itineraryStops.map((stop, i) => (
                  <div key={i} className="p-2.5 flex items-center justify-between">
                    <span className="font-medium text-foreground">
                      {stop.orderIndex}. {stop.fromPlace} → {stop.toPlace}
                    </span>
                    <span className="font-mono text-muted-foreground">{stop.kmsTravelled} km</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    ) : null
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
                <span className="text-muted-foreground">Permanent Depot Tank Balance</span>
                <span className="font-bold text-primary font-mono">{record.vehicle.fuelBalanceLiters} L</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-muted-foreground">Odometer Baseline</span>
                <span className="font-mono text-foreground">{record.vehicle.odometerKm.toLocaleString()} km</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Permanent Assignment</span>
                <span className="font-medium text-foreground">{record.vehicle.assignedOffice}</span>
              </div>
            </div>
          </>
        ) : record.borrowedDetails ? (
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-sm font-bold font-mono text-foreground">
                {record.borrowedDetails.plateNo || "Borrowed Unit"}
              </p>
              <p className="text-xs text-muted-foreground">
                {record.borrowedDetails.model || "External Vehicle"}
              </p>
            </div>
            <div className="flex justify-between py-1 border-b border-border">
              <span className="text-muted-foreground">Lending Office</span>
              <span className="font-semibold text-foreground">{record.borrowedDetails.lendingOffice}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-muted-foreground">External Driver</span>
              <span className="font-medium text-foreground">{record.borrowedDetails.driverName || "Designated"}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No vehicle assigned yet.</p>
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
              {record.driver.contactNumber && (
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-muted-foreground">Contact Phone</span>
                  <span className="font-mono text-foreground">{record.driver.contactNumber}</span>
                </div>
              )}
              {record.relayDriver && (
                <div className="flex justify-between py-1">
                  <span className="text-muted-foreground">Designated Relay Driver</span>
                  <span className="font-semibold text-primary">{record.relayDriver.fullName}</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">No pool driver assigned yet.</p>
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
          <span className="font-mono font-semibold text-foreground">{record.requestNumber}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Trip Ticket Number</span>
          <span className="font-mono font-bold text-primary">
            {record.tripTicketNumber || "Unassigned"}
          </span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Date Encoded</span>
          <span className="text-foreground">{record.createdAt.split("T")[0]}</span>
        </div>
        {record.liquidation?.liquidatedBy && (
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">Audited &amp; Liquidated By</span>
            <span className="font-semibold text-foreground">{record.liquidation.liquidatedBy}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Navigation & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/trip-tickets"
            aria-label="Back to trip tickets"
            className="inline-flex items-center justify-center size-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <ArrowLeft className="size-4" />
          </Link>

          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground font-mono">
                {record.businessIdentifier}
              </h1>
              {getStatusBadge()}
              {record.isWalkIn && (
                <Badge variant="outline" className="text-[10px] font-semibold bg-muted/60">
                  Walk-In Paper Request
                </Badge>
              )}
              {record.isEmergency && (
                <Badge className="bg-red-500/10 text-red-600 border-red-500/20 text-[10px] font-bold">
                  Emergency Priority
                </Badge>
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              {record.requestingOffice} • {getCategoryLabel()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!record.isTripTicket && (record.requestStatus === "pending_dispatch" || record.requestStatus === "deficiency_flagged") && (
            <Link
              href={`/trip-tickets/dispatch/${encodeURIComponent(record.businessIdentifier)}`}
              className="inline-flex items-center justify-center h-9 px-3.5 text-xs font-bold rounded-md bg-primary hover:bg-primary/90 text-primary-foreground transition-colors shadow-2xs gap-1.5"
            >
              <span>Dispatch &amp; Number</span>
              <CaretRight className="size-4" />
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="text-xs h-9 gap-1.5 cursor-pointer shadow-2xs"
          >
            <Printer className="size-4" />
            <span>Print Official Record</span>
          </Button>
          <Link
            href="/trip-tickets"
            className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold rounded-md bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors shadow-2xs"
          >
            Back to Queues
          </Link>
        </div>
      </div>

      {/* Progressive Lifecycle Indicator (Trip Request -> Necessary Documents -> Audit/Liquidation) */}
      <TripLifecycleStepper
        currentStep={currentStep}
        activeStep={safeActiveStage}
        onStepClick={handleStageSwitch}
        isArchivedOrLiquidated={isArchivedOrLiquidated}
      />

      {/* Deficiency Alert Banner if flagged */}
      {record.requestStatus === "deficiency_flagged" && (
        <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/5 flex items-start gap-3">
          <WarningCircle className="size-5 text-destructive shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-destructive">
              Document / Signature Deficiency Flagged: {record.deficiencyReason || "Notice to Requester"}
            </p>
            <p className="text-muted-foreground mt-1">
              {record.deficiencyRemarks || "Please attach the signed Travel Order and authorized passenger manifest to proceed with dispatch."}
            </p>
          </div>
        </div>
      )}

      {/* STAGE 1: Trip Request Creation (Requester & Mission Details) */}
      {safeActiveStage === 1 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-card border border-border shadow-2xs">
            <div>
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                <span>Stage 1: Trip Request &amp; Mission Purpose</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Official travel specifications, itinerary, destination route, and authorized passenger manifest.
              </p>
            </div>
            {!isArchivedOrLiquidated && !isEditingMission && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditForm({
                    ...missionState,
                    departureDate: toInputDateValue(missionState.departureDate),
                    returnDate: toInputDateValue(missionState.returnDate),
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
              Stage 1 of 4: Requester &amp; Mission Details
            </span>
            {currentStep > 1 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => handleStageSwitch(2)}
                className="gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
              >
                <span>View Necessary Documents (Stage 2)</span>
                <CaretRight className="size-4" />
              </Button>
            ) : !record.isTripTicket ? (
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Lock className="size-3.5 text-muted-foreground/70" />
                  <span>Stage 2 locked until dispatch</span>
                </span>
                <Link
                  href={`/trip-tickets/dispatch/${encodeURIComponent(record.businessIdentifier)}`}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-semibold rounded-md bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs transition-colors"
                >
                  <span>Proceed to Dispatch &amp; Numbering</span>
                  <CaretRight className="size-3.5" />
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5 text-muted-foreground/70" />
                <span>Stage 2 locked</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAGE 2: Necessary Documents (Travel Order, RIS, & Resource Allocation) */}
      {safeActiveStage === 2 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="p-4 rounded-xl bg-card border border-border shadow-2xs">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <Files className="size-4 text-primary" />
              <span>Stage 2: Necessary Documents &amp; Resource Allocation</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Official Travel Order (TO) authorization, Requisition &amp; Issue Slip (RIS) fuel issuance, and designated pool assets.
            </p>
          </div>

          {/* Progressive Document Pipeline (Any Order) */}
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

          {/* Stage 2 Footer Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleStageSwitch(1)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-4" />
              <span>View Mission Purpose (Stage 1)</span>
            </Button>
            {currentStep >= 3 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => handleStageSwitch(3)}
                className="gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
              >
                <span>View Dispatch &amp; Itinerary (Stage 3)</span>
                <CaretRight className="size-4" />
              </Button>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5 text-muted-foreground/70" />
                <span>Stage 3 locked until dispatched</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAGE 3: Dispatch (Dedicated Itinerary Update & Passenger Manifest) */}
      {safeActiveStage === 3 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-card border border-border shadow-2xs">
            <div>
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <Car className="size-4 text-primary" />
                <span>Stage 3: Dispatch (Route Itinerary &amp; Passenger Manifest)</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Dedicated dispatch management: progressive itinerary route updates with kilometer readings and authorized passenger manifest on mission.
              </p>
            </div>
            {getStatusBadge()}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Progressive Itinerary Update */}
            <div className="lg:col-span-2 space-y-6">
              {record.id && record.isTripTicket ? (
                <ProgressiveItineraryCard
                  tripTicketId={record.id}
                  tripTicketNumber={record.tripTicketNumber || record.businessIdentifier}
                  initialStops={record.itineraryStops}
                  isEditable={record.ticketStatus !== "liquidated_closed"}
                  defaultOrigin="Provincial Capitol Motorpool"
                  defaultDestination={record.destination}
                  defaultPurpose={record.purpose}
                />
              ) : (
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border">
                    <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                      <MapPin className="size-4 text-primary" />
                      <span>Itinerary Route Staging</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Official destination planned for this trip request.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-3">
                    <div className="p-3 rounded-lg bg-muted/20 border border-border space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Origin:</span>
                        <span className="font-semibold text-foreground">Provincial Capitol Motorpool</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Destination:</span>
                        <span className="font-bold text-primary">{record.destination}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Purpose:</span>
                        <span className="text-foreground">{record.purpose}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Mission Dispatch Quick Status Banner */}
              <Card className="border-border bg-card shadow-xs">
                <CardHeader className="pb-3 border-b border-border">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Clock className="size-4 text-primary" />
                    <span>Dispatch Journey Window</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Approved mission schedule and operational timing.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-muted/20 border border-border">
                      <span className="text-muted-foreground block text-[11px]">Departure Schedule:</span>
                      <span className="font-bold text-foreground">
                        {formatDate(record.departureDate)} {record.departureTime ? `@ ${record.departureTime}` : ""}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-muted/20 border border-border">
                      <span className="text-muted-foreground block text-[11px]">Expected Return:</span>
                      <span className="font-bold text-foreground">
                        {formatDate(record.returnDate)} {record.returnTime ? `@ ${record.returnTime}` : ""}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right 1 Col: Dedicated Passengers Manifest + Vehicle & Driver overview */}
            <div className="space-y-6">
              {/* Passengers Manifest Card */}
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
                  <CardDescription className="text-xs">
                    Authorized provincial personnel and traveling passengers on board.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-3 space-y-3">
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Requester / Chief of Mission
                    </div>
                    <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/20 flex items-center gap-2.5">
                      <div className="size-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                        {record.requesterName ? record.requesterName[0].toUpperCase() : "U"}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-xs text-foreground truncate">
                          {record.requesterName}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {record.requestingOffice}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Authorized Passengers on Board
                    </div>
                    {record.passengerNames ? (
                      <div className="space-y-1.5">
                        {record.passengerNames
                          .split(",")
                          .map((p) => p.trim())
                          .filter(Boolean)
                          .map((name, i) => (
                            <div
                              key={i}
                              className="p-2 rounded-lg bg-muted/20 border border-border flex items-center gap-2 text-xs"
                            >
                              <span className="size-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-[10px] font-bold shrink-0">
                                {i + 1}
                              </span>
                              <span className="text-foreground font-medium truncate">{name}</span>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <div className="p-3 rounded-lg bg-muted/20 border border-border text-xs text-muted-foreground text-center">
                        No additional passengers listed.
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {renderVehicleCard()}
              {renderDriverCard()}
              {renderAuditControlCard()}
            </div>
          </div>

          {/* Stage 3 Footer Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleStageSwitch(2)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-4" />
              <span>Back to Necessary Documents (Stage 2)</span>
            </Button>
            {currentStep >= 4 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => handleStageSwitch(4)}
                className="gap-1.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
              >
                <span>View Audit / Liquidation (Stage 4)</span>
                <CaretRight className="size-4" />
              </Button>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5 text-muted-foreground/70" />
                <span>Stage 4 locked until vehicle return &amp; trip completion</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAGE 4: Audit / Liquidation (Post-Trip Reconciliation) */}
      {safeActiveStage === 4 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-card border border-border shadow-2xs">
            <div>
              <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                <Speedometer className="size-4 text-primary" />
                <span>Stage 3: Post-Trip Liquidation &amp; Odometer Audit</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Post-travel odometer reconciliation, actual fuel consumption ledger, excess fuel depot credits, and COA compliance.
              </p>
            </div>
            {record.liquidation ? (
              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs font-bold px-2.5 py-1">
                ✓ COA Audit Finalized
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs text-muted-foreground bg-muted/30">
                {record.ticketStatus === "completed_awaiting_liquidation"
                  ? "Vehicle Returned • Liquidation Due"
                  : "Pending Mission Return"}
              </Badge>
            )}
          </div>

          {record.liquidation ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {renderLiquidationCard()}
              </div>
              <div className="space-y-6">
                {renderVehicleCard()}
                {renderDriverCard()}
                {renderAuditControlCard()}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <Card className="border-border bg-card shadow-xs">
                  <CardHeader className="pb-3 border-b border-border">
                    <div className="flex items-center gap-2.5">
                      <Speedometer className="size-5 text-muted-foreground" />
                      <div>
                        <CardTitle className="text-base font-bold text-foreground">
                          Post-Trip Audit &amp; Liquidation Pending
                        </CardTitle>
                        <CardDescription className="text-xs mt-0.5">
                          Liquidation occurs after vehicle return when the chauffeur logs odometer and fuel return.
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="p-4 rounded-xl bg-muted/20 border border-border space-y-3">
                      <p className="text-xs text-muted-foreground">
                        {record.ticketStatus === "completed_awaiting_liquidation"
                          ? "The assigned vehicle has completed travel and returned to the PGSO pool depot. Liquidation is awaiting officer review and odometer entry."
                          : "The mission is currently pending or in-transit. Once the journey concludes, starting/ending odometer readings and fuel consumption receipts will be audited here."}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                        <div className="p-2.5 rounded-lg bg-card border border-border">
                          <span className="text-muted-foreground block text-[11px]">Vehicle Assigned:</span>
                          <span className="font-mono font-bold text-foreground">
                            {record.vehicle?.plateNo || "Pending Allocation"}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-card border border-border">
                          <span className="text-muted-foreground block text-[11px]">Allocated Fuel:</span>
                          <span className="font-mono font-bold text-primary">
                            {record.ris?.allocatedLiters ? `${record.ris.allocatedLiters} Liters` : "Not issued"}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-card border border-border">
                          <span className="text-muted-foreground block text-[11px]">Baseline Odometer:</span>
                          <span className="font-mono font-bold text-foreground">
                            {record.vehicle?.odometerKm ? `${record.vehicle.odometerKm.toLocaleString()} km` : "N/A"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {record.ticketStatus === "completed_awaiting_liquidation" && (
                      <div className="pt-2 flex items-center justify-between gap-3">
                        <p className="text-xs text-muted-foreground font-medium">
                          All post-travel reconciliation fields and COA logs are ready for audit.
                        </p>
                        <Link
                          href={`/trip-tickets/liquidate/${encodeURIComponent(record.tripTicketNumber || record.businessIdentifier)}`}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs transition-colors shrink-0"
                        >
                          <Speedometer className="size-4" />
                          <span>Perform Liquidation Audit</span>
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
              <div className="space-y-6">
                {renderVehicleCard()}
                {renderDriverCard()}
                {renderAuditControlCard()}
              </div>
            </div>
          )}

          {/* Stage 4 Footer Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleStageSwitch(3)}
              className="gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <CaretLeft className="size-4" />
              <span>Back to Dispatch &amp; Itinerary (Stage 3)</span>
            </Button>
            <span className="text-xs text-muted-foreground">
              Stage 4 of 4: Post-Trip Liquidation Audit
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
