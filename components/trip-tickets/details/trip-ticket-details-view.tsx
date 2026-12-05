"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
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
  Siren,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TripTicketDocumentPipeline } from "./trip-ticket-document-pipeline";
import { TripLifecycleStepper } from "@/components/trip-tickets/shared/trip-lifecycle-stepper";
import { ProgressiveItineraryCard } from "@/components/trip-tickets/shared/progressive-itinerary-card";
import { AssignedVehicleCard } from "./assigned-vehicle-card";
import { AssignedDriverCard } from "./assigned-driver-card";
import { RisFuelIssuanceCard } from "./ris-fuel-issuance-card";
import { AuditRecordControlCard } from "./audit-record-control-card";
import { PassengerManifestCard } from "./passenger-manifest-card";
import { DispatchJourneyBanner } from "./dispatch-journey-banner";
import { MissionPurposeCard } from "@/components/trip-tickets/shared/mission-purpose-card";
import { LiquidationAuditCard } from "@/components/trip-tickets/shared/liquidation-audit-card";
import { ProceedToLiquidationModal } from "./proceed-to-liquidation-modal";
import { updateTripRequestAction } from "@/actions/trip-ticket.actions";
import { formatDate } from "@/lib/format-date";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";
import type {
  TripTicketDetailRecord,
  AvailableVehicleOption,
  AvailableDriverOption,
} from "@/types/trip-ticket.types";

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
  vehicles?: AvailableVehicleOption[];
  drivers?: AvailableDriverOption[];
}

