"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  GasPump,
  CheckCircle,
  Clock,
  ArrowSquareOut,
  CircleNotch,
  CaretLeft,
  CaretRight,
  FloppyDisk,
  Speedometer,
  Car,
  User,
  Check,
  Calendar,
  MapPin,
  Ticket,
  ShieldCheck,
  Sparkle,
} from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { FileUpload } from "@/components/shared/file-upload";
import { VehicleComboboxField } from "../new/vehicle-combobox-field";
import { DriverComboboxField } from "../new/driver-combobox-field";
import { ProgressiveItineraryCard } from "@/components/trip-tickets/shared/progressive-itinerary-card";
import { saveTripTicketDocumentAction } from "@/actions/trip-ticket.actions";
import type {
  TripTicketDocuments,
  TripRequestType,
  TripTicketDetailRecord,
  AvailableVehicleOption,
  AvailableDriverOption,
} from "@/types/trip-ticket.types";

interface TripTicketDocumentPipelineProps {
  identifier: string;
  documents: TripTicketDocuments;
  requestType?: TripRequestType;
  ticketStatus?: string | null;
  requestStatus?: string | null;
  record?: TripTicketDetailRecord;
  vehicles?: AvailableVehicleOption[];
  drivers?: AvailableDriverOption[];
}

type DocumentStageKey = "travel_order" | "ris" | "trip_ticket";

interface StageConfig {
  key: DocumentStageKey;
  label: string;
  shortLabel: string;
  tag: string;
  icon: typeof FileText;
  description: string;
  numberLabel: string;
  numberPlaceholder: string;
  currentNumber: string;
  fileId: number | null | undefined;
  fileName: string | null | undefined;
  fileUrl: string | null | undefined;
}

