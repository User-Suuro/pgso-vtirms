"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Car,
  CaretLeft,
  CaretRight,
  Check,
  CheckCircle,
  Eye,
  FileText,
  GasPump,
  PencilSimple,
  Plus,
  Prohibit,
  Stamp,
  Ticket,
  Trash,
  Warning,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { TimeInputField } from "@/components/shared/time-input-field";
import { SearchableSelect } from "@/components/shared/searchable-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DocumentCoverCarousel } from "@/components/shared/document-cover-carousel";
import { TravelOrderPreviewSheet } from "@/components/trip-tickets/print/travel-order-preview-sheet";
import { InteractiveTripTicketSheet } from "@/components/trip-tickets/shared/interactive-trip-ticket-sheet";
import {
  InteractiveRisSheet,
  type RisSlipUnitItem,
} from "@/components/trip-tickets/shared/interactive-ris-sheet";
import { scrollToInvalidField } from "@/hooks/use-single-form-error";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import { WalkinCompletionView } from "@/components/trip-tickets/new/walkin-completion-view";
import { createWalkInRequestAction } from "@/actions/trip-ticket.actions";
import { getRoScheduleAvailabilityAction } from "@/actions/ro.actions";
import { formatDate, formatTime } from "@/lib/format-date";
import type { CreateTripTicketOptions } from "@/types/trip-ticket.types";
import type {
  UploadedScanMeta,
  WalkInDoneSummary,
} from "@/components/trip-tickets/new/walkin-wizard-types";

interface CreateTripTicketFormProps {
  options: CreateTripTicketOptions;
  nextRisCounter?: number;
  maxConvoyVehicles?: number;
  fuelPriceDiesel?: string;
  fuelPriceGasoline?: string;
}

const STEPS = [
  { id: 1, label: "1. Travel Details" },
  { id: 2, label: "2. Trip Ticket" },
  { id: 3, label: "3. Fuel (RIS)" },
  { id: 4, label: "4. Preview & Issue" },
] as const;

const DOCUMENT_TYPES = [
  { value: "travel_order" as const, label: "Travel Order" },
  { value: "project_proposal" as const, label: "Project Proposal" },
  { value: "request_letter" as const, label: "Request Letter" },
];

const FREQUENT_LOCATIONS = [
  "Provincewide (Camarines Norte)",
  "Daet, Camarines Norte",
  "Basud, Camarines Norte",
  "Labo, Camarines Norte",
  "Mercedes, Camarines Norte",
  "Talisay, Camarines Norte",
  "Vinzons, Camarines Norte",
  "San Vicente, Camarines Norte",
  "San Lorenzo Ruiz, Camarines Norte",
  "Paracale, Camarines Norte",
  "Jose Panganiban, Camarines Norte",
  "Capalonga, Camarines Norte",
  "Santa Elena, Camarines Norte",
  "Naga City, Camarines Sur",
  "Legazpi City, Albay",
  "Metro Manila",
];

const APPROVING_AUTHORITIES = [
  "Don Eduardo S. Padilla (Provincial Administrator / By Authority)",
  "Ricarte R. Padilla (Provincial Governor)",
  "Other",
];

interface WalkInUnitItem {
  uid: string;
  source: "pool" | "borrowed";
  vehicleId: number | null;
  driverId: number | null;
  lendingOffice: string;
  borrowedPlateNo: string;
  borrowedModel: string;
  borrowedDriverName: string;
  borrowedDriverLicense: string;
  agreementScan: UploadedScanMeta | null;
  orcrScan: UploadedScanMeta | null;
  licenseScan: UploadedScanMeta | null;
  fuelLiters: string;
  fuelType: string;
  noFuelNeeded: boolean;
}

interface PassengerRow {
  name: string;
  designation: string;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createUnit(defaultLiters = ""): WalkInUnitItem {
  return {
    uid: `u-${Math.random().toString(36).slice(2, 8)}`,
    source: "pool",
    vehicleId: null,
    driverId: null,
    lendingOffice: "",
    borrowedPlateNo: "",
    borrowedModel: "",
    borrowedDriverName: "",
    borrowedDriverLicense: "",
    agreementScan: null,
    orcrScan: null,
    licenseScan: null,
    fuelLiters: defaultLiters,
    fuelType: "Diesel",
    noFuelNeeded: false,
  };
}

export function CreateTripTicketForm({
  options,
  nextRisCounter = 1,
  maxConvoyVehicles = 5,
}: CreateTripTicketFormProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const risYear = new Date().getFullYear();
  const nextRisPreview = `RIS-${risYear}-${String(nextRisCounter).padStart(4, "0")}`;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [step2UnitIdx, setStep2UnitIdx] = useState(0);
  const [previewModal, setPreviewModal] = useState<"to" | "tt" | "ris" | null>(null);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [doneSummary, setDoneSummary] = useState<WalkInDoneSummary | null>(null);
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
  const [busyVehicleIds, setBusyVehicleIds] = useState<number[]>([]);
  const [busyDriverIds, setBusyDriverIds] = useState<number[]>([]);

  const triggerFieldError = (field: string, message: string) => {
    setFieldError({ field, message });
    toast.error(message);
    window.setTimeout(() => {
      const el = document.getElementById(`walkin-field-${field}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        if (typeof el.focus === "function") {
          try {
            el.focus({ preventScroll: true });
          } catch {
            el.focus();
          }
        }
      } else {
        scrollToInvalidField(field);
      }
    }, 40);
  };

  const clearFieldError = (field?: string) => {
    if (!field || fieldError?.field === field) {
      setFieldError(null);
    }
  };

  // Step 1 State
  const [isEmergency, setIsEmergency] = useState(false);
  const [urgentReason, setUrgentReason] = useState("");
  const [documentType, setDocumentType] = useState<
    "travel_order" | "project_proposal" | "request_letter"
  >("travel_order");
  const [selectedDocTypes, setSelectedDocTypes] = useState<
    ("travel_order" | "project_proposal" | "request_letter")[]
  >(["travel_order"]);
  const [extraDocScans, setExtraDocScans] = useState<
    Record<string, UploadedScanMeta | null>
  >({});
  const [officeId, setOfficeId] = useState<number>(options.offices[0]?.id ?? 0);
  const [destination, setDestination] = useState("");
  const [frequentPick, setFrequentPick] = useState("");
  const [departureDate, setDepartureDate] = useState(todayIso);
  const [departureTime, setDepartureTime] = useState("07:30");
  const [returnDate, setReturnDate] = useState(todayIso);
  const [returnTime, setReturnTime] = useState("17:00");
  const [returnTimeUponCompletion, setReturnTimeUponCompletion] = useState(false);
  const [purpose, setPurpose] = useState("");
  const [approvingAuthority, setApprovingAuthority] = useState(APPROVING_AUTHORITIES[0]);
  const [approvingAuthorityOther, setApprovingAuthorityOther] = useState("");
  const [issuanceDate, setIssuanceDate] = useState("");
  const [allowanceBasis, setAllowanceBasis] = useState<"official_time" | "per_diems">(
    "official_time"
  );
  const [toScan, setToScan] = useState<UploadedScanMeta | null>(null);
  const [units, setUnits] = useState<WalkInUnitItem[]>([createUnit("")]);

  // Step 2 State (Trip Ticket)
  const [requestorName, setRequestorName] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [passengers, setPassengers] = useState<PassengerRow[]>([
    { name: "", designation: "" },
  ]);
  const [chargeTo, setChargeTo] = useState("");
  const [remarks, setRemarks] = useState("");

  // Step 3 State (RIS)
  const [step3UnitIdx, setStep3UnitIdx] = useState(0);
  const [tankBalanceLiters, setTankBalanceLiters] = useState("");

  // Step 4 State (Counter Action)
  const [immediateDispatch, setImmediateDispatch] = useState(true);
  const [isStampConfirmOpen, setIsStampConfirmOpen] = useState(false);
  const [isStampConfirmed, setIsStampConfirmed] = useState(false);

  const selectedOffice = options.offices.find((o) => o.id === officeId);
  const officeLabel = selectedOffice?.name || "Requesting Office";
  const officeCode =
    selectedOffice?.shortCode?.trim() ||
    officeLabel.match(/\(([^)]+)\)/)?.[1]?.trim() ||
    officeLabel;
  const resolvedChargeTo = chargeTo.trim() || officeCode;
  const resolvedApprover =
    approvingAuthority === "Other"
      ? approvingAuthorityOther.trim() || "Other"
      : approvingAuthority;

  const isDestinationOptional =
    documentType === "project_proposal" || documentType === "request_letter";
  const selectedDocLabel =
    DOCUMENT_TYPES.find((d) => d.value === documentType)?.label || "Travel Order";

  useEffect(() => {
    if (!departureDate) return;
    let cancelled = false;
    getRoScheduleAvailabilityAction({
      departureDate,
      returnDate: returnDate && returnDate >= departureDate ? returnDate : departureDate,
      departureTime,
      returnTime: returnTimeUponCompletion ? "23:59" : returnTime,
    })
      .then((res) => {
        if (cancelled) return;
        setBusyVehicleIds(res.busyVehicleIds);
        setBusyDriverIds(res.busyDriverIds);
        const busyVehSet = new Set(res.busyVehicleIds);
        const busyDrvSet = new Set(res.busyDriverIds);
        setUnits((prev) =>
          prev.map((u) => ({
            ...u,
            vehicleId: u.vehicleId && busyVehSet.has(u.vehicleId) ? null : u.vehicleId,
            driverId: u.driverId && busyDrvSet.has(u.driverId) ? null : u.driverId,
          }))
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [departureDate, returnDate, departureTime, returnTime, returnTimeUponCompletion]);

  const updateUnit = (idx: number, patch: Partial<WalkInUnitItem>) => {
    setUnits((prev) => prev.map((u, i) => (i === idx ? { ...u, ...patch } : u)));
  };

  const resetAll = () => {
    setStep(1);
    setDoneSummary(null);
    setIsEmergency(false);
    setUrgentReason("");
    setDocumentType("travel_order");
    setDestination("");
    setFrequentPick("");
    setDepartureDate(todayIso);
    setDepartureTime("07:30");
    setReturnDate(todayIso);
    setReturnTime("17:00");
    setReturnTimeUponCompletion(false);
    setPurpose("");
    setIssuanceDate("");
    setToScan(null);
    setUnits([createUnit("")]);
    setRequestorName("");
    setPoNumber("");
    setPassengers([{ name: "", designation: "" }]);
    setChargeTo("");
    setRemarks("");
    setTankBalanceLiters("");
    setImmediateDispatch(true);
  };

  const validateStep1 = (): boolean => {
    setFieldError(null);
    if (!officeId) {
      triggerFieldError("officeId", "Select the requesting office.");
      return false;
    }
    if (isEmergency && urgentReason.trim().length < 5) {
      triggerFieldError("urgentReason", "Enter the emergency reason (at least 5 characters).");
      return false;
    }
    if (!isDestinationOptional && destination.trim().length < 2) {
      triggerFieldError("destination", "Enter the place of destination.");
      return false;
    }
    if (!departureDate) {
      triggerFieldError("departureDate", "Select the date of departure.");
      return false;
    }
    if (!isEmergency && departureDate < todayIso) {
      triggerFieldError("departureDate", "Departure date cannot be in the past.");
      return false;
    }
    if (!isEmergency && !returnDate) {
      triggerFieldError("returnDate", "Select the expected date of arrival.");
      return false;
    }
    if (returnDate && returnDate < departureDate) {
      triggerFieldError("returnDate", "Date of arrival cannot be earlier than departure date.");
      return false;
    }
    if (purpose.trim().length < 3) {
      triggerFieldError("purpose", "Enter the purpose of travel.");
      return false;
    }
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.source === "pool") {
        if (!u.vehicleId) {
          triggerFieldError(`unit-${i}-vehicle`, `Select a vehicle for Vehicle #${i + 1}.`);
          return false;
        }
        if (!u.driverId) {
          triggerFieldError(`unit-${i}-driver`, `Select a driver for Vehicle #${i + 1}.`);
          return false;
        }
      } else {
        if (!u.borrowedPlateNo.trim() || !u.borrowedModel.trim()) {
          triggerFieldError(
            `unit-${i}-borrowedPlate`,
            `Enter plate number and model for Borrowed Unit #${i + 1}.`
          );
          return false;
        }
      }
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setFieldError(null);
    const cleaned = passengers.filter((p) => p.name.trim().length > 0);
    setPassengers(cleaned.length > 0 ? cleaned : [{ name: "", designation: "" }]);
    return true;
  };

  const validateStep3 = (): boolean => {
    setFieldError(null);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.noFuelNeeded) continue;
      const liters = parseFloat(u.fuelLiters);
      if (!Number.isFinite(liters) || liters <= 0) {
        setStep3UnitIdx(i);
        triggerFieldError(
          `unit-${i}-fuel`,
          `Enter a valid fuel quantity in liters for Vehicle #${i + 1}, or turn on "No RIS Needed".`
        );
        return false;
      }
    }
    return true;
  };