export function TripTicketDetailsView({
  record,
  vehicles = [],
  drivers = [],
}: TripTicketDetailsViewProps) {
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
    : 2;

  // View switching state (strictly clamped to current lifecycle step)
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(currentStep);
  const [isLiquidationModalOpen, setIsLiquidationModalOpen] = useState(false);
  const isRoHandledReturn = !isSinglePassLiquidation(record);

  const openLiquidationModalIfAllowed = () => {
    if (isRoHandledReturn) {
      toast.info("Awaiting Requesting Office", {
        description: `${record.requestingOffice} RO marks this trip returned together with the initial liquidation.`,
      });
      return;
    }
    setIsLiquidationModalOpen(true);
  };

  const totalItineraryKm = (record.itineraryStops || []).reduce(
    (sum, s) => sum + (Number(s.kmsTravelled) || 0),
    0
  );

  const handleStageSwitch = (step: 1 | 2 | 3 | 4) => {
    const isEmergencyBypass = record.isEmergency && step === 3 && !record.isTripTicket;
    if (isEmergencyBypass) {
      router.push(`/trip-tickets/dispatch/${encodeURIComponent(record.businessIdentifier)}`);
      return;
    }

    if (!isArchivedOrLiquidated && step > currentStep) {
      // If user clicks on Stage 4 while dispatched on mission, prompt confirmation modal to conclude mission!
      if (step === 4 && currentStep === 3 && record.isTripTicket) {
        openLiquidationModalIfAllowed();
        return;
      }
      toast.info("Stage Locked", {
        description:
          step === 2
            ? "Stage 2 (Necessary Documents) is locked until the trip request is processed."
            : step === 3
            ? "Stage 3 (Dispatch) is locked until vehicle and driver are dispatched."
            : "Stage 4 (Audit / Liquidation) is locked until the trip has been completed.",
      });
      return;
    }
    setActiveStage(step);
  };

  // Safe active stage fallback guaranteeing locked stages cannot render
  const safeActiveStage =
    !isArchivedOrLiquidated && activeStage > currentStep ? currentStep : activeStage;

  // In-page mission state synced with updates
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

  const getStatusBadge = () => {
    if (record.ticketStatus) {
      switch (record.ticketStatus) {
        case "in_transit":
          return (
            <Badge className="bg-primary/10 text-primary border-primary/20 text-xs px-2.5 py-0.5 font-bold">
              In Transit
            </Badge>
          );
        case "scheduled":
          return (
            <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs px-2.5 py-0.5 font-bold">
              Scheduled
            </Badge>
          );
        case "completed_awaiting_liquidation":
          return (
            <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs px-2.5 py-0.5 font-bold">
              Returned &bull; For Liquidation
            </Badge>
          );
        case "liquidated_closed":
          return (
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs px-2.5 py-0.5 font-bold">
              Liquidated
            </Badge>
          );
        case "cancelled_pre_issuance":
        case "voided_post_issuance":
          return (
            <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-xs px-2.5 py-0.5 font-bold">
              Cancelled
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
            Pending Dispatch
          </Badge>
        );
      case "deficiency_flagged":
        return (
          <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-xs px-2.5 py-0.5 font-bold">
            Returned for Revision
          </Badge>
        );
      default:
        return <Badge variant="outline">{record.requestStatus}</Badge>;
    }
  };

  const getCategoryLabel = () => {
    switch (record.requestType) {
      case "pgso_pool":
        return "PGSO Pool Vehicle";
      case "borrowed_unit":
        return "Borrowed / External Vehicle";
      case "own_vehicle":
        return "Office Vehicle";
      case "convoy":
        return "Convoy";
      case "emergency":
        return "Emergency";
      default:
        return record.requestType;
    }
  };

  const renderRequestedFleetPreference = () => (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
          <Car className="size-4 text-primary" />
          <span>Vehicle &amp; Office Details</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-3 text-xs space-y-2">
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Vehicle Source</span>
          <span className="font-semibold text-foreground">{getCategoryLabel()}</span>
        </div>
        <div className="flex justify-between py-1 border-b border-border">
          <span className="text-muted-foreground">Priority</span>
          <span className="font-semibold text-foreground">
            {record.isEmergency ? "Emergency Trip" : "Regular Trip"}
          </span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-muted-foreground">Requesting Office</span>
          <span className="font-medium text-foreground">{record.requestingOffice}</span>
        </div>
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

        <div className="flex items-center gap-2 flex-wrap">
          {!record.isTripTicket && (record.requestStatus === "pending_dispatch" || record.requestStatus === "deficiency_flagged") && (
            <Link
              href={`/trip-tickets/dispatch/${encodeURIComponent(record.businessIdentifier)}`}
              className="inline-flex items-center justify-center h-9 px-3.5 text-xs font-bold rounded-md bg-primary hover:bg-primary/90 text-primary-foreground transition-colors shadow-2xs gap-1.5"
            >
              <span>Assign &amp; Issue RIS</span>
              <CaretRight className="size-4" />
            </Link>
          )}
          <Link
            href={`/trip-tickets/print/${encodeURIComponent(record.tripTicketNumber || record.businessIdentifier)}`}
            className="inline-flex items-center justify-center h-9 px-3.5 text-xs font-semibold rounded-md border border-input bg-background hover:bg-muted text-foreground transition-colors shadow-2xs gap-1.5"
          >
            <Printer className="size-4" />
            <span>
              {record.convoyUnits && record.convoyUnits.length > 1
                ? `Preview & Print Convoy (${record.convoyUnits.length})`
                : "Preview & Print"}
            </span>
          </Link>
          <Link
            href="/trip-tickets"
            className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold rounded-md bg-secondary hover:bg-secondary/80 text-secondary-foreground transition-colors shadow-2xs"
          >
            Back to Trips
          </Link>
        </div>
      </div>

      {/* Convoy Sibling Strip when multiple vehicles share the same Travel Order */}
      {record.convoyUnits && record.convoyUnits.length > 1 && (
        <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-foreground">
              Convoy Trip ({record.convoyUnits.length} Vehicles Under One Travel Order)
            </p>
            <p className="text-[11px] text-muted-foreground">
              Click any vehicle below to view its details, or click Preview &amp; Print Convoy to batch-print all Trip Tickets and RIS slips together.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {record.convoyUnits.map((unit, idx) => (
              <Link
                key={unit.id}
                href={unit.href}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  unit.isCurrent
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-foreground border-border hover:bg-muted"
                }`}
              >
                {idx + 1}/{record.convoyUnits!.length} &bull; {unit.vehicleLabel.split("—")[0].trim()}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Progressive Lifecycle Indicator (Trip Request -> Necessary Documents -> Audit/Liquidation) */}
      <TripLifecycleStepper
        currentStep={currentStep}
        activeStep={safeActiveStage}
        onStepClick={handleStageSwitch}
        isArchivedOrLiquidated={isArchivedOrLiquidated}
        isEmergency={record.isEmergency}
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <MissionPurposeCard
                requestId={record.tripRequestId || (record.isTripTicket ? undefined : record.id)}
                requesterName={missionState.requesterName}
                requestingOffice={record.requestingOffice}
                destination={missionState.destination}
                purpose={missionState.purpose}
                departureDate={missionState.departureDate}
                departureTime={missionState.departureTime}
                returnDate={missionState.returnDate}
                returnTime={missionState.returnTime}
                passengerCount={missionState.passengerCount}
                passengerNames={missionState.passengerNames}
                isEditable={!isArchivedOrLiquidated}
                onMissionUpdated={(updated) => {
                  setMissionState(updated);
                  router.refresh();
                }}
              />
              {renderRequestedFleetPreference()}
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

          {/* Stage 1 Footer Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-border">
            <span className="text-xs text-muted-foreground">
              Stage 1 of 4: Requester &amp; Mission Details
            </span>
            <div className="flex items-center gap-2">
              {record.isEmergency && !record.isTripTicket && (
                <Link
                  href={`/trip-tickets/dispatch/${encodeURIComponent(record.businessIdentifier)}`}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold rounded-md bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-xs transition-colors"
                >
                  <Siren className="size-3.5" />
                  <span>Skip to Dispatch →</span>
                </Link>
              )}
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
        </div>
      )}

      {/* STAGE 2: Necessary Documents (Travel Order, RIS, & Resource Allocation) */}
      {safeActiveStage === 2 && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {record.isEmergency && (
            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-lg bg-amber-500/20 text-amber-600 shrink-0">
                  <Siren className="size-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground">
                      Emergency Mission Priority
                    </span>
                    <Badge variant="outline" className="text-[10px] font-bold bg-amber-500/20 text-amber-700 border-amber-500/40">
                      Stage 2 Skipable
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    This mission is marked for emergency dispatch. You can skip attaching Travel Order and RIS now and proceed directly to vehicle dispatch and numbering.
                  </p>
                </div>
              </div>
              {!record.isTripTicket && (
                <Link
                  href={`/trip-tickets/dispatch/${encodeURIComponent(record.businessIdentifier)}`}
                  className="inline-flex items-center justify-center gap-1.5 h-8 px-4 text-xs font-bold rounded-md bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-xs shrink-0 transition-colors"
                >
                  <Siren className="size-3.5" />
                  <span>Proceed to Dispatch →</span>
                </Link>
              )}
            </div>
          )}

          <div className="p-4 rounded-xl bg-card border border-border shadow-2xs">
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <Files className="size-4 text-primary" />
              <span>Documents &amp; Vehicle Assignment</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Supporting Travel Order, Driver&apos;s Trip Ticket, and Fuel Voucher (RIS) for this trip.
            </p>
          </div>

          {/* Progressive Document Pipeline (Any Order: 1. TO, 2. Trip Ticket with Itinerary, 3. RIS) */}
          <TripTicketDocumentPipeline
            identifier={record.businessIdentifier}
            documents={record.documents}
            requestType={record.requestType}
            ticketStatus={record.ticketStatus}
            requestStatus={record.requestStatus}
            record={record}
            vehicles={vehicles}
            drivers={drivers}
          />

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
            ) : record.isEmergency && !record.isTripTicket ? (
              <Link
                href={`/trip-tickets/dispatch/${encodeURIComponent(record.businessIdentifier)}`}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-bold rounded-md bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-xs transition-colors"
              >
                <span>Skip to Dispatch &amp; Numbering (Stage 3)</span>
                <CaretRight className="size-3.5" />
              </Link>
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
                <span>Trip Itinerary &amp; Passengers</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Travel route stops, distance readings, and authorized passengers for this trip.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {getStatusBadge()}
              {record.isTripTicket && currentStep === 3 && (
                isRoHandledReturn ? (
                  <Badge variant="outline" className="text-[11px] font-semibold bg-muted/40 text-muted-foreground">
                    Awaiting {record.requestingOffice} RO return
                  </Badge>
                ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={openLiquidationModalIfAllowed}
                  className="gap-1.5 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer shrink-0"
                >
                  <Speedometer className="size-3.5" />
                  <span>Proceed to Liquidation</span>
                </Button>
                )
              )}
            </div>
          </div>

          {/* Top Operational Dispatch Journey Snapshot */}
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
            {/* Left 2 Cols: Progressive Itinerary Update + Passenger Manifest */}
            <div className="lg:col-span-2 space-y-6">
              <ProgressiveItineraryCard
                tripTicketId={record.isTripTicket ? record.id : undefined}
                tripRequestId={!record.isTripTicket ? record.id : undefined}
                identifier={record.businessIdentifier}
                tripTicketNumber={record.tripTicketNumber || record.businessIdentifier}
                initialStops={record.itineraryStops}
                isEditable={record.ticketStatus !== "liquidated_closed"}
                defaultOrigin="Provincial Capitol Motorpool, Daet"
                defaultDestination={record.destination}
                defaultPurpose={record.purpose}
              />

              {/* Dedicated Passenger Manifest (wide 2-col display) */}
              <PassengerManifestCard
                requesterName={record.requesterName}
                requestingOffice={record.requestingOffice}
                passengerNames={record.passengerNames}
                passengerCount={record.passengerCount}
                driverFieldLog={record.driverFieldLog}
              />
            </div>

            {/* Right 1 Col: Vehicle, Driver, and Audit Reference */}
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
            ) : record.isTripTicket ? (
              isRoHandledReturn ? (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Lock className="size-3.5 text-muted-foreground/70" />
                  <span>Awaiting {record.requestingOffice} RO to mark return &amp; submit liquidation</span>
                </div>
              ) : (
              <Button
                type="button"
                size="sm"
                onClick={openLiquidationModalIfAllowed}
                className="gap-1.5 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
              >
                <Speedometer className="size-3.5" />
                <span>Proceed to Liquidation</span>
                <CaretRight className="size-4" />
              </Button>
              )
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
                <span>Trip Return &amp; Liquidation</span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Odometer readings, actual fuel used, and final liquidation summary.
              </p>
            </div>
            {record.liquidation ? (
              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs font-bold px-2.5 py-1">
                ✓ Liquidated
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs text-muted-foreground bg-muted/30">
                {record.ticketStatus === "completed_awaiting_liquidation"
                  ? "Returned • Ready to Liquidate"
                  : "Waiting for Return"}
              </Badge>
            )}
          </div>

          {record.liquidation ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <LiquidationAuditCard
                  liquidation={record.liquidation}
                  itineraryStops={record.itineraryStops}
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
                      isRoHandledReturn ? (
                        <p className="pt-2 text-xs text-muted-foreground font-medium">
                          Waiting for the {record.requestingOffice} RO to submit the initial liquidation. PGSO final audit opens right after.
                        </p>
                      ) : (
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
                      )
                    )}
                  </CardContent>
                </Card>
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
                />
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

      {/* Proceed to Liquidation Confirmation Modal */}
      {record.id && (
        <ProceedToLiquidationModal
          open={isLiquidationModalOpen}
          onOpenChange={setIsLiquidationModalOpen}
          tripTicketId={record.id}
          tripTicketNumber={record.tripTicketNumber || record.businessIdentifier}
          businessIdentifier={record.businessIdentifier}
          vehiclePlateNo={record.vehicle?.plateNo || record.borrowedDetails?.plateNo}
          vehicleModel={
            record.vehicle
              ? `${record.vehicle.brand} ${record.vehicle.model}`
              : record.borrowedDetails?.model
          }
          driverName={record.driver?.fullName || record.borrowedDetails?.driverName}
          allocatedFuelLiters={record.ris?.allocatedLiters}
          itineraryDistanceKm={totalItineraryKm}
          onSuccess={() => {
            // Re-render will update view, or user is guided to liquidation route
          }}
        />
      )}
    </div>
  );
}