export function TripTicketDocumentPipeline({
  identifier,
  documents,
  record,
  vehicles = [],
  drivers = [],
}: TripTicketDocumentPipelineProps) {
  const router = useRouter();

  // Active document tab
  const [activeStageKey, setActiveStageKey] = useState<DocumentStageKey>("travel_order");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Travel Order State
  const [travelOrderNo, setTravelOrderNo] = useState(
    documents.travelOrderNo || record?.travelOrderNo || ""
  );
  const [travelOrderPurpose, setTravelOrderPurpose] = useState(
    record?.purpose || ""
  );
  const [allowanceOption, setAllowanceOption] = useState<"per_diem" | "official_time">(
    "per_diem"
  );
  const [travelOrderFile, setTravelOrderFile] = useState<File | null>(null);

  // RIS State
  const [risNumber, setRisNumber] = useState(
    documents.risNumber || record?.ris?.risNumber || ""
  );
  const [selectedVehicleId, setSelectedVehicleId] = useState<number>(
    record?.vehicle?.id || 0
  );
  const [selectedDriverId, setSelectedDriverId] = useState<number>(
    record?.driver?.id || 0
  );
  const [allocatedFuelLiters, setAllocatedFuelLiters] = useState<string>(
    record?.ris?.allocatedLiters || ""
  );
  const [fuelType, setFuelType] = useState<string>(
    record?.ris?.fuelType || record?.vehicle?.fuelType || "Diesel"
  );
  const [tankDeductionLiters, setTankDeductionLiters] = useState<string>(
    record?.ris?.tankDeductionLiters || "0.0"
  );
  const [risFile, setRisFile] = useState<File | null>(null);
  const [isDriverScheduleOpen, setIsDriverScheduleOpen] = useState(false);

  // Trip Ticket State
  const [tripTicketNo, setTripTicketNo] = useState(
    documents.tripTicketNumber || record?.tripTicketNumber || (record?.isTripTicket ? identifier : "")
  );
  const [issuanceDate, setIssuanceDate] = useState(
    record?.departureDate || new Date().toISOString().split("T")[0]
  );
  const [isVehicleConditionCertified, setIsVehicleConditionCertified] = useState(true);
  const [preTripInspectionNotes, setPreTripInspectionNotes] = useState(
    "Good running condition; baseline odometer functional; tires and fluids verified."
  );
  const [tripTicketFile, setTripTicketFile] = useState<File | null>(null);

  // Find currently selected vehicle to display current odometer reading
  const selectedVehicle = useMemo(() => {
    return vehicles.find((v) => v.id === selectedVehicleId) || null;
  }, [vehicles, selectedVehicleId]);

  // Find currently selected driver
  const selectedDriver = useMemo(() => {
    return drivers.find((d) => d.id === selectedDriverId) || null;
  }, [drivers, selectedDriverId]);

  // Calculated net fuel
  const netFuelLiters = useMemo(() => {
    const alloc = parseFloat(allocatedFuelLiters) || 0;
    const ded = parseFloat(tankDeductionLiters) || 0;
    return Math.max(0, alloc - ded).toFixed(1);
  }, [allocatedFuelLiters, tankDeductionLiters]);

  // Initial itinerary planned total distance
  const initialTotalKm = useMemo(() => {
    return (
      record?.itineraryStops?.reduce(
        (sum, s) => sum + (Number(s.kmsTravelled) || 0),
        0
      ) || 0
    );
  }, [record?.itineraryStops]);

  // Stages configuration: 1. Travel Order, 2. Trip Ticket, 3. RIS (compliable in any order)
  const stages: StageConfig[] = [
    {
      key: "travel_order",
      label: "1. Travel Order (TO)",
      shortLabel: "Travel Order",
      tag: "Pre-Dispatch Authorization",
      icon: FileText,
      description:
        "Official Travel Order authorized and signed by the requesting office head or Governor/Provincial Administrator approving the official travel.",
      numberLabel: "Travel Order / Memo Number",
      numberPlaceholder: "e.g. TO-2026-0412",
      currentNumber: travelOrderNo,
      fileId: documents.travelOrderFileId,
      fileName: documents.travelOrderFileName,
      fileUrl: documents.travelOrderFileUrl,
    },
    {
      key: "trip_ticket",
      label: "2. Driver's Trip Ticket (DTT)",
      shortLabel: "Trip Ticket",
      tag: "Official Dispatch & Itinerary Authority",
      icon: Ticket,
      description:
        "Official Driver's Trip Ticket issued per Provincial General Services Office guidelines, containing verified dispatch authorization, vehicle condition certification, and official travel itinerary waypoint legs.",
      numberLabel: "Official Trip Ticket Number / Series",
      numberPlaceholder: "e.g. TT-2026-10-0101",
      currentNumber: tripTicketNo,
      fileId: documents.tripTicketFileId,
      fileName: documents.tripTicketFileName,
      fileUrl: documents.tripTicketFileUrl,
    },
    {
      key: "ris",
      label: "3. Requisition & Issue Slip (RIS)",
      shortLabel: "RIS Issuance Slip",
      tag: "Fuel Depot Warehouse Authorization & Asset Assignment",
      icon: GasPump,
      description:
        "Warehouse fuel withdrawal slip (RIS) authorizing fuel depot release. Assign the designated pool vehicle, authorized driver, and allocated liters of fuel.",
      numberLabel: "Provincial RIS Control Number",
      numberPlaceholder: "e.g. RIS-2026-10-0101",
      currentNumber: risNumber,
      fileId: documents.risFileId,
      fileName: documents.risFileName,
      fileUrl: documents.risFileUrl,
    },
  ];

  // Calculate live completion metrics
  const getStageStatus = (stage: StageConfig) => {
    let hasNo = false;
    let hasFl = false;

    if (stage.key === "travel_order") {
      hasNo = Boolean(travelOrderNo.trim());
      hasFl = Boolean(travelOrderFile || documents.travelOrderFileId);
    } else if (stage.key === "ris") {
      hasNo = Boolean(risNumber.trim() && selectedVehicleId > 0 && selectedDriverId > 0);
      hasFl = Boolean(risFile || documents.risFileId);
    } else if (stage.key === "trip_ticket") {
      hasNo = Boolean(tripTicketNo.trim());
      hasFl = Boolean(tripTicketFile || documents.tripTicketFileId || (record?.itineraryStops && record.itineraryStops.length > 0));
    }

    if (hasNo && hasFl) return "complete";
    if (hasNo || hasFl) return "partial";
    return "pending";
  };

  const completedCount = stages.filter((s) => getStageStatus(s) === "complete").length;
  const partialCount = stages.filter((s) => getStageStatus(s) === "partial").length;
  const isAllComplete = completedCount === stages.length;

  const currentStageIndex = stages.findIndex((s) => s.key === activeStageKey);
  const activeStage = stages[currentStageIndex] || stages[0];

  // Save active stage handler
  async function handleSaveCurrentStage() {
    setIsSubmitting(true);
    const toastId = toast.loading(`Saving ${activeStage.shortLabel}...`, {
      description: `Updating document and asset records for ${identifier}...`,
    });

    try {
      const formData = new FormData();
      formData.set("identifier", identifier);
      formData.set("stage", activeStage.key);

      if (activeStage.key === "travel_order") {
        formData.set("documentNo", travelOrderNo.trim());
        formData.set("purpose", travelOrderPurpose.trim());
        formData.set("allowanceOption", allowanceOption);
        if (travelOrderFile) formData.set("documentFile", travelOrderFile);
      } else if (activeStage.key === "ris") {
        formData.set("documentNo", risNumber.trim());
        if (selectedVehicleId) formData.set("vehicleId", String(selectedVehicleId));
        if (selectedDriverId) formData.set("driverId", String(selectedDriverId));
        formData.set("allocatedLiters", allocatedFuelLiters.trim());
        formData.set("fuelType", fuelType);
        formData.set("tankDeductionLiters", tankDeductionLiters.trim());
        if (risFile) formData.set("documentFile", risFile);
      } else if (activeStage.key === "trip_ticket") {
        formData.set("documentNo", tripTicketNo.trim());
        formData.set("issuanceDate", issuanceDate);
        formData.set("vehicleConditionCertified", String(isVehicleConditionCertified));
        formData.set("preTripInspectionNotes", preTripInspectionNotes.trim());
        if (selectedVehicleId) formData.set("vehicleId", String(selectedVehicleId));
        if (selectedDriverId) formData.set("driverId", String(selectedDriverId));
        if (tripTicketFile) formData.set("documentFile", tripTicketFile);
      }

      const result = await saveTripTicketDocumentAction(formData);

      toast.dismiss(toastId);
      if (!result.success) {
        toast.error("Failed to update document", {
          description: result.error || "Please verify the information provided.",
        });
        return;
      }

      toast.success(`${activeStage.shortLabel} Saved!`, {
        description:
          activeStage.key === "ris"
            ? "Assigned vehicle, driver, and fuel issuance recorded to provincial system."
            : activeStage.key === "trip_ticket"
            ? "Official Driver's Trip Ticket authorization and itinerary recorded to provincial audit system."
            : "Travel Order reference and purpose recorded to provincial audit system.",
      });

      router.refresh();
    } catch (err: unknown) {
      console.error("Document update error:", err);
      toast.dismiss(toastId);
      toast.error("System Error", {
        description:
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while saving the document.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-6 shadow-xs">
      {/* Pipeline Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <FileText className="size-4" />
            </span>
            <h3 className="font-bold text-sm sm:text-base text-foreground tracking-tight">
              Mission Document Pipeline &amp; Resource Allocation
            </h3>
          </div>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Attach the Travel Order (TO), record the official Driver&apos;s Trip Ticket (DTT) with planned itinerary, and complete the Requisition &amp; Issue Slip (RIS) for fuel depot release. These documents can be complied with in any order.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge
            variant="outline"
            className={cn(
              "text-xs font-bold px-3 py-1 gap-1.5",
              isAllComplete
                ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
                : partialCount > 0
                ? "border-amber-500/30 text-amber-600 bg-amber-500/10"
                : "border-border text-muted-foreground bg-muted/20"
            )}
          >
            {isAllComplete ? (
              <>
                <CheckCircle className="size-3.5" />
                All Documents &amp; Resources Ready
              </>
            ) : (
              <>
                <Clock className="size-3.5" />
                {completedCount} of {stages.length} Documents Ready
              </>
            )}
          </Badge>
        </div>
      </div>

      {/* Stage Selector Grid Tabs - 3 stages */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-muted-foreground block">
          Select Document Stage to View / Update (Click Any in Any Order):
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {stages.map((stage) => {
            const Icon = stage.icon;
            const status = getStageStatus(stage);
            const isActive = stage.key === activeStageKey;

            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => setActiveStageKey(stage.key)}
                className={cn(
                  "p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-all cursor-pointer select-none",
                  isActive
                    ? "border-primary bg-primary/10 text-primary font-bold shadow-xs ring-1 ring-primary/30"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                )}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="p-1.5 rounded-lg bg-background/80 shrink-0">
                    <Icon className="size-4 text-primary" />
                  </span>
                  {status === "complete" ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5"
                    >
                      ✓ Ready
                    </Badge>
                  ) : status === "partial" ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold border-amber-500/30 text-amber-600 bg-amber-500/10 px-1.5 py-0.5"
                    >
                      Incomplete
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-medium border-border text-muted-foreground bg-muted/20 px-1.5 py-0.5"
                    >
                      Pending
                    </Badge>
                  )}
                </div>

                <div>
                  <span className="text-xs font-semibold block text-foreground truncate">
                    {stage.shortLabel}
                  </span>
                  <span className="text-[11px] text-muted-foreground truncate block font-mono">
                    {stage.currentNumber ? stage.currentNumber : "No record"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Stage Detail & Upload Card */}
      <div className="p-4 sm:p-5 rounded-xl border border-border bg-muted/20 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-card border border-border text-primary shadow-2xs">
              <activeStage.icon className="size-4" />
            </span>
            <div>
              <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                {activeStage.label}
                <Badge variant="outline" className="text-[10px] font-normal border-border">
                  {activeStage.tag}
                </Badge>
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl leading-relaxed">
                {activeStage.description}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {getStageStatus(activeStage) === "complete" ? (
              <Badge
                variant="outline"
                className="text-xs font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10 gap-1 px-2.5 py-1"
              >
                <CheckCircle className="size-3.5" />
                Verified &amp; Attached
              </Badge>
            ) : getStageStatus(activeStage) === "partial" ? (
              <Badge
                variant="outline"
                className="text-xs font-bold border-amber-500/30 text-amber-600 bg-amber-500/10 gap-1 px-2.5 py-1"
              >
                <Clock className="size-3.5" />
                Requires Details or File
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-xs font-medium border-border text-muted-foreground bg-muted/30 px-2.5 py-1"
              >
                Not Yet Configured
              </Badge>
            )}
          </div>
        </div>

        {/* STAGE 1: TRAVEL ORDER TAB */}
        {activeStage.key === "travel_order" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {/* Left Column: Number, Purpose, Allowance Options */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                    Travel Order / Memo Number <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={travelOrderNo}
                    onChange={(e) => setTravelOrderNo(e.target.value)}
                    placeholder="e.g. TO-2026-0412"
                    className="font-mono text-sm bg-background"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Official authorization number approved by Governor or Office Head.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                    Specific Purpose of Travel (per Travel Order) <span className="text-destructive">*</span>
                  </label>
                  <Textarea
                    value={travelOrderPurpose}
                    onChange={(e) => setTravelOrderPurpose(e.target.value)}
                    placeholder="State exact official government mission purpose per Travel Order..."
                    rows={3}
                    className="text-xs bg-background resize-none leading-relaxed"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Matches the &quot;PURPOSE:&quot; field on the official provincial Travel Order form.
                  </p>
                </div>

                {/* Directive Itinerary Callout (per travel order.jpg) */}
                <div className="p-3 rounded-xl bg-card border border-border text-xs space-y-1.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-primary" />
                      <span>Directive Itinerary of Travel:</span>
                    </span>
                    {initialTotalKm > 0 && (
                      <Badge variant="outline" className="text-[10px] font-mono font-bold bg-primary/10 text-primary border-primary/20">
                        {initialTotalKm} km Planned
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Destination: <strong className="text-foreground">{record?.destination || "Designated official provincial route"}</strong>
                  </p>
                </div>

                {/* Directive & Allowance Entitlement (from travel order.jpg) */}
                <div className="space-y-2 p-3 rounded-xl bg-card border border-border text-xs">
                  <span className="font-semibold text-foreground block">
                    Travel Directive Entitlement:
                  </span>
                  <div className="space-y-2">
                    <label
                      onClick={() => setAllowanceOption("per_diem")}
                      className="flex items-start gap-2.5 cursor-pointer"
                    >
                      <input
                        type="radio"
                        name="allowanceOption"
                        checked={allowanceOption === "per_diem"}
                        onChange={() => setAllowanceOption("per_diem")}
                        className="mt-0.5 size-3.5 text-primary accent-primary"
                      />
                      <span className="text-[11px] text-muted-foreground leading-normal">
                        Entitled to collect per diems / allowances subject to usual accounting and auditing rules and regulations and limitations of Memo #021220-02.
                      </span>
                    </label>

                    <label
                      onClick={() => setAllowanceOption("official_time")}
                      className="flex items-start gap-2.5 cursor-pointer"
                    >
                      <input
                        type="radio"
                        name="allowanceOption"
                        checked={allowanceOption === "official_time"}
                        onChange={() => setAllowanceOption("official_time")}
                        className="mt-0.5 size-3.5 text-primary accent-primary"
                      />
                      <span className="text-[11px] text-muted-foreground leading-normal">
                        Official time only (no per diem claim).
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right Column: Scanned File Attachment */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-foreground block">
                  Scanned Travel Order Document (PDF / JPG / PNG)
                </label>

                {activeStage.fileUrl && (
                  <div className="p-3 rounded-xl border border-border bg-card flex items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                        <FileText className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-foreground truncate block">
                          {activeStage.fileName || "Travel Order Attached"}
                        </span>
                        <span className="text-[11px] text-muted-foreground block">
                          Verified attachment on server
                        </span>
                      </div>
                    </div>

                    <a
                      href={activeStage.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-semibold text-primary transition-colors shrink-0"
                    >
                      <span>View</span>
                      <ArrowSquareOut className="size-3.5" />
                    </a>
                  </div>
                )}

                <FileUpload
                  onChange={(file) => setTravelOrderFile(file)}
                  value={travelOrderFile}
                  fileType="document"
                  accept=".pdf,.jpg,.jpeg,.png"
                  label={activeStage.fileId ? "Replace Attached Travel Order" : "Choose File to Upload"}
                  helperText="Upload signed Travel Order document. Max 25MB."
                />
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: DRIVER'S TRIP TICKET TAB */}
        {activeStage.key === "trip_ticket" && (
          <div className="space-y-6">
            {/* Non-Repetitive System References Banner */}
            <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-primary/10 pb-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-primary shrink-0" />
                  <span className="text-xs font-bold text-foreground">
                    Verified Provincial System Records (No Re-entry Required)
                  </span>
                </div>
                <Badge variant="outline" className="text-[10px] font-medium border-primary/30 text-primary bg-primary/10">
                  Linked Across Documents
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {/* Plate & Vehicle Model */}
                <div className="p-2.5 rounded-lg bg-card/80 border border-border space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Assigned Unit / Plate No.
                  </span>
                  <div className="flex items-center gap-1.5 font-mono font-bold text-foreground">
                    <Car className="size-3.5 text-primary shrink-0" />
                    <span>
                      {selectedVehicle?.plateNo || record?.vehicle?.plateNo || record?.borrowedDetails?.plateNo || (
                        <button
                          type="button"
                          onClick={() => setActiveStageKey("ris")}
                          className="text-[11px] font-normal text-primary hover:underline cursor-pointer"
                        >
                          Pending Allocation (Assign in RIS) →
                        </button>
                      )}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground block truncate">
                    {selectedVehicle
                      ? `${selectedVehicle.brand} ${selectedVehicle.model}`
                      : record?.vehicle
                      ? `${record.vehicle.brand} ${record.vehicle.model}`
                      : record?.borrowedDetails?.model || "Asset pool allocation in RIS"}
                  </span>
                </div>

                {/* Charge To (Office) */}
                <div className="p-2.5 rounded-lg bg-card/80 border border-border space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Charge To (Requesting Office)
                  </span>
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <span className="truncate">{record?.requestingOffice || "Provincial Government Agency"}</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground block truncate font-mono">
                    Ref: {record?.requestNumber || identifier}
                  </span>
                </div>

                {/* Assigned Driver */}
                <div className="p-2.5 rounded-lg bg-card/80 border border-border space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Designated Driver
                  </span>
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <User className="size-3.5 text-primary shrink-0" />
                    <span className="truncate">
                      {selectedDriver?.fullName || record?.driver?.fullName || record?.borrowedDetails?.driverName || (
                        <button
                          type="button"
                          onClick={() => setActiveStageKey("ris")}
                          className="text-[11px] font-normal text-primary hover:underline cursor-pointer"
                        >
                          Pending Assignment (Designate in RIS) →
                        </button>
                      )}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground block truncate">
                    {selectedDriver?.licenseNo
                      ? `License: ${selectedDriver.licenseNo}`
                      : "Official Provincial Chauffeur"}
                  </span>
                </div>

                {/* RIS Fuel Issuance */}
                <div className="p-2.5 rounded-lg bg-card/80 border border-border space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Fuel Release per RIS
                  </span>
                  <div className="flex items-center gap-1.5 font-mono font-bold text-foreground">
                    <GasPump className="size-3.5 text-primary shrink-0" />
                    <span>
                      {risNumber
                        ? `${allocatedFuelLiters || record?.ris?.allocatedLiters || "0"} L ${fuelType}`
                        : (
                          <button
                            type="button"
                            onClick={() => setActiveStageKey("ris")}
                            className="text-[11px] font-normal text-primary hover:underline cursor-pointer"
                          >
                            Pending Release (Record in RIS) →
                          </button>
                        )}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground block truncate font-mono">
                    {risNumber ? `Slip #${risNumber}` : "Warehouse fuel slip in RIS"}
                  </span>
                </div>

                {/* Destination Route */}
                <div className="p-2.5 rounded-lg bg-card/80 border border-border space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Mission Destination
                  </span>
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    <MapPin className="size-3.5 text-primary shrink-0" />
                    <span className="truncate">{record?.destination || "Official provincial route"}</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground block truncate">
                    {initialTotalKm > 0 ? `${initialTotalKm} km planned distance` : "Route logged below"}
                  </span>
                </div>

                {/* Authorized Passengers */}
                <div className="p-2.5 rounded-lg bg-card/80 border border-border space-y-0.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Authorized Passengers
                  </span>
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    <span>{record?.passengerCount || 1} Passenger(s) Authorized</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground block truncate">
                    {record?.passengerNames || record?.requesterName || "Official personnel on mission"}
                  </span>
                </div>
              </div>
            </div>

            {/* Trip Ticket Document Inputs & File Upload */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {/* Left Column: Number, Date of Issuance, Vehicle Condition Certification */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                    Official Trip Ticket Number / Series <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={tripTicketNo}
                    onChange={(e) => setTripTicketNo(e.target.value)}
                    placeholder="e.g. TT-2026-10-0101"
                    className="font-mono text-sm bg-background font-bold text-primary"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Official series number printed on the provincial Driver&apos;s Trip Ticket booklet.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                    Date of Issuance <span className="text-destructive">*</span>
                  </label>
                  <DatePicker
                    value={issuanceDate}
                    onChange={setIssuanceDate}
                    placeholder="Select issuance date"
                    className="bg-background text-xs h-9"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Official date when the physical trip ticket and vehicle keys were issued to the driver.
                  </p>
                </div>

                {/* Pre-Trip Vehicle Running Condition Certification per Official Doc */}
                <div className="p-3.5 rounded-xl border border-border bg-card space-y-2.5 shadow-2xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-foreground block">
                        Pre-Trip Vehicle Running Condition Certification
                      </span>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        &quot;This is to certify that the above stated vehicle/equipment is in good running condition and the record of travel/schedule pertaining thereto is correct.&quot;
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      id="pre-trip-cert-checkbox"
                      checked={isVehicleConditionCertified}
                      onChange={(e) => setIsVehicleConditionCertified(e.target.checked)}
                      className="size-4 accent-primary rounded cursor-pointer mt-0.5 shrink-0"
                    />
                  </div>

                  <div className="space-y-1 pt-1 border-t border-border/50">
                    <label className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                      <span>Inspection Notes / Odometer Condition</span>
                    </label>
                    <Input
                      value={preTripInspectionNotes}
                      onChange={(e) => setPreTripInspectionNotes(e.target.value)}
                      placeholder="e.g. Good running condition; baseline odometer functional"
                      className="text-xs bg-background h-8"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Document any pre-existing odometer state (e.g. damaged/normal) or mechanical inspection notes.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: Physical Scanned Trip Ticket Document Upload */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground">
                    Scanned Driver&apos;s Trip Ticket (PDF / JPG / PNG)
                  </label>
                  {activeStage.fileId && (
                    <Badge variant="outline" className="text-[10px] font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10">
                      ✓ Attached
                    </Badge>
                  )}
                </div>

                {activeStage.fileId && activeStage.fileUrl && (
                  <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="size-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-foreground truncate block">
                          {activeStage.fileName || "Signed_Trip_Ticket.pdf"}
                        </span>
                        <span className="text-[11px] text-muted-foreground block">
                          Official provincial document attached
                        </span>
                      </div>
                    </div>

                    <a
                      href={activeStage.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-semibold text-primary transition-colors shrink-0"
                    >
                      <span>View</span>
                      <ArrowSquareOut className="size-3.5" />
                    </a>
                  </div>
                )}

                <FileUpload
                  onChange={(file) => setTripTicketFile(file)}
                  value={tripTicketFile}
                  fileType="document"
                  accept=".pdf,.jpg,.jpeg,.png"
                  label={activeStage.fileId ? "Replace Attached Trip Ticket Scan" : "Upload Physical Trip Ticket Scan"}
                  helperText="Upload signed Driver's Trip Ticket. Max 25MB."
                />
              </div>
            </div>

            {/* Embedded Initial Itinerary of Travel (Moved here per user request) */}
            <div className="pt-2">
              <ProgressiveItineraryCard
                tripTicketId={record?.isTripTicket ? record.id : undefined}
                tripRequestId={!record?.isTripTicket ? record?.id : undefined}
                identifier={identifier}
                tripTicketNumber={tripTicketNo || record?.tripTicketNumber || identifier}
                initialStops={record?.itineraryStops}
                title="Itinerary of Travel (Official Waypoint Schedule)"
                description="Itemize planned waypoint legs from origin to destination, scheduled departure/arrival times, and distance justifying the Travel Order directive and RIS fuel allocation."
                stageTag="Official Itinerary Legs"
                showFuelReference={true}
                isEditable={record?.ticketStatus !== "liquidated_closed"}
                defaultOrigin="Provincial Capitol Motorpool, Daet"
                defaultDestination={record?.destination}
                defaultPurpose={record?.purpose}
              />
            </div>
          </div>
        )}

        {/* STAGE 3: RIS TAB (REQUISITION & ISSUE SLIP - VEHICLE, DRIVER & FUEL) */}
        {activeStage.key === "ris" && (
          <div className="space-y-5">
            {/* Top row: RIS Control Number & Fuel Allocation */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-card border border-border">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  Provincial RIS Control Number <span className="text-destructive">*</span>
                </label>
                <Input
                  value={risNumber}
                  onChange={(e) => setRisNumber(e.target.value)}
                  placeholder="e.g. RIS-2026-10-0101"
                  className="font-mono text-xs h-9 bg-background font-bold"
                />
                <p className="text-[10px] text-muted-foreground">
                  Stipulated on official warehouse release slip.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  Approved Fuel Allocation (Liters) <span className="text-destructive">*</span>
                </label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={allocatedFuelLiters}
                  onChange={(e) => setAllocatedFuelLiters(e.target.value)}
                  placeholder="e.g. 35.0"
                  className="font-mono text-xs h-9 bg-background"
                />
                <p className="text-[10px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                  <span>Net issuance: <span className="font-bold text-primary">{netFuelLiters} L</span></span>
                  {initialTotalKm > 0 && (
                    <span className="text-primary font-medium">
                      • Itinerary ({initialTotalKm} km): ~{(initialTotalKm / 7.0).toFixed(1)} L (at 7 km/L)
                    </span>
                  )}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Fuel Classification
                </label>
                <Select
                  value={fuelType}
                  onValueChange={(val) => {
                    if (val !== null) setFuelType(val);
                  }}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Select fuel" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Diesel" className="text-xs">Diesel</SelectItem>
                    <SelectItem value="Unleaded Gasoline" className="text-xs">Unleaded Gasoline</SelectItem>
                    <SelectItem value="Premium Gasoline" className="text-xs">Premium Gasoline</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">
                  Source: Motorpool Fuel Depot
                </p>
              </div>
            </div>

            {/* Card Container: Pool Asset & Driver Assignment */}
            <div className="p-4 sm:p-5 rounded-xl bg-card border border-border shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/60">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-md bg-primary/10 text-primary shrink-0">
                    <Car className="size-4" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">
                      Provincial Fleet Asset &amp; Chauffeur Assignment
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Designate official pool vehicle with verified odometer reading and authorized plantilla driver.
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="text-[10px] font-semibold text-muted-foreground bg-muted/30 self-start sm:self-auto">
                  Step 2 of RIS
                </Badge>
              </div>

              {/* Perfectly Level 2-Column Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
                {/* Left Column: Pool Vehicle Assignment */}
                <div className="space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between min-h-7 gap-2">
                      <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <Car className="size-4 text-primary shrink-0" />
                        <span>Assign Provincial Pool Vehicle <span className="text-destructive">*</span></span>
                      </label>
                      {selectedVehicle ? (
                        <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20 shrink-0">
                          {selectedVehicle.vehicleType}
                        </Badge>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">Required</span>
                      )}
                    </div>

                    <VehicleComboboxField
                      vehicles={vehicles}
                      value={selectedVehicleId}
                      onChange={(vId, veh) => {
                        setSelectedVehicleId(vId);
                        if (veh.fuelType) {
                          setFuelType(veh.fuelType);
                        }
                      }}
                    />
                  </div>

                  {/* Vehicle Odometer & Fleet Specs Card */}
                  {selectedVehicle ? (
                    <div className="p-3.5 rounded-xl bg-muted/20 border border-primary/20 shadow-2xs space-y-2.5 flex flex-col justify-between h-[116px]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                            <Speedometer className="size-5" />
                          </span>
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                              Current Odometer Reading
                            </span>
                            <span className="text-base font-mono font-bold text-foreground">
                              {selectedVehicle.odometerKm.toLocaleString()} km
                            </span>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className="font-mono text-xs font-bold bg-primary/5 text-primary border-primary/30 shrink-0"
                        >
                          {selectedVehicle.plateNo}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
                        <div className="truncate">
                          <span className="text-muted-foreground">Model:</span>{" "}
                          <span className="font-medium text-foreground truncate">
                            {selectedVehicle.brand} {selectedVehicle.model}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-muted-foreground">Depot Tank:</span>{" "}
                          <span className="font-mono font-bold text-primary">
                            {selectedVehicle.fuelBalanceLiters} L
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl border border-dashed border-border bg-muted/10 text-xs text-muted-foreground flex flex-col items-center justify-center text-center gap-1.5 h-[116px]">
                      <Speedometer className="size-5 text-muted-foreground/60" />
                      <span>Select a pool vehicle above to display its current baseline odometer reading.</span>
                    </div>
                  )}
                </div>

                {/* Right Column: Plantilla Driver Assignment */}
                <div className="space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between min-h-7 gap-2">
                      <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <User className="size-4 text-primary shrink-0" />
                        <span>Assign Plantilla Pool Driver <span className="text-destructive">*</span></span>
                      </label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!selectedDriver}
                        onClick={() => setIsDriverScheduleOpen(true)}
                        className={cn(
                          "h-6 px-2 text-[11px] font-semibold gap-1 transition-all cursor-pointer shrink-0",
                          selectedDriver
                            ? "border-primary/40 text-primary hover:bg-primary/10 shadow-2xs"
                            : "opacity-40 cursor-not-allowed"
                        )}
                        title={selectedDriver ? "View Driver Schedule & Credentials" : "Select a driver to view schedule"}
                      >
                        <Calendar className="size-3" />
                        <span>View Schedule / Details</span>
                      </Button>
                    </div>

                    <DriverComboboxField
                      drivers={drivers}
                      value={selectedDriverId}
                      onChange={(dId) => setSelectedDriverId(dId)}
                      hideHeader={true}
                      isScheduleModalOpen={isDriverScheduleOpen}
                      onScheduleModalOpenChange={setIsDriverScheduleOpen}
                    />
                  </div>

                  {/* Driver Credentials Card */}
                  {selectedDriver ? (
                    <div className="p-3.5 rounded-xl bg-muted/20 border border-border shadow-2xs space-y-2.5 flex flex-col justify-between h-[116px]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                            <User className="size-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-foreground truncate">{selectedDriver.fullName}</p>
                            <p className="text-[11px] font-mono text-muted-foreground">
                              ID: {selectedDriver.employeeId}
                            </p>
                          </div>
                        </div>
                        <Badge
                          className={cn(
                            "text-[10px] font-semibold shrink-0",
                            selectedDriver.dutyStatus === "standby"
                              ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                              : selectedDriver.dutyStatus === "on_duty"
                              ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {selectedDriver.dutyStatus === "standby"
                            ? "Standby Ready"
                            : selectedDriver.dutyStatus === "on_duty"
                            ? "On Duty"
                            : selectedDriver.dutyStatus}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
                        <div className="truncate">
                          <span className="text-muted-foreground">LTO License:</span>{" "}
                          <span className="font-mono font-medium text-foreground truncate">
                            {selectedDriver.licenseNo || "Verified"}
                          </span>
                        </div>
                        <div className="text-right truncate">
                          <span className="text-muted-foreground">Duty:</span>{" "}
                          <span className="font-medium text-foreground truncate">
                            {selectedDriver.employmentType || "Permanent Motorpool"}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl border border-dashed border-border bg-muted/10 text-xs text-muted-foreground flex flex-col items-center justify-center text-center gap-1.5 h-[116px]">
                      <User className="size-5 text-muted-foreground/60" />
                      <span>Select an authorized driver from the provincial driver pool.</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom row: RIS Scanned Document Upload */}
            <div className="space-y-3 pt-2 border-t border-border/60">
              <label className="text-xs font-semibold text-foreground block">
                Official Scanned Requisition &amp; Issue Slip (RIS) Document
              </label>

              {activeStage.fileUrl && (
                <div className="p-3 rounded-xl border border-border bg-card flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                      <GasPump className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-foreground truncate block">
                        {activeStage.fileName || "RIS Slip Attached"}
                      </span>
                      <span className="text-[11px] text-muted-foreground block">
                        Verified warehouse attachment on server
                      </span>
                    </div>
                  </div>

                  <a
                    href={activeStage.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-semibold text-primary transition-colors shrink-0"
                  >
                    <span>View</span>
                    <ArrowSquareOut className="size-3.5" />
                  </a>
                </div>
              )}

              <FileUpload
                onChange={(file) => setRisFile(file)}
                value={risFile}
                fileType="document"
                accept=".pdf,.jpg,.jpeg,.png"
                label={activeStage.fileId ? "Replace Attached RIS Slip" : "Choose File to Upload"}
                helperText="Upload signed Requisition and Issue Slip. Max 25MB."
              />
            </div>
          </div>
        )}

        {/* Action Buttons Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border/60">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentStageIndex === 0}
              onClick={() => {
                if (currentStageIndex > 0) {
                  setActiveStageKey(stages[currentStageIndex - 1].key);
                }
              }}
              className="text-xs h-9 cursor-pointer"
            >
              <CaretLeft className="size-3.5 mr-1" />
              Previous Document
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentStageIndex === stages.length - 1}
              onClick={() => {
                if (currentStageIndex < stages.length - 1) {
                  setActiveStageKey(stages[currentStageIndex + 1].key);
                }
              }}
              className="text-xs h-9 cursor-pointer"
            >
              Next Document
              <CaretRight className="size-3.5 ml-1" />
            </Button>
          </div>

          <Button
            type="button"
            onClick={handleSaveCurrentStage}
            disabled={isSubmitting}
            className="h-9 px-4 text-xs font-semibold cursor-pointer gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {isSubmitting ? (
              <>
                <CircleNotch className="size-3.5 animate-spin" />
                Saving Details...
              </>
            ) : (
              <>
                <FloppyDisk className="size-3.5" />
                Save &amp; Record {activeStage.shortLabel}
              </>
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
}