  const handleStepCircleClick = (targetStep: 1 | 2 | 3 | 4) => {
    if (targetStep === step) return;
    if (targetStep < step) {
      setFieldError(null);
      if (targetStep === 2) setStep2UnitIdx(0);
      if (targetStep === 3) setStep3UnitIdx(0);
      setStep(targetStep);
      return;
    }
    if (step === 1 && !validateStep1()) return;
    if (targetStep >= 3 && step <= 2 && !validateStep2()) return;
    if (targetStep >= 4 && step <= 3 && !validateStep3()) return;
    if (targetStep === 2) setStep2UnitIdx(0);
    if (targetStep === 3) setStep3UnitIdx(0);
    setStep(targetStep);
  };

  const handleSubmit = async () => {
    if (!validateStep1() || !validateStep2() || !validateStep3()) return;

    const cleanPassengers = passengers.filter((p) => p.name.trim().length > 0);
    const firstValidPassenger = cleanPassengers.find((p) =>
      /\S+\s+\S+/.test(p.name.trim())
    );
    const resolvedRequestor =
      requestorName.trim() ||
      firstValidPassenger?.name.trim() ||
      "Walk-In Requestor";
    const passengerNames = (
      cleanPassengers.length > 0
        ? cleanPassengers.map((p) =>
            p.designation.trim()
              ? `${p.name.trim()} (${p.designation.trim()})`
              : p.name.trim()
          )
        : [resolvedRequestor]
    ).join("; ");

    const primary = units[0];
    const resolvedDest =
      destination.trim() ||
      (documentType === "travel_order" ? "Official Travel" : "As Authorized (Confidential)");
    const totalLiters = units.reduce(
      (sum, u) => sum + (u.noFuelNeeded ? 0 : parseFloat(u.fuelLiters) || 0),
      0
    );

    setIsSubmitting(true);
    try {
      const res = await createWalkInRequestAction({
        isWalkIn: true,
        approvalMode: "paper",
        isEmergency,
        urgentReason: isEmergency ? urgentReason.trim() : undefined,
        approvingAuthority: resolvedApprover,
        allowanceBasis,
        travelOrderFileId: toScan?.fileId,
        officeId,
        requesterName: resolvedRequestor,
        purpose: [
          purpose.trim(),
          poNumber.trim() ? `[PO NUMBER: ${poNumber.trim()}]` : "",
          remarks.trim() ? `[Remarks: ${remarks.trim()}]` : "",
        ]
          .filter(Boolean)
          .join(" "),
        destination: resolvedDest,
        departureDate,
        departureTime,
        returnDate: returnDate || departureDate,
        returnTime: returnTimeUponCompletion ? "Upon Completion" : returnTime || "17:00",
        passengerCount: Math.max(1, cleanPassengers.length),
        passengerNames,
        requestType: isEmergency
          ? "emergency"
          : units.length > 1
            ? "convoy"
            : primary.source === "borrowed"
              ? "borrowed_unit"
              : "pgso_pool",
        estimatedFuelLiters: totalLiters.toFixed(1),
        fuelType: primary.fuelType || "Diesel",
        immediateDispatch,
        assignedVehicleId: primary.source === "pool" ? primary.vehicleId || undefined : undefined,
        assignedDriverId: primary.source === "pool" ? primary.driverId || undefined : undefined,
        borrowedLendingOffice:
          primary.source === "borrowed" ? primary.lendingOffice.trim() : undefined,
        borrowedPlateNo:
          primary.source === "borrowed" ? primary.borrowedPlateNo.trim().toUpperCase() : undefined,
        borrowedModel: primary.source === "borrowed" ? primary.borrowedModel.trim() : undefined,
        borrowedDriverName:
          primary.source === "borrowed" ? primary.borrowedDriverName.trim() : undefined,
        allocatedFuelLiters: primary.noFuelNeeded ? "0.0" : primary.fuelLiters,
        convoyUnits: units.map((u) => ({
          sourceType: u.source === "borrowed" ? "borrowed_external" : "pgso_pool_both",
          assignedVehicleId: u.source === "pool" ? u.vehicleId || undefined : undefined,
          assignedDriverId: u.source === "pool" ? u.driverId || undefined : undefined,
          borrowedLendingOffice: u.source === "borrowed" ? u.lendingOffice.trim() : undefined,
          borrowedPlateNo:
            u.source === "borrowed" ? u.borrowedPlateNo.trim().toUpperCase() : undefined,
          borrowedModel: u.source === "borrowed" ? u.borrowedModel.trim() : undefined,
          borrowedDriverName: u.source === "borrowed" ? u.borrowedDriverName.trim() : undefined,
          borrowedAgreementFileId:
            u.source === "borrowed" ? u.agreementScan?.fileId : undefined,
          borrowedOrcrFileId: u.source === "borrowed" ? u.orcrScan?.fileId : undefined,
          borrowedDriverLicenseFileId:
            u.source === "borrowed" ? u.licenseScan?.fileId : undefined,
          allocatedFuelLiters: u.noFuelNeeded ? "0.0" : u.fuelLiters,
          fuelType: u.fuelType || "Diesel",
          chargeTo: resolvedChargeTo,
          noFuelNeeded: u.noFuelNeeded,
        })),
      });

      if (!res.success) {
        toast.error(res.error || "Could not save walk-in request.");
        return;
      }

      const vehicleSummary = units.map((u, idx) => {
        if (u.source === "borrowed") {
          return `${u.borrowedPlateNo.toUpperCase()} — ${u.borrowedModel}`;
        }
        const veh = options.vehicles.find((v) => v.id === u.vehicleId);
        return veh ? `${veh.plateNo} — ${veh.brand} ${veh.model}` : `Unit #${idx + 1}`;
      });
      const driverSummary = units.map((u) => {
        if (u.source === "borrowed") return u.borrowedDriverName || "External Driver";
        const drv = options.drivers.find((d) => d.id === u.driverId);
        return drv?.fullName || "PGSO Driver";
      });

      setDoneSummary({
        primaryIdentifier:
          res.tripTicketNumbers?.[0] || res.requestNumbers?.[0] || "",
        requestNumbers: res.requestNumbers || [],
        tripTicketNumbers: res.tripTicketNumbers || [],
        risNumbers: res.risNumbers || [],
        travelOrderNo: "",
        isUrgent: isEmergency,
        isCivilian: false,
        vehicleSummary,
        driverSummary,
        totalLiters,
        totalCost: 0,
        immediateDispatched: immediateDispatch,
      });
      toast.success(
        immediateDispatch
          ? "Walk-in trip issued and ready to print."
          : "Walk-in request saved to Trips."
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit walk-in request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (doneSummary) {
    return <WalkinCompletionView summary={doneSummary} onEncodeAnother={resetAll} />;
  }

  const unitSummaries = units.map((u, idx) => {
    if (u.source === "borrowed") {
      return {
        plateNo: u.borrowedPlateNo ? u.borrowedPlateNo.toUpperCase() : `Borrowed #${idx + 1}`,
        vehicleModel: u.borrowedModel || "External Vehicle",
        driverName: u.borrowedDriverName || "External Driver",
        fuelType: u.fuelType || "Diesel",
        liters: u.noFuelNeeded ? 0 : parseFloat(u.fuelLiters) || 0,
      };
    }
    const veh = options.vehicles.find((v) => v.id === u.vehicleId);
    const drv = options.drivers.find((d) => d.id === u.driverId);
    return {
      plateNo: veh?.plateNo || `Vehicle #${idx + 1}`,
      vehicleModel: veh ? `${veh.brand} ${veh.model}` : "PGSO Pool",
      driverName: drv?.fullName || "Assigned Driver",
      fuelType: veh?.fuelType || u.fuelType || "Diesel",
      liters: u.noFuelNeeded ? 0 : parseFloat(u.fuelLiters) || 0,
    };
  });

  const primaryUnit = unitSummaries[0];
  const cleanPassengerNames = passengers
    .filter((p) => p.name.trim().length > 0)
    .map((p) => (p.designation.trim() ? `${p.name.trim()} (${p.designation.trim()})` : p.name.trim()));
  const travelDateRange = departureDate
    ? `${formatDate(departureDate)}${
        returnDate && returnDate !== departureDate ? ` – ${formatDate(returnDate)}` : ""
      }`
    : "—";

  const progressWidth = `calc(${((step - 1) / (STEPS.length - 1)) * 100}% - ${
    step === 1 ? "0px" : "4rem"
  })`;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/trip-tickets"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors"
            >
              <ArrowLeft className="size-3.5 text-muted-foreground" />
              <span>Back to Trips</span>
            </Link>
            <Badge variant="outline" className="text-[11px] font-mono italic">
              Next RIS: {nextRisPreview}
            </Badge>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            New Walk-In Request
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Encode walk-in trip details, confirm vehicle and driver, and issue the fuel RIS.
          </p>
        </div>
      </div>

      {/* 4-Step Circle Progress Stepper (Identical to RO New Request) */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-xs">
        <div className="relative flex items-center justify-between max-w-4xl mx-auto">
          <div className="absolute top-5 left-8 right-8 h-0.5 bg-border z-0 overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{
                width: `${((step - 1) / (STEPS.length - 1)) * 100}%`,
              }}
            />
          </div>
          {STEPS.map((s) => {
            const isActive = step === s.id;
            const isDone = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleStepCircleClick(s.id)}
                className="relative z-10 flex flex-col items-center gap-2 cursor-pointer"
              >
                <div className="relative rounded-full bg-card">
                  <div
                    className={`size-10 rounded-full font-bold text-sm flex items-center justify-center transition-all ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-xs ring-4 ring-primary/20"
                        : isDone
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "bg-card border-2 border-border text-muted-foreground"
                    }`}
                  >
                    {isDone ? <Check className="size-4" /> : s.id}
                  </div>
                </div>
                <span
                  className={`text-xs transition-colors hidden sm:inline ${
                    isActive
                      ? "font-bold text-primary"
                      : isDone
                        ? "font-semibold text-primary"
                        : "font-medium text-muted-foreground"
                  }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1: Travel Details, Vehicle & Driver */}
      {step === 1 && (
        <section className="rounded-xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-border flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                <FileText className="size-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Step 1: Travel Details, Vehicle &amp; Driver
                </h2>
                <p className="text-xs text-muted-foreground">
                  Encode the supporting document and select the vehicle and driver.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-3 cursor-pointer select-none px-3 py-1.5 rounded-lg border border-border bg-muted/30">
              <span
                className={`text-sm font-bold flex items-center gap-1.5 ${
                  isEmergency ? "text-amber-700 dark:text-amber-400" : "text-foreground"
                }`}
              >
                <Warning
                  className={`size-4 shrink-0 ${
                    isEmergency ? "text-amber-600" : "text-muted-foreground"
                  }`}
                />
                Emergency Trip
              </span>
              <Switch
                checked={isEmergency}
                onCheckedChange={(checked) => setIsEmergency(Boolean(checked))}
                style={{
                  backgroundColor: isEmergency ? "#f59e0b" : "#cbd5e1",
                }}
              />
            </label>
          </div>

          {/* Emergency Reason Card — Only shown when Emergency Trip switch is ON */}
          {isEmergency && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
              <div className="flex items-start gap-2">
                <Warning className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 dark:text-amber-200 font-medium">
                  Emergency Trip enabled — supporting document and non-essential fields are hidden for fast dispatch.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Reason for Emergency Trip <span className="text-destructive">*</span>
                </label>
                <Input
                  id="walkin-field-urgentReason"
                  aria-invalid={fieldError?.field === "urgentReason"}
                  className={`h-10 bg-background ${
                    fieldError?.field === "urgentReason"
                      ? "border-destructive ring-2 ring-destructive/20"
                      : ""
                  }`}
                  value={urgentReason}
                  onChange={(e) => {
                    setUrgentReason(e.target.value);
                    clearFieldError("urgentReason");
                  }}
                  placeholder="e.g. Emergency medical transport / disaster response"
                />
                {fieldError?.field === "urgentReason" && (
                  <p className="text-xs text-destructive font-medium mt-1">{fieldError.message}</p>
                )}
              </div>
            </div>
          )}

          {/* Requesting Office + Document Type Radio Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div className="grid gap-2">
              <label className="text-xs font-semibold text-foreground leading-none">
                Requesting Office <span className="text-destructive">*</span>
              </label>
              <Select
                value={officeId ? String(officeId) : ""}
                onValueChange={(val) => val && setOfficeId(Number(val))}
              >
                <SelectTrigger className="!h-10 w-full text-xs">
                  <SelectValue placeholder="Choose Capitol office...">
                    {selectedOffice
                      ? `${selectedOffice.name.replace(/(\s*\([^)]+\))+$/g, "").trim()}${
                          selectedOffice.shortCode ? ` (${selectedOffice.shortCode})` : ""
                        }`
                      : "Choose Capitol office..."}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {options.offices.map((o) => (
                    <SelectItem key={o.id} value={String(o.id)} className="text-xs">
                      {o.name.replace(/(\s*\([^)]+\))+$/g, "").trim()}
                      {o.shortCode ? ` (${o.shortCode})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <label className="text-xs font-semibold text-foreground leading-none">
                Supporting Document Type <span className="text-destructive">*</span>{" "}
                <span className="text-[11px] font-normal text-muted-foreground">
                  (Select one or more)
                </span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {DOCUMENT_TYPES.map((dt) => {
                  const active = selectedDocTypes.includes(dt.value);
                  return (
                    <button
                      key={dt.value}
                      type="button"
                      role="checkbox"
                      aria-checked={active}
                      onClick={() => {
                        const next = active
                          ? selectedDocTypes.length > 1
                            ? selectedDocTypes.filter((v) => v !== dt.value)
                            : selectedDocTypes
                          : [...selectedDocTypes, dt.value];
                        setSelectedDocTypes(next);
                        const primary = next.includes("travel_order")
                          ? "travel_order"
                          : next[0];
                        setDocumentType(primary);
                      }}
                      className={`py-3.5 px-2.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-2 cursor-pointer text-left truncate ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:bg-muted/40"
                      }`}
                    >
                      <span
                        className={`size-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? "border-primary bg-primary text-white"
                            : "border-muted-foreground/40 bg-background"
                        }`}
                      >
                        {active && (
                          <span className="text-[10px] font-bold leading-none">✓</span>
                        )}
                      </span>
                      <span className="truncate">{dt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Destination + Subtle Frequent Locations */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <div className="sm:col-span-2 grid gap-1.5">
              <label className="text-xs font-semibold text-foreground leading-4">
                Place(s) of Destination{" "}
                {!isDestinationOptional ? (
                  <span className="text-destructive">*</span>
                ) : (
                  <span className="text-muted-foreground font-normal">(Optional)</span>
                )}
              </label>
              <Input
                id="walkin-field-destination"
                aria-invalid={fieldError?.field === "destination"}
                className={`h-10 ${
                  fieldError?.field === "destination"
                    ? "border-destructive ring-2 ring-destructive/20"
                    : ""
                }`}
                value={destination}
                onChange={(e) => {
                  const val = e.target.value;
                  setDestination(val);
                  clearFieldError("destination");
                  if (frequentPick && val !== frequentPick) {
                    setFrequentPick("");
                  }
                }}
                placeholder="e.g. Labo / Paracale, Camarines Norte or Provincewide"
              />
              {fieldError?.field === "destination" && (
                <p className="text-xs text-destructive font-medium">{fieldError.message}</p>
              )}
            </div>

            <div className="grid gap-1.5">
              <label className="text-xs font-medium text-muted-foreground leading-4">
                Frequent Locations
              </label>
              <Select
                value={frequentPick}
                onValueChange={(val) => {
                  if (!val) return;
                  setFrequentPick(val);
                  setDestination(val);
                }}
              >
                <SelectTrigger className="!h-10 w-full text-xs">
                  <SelectValue placeholder="Quick pick...">
                    {frequentPick || "Quick pick..."}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {FREQUENT_LOCATIONS.map((place) => (
                    <SelectItem key={place} value={place} className="text-xs">
                      {place}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Dates & Times (Unified DatePicker) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Date of Departure <span className="text-destructive">*</span>
              </label>
              <DatePicker
                value={departureDate}
                minDate={isEmergency ? undefined : new Date(`${todayIso}T00:00:00`)}
                placeholder="Pick departure date"
                onChange={(val) => {
                  setDepartureDate(val);
                  if (val && (!returnDate || returnDate < val)) {
                    setReturnDate(val);
                  }
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Departure Time <span className="text-destructive">*</span>
              </label>
              <TimeInputField value={departureTime} onChange={setDepartureTime} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Date of Arrival{" "}
                {!isEmergency ? (
                  <span className="text-destructive">*</span>
                ) : (
                  <span className="text-muted-foreground font-normal">(Optional)</span>
                )}
              </label>
              <DatePicker
                value={returnDate}
                minDate={new Date(`${departureDate || todayIso}T00:00:00`)}
                placeholder="Pick return date"
                onChange={setReturnDate}
              />
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-foreground leading-none">
                  Return Time
                </label>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={returnTimeUponCompletion}
                  onClick={() => setReturnTimeUponCompletion(!returnTimeUponCompletion)}
                  className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer select-none"
                >
                  <span
                    style={{ borderRadius: "6px" }}
                    className={`size-4 rounded-md border flex items-center justify-center transition-colors ${
                      returnTimeUponCompletion
                        ? "bg-primary border-primary text-primary-foreground"
                        : "bg-background border-input"
                    }`}
                  >
                    {returnTimeUponCompletion && <Check className="size-3" weight="bold" />}
                  </span>
                  <span>Upon completion</span>
                </button>
              </div>
              <TimeInputField
                value={returnTime}
                onChange={setReturnTime}
                disabled={returnTimeUponCompletion}
              />
            </div>
          </div>

          {/* Purpose of Travel */}
          <div>
            <label
              className={`block text-xs font-semibold mb-1.5 ${
                fieldError?.field === "purpose" ? "text-destructive" : "text-foreground"
              }`}
            >
              Purpose of Travel <span className="text-destructive">*</span>
            </label>
            <Textarea
              id="walkin-field-purpose"
              aria-invalid={fieldError?.field === "purpose"}
              className={
                fieldError?.field === "purpose"
                  ? "border-destructive ring-2 ring-destructive/20"
                  : ""
              }
              rows={2}
              value={purpose}
              onChange={(e) => {
                setPurpose(e.target.value);
                clearFieldError("purpose");
              }}
              placeholder="Describe the official purpose of this trip..."
            />
            {fieldError?.field === "purpose" && (
              <p className="text-xs text-destructive font-medium mt-1">{fieldError.message}</p>
            )}
          </div>

          {/* Vehicle & Driver Selection */}
          <div className="pt-4 border-t border-border space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Car className="size-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Vehicle &amp; Driver <span className="text-destructive">*</span>
                </h3>
              </div>
            </div>

            {units.map((u, idx) => (
              <div
                key={u.uid}
                className="rounded-lg border border-border bg-muted/15 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-foreground">
                    Vehicle #{idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-md border border-border bg-background p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => updateUnit(idx, { source: "pool" })}
                        className={`px-2.5 py-1 rounded cursor-pointer ${
                          u.source === "pool"
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        Capitol / PGSO
                      </button>
                      <button
                        type="button"
                        onClick={() => updateUnit(idx, { source: "borrowed" })}
                        className={`px-2.5 py-1 rounded cursor-pointer ${
                          u.source === "borrowed"
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        Borrowed / External
                      </button>
                    </div>
                    {units.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setUnits((prev) => prev.filter((_, i) => i !== idx))}
                        className="h-7 text-xs text-destructive"
                      >
                        <Trash className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {u.source === "pool" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div id={`walkin-field-unit-${idx}-vehicle`}>
                      <label
                        className={`block text-xs font-semibold mb-1 ${
                          fieldError?.field === `unit-${idx}-vehicle`
                            ? "text-destructive"
                            : "text-foreground"
                        }`}
                      >
                        Vehicle <span className="text-destructive">*</span>
                      </label>
                      <SearchableSelect
                        value={u.vehicleId ? String(u.vehicleId) : ""}
                        className={
                          fieldError?.field === `unit-${idx}-vehicle`
                            ? "border-destructive ring-2 ring-destructive/20"
                            : ""
                        }
                        onChange={(val) => {
                          const vId = Number(val);
                          const veh = options.vehicles.find((v) => v.id === vId);
                          updateUnit(idx, {
                            vehicleId: vId,
                            fuelType: veh?.fuelType || "Diesel",
                          });
                          clearFieldError(`unit-${idx}-vehicle`);
                        }}
                        options={options.vehicles.map((v) => {
                          const takenOther = units.some(
                            (other, i) => i !== idx && other.vehicleId === v.id
                          );
                          const isBusy = busyVehicleIds.includes(v.id);
                          return {
                            value: String(v.id),
                            label: `${v.plateNo} — ${v.brand} ${v.model}`,
                            sublabel: v.assignedOffice,
                            badgeText: takenOther
                              ? "Already Selected"
                              : isBusy
                                ? "Busy"
                                : "Available",
                            badgeTone: takenOther
                              ? "amber"
                              : isBusy
                                ? "rose"
                                : "emerald",
                            disabled: takenOther || isBusy,
                          };
                        })}
                        placeholder="Choose vehicle..."
                        searchPlaceholder="Search plate, brand, or model..."
                      />
                      {fieldError?.field === `unit-${idx}-vehicle` && (
                        <p className="text-xs text-destructive font-medium mt-1">
                          {fieldError.message}
                        </p>
                      )}
                    </div>

                    <div id={`walkin-field-unit-${idx}-driver`}>
                      <label
                        className={`block text-xs font-semibold mb-1 ${
                          fieldError?.field === `unit-${idx}-driver`
                            ? "text-destructive"
                            : "text-foreground"
                        }`}
                      >
                        Driver <span className="text-destructive">*</span>
                      </label>
                      <SearchableSelect
                        value={u.driverId ? String(u.driverId) : ""}
                        className={
                          fieldError?.field === `unit-${idx}-driver`
                            ? "border-destructive ring-2 ring-destructive/20"
                            : ""
                        }
                        onChange={(val) => {
                          updateUnit(idx, { driverId: Number(val) });
                          clearFieldError(`unit-${idx}-driver`);
                        }}
                        options={options.drivers.map((d) => {
                          const takenOther = units.some(
                            (other, i) => i !== idx && other.driverId === d.id
                          );
                          const isLeave = d.dutyStatus === "on_leave";
                          const isBusy = busyDriverIds.includes(d.id);
                          return {
                            value: String(d.id),
                            label: d.fullName,
                            badgeText: isLeave
                              ? "On Leave"
                              : takenOther
                                ? "Already Selected"
                                : isBusy
                                  ? "Busy"
                                  : "Available",
                            badgeTone:
                              isLeave || isBusy
                                ? "rose"
                                : takenOther
                                  ? "amber"
                                  : "emerald",
                            disabled: isLeave || takenOther || isBusy,
                          };
                        })}
                        placeholder="Choose driver..."
                        searchPlaceholder="Search driver name..."
                      />
                      {fieldError?.field === `unit-${idx}-driver` && (
                        <p className="text-xs text-destructive font-medium mt-1">
                          {fieldError.message}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="grid gap-1.5">
                        <label className="text-xs font-semibold text-foreground leading-4">
                          Lending Office / Agency <span className="text-destructive">*</span>
                        </label>
                        <Input
                          className="h-10"
                          placeholder="e.g. DPWH / PNP / Coast Guard"
                          value={u.lendingOffice}
                          onChange={(e) => updateUnit(idx, { lendingOffice: e.target.value })}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <label className="text-xs font-semibold text-foreground leading-4">
                          Plate Number <span className="text-destructive">*</span>
                        </label>
                        <Input
                          className="h-10"
                          placeholder="e.g. SAA-1021"
                          value={u.borrowedPlateNo}
                          onChange={(e) => updateUnit(idx, { borrowedPlateNo: e.target.value })}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <label className="text-xs font-semibold text-foreground leading-4">
                          Vehicle Make &amp; Model <span className="text-destructive">*</span>
                        </label>
                        <Input
                          className="h-10"
                          placeholder="e.g. Toyota HiAce"
                          value={u.borrowedModel}
                          onChange={(e) => updateUnit(idx, { borrowedModel: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <label className="text-xs font-semibold text-foreground leading-4">
                          Driver Name <span className="text-destructive">*</span>
                        </label>
                        <Input
                          className="h-10"
                          placeholder="Full name of driver"
                          value={u.borrowedDriverName}
                          onChange={(e) => updateUnit(idx, { borrowedDriverName: e.target.value })}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <label className="text-xs font-semibold text-foreground leading-4">
                          LTO License Number <span className="text-destructive">*</span>
                        </label>
                        <Input
                          className="h-10"
                          placeholder="e.g. D02-14-089123"
                          value={u.borrowedDriverLicense}
                          onChange={(e) =>
                            updateUnit(idx, { borrowedDriverLicense: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <WalkinFileUploadBox
                        label="Lending Letter / MOA *"
                        placeholder="Upload Lending Letter / MOA"
                        required
                        compact
                        value={u.agreementScan}
                        onUploaded={(meta) => updateUnit(idx, { agreementScan: meta })}
                        onClear={() => updateUnit(idx, { agreementScan: null })}
                      />
                      <WalkinFileUploadBox
                        label="Vehicle OR/CR Scan *"
                        placeholder="Upload Vehicle OR/CR"
                        required
                        compact
                        value={u.orcrScan}
                        onUploaded={(meta) => updateUnit(idx, { orcrScan: meta })}
                        onClear={() => updateUnit(idx, { orcrScan: null })}
                      />
                      <WalkinFileUploadBox
                        label="Driver's License Scan *"
                        placeholder="Upload Driver's License"
                        required
                        compact
                        value={u.licenseScan}
                        onUploaded={(meta) => updateUnit(idx, { licenseScan: meta })}
                        onClear={() => updateUnit(idx, { licenseScan: null })}
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}

            {units.length < maxConvoyVehicles && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setUnits((prev) => [...prev, createUnit("")])}
                className="text-xs cursor-pointer"
              >
                <Plus className="size-3.5 mr-1" />
                Add Another Vehicle (Convoy)
              </Button>
            )}
          </div>

          {/* Non-Emergency Supporting Doc Details */}
          {!isEmergency && (
            <div className="pt-4 border-t border-border space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <div className="grid gap-2">
                    <label className="text-xs font-semibold text-foreground leading-none">
                      Approving Authority
                    </label>
                    <Select
                      value={approvingAuthority}
                      onValueChange={(val) => val && setApprovingAuthority(val)}
                    >
                      <SelectTrigger className="!h-10 w-full text-xs">
                        <SelectValue placeholder="Select approving official...">
                          {approvingAuthority || "Select approving official..."}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {APPROVING_AUTHORITIES.map((a) => (
                          <SelectItem key={a} value={a} className="text-xs">
                            {a}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {approvingAuthority === "Other" && (
                    <Input
                      className="h-10 w-full"
                      placeholder="Enter name and title of approving official"
                      value={approvingAuthorityOther}
                      onChange={(e) => setApprovingAuthorityOther(e.target.value)}
                    />
                  )}
                </div>

                <div className="grid gap-2">
                  <label className="text-xs font-semibold text-foreground leading-none">
                    Date of Issuance <span className="text-muted-foreground font-normal">(Optional)</span>
                  </label>
                  <DatePicker
                    value={issuanceDate}
                    placeholder="Optional issuance date"
                    className="h-10"
                    onChange={setIssuanceDate}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-foreground">
                  Allowance / Travel Basis
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={allowanceBasis === "per_diems"}
                    onClick={() => setAllowanceBasis("per_diems")}
                    className={`flex items-start gap-2.5 py-3.5 px-3.5 rounded-lg border cursor-pointer text-xs text-left transition-colors ${
                      allowanceBasis === "per_diems"
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border bg-background hover:bg-muted/30 text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`mt-0.5 size-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                        allowanceBasis === "per_diems"
                          ? "border-primary bg-primary"
                          : "border-muted-foreground/40 bg-background"
                      }`}
                    >
                      {allowanceBasis === "per_diems" && (
                        <span className="size-1.5 rounded-full bg-white" />
                      )}
                    </span>
                    <span>
                      Subject to Memorandum #021220-02 dated February 12, 2020 (Per diems / travel allowance)
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={allowanceBasis === "official_time"}
                    onClick={() => setAllowanceBasis("official_time")}
                    className={`flex items-start gap-2.5 py-3.5 px-3.5 rounded-lg border cursor-pointer text-xs text-left transition-colors ${
                      allowanceBasis === "official_time"
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-border bg-background hover:bg-muted/30 text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`mt-0.5 size-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                        allowanceBasis === "official_time"
                          ? "border-primary bg-primary"
                          : "border-muted-foreground/40 bg-background"
                      }`}
                    >
                      {allowanceBasis === "official_time" && (
                        <span className="size-1.5 rounded-full bg-white" />
                      )}
                    </span>
                    <span>Official time only</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {selectedDocTypes.map((dt) => {
                  const dtLabel =
                    DOCUMENT_TYPES.find((d) => d.value === dt)?.label ||
                    "Supporting Document";
                  const primaryDt = selectedDocTypes.includes("travel_order")
                    ? "travel_order"
                    : selectedDocTypes[0];
                  const isPrimary = dt === primaryDt;
                  if (isPrimary) {
                    return (
                      <WalkinFileUploadBox
                        key={dt}
                        label={`Signed ${dtLabel} Scan (Optional for Walk-In)`}
                        placeholder={`Attach Signed ${dtLabel} Scan (PDF, JPG, PNG)`}
                        value={toScan}
                        onUploaded={(meta) => setToScan(meta)}
                        onClear={() => setToScan(null)}
                      />
                    );
                  }
                  return (
                    <WalkinFileUploadBox
                      key={dt}
                      label={`Signed ${dtLabel} Scan (Optional)`}
                      placeholder={`Attach Signed ${dtLabel} Scan (PDF, JPG, PNG)`}
                      value={extraDocScans[dt] || null}
                      onUploaded={(meta) =>
                        setExtraDocScans((prev) => ({ ...prev, [dt]: meta }))
                      }
                      onClear={() =>
                        setExtraDocScans((prev) => ({ ...prev, [dt]: null }))
                      }
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-4 border-t border-border">
            <Button
              type="button"
              onClick={() => {
                if (validateStep1()) {
                  setStep2UnitIdx(0);
                  setStep(2);
                }
              }}
              className="h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Continue to Trip Ticket
              <ArrowRight className="size-4 ml-1.5" />
            </Button>
          </div>
        </section>
      )}

      {/* STEP 2: Standalone A4 Authentic Physical Driver's Trip Ticket + Cover-Flow Carousel */}
      {step === 2 && (() => {
        const inferSeats = (modelStr: string) => {
          const m = modelStr.toLowerCase();
          if (m.includes("hiace") || m.includes("urvan") || m.includes("van") || m.includes("commuter")) return 15;
          if (m.includes("l300")) return 12;
          if (m.includes("innova") || m.includes("mpv") || m.includes("suv")) return 7;
          return 5;
        };
        const totalSeats = unitSummaries.reduce((sum, u) => sum + inferSeats(u.vehicleModel), 0) || 5;
        const ttSlides = unitSummaries.map((u, idx) => {
          const rawU = units[idx] || units[0];
          return {
            id: `tt-${idx}`,
            badgeLabel: `Trip Ticket ${idx + 1} of ${unitSummaries.length} • ${u.plateNo}`,
            content: (
              <InteractiveTripTicketSheet
                officeName={officeLabel}
                issuanceDateLabel={
                  issuanceDate
                    ? formatDate(issuanceDate)
                    : departureDate
                      ? formatDate(departureDate)
                      : ""
                }
                plateNo={u.plateNo}
                vehicleModel={u.vehicleModel}
                driverName={u.driverName}
                fuelType={u.fuelType}
                fuelLiters={rawU?.noFuelNeeded ? "" : rawU?.fuelLiters || ""}
                destination={destination.trim() || "As Authorized (Confidential)"}
                purpose={purpose.trim()}
                chargeTo={chargeTo || officeCode}
                onChargeToChange={setChargeTo}
                poNumber={poNumber}
                onPoNumberChange={setPoNumber}
                requestorName={requestorName}
                onRequestorNameChange={(val) => {
                  setRequestorName(val);
                  clearFieldError("requestor");
                }}
                requestorError={
                  fieldError?.field === "requestor" ? fieldError.message : undefined
                }
                passengers={passengers}
                maxPassengers={totalSeats}
                onPassengerChange={(pIdx, patch) => {
                  setPassengers((prev) =>
                    prev.map((row, i) => (i === pIdx ? { ...row, ...patch } : row))
                  );
                }}
                onAddPassenger={() => {
                  if (passengers.length < totalSeats) {
                    setPassengers((prev) => [...prev, { name: "", designation: "" }]);
                  }
                }}
                onRemovePassenger={(pIdx) =>
                  setPassengers((prev) => prev.filter((_, i) => i !== pIdx))
                }
                remarks={remarks}
                onRemarksChange={setRemarks}
              />
            ),
          };
        });

        return (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap max-w-[860px] mx-auto pb-2">
              <p className="text-sm font-medium text-foreground">
                Pre-filled from Step 1. Edit <strong>Charge To</strong>, <strong>PO #</strong>, <strong>Passengers</strong>, and optional <strong>Remarks</strong>.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep(1)}
                className="h-7 px-2.5 text-xs cursor-pointer shrink-0"
              >
                <PencilSimple className="size-3.5 mr-1" />
                Edit Step 1
              </Button>
            </div>

            <DocumentCoverCarousel
              slides={ttSlides}
              activeIndex={step2UnitIdx}
              onIndexChange={setStep2UnitIdx}
              slideWidthPx={860}
            />

            <div className="max-w-[860px] mx-auto flex justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
                className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <ArrowLeft className="size-4 mr-1.5" />
                Back
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (validateStep2()) {
                    setStep3UnitIdx(0);
                    setStep(3);
                  }
                }}
                className="h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Continue to Fuel Voucher (RIS)
                <ArrowRight className="size-4 ml-1.5" />
              </Button>
            </div>
          </section>
        );
      })()}

      {/* STEP 3: Physical Paper Requisition and Issue Slip (RIS) — Duplicate Copy per A4 Sheet */}
      {step === 3 && (() => {
        const risDateLabel = issuanceDate
          ? formatDate(issuanceDate)
          : departureDate
            ? formatDate(departureDate)
            : "";

        const safeStep3Idx = Math.min(step3UnitIdx, Math.max(0, units.length - 1));
        const activeUnitRow = units[safeStep3Idx];
        const activeSummary = unitSummaries[safeStep3Idx];
        const activeVehObj =
          activeUnitRow?.source === "pool" && activeUnitRow.vehicleId
            ? options.vehicles.find((v) => v.id === activeUnitRow.vehicleId)
            : null;
        const activeTankBalance =
          parseFloat(activeVehObj?.fuelBalanceLiters || "0") || 0;
        const activeTankCapacity = 60;
        const activeRemainingSpace = Math.max(
          0,
          activeTankCapacity - activeTankBalance
        );

        let runningRisOffset = 0;
        const risSlides = units.map((u, idx) => {
          const summary = unitSummaries[idx];
          if (u.noFuelNeeded) {
            const vehObj =
              u.source === "pool" && u.vehicleId
                ? options.vehicles.find((v) => v.id === u.vehicleId)
                : null;
            const bal = parseFloat(vehObj?.fuelBalanceLiters || "0") || 0;
            return {
              id: `ris-sheet-${u.uid}`,
              badgeLabel: `RIS ${idx + 1} of ${units.length} • ${summary.plateNo} (No RIS)`,
              content: (
                <div className="max-w-[860px] mx-auto rounded-xl border border-border bg-muted/30 py-16 px-6 text-center space-y-3">
                  <div className="relative size-12 mx-auto flex items-center justify-center text-muted-foreground">
                    <GasPump className="size-7" />
                    <Prohibit className="size-12 absolute inset-0 text-muted-foreground/70" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">
                    No RIS Needed for {summary.plateNo} — Trip Ticket Only
                  </h3>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                    This unit will run on its existing tank balance ({bal.toFixed(1)} L). No RIS slip will be generated — you can proceed to the next step.
                  </p>
                </div>
              ),
            };
          }

          const unitRisNo = `RIS-${risYear}-${String(nextRisCounter + runningRisOffset).padStart(4, "0")}`;
          runningRisOffset += 1;

          const primaryItem: RisSlipUnitItem = {
            id: `ris-${u.uid}-copy-1`,
            inputId: `walkin-field-unit-${idx}-fuel`,
            risNoLabel: unitRisNo,
            plateNo: summary.plateNo,
            vehicleModel: summary.vehicleModel,
            driverName: summary.driverName,
            fuelType: summary.fuelType,
            fuelLiters: u.fuelLiters,
            onFuelLitersChange: (val: string) => {
              updateUnit(idx, { fuelLiters: val, noFuelNeeded: false });
              clearFieldError(`unit-${idx}-fuel`);
            },
            fuelError:
              fieldError?.field === `unit-${idx}-fuel` ? fieldError.message : undefined,
          };

          const duplicateItem: RisSlipUnitItem = {
            ...primaryItem,
            id: `ris-${u.uid}-copy-2`,
            inputId: undefined,
            fuelError: undefined,
          };

          return {
            id: `ris-sheet-${u.uid}`,
            badgeLabel: `RIS Sheet ${idx + 1} of ${units.length} • ${summary.plateNo}`,
            content: (
              <InteractiveRisSheet
                officeName={officeLabel}
                officeCode={officeCode}
                dateLabel={risDateLabel}
                destination={destination.trim() || "As Authorized (Confidential)"}
                purpose={purpose.trim()}
                chargeTo={resolvedChargeTo}
                remarks={remarks}
                units={[primaryItem, duplicateItem]}
              />
            ),
          };
        });

        return (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap max-w-[860px] mx-auto">
              <p className="text-sm font-medium text-foreground">
                Enter the <strong>Fuel Quantity (Liters)</strong> on the RIS slip, or toggle{" "}
                <strong>No RIS Needed</strong> if the tank already has enough fuel.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStep(2)}
                className="text-xs cursor-pointer"
              >
                <PencilSimple className="size-3.5 mr-1" />
                Edit Trip Ticket
              </Button>
            </div>

            {activeUnitRow && activeSummary && (
              <div className="max-w-[860px] mx-auto rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <GasPump className="size-4" />
                  </div>
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-foreground">
                      {activeSummary.plateNo} &bull; Balance in Tank:{" "}
                      <span className="font-mono text-primary">
                        {activeTankBalance.toFixed(1)} L
                      </span>{" "}
                      / {activeTankCapacity.toFixed(1)} L Max
                    </p>
                    <p className="text-muted-foreground">
                      Remaining tank space: {activeRemainingSpace.toFixed(1)} L
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer shrink-0">
                  <span className="text-xs font-semibold text-foreground">
                    No RIS Needed (Use Tank Balance)
                  </span>
                  <Switch
                    checked={Boolean(activeUnitRow.noFuelNeeded)}
                    onCheckedChange={(checked) => {
                      updateUnit(safeStep3Idx, {
                        noFuelNeeded: checked,
                        fuelLiters: checked
                          ? "0"
                          : activeUnitRow.fuelLiters &&
                              parseFloat(activeUnitRow.fuelLiters) > 0
                            ? activeUnitRow.fuelLiters
                            : "",
                      });
                      clearFieldError(`unit-${safeStep3Idx}-fuel`);
                    }}
                  />
                </label>
              </div>
            )}

            <DocumentCoverCarousel
              slides={risSlides}
              activeIndex={safeStep3Idx}
              onIndexChange={setStep3UnitIdx}
              slideWidthPx={860}
            />

            <div className="max-w-[860px] mx-auto flex justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(2)}
                className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <ArrowLeft className="size-4 mr-1.5" />
                Back
              </Button>
              <Button
                type="button"
                onClick={() => validateStep3() && setStep(4)}
                className="h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Preview &amp; Issue
                <ArrowRight className="size-4 ml-1.5" />
              </Button>
            </div>
          </section>
        );
      })()}

      {/* STEP 4: Summary Cards (TO, TT, RIS) + Document Preview Modals */}
      {step === 4 && (() => {
        const cleanPassengers = passengers.filter((p) => p.name.trim().length > 0);
        const totalLiters = units.reduce(
          (sum, u) => sum + (u.noFuelNeeded ? 0 : parseFloat(u.fuelLiters) || 0),
          0
        );
        const timeRangeLabel = `${formatTime(departureTime || "07:30")} – ${
          returnTimeUponCompletion
            ? "Upon completion"
            : formatTime(returnTime || "17:00")
        }`;
        const sheetDateLabel = issuanceDate
          ? formatDate(issuanceDate)
          : departureDate
            ? formatDate(departureDate)
            : "";

        const previewTtSlides = units.map((u, idx) => {
          const summary = unitSummaries[idx];
          return {
            id: `w4-tt-${u.uid}`,
            badgeLabel: `Trip Ticket ${idx + 1} of ${units.length} • ${summary.plateNo}`,
            content: (
              <InteractiveTripTicketSheet
                readOnly
                officeName={officeLabel}
                officeShort={officeCode}
                issuanceDateLabel={sheetDateLabel}
                plateNo={summary.plateNo}
                vehicleModel={summary.vehicleModel}
                driverName={summary.driverName}
                fuelType={summary.fuelType}
                fuelLiters={u.noFuelNeeded ? "" : u.fuelLiters || ""}
                destination={destination.trim() || "As Authorized (Confidential)"}
                purpose={purpose.trim()}
                chargeTo={resolvedChargeTo}
                poNumber={poNumber}
                requestorName={requestorName}
                passengers={cleanPassengers}
                remarks={remarks}
              />
            ),
          };
        });

        const fuelNeedingUnits = units
          .map((u, idx) => ({ u, idx, summary: unitSummaries[idx] }))
          .filter(({ u }) => !u.noFuelNeeded && (parseFloat(u.fuelLiters) || 0) > 0);

        const previewRisSlides = fuelNeedingUnits.map(({ u, summary }, fuelIdx) => {
          const risNoLabel = `RIS-${risYear}-${String(nextRisCounter + fuelIdx).padStart(4, "0")}`;
          const baseItem: RisSlipUnitItem = {
            id: `w4-ris-${u.uid}-1`,
            risNoLabel,
            plateNo: summary.plateNo,
            vehicleModel: summary.vehicleModel,
            driverName: summary.driverName,
            fuelType: summary.fuelType,
            fuelLiters: u.fuelLiters || "",
            noFuelNeeded: false,
          };
          const duplicateItem: RisSlipUnitItem = {
            ...baseItem,
            id: `w4-ris-${u.uid}-2`,
          };
          return {
            id: `w4-ris-page-${u.uid}`,
            badgeLabel: `RIS Sheet ${fuelIdx + 1} of ${fuelNeedingUnits.length} • ${summary.plateNo}`,
            content: (
              <InteractiveRisSheet
                readOnly
                officeName={officeLabel}
                officeCode={officeCode}
                dateLabel={sheetDateLabel}
                destination={destination.trim() || "As Authorized (Confidential)"}
                purpose={purpose.trim()}
                chargeTo={resolvedChargeTo}
                remarks={remarks}
                units={[baseItem, duplicateItem]}
              />
            ),
          };
        });

        const primaryDocKey = selectedDocTypes.includes("travel_order")
          ? "travel_order"
          : selectedDocTypes[0];
        const combinedDocLabels = selectedDocTypes
          .map((dt) => DOCUMENT_TYPES.find((d) => d.value === dt)?.label || "Supporting Document")
          .join(" + ");
        const uploadedSupportingDocs = selectedDocTypes
          .map((dt) => ({
            key: dt,
            label:
              DOCUMENT_TYPES.find((d) => d.value === dt)?.label ||
              "Supporting Document",
            scan: dt === primaryDocKey ? toScan : extraDocScans[dt] || null,
          }))
          .filter(
            (
              d
            ): d is {
              key: "travel_order" | "project_proposal" | "request_letter";
              label: string;
              scan: UploadedScanMeta;
            } => Boolean(d.scan?.url)
          );

        const toPreviewSlides = uploadedSupportingDocs.map((doc, idx) => {
          const isPdf = doc.scan.filename.toLowerCase().endsWith(".pdf");
          return {
            id: `w4-to-${doc.key}`,
            badgeLabel: `${doc.label} (${idx + 1} of ${uploadedSupportingDocs.length})`,
            content: isPdf ? (
              <iframe
                src={doc.scan.url}
                title={doc.scan.filename}
                className="w-full h-[72vh] rounded border border-border bg-white"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 bg-card p-3 rounded-lg border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={doc.scan.url}
                  alt={doc.scan.filename}
                  className="max-h-[72vh] w-auto rounded border border-border shadow-sm bg-white object-contain"
                />
                <p className="text-xs font-medium text-muted-foreground">
                  {doc.label}: {doc.scan.filename}
                </p>
              </div>
            ),
          };
        });

        const openPreview = (kind: "to" | "tt" | "ris") => {
          setPreviewSlideIdx(0);
          setPreviewModal(kind);
        };
        const risNumbersToStamp = fuelNeedingUnits.map(
          (_, idx) => `RIS #${nextRisCounter + idx}`
        );

        return (
          <section className="space-y-6">
            <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Step 4: Review Summary &amp; Issue
                </h2>
                <p className="text-xs text-muted-foreground">
                  Review your Travel Details, Trip Ticket, and Fuel Voucher summaries below. Click Preview Document on any card to inspect the attachment or form before issuing.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setImmediateDispatch(true)}
                  className={`text-left rounded-xl p-4 cursor-pointer transition-all ${
                    immediateDispatch
                      ? "border-2 border-primary bg-primary/5"
                      : "border border-border bg-background hover:bg-muted/30"
                  }`}
                >
                  <p className="text-xs sm:text-sm font-bold text-foreground">
                    Issue RIS &amp; Dispatch (Complete Signed Documents)
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Generates {nextRisPreview} immediately and makes Trip Ticket &amp; RIS ready to print.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setImmediateDispatch(false)}
                  className={`text-left rounded-xl p-4 cursor-pointer transition-all ${
                    !immediateDispatch
                      ? "border-2 border-primary bg-primary/5"
                      : "border border-border bg-background hover:bg-muted/30"
                  }`}
                >
                  <p className="text-xs sm:text-sm font-bold text-foreground">
                    Save to Trips Queue
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Saves the request without issuing an RIS yet so you can review or assign later.
                  </p>
                </button>
              </div>
            </div>

            {/* 3 Summary Cards: TO, TT, RIS */}
            <div className="grid grid-cols-1 gap-4">
              {/* Card 1: Supporting Document Summary */}
              <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-lg bg-blue-50 text-primary border border-blue-200 dark:bg-blue-500/15 dark:border-blue-500/30 font-bold text-xs flex items-center justify-center shrink-0">
                      TO
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">
                        1. {combinedDocLabels} Summary
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {isEmergency
                          ? "Emergency Trip (Scan to follow)"
                          : uploadedSupportingDocs.length > 0
                            ? `Attached (${uploadedSupportingDocs.length}): ${uploadedSupportingDocs.map((d) => `${d.label} (${d.scan.filename})`).join(" • ")}`
                            : "Supporting document details"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setStep(1)}
                      className="h-8 text-xs cursor-pointer"
                    >
                      <PencilSimple className="size-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openPreview("to")}
                      className="h-8 text-xs font-semibold cursor-pointer"
                    >
                      <Eye className="size-3.5 mr-1.5" />
                      Preview
                    </Button>
                  </div>
                </div>

                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Requesting Office</p>
                    <p className="font-semibold text-foreground mt-0.5">{officeLabel}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Destination</p>
                    <p className="font-semibold text-foreground mt-0.5">
                      {destination.trim() || "As Authorized (Confidential)"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Schedule</p>
                    <p className="font-semibold text-foreground mt-0.5">{travelDateRange}</p>
                    <p className="text-[11px] text-muted-foreground">{timeRangeLabel}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Purpose</p>
                    <p className="font-semibold text-foreground mt-0.5 line-clamp-2">
                      {purpose.trim() || "—"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 2: Trip Ticket Summary */}
              <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-lg bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shrink-0">
                      TT
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">
                        2. Trip Ticket Summary
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {units.length} {units.length === 1 ? "Vehicle" : "Vehicles"} &bull; Charge To: {resolvedChargeTo}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setStep2UnitIdx(0);
                        setStep(2);
                      }}
                      className="h-8 text-xs cursor-pointer"
                    >
                      <PencilSimple className="size-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openPreview("tt")}
                      className="h-8 text-xs font-semibold cursor-pointer"
                    >
                      <Eye className="size-3.5 mr-1.5" />
                      Preview
                    </Button>
                  </div>
                </div>

                <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Vehicle &amp; Driver</p>
                    <div className="mt-0.5 space-y-1">
                      {unitSummaries.map((u, idx) => (
                        <p key={`tt-sum-${idx}`} className="font-semibold text-foreground">
                          {u.plateNo}{" "}
                          <span className="font-normal text-muted-foreground">• {u.driverName}</span>
                        </p>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Requestor</p>
                    <p className="font-semibold text-foreground mt-0.5">
                      {requestorName || "—"}
                    </p>
                    {remarks.trim() && (
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Remarks: {remarks.trim()}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Passengers ({cleanPassengers.length})
                    </p>
                    <p className="font-semibold text-foreground mt-0.5">
                      {cleanPassengers.length > 0
                        ? cleanPassengers.map((p) => p.name).join(", ")
                        : "None listed"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 3: Fuel Voucher (RIS) Summary */}
              <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border bg-muted/20 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-lg bg-amber-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      RIS
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">
                        3. Fuel Voucher (RIS) Summary
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {fuelNeedingUnits.length === 0
                          ? "No fuel RIS requested — running on existing tank balance"
                          : `Total Requested: ${totalLiters} L • ${fuelNeedingUnits.length} ${fuelNeedingUnits.length === 1 ? "RIS Sheet (duplicate copy)" : "RIS Sheets (duplicate copy each)"}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setStep3UnitIdx(0);
                        setStep(3);
                      }}
                      className="h-8 text-xs cursor-pointer"
                    >
                      <PencilSimple className="size-3.5 mr-1" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openPreview("ris")}
                      className="h-8 text-xs font-semibold cursor-pointer"
                    >
                      <Eye className="size-3.5 mr-1.5" />
                      Preview
                    </Button>
                  </div>
                </div>

                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {units.map((u, idx) => {
                    const summary = unitSummaries[idx];
                    const ltrs = u.noFuelNeeded ? 0 : parseFloat(u.fuelLiters) || 0;
                    return (
                      <div
                        key={`w-ris-sum-${u.uid}`}
                        className="rounded-lg border border-border bg-muted/15 px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">
                            {summary.plateNo}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {summary.fuelType} &bull; {summary.driverName}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-foreground shrink-0">
                          {ltrs > 0 ? `${ltrs} L` : "No fuel"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card px-5 sm:px-7 py-4 flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  setStep3UnitIdx(0);
                  setStep(3);
                }}
                className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <ArrowLeft className="size-4 mr-1.5" />
                Back
              </Button>
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (immediateDispatch && fuelNeedingUnits.length > 0) {
                    setIsStampConfirmed(false);
                    setIsStampConfirmOpen(true);
                  } else {
                    void handleSubmit();
                  }
                }}
                className="h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Check className="size-4 mr-1.5" />
                {isSubmitting
                  ? "Saving..."
                  : immediateDispatch
                    ? "Issue RIS & Dispatch (Complete Signed Documents)"
                    : "Save to Trips"}
              </Button>
            </div>

            {/* Document Preview Modal */}
            <Dialog
              open={previewModal !== null}
              onOpenChange={(open) => {
                if (!open) setPreviewModal(null);
              }}
            >
              <DialogContent className="max-w-[96vw] sm:max-w-[980px] max-h-[92vh] overflow-y-auto p-0 gap-0">
                <DialogHeader className="px-6 py-4 border-b border-border bg-muted/20">
                  <DialogTitle className="text-base font-bold text-foreground">
                    {previewModal === "to"
                      ? `${selectedDocLabel} Preview`
                      : previewModal === "tt"
                        ? "Driver's Trip Ticket Preview"
                        : "Requisition and Issue Slip (RIS) Preview"}
                  </DialogTitle>
                </DialogHeader>

                <div className="p-4 sm:p-6 bg-muted/30">
                  {previewModal === "to" &&
                    (toPreviewSlides.length > 0 ? (
                      <DocumentCoverCarousel
                        slides={toPreviewSlides}
                        activeIndex={previewSlideIdx}
                        onIndexChange={setPreviewSlideIdx}
                        slideWidthPx={860}
                      />
                    ) : (
                      <div className="py-12 px-6 text-center space-y-2 rounded-xl border border-dashed border-border bg-card">
                        <FileText className="size-8 mx-auto text-muted-foreground" />
                        <p className="text-sm font-semibold text-foreground">
                          No Uploaded Supporting Document Yet
                        </p>
                        <p className="text-xs text-muted-foreground max-w-md mx-auto">
                          {isEmergency
                            ? "Emergency trip selected — the signed Travel Order scan will be uploaded to follow."
                            : "Go back to Step 1 to attach a photo or PDF of the signed supporting document."}
                        </p>
                      </div>
                    ))}

                  {previewModal === "tt" && (
                    <DocumentCoverCarousel
                      slides={previewTtSlides}
                      activeIndex={previewSlideIdx}
                      onIndexChange={setPreviewSlideIdx}
                      slideWidthPx={860}
                    />
                  )}

                  {previewModal === "ris" && (
                    previewRisSlides.length > 0 ? (
                      <DocumentCoverCarousel
                        slides={previewRisSlides}
                        activeIndex={previewSlideIdx}
                        onIndexChange={setPreviewSlideIdx}
                        slideWidthPx={860}
                      />
                    ) : (
                      <div className="py-12 px-6 text-center space-y-2 rounded-xl border border-dashed border-border bg-card">
                        <GasPump className="size-8 mx-auto text-muted-foreground" />
                        <p className="text-sm font-semibold text-foreground">
                          No Fuel RIS Requested
                        </p>
                        <p className="text-xs text-muted-foreground">
                          All selected vehicles are marked as No RIS Needed (running on existing tank balance).
                        </p>
                      </div>
                    )
                  )}
                </div>
              </DialogContent>
            </Dialog>

            {/* Verify Physical RIS Stamp Confirmation Modal */}
            <Dialog
              open={isStampConfirmOpen}
              onOpenChange={(open) => {
                if (!open && !isSubmitting) {
                  setIsStampConfirmOpen(false);
                  setIsStampConfirmed(false);
                }
              }}
            >
              <DialogContent className="sm:max-w-lg p-0 overflow-hidden bg-card border-border gap-0">
                <DialogHeader className="p-5 sm:p-6 border-b border-border bg-amber-500/10">
                  <div className="flex items-start gap-3">
                    <div className="size-10 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center shrink-0">
                      <Stamp className="size-5" />
                    </div>
                    <div>
                      <DialogTitle className="text-base font-bold text-foreground">
                        Verify Physical RIS Stamp (Paper Mode)
                      </DialogTitle>
                      <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                        Stamp {risNumbersToStamp.length > 1 ? "these RIS numbers" : "this RIS number"} on the printed RIS form before releasing.
                      </DialogDescription>
                    </div>
                  </div>
                </DialogHeader>

                <div className="p-5 sm:p-6 space-y-4 text-xs">
                  <div className="rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 p-4 text-center space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {risNumbersToStamp.length > 1
                        ? "Numbers to Stamp on Physical RIS"
                        : "Number to Stamp on Physical RIS"}
                    </p>
                    <p className="text-2xl sm:text-3xl font-black font-mono text-primary tracking-tight">
                      {risNumbersToStamp.join(", ")}
                    </p>
                    <p className="text-[11px] font-mono text-muted-foreground">
                      {officeLabel} &bull; {totalLiters.toFixed(1)} L Total
                    </p>
                  </div>

                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isStampConfirmed}
                    onClick={() => setIsStampConfirmed((prev) => !prev)}
                    className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left select-none transition-colors cursor-pointer ${
                      isStampConfirmed
                        ? "border-primary/40 bg-primary/5"
                        : "border-border bg-card hover:bg-muted/30"
                    }`}
                  >
                    <span
                      className={`size-4 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                        isStampConfirmed
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-muted-foreground/40 bg-background"
                      }`}
                    >
                      {isStampConfirmed && <Check className="size-3" weight="bold" />}
                    </span>
                    <span className="text-xs font-semibold text-foreground leading-snug">
                      I have stamped{" "}
                      <span className="font-mono text-primary font-bold">
                        {risNumbersToStamp.join(", ")}
                      </span>{" "}
                      on the printed RIS form.
                    </span>
                  </button>
                </div>

                <DialogFooter className="p-4 sm:px-6 border-t border-border bg-muted/15 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={() => {
                      setIsStampConfirmOpen(false);
                      setIsStampConfirmed(false);
                    }}
                    className="h-9 px-4 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    disabled={isSubmitting || !isStampConfirmed}
                    onClick={async () => {
                      setIsStampConfirmOpen(false);
                      setIsStampConfirmed(false);
                      await handleSubmit();
                    }}
                    className="h-9 px-4 text-xs font-bold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
                  >
                    <CheckCircle className="size-4" />
                    <span>
                      {isSubmitting
                        ? "Issuing..."
                        : `Confirm Stamped & Issue ${risNumbersToStamp[0] || "RIS"}`}
                    </span>
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </section>
        );
      })()}
    </div>
  );
}
