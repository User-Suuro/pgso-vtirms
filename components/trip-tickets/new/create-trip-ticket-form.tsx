"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { DiscardLeaveDialog } from "@/components/shared/discard-leave-dialog";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import {
  ArrowLeft,
  ArrowRight,
  Buildings,
  Car,
  Check,
  FileText,
  GasPump,
  HandHeart,
  PencilSimple,
  Plus,
  Siren,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { GisRouteMap } from "@/components/trip-tickets/new/gis-route-map";
import { toast } from "@/lib/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OfficeComboboxField } from "@/components/trip-tickets/new/office-combobox-field";
import { DestinationSearchField } from "@/components/trip-tickets/new/destination-search-field";
import { TripScheduleCalendar } from "@/components/trip-tickets/new/trip-schedule-calendar";
import { PassengerManifestField } from "@/components/trip-tickets/new/passenger-manifest-field";
import { WalkinConvoyUnitCard } from "@/components/trip-tickets/new/walkin-convoy-unit-card";
import {
  isPositiveFuelLiters,
  isValidOfficeOrAgencyName,
  isValidPersonName,
  isValidPlateNumber,
  isValidVehicleModel,
} from "@/lib/validation-patterns";
import { WalkinCompletionView } from "@/components/trip-tickets/new/walkin-completion-view";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import {
  createWalkInRequestAction,
  getCreateTripTicketOptionsAction,
} from "@/actions/trip-ticket.actions";
import type { CreateTripTicketOptions } from "@/types/trip-ticket.types";
import type {
  UploadedScanMeta,
  WalkInCounterMode,
  WalkInDoneSummary,
  WalkInUnitDraft,
} from "@/components/trip-tickets/new/walkin-wizard-types";

interface CreateTripTicketFormProps {
  options: CreateTripTicketOptions;
  nextRisCounter?: number;
  maxConvoyVehicles?: number;
  fuelPriceDiesel?: string;
  fuelPriceGasoline?: string;
}

const STEPS = [
  { id: 1, label: "1. Mode & Auth" },
  { id: 2, label: "2. Trip Ticket" },
  { id: 3, label: "3. Fuel (RIS)" },
  { id: 4, label: "4. Counter Action" },
] as const;

const APPROVER_ITEMS = [
  {
    value: "Hon. Joseph Ascutia (Provincial Governor)",
    label: "Hon. Joseph Ascutia (Provincial Governor)",
  },
  {
    value: "Don Eduardo S. Padilla (Provincial Administrator)",
    label: "Don Eduardo S. Padilla (Prov. Admin • By Authority)",
  },
];

const FUEL_TYPE_ITEMS = [
  { value: "Diesel", label: "Automotive Diesel" },
  { value: "Gasoline", label: "Unleaded Gasoline (91)" },
];

function createEmptyUnit(
  defaultLiters = "25.0",
  defaultHighLevel: WalkInUnitDraft["highLevelSource"] = "own"
): WalkInUnitDraft {
  return {
    uid: `unit-${Math.random().toString(36).slice(2, 9)}`,
    highLevelSource: defaultHighLevel,
    poolSubmode: "vehicle-and-driver",
    sourceType: defaultHighLevel === "own" ? "own_vehicle" : "pgso_pool_both",
    extDriverMode: "own",
    extIrpCleared: false,
    reliefEnabled: false,
    allocatedFuelLiters: defaultLiters,
    fuelType: "Diesel",
    chargeTo: "Office Budget",
    noFuelNeeded: false,
  };
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function CreateTripTicketForm({
  options,
  nextRisCounter = 3206,
  maxConvoyVehicles = 5,
  fuelPriceDiesel = "68.50",
  fuelPriceGasoline = "66.20",
}: CreateTripTicketFormProps) {
  const effectiveMaxConvoy = Math.max(1, maxConvoyVehicles);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [counterMode, setCounterMode] = useState<WalkInCounterMode>("with-to");
  const [approvalMode, setApprovalMode] = useState<"paper" | "digital">("paper");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDisposition, setPendingDisposition] = useState<
    "print-pending" | "issued" | "emergency" | null
  >(null);
  const [doneSummary, setDoneSummary] = useState<WalkInDoneSummary | null>(null);

  // Step 1 fields
  const defaultOffice = options.offices[0];
  const [officeId, setOfficeId] = useState<number>(defaultOffice?.id || 0);
  const [requesterName, setRequesterName] = useState("");
  const [civilianOrgName, setCivilianOrgName] = useState("");
  const [civilianRepContact, setCivilianRepContact] = useState("");
  const [urgentReason, setUrgentReason] = useState("");
  const [travelOrderNo, setTravelOrderNo] = useState("");
  const [approvingAuthority, setApprovingAuthority] = useState(
    APPROVER_ITEMS[0].value
  );
  const [trackingSlipNo, setTrackingSlipNo] = useState("");
  const [allowanceBasis, setAllowanceBasis] = useState(
    "Official Time Only (Local travel within province)"
  );
  const [destination, setDestination] = useState("");
  const [routeCoords, setRouteCoords] = useState<{ lat?: number; lon?: number }>({});
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [baselineLiters, setBaselineLiters] = useState<string>("25.0");
  const [purpose, setPurpose] = useState("");
  const [departureDate, setDepartureDate] = useState<string>(getTodayIso);
  const [departureTime, setDepartureTime] = useState("08:00");
  const [returnDate, setReturnDate] = useState<string>(getTodayIso);
  const [returnTime, setReturnTime] = useState("17:00");
  const [passengerCount, setPassengerCount] = useState(1);
  const [passengerNames, setPassengerNames] = useState("");
  const [toScan, setToScan] = useState<UploadedScanMeta | null>(null);
  const [step1Errors, setStep1Errors] = useState<Record<string, string>>({});

  // Step 2 & 3 units
  const [liveOptions, setLiveOptions] = useState<CreateTripTicketOptions>(options);
  const didInitScheduleRef = useRef(false);
  const [units, setUnits] = useState<WalkInUnitDraft[]>(() => [
    createEmptyUnit("25.0", "own"),
  ]);

  const hasUnsavedWalkinChanges =
    !doneSummary &&
    Boolean(
      requesterName.trim() ||
        civilianOrgName.trim() ||
        travelOrderNo.trim() ||
        destination.trim() ||
        purpose.trim() ||
        toScan ||
        step > 1 ||
        units.length > 1
    );

  const resetWalkinForm = useCallback(() => {
    setDoneSummary(null);
    setStep(1);
    setRequesterName("");
    setCivilianOrgName("");
    setCivilianRepContact("");
    setUrgentReason("");
    setTravelOrderNo("");
    setTrackingSlipNo("");
    setDestination("");
    setRouteCoords({});
    setDistanceKm(0);
    setBaselineLiters("25.0");
    setPurpose("");
    setToScan(null);
    setStep1Errors({});
    setUnits([createEmptyUnit("25.0", "own")]);
  }, []);

  const {
    discardDialogOpen,
    setDiscardDialogOpen,
    confirmDiscardAndLeave,
    cancelLeave,
  } = useUnsavedChangesGuard({
    hasUnsavedChanges: hasUnsavedWalkinChanges,
    currentPath: "/trip-tickets/new",
    onDiscard: resetWalkinForm,
  });

  useEffect(() => {
    if (!didInitScheduleRef.current) {
      didInitScheduleRef.current = true;
      return;
    }

    let cancelled = false;
    const dep = departureDate || getTodayIso();
    const ret = returnDate && returnDate >= dep ? returnDate : dep;
    const cleanTo = travelOrderNo.trim() || null;

    getCreateTripTicketOptionsAction({
      departureDate: dep,
      returnDate: ret,
      travelOrderNo: cleanTo,
    })
      .then((fresh) => {
        if (cancelled) return;
        setLiveOptions(fresh);

        const validVehicleIds = new Set(fresh.vehicles.map((v) => v.id));
        const validDriverIds = new Set(fresh.drivers.map((d) => d.id));
        let clearedAny = false;

        setUnits((prev) =>
          prev.map((u) => {
            let next = u;
            if (u.assignedVehicleId && !validVehicleIds.has(u.assignedVehicleId)) {
              clearedAny = true;
              next = { ...next, assignedVehicleId: undefined };
            }
            if (u.assignedDriverId && !validDriverIds.has(u.assignedDriverId)) {
              clearedAny = true;
              next = {
                ...next,
                assignedDriverId: undefined,
                roDriverName: undefined,
              };
            }
            if (u.relayDriverId && !validDriverIds.has(u.relayDriverId)) {
              clearedAny = true;
              next = { ...next, relayDriverId: undefined };
            }
            return next;
          })
        );

        if (clearedAny) {
          toast.warning("Schedule conflict detected", {
            description:
              "A previously selected vehicle or driver is already booked or on leave for these dates and was cleared.",
          });
        }
      })
      .catch((err) => {
        console.error("Failed to refresh vehicle/driver availability:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [departureDate, returnDate, travelOrderNo]);

  // Step 4 signatory checkboxes
  const [headSigned, setHeadSigned] = useState(false);
  const [execSigned, setExecSigned] = useState(false);

  const selectedOffice = useMemo(
    () => options.offices.find((o) => o.id === officeId) || null,
    [options.offices, officeId]
  );

  const officeShort = useMemo(() => {
    if (counterMode === "civilian") return "CIV";
    if (selectedOffice?.shortCode) return selectedOffice.shortCode.toUpperCase();
    const match = selectedOffice?.name.match(/\(([^)]+)\)/)?.[1];
    return (match || "PGSO").toUpperCase();
  }, [counterMode, selectedOffice]);

  const yearShort = String(new Date().getFullYear()).slice(-2);

  const isWeekendOrBackdated = useMemo(() => {
    if (!departureDate) return false;
    const today = getTodayIso();
    if (departureDate < today) return true;
    const day = new Date(`${departureDate}T12:00:00`).getDay();
    return day === 0 || day === 6;
  }, [departureDate]);

  const hasUnverifiedExternal = units.some(
    (u) => u.highLevelSource === "external" && !u.extIrpCleared
  );

  const fuelMetrics = useMemo(() => {
    const dieselRate = parseFloat(fuelPriceDiesel) || 68.5;
    const gasRate = parseFloat(fuelPriceGasoline) || 66.2;
    let totalLiters = 0;
    let totalCost = 0;
    let fueledCount = 0;

    for (const u of units) {
      if (u.noFuelNeeded) continue;
      const liters = parseFloat(u.allocatedFuelLiters || "0") || 0;
      const isGas = (u.fuelType || "Diesel").toLowerCase().includes("gas");
      totalLiters += liters;
      totalCost += liters * (isGas ? gasRate : dieselRate);
      if (liters > 0) fueledCount += 1;
    }

    return { totalLiters, totalCost, fueledCount };
  }, [units, fuelPriceDiesel, fuelPriceGasoline]);

  const risPreviewMap = useMemo(() => {
    return units.reduce<Array<string | null>>((acc, u) => {
      if (u.noFuelNeeded || (parseFloat(u.allocatedFuelLiters || "0") || 0) <= 0) {
        return [...acc, null];
      }
      if (u.highLevelSource === "external" && !u.extIrpCleared) {
        return [...acc, "IRP HOLD"];
      }
      const priorIssued = acc.filter((tag) => tag && tag.startsWith("#")).length;
      return [...acc, `#${nextRisCounter + priorIssued}`];
    }, []);
  }, [units, nextRisCounter]);

  const allUnitsAssignedForDispatch = useMemo(() => {
    return units.every((u) => {
      if (u.highLevelSource === "external") {
        return Boolean(
          u.borrowedLendingOffice?.trim() &&
          u.borrowedPlateNo?.trim() &&
          u.borrowedDriverName?.trim()
        );
      }
      if (u.highLevelSource === "capitol") {
        return Boolean(
          u.borrowedLendingOffice?.trim() &&
          u.assignedVehicleId &&
          u.assignedDriverId
        );
      }
      if (u.highLevelSource === "own") {
        return Boolean(
          u.assignedVehicleId && (u.assignedDriverId || u.roDriverName?.trim())
        );
      }
      if (u.poolSubmode === "vehicle-only") {
        return Boolean(
          u.assignedVehicleId && (u.assignedDriverId || u.roDriverName?.trim())
        );
      }
      return Boolean(u.assignedVehicleId && u.assignedDriverId);
    });
  }, [units]);

  const handleModeSwitch = (mode: WalkInCounterMode) => {
    setCounterMode(mode);
    if (mode === "civilian") {
      setUnits((prev) =>
        prev.map((u) => ({
          ...u,
          highLevelSource: "own",
          poolSubmode: "vehicle-and-driver",
          sourceType: "pgso_pool_both",
        }))
      );
    }
  };

  const validateStep = (targetStep: 1 | 2 | 3 | 4): boolean => {
    if (targetStep > 1) {
      const nextErrors: Record<string, string> = {};
      if (officeId <= 0) {
        toast.error("Select Requesting Office");
        return false;
      }
      if (counterMode === "civilian" && !civilianOrgName.trim()) {
        nextErrors.civilianOrgName = "Enter Beneficiary Organization / Barangay.";
      }
      if (!isValidPersonName(requesterName)) {
        nextErrors.requesterName =
          "Enter full name (First and Last name, e.g. Juan Dela Cruz).";
      }
      const cleanTo = travelOrderNo.trim();
      if (counterMode === "with-to") {
        if (!cleanTo || cleanTo.length < 4) {
          nextErrors.travelOrderNo =
            "Enter a valid Travel Order No. (minimum 4 characters, e.g. TO-2026-0435).";
        } else if (
          cleanTo.length > 60 ||
          !/^[A-Za-z0-9][A-Za-z0-9\-/_.\s]{2,59}$/.test(cleanTo) ||
          !/\d/.test(cleanTo)
        ) {
          nextErrors.travelOrderNo =
            "Enter a valid Travel Order No. containing letters and numbers (e.g. TO-2026-0435).";
        }
      } else if (counterMode === "civilian" && cleanTo && (cleanTo.length < 4 || cleanTo.length > 60)) {
        nextErrors.travelOrderNo = "Enter a valid GO Endorsement Memo No. (4 to 60 characters).";
      }
      if (counterMode === "with-to" && !toScan?.fileId) {
        nextErrors.toScan =
          "Attach the scanned signed Travel Order before proceeding to Step 2.";
      } else if (counterMode === "civilian" && !toScan?.fileId) {
        nextErrors.toScan =
          "Attach the signed Governor's Endorsement Memo scan before proceeding to Step 2.";
      }
      if (counterMode === "urgent-no-to" && (!urgentReason.trim() || urgentReason.trim().length < 5)) {
        nextErrors.urgentReason = "Enter Urgent Dispatch Reason (minimum 5 characters).";
      }
      if (!destination.trim() || destination.trim().length < 3 || destination.trim().length > 200) {
        nextErrors.destination = "Enter destination route (3 to 200 characters).";
      }
      if (!purpose.trim() || purpose.trim().length < 5) {
        nextErrors.purpose = "Enter specific mission purpose (minimum 5 characters).";
      }
      if (departureDate && returnDate && returnDate < departureDate) {
        nextErrors.schedule = "Return date cannot be earlier than departure date.";
      } else if (
        departureDate &&
        returnDate &&
        departureDate === returnDate &&
        departureTime &&
        returnTime &&
        returnTime <= departureTime
      ) {
        nextErrors.schedule = "Return time must be later than departure time for same-day travel.";
      }

      const firstErrKey = Object.keys(nextErrors)[0];
      setStep1Errors(firstErrKey ? { [firstErrKey]: nextErrors[firstErrKey] } : {});
      if (firstErrKey) {
        toast.error(nextErrors[firstErrKey]);
        const el = document.getElementById(`walkin-field-${firstErrKey}`);
        el?.focus();
        return false;
      }
    }

    if (targetStep > 2) {
      if (!allUnitsAssignedForDispatch) {
        toast.error("Complete vehicle & driver details for every unit in Step 2");
        return false;
      }
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        const unitNum = i + 1;
        if (u.highLevelSource === "external") {
          if (!isValidOfficeOrAgencyName(u.borrowedLendingOffice || "")) {
            toast.error(`Unit #${unitNum}: Enter full lending office or agency name (e.g. DPWH Camarines Norte).`);
            return false;
          }
          if (!isValidPlateNumber(u.borrowedPlateNo || "")) {
            toast.error(`Unit #${unitNum}: Enter a valid plate number with letters and numbers (e.g. SAA-1021).`);
            return false;
          }
          if (u.borrowedModel && !isValidVehicleModel(u.borrowedModel)) {
            toast.error(`Unit #${unitNum}: Enter full vehicle make & model (e.g. Mitsubishi Strada 4x4).`);
            return false;
          }
          if (!isValidPersonName(u.borrowedDriverName || "")) {
            toast.error(`Unit #${unitNum}: Enter driver's full name (First and Last name, e.g. Danilo Ramos).`);
            return false;
          }
        }
        if (
          (u.highLevelSource === "own" ||
            (u.highLevelSource === "pool" && u.poolSubmode === "vehicle-only")) &&
          u.roDriverName &&
          !isValidPersonName(u.roDriverName)
        ) {
          toast.error(`Unit #${unitNum}: Enter staff driver's full name (First and Last name).`);
          return false;
        }
      }
    }

    if (targetStep > 3) {
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.noFuelNeeded && !isPositiveFuelLiters(u.allocatedFuelLiters || "")) {
          toast.error(`Unit #${i + 1}: Enter a valid fuel quantity between 0.1 and 5,000 liters.`);
          return false;
        }
      }
    }

    return true;
  };

  const handleGoToStep = (nextStep: 1 | 2 | 3 | 4) => {
    if (nextStep > step && !validateStep(nextStep)) return;
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleUpdateUnit = (uid: string, patch: Partial<WalkInUnitDraft>) => {
    setUnits((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...patch } : u)));
  };

  const handleAddUnit = () => {
    if (units.length >= effectiveMaxConvoy) {
      toast.info(
        `Maximum of ${effectiveMaxConvoy} convoy unit${effectiveMaxConvoy === 1 ? "" : "s"} per Travel Order under current PGSO settings`
      );
      return;
    }
    setUnits((prev) => [...prev, createEmptyUnit(baselineLiters, "own")]);
  };

  const handleRemoveUnit = (uid: string) => {
    if (units.length <= 1) return;
    setUnits((prev) => prev.filter((u) => u.uid !== uid));
  };

  const handleSubmitCounter = (
    disposition: "print-pending" | "issued" | "emergency"
  ) => {
    if (!validateStep(4)) return;

    if (disposition === "issued" && (!headSigned || !execSigned)) {
      toast.error(
        "Verify both physical RO Head and Governor / PA signatures first"
      );
      return;
    }

    setPendingDisposition(disposition);
  };

  const executeConfirmedCounterSubmit = async () => {
    if (!pendingDisposition) return;
    const disposition = pendingDisposition;

    const immediateDispatch =
      disposition === "issued" || disposition === "emergency";
    const isEmergency =
      counterMode === "urgent-no-to" || disposition === "emergency";

    const primarySource = units[0]?.sourceType;
    const derivedRequestType =
      units.length > 1
        ? ("convoy" as const)
        : isEmergency && !travelOrderNo.trim()
          ? ("emergency" as const)
          : primarySource === "borrowed_external" ||
            primarySource === "capitol_borrowed"
            ? ("borrowed_unit" as const)
            : primarySource === "own_vehicle" ||
              primarySource === "ro_vehicle_pgso_driver"
              ? ("own_vehicle" as const)
              : ("pgso_pool" as const);

    try {
      setIsSubmitting(true);
      const res = await createWalkInRequestAction({
        isWalkIn: true,
        approvalMode,
        isCivilianLending: counterMode === "civilian",
        civilianOrgName:
          counterMode === "civilian" ? civilianOrgName.trim() : undefined,
        civilianRepContact:
          counterMode === "civilian" ? civilianRepContact.trim() : undefined,
        urgentReason:
          counterMode === "urgent-no-to" ? urgentReason.trim() : undefined,
        approvingAuthority,
        allowanceBasis,
        travelOrderFileId:
          counterMode !== "civilian" ? toScan?.fileId : undefined,
        goEndorsementMemoFileId:
          counterMode === "civilian" ? toScan?.fileId : undefined,
        headSigned: headSigned || immediateDispatch,
        execSigned: execSigned || disposition === "issued",
        officeId,
        requesterName: requesterName.trim(),
        purpose: purpose.trim(),
        destination: destination.trim(),
        departureDate,
        departureTime,
        returnDate,
        returnTime,
        passengerCount,
        passengerNames: passengerNames.trim() || requesterName.trim(),
        requestType: derivedRequestType,
        travelOrderNo:
          counterMode === "urgent-no-to"
            ? undefined
            : travelOrderNo.trim() || undefined,
        trackingSlipNo: trackingSlipNo.trim() || undefined,
        estimatedFuelLiters: fuelMetrics.totalLiters.toFixed(1),
        fuelType: units[0]?.fuelType || "Diesel",
        isEmergency,
        immediateDispatch,
        convoyUnits: units.map((u) => ({
          sourceType: u.sourceType,
          assignedVehicleId: u.assignedVehicleId,
          assignedDriverId: u.assignedDriverId,
          relayDriverId: u.relayDriverId,
          roDriverName: u.roDriverName,
          borrowedLendingOffice: u.borrowedLendingOffice,
          borrowedPlateNo: u.borrowedPlateNo,
          borrowedModel: u.borrowedModel,
          borrowedDriverName: u.borrowedDriverName,
          borrowedAgreementFileId: u.borrowedAgreementFileId,
          borrowedOrcrFileId: u.borrowedOrcrFileId,
          borrowedDriverLicenseFileId: u.borrowedDriverLicenseFileId,
          allocatedFuelLiters: u.noFuelNeeded
            ? "0.0"
            : u.allocatedFuelLiters || "0.0",
          fuelType: u.fuelType || "Diesel",
          chargeTo: u.chargeTo,
          noFuelNeeded: u.noFuelNeeded,
        })),
      });

      if (!res.success) {
        toast.error("Counter Encoding Failed", {
          description: res.error || "Unable to save counter request.",
        });
        return;
      }

      const vehicleSummary = units.map((u) => {
        if (u.highLevelSource === "external") {
          return `${u.borrowedPlateNo || "External"} (${u.borrowedModel || "Borrowed"})`;
        }
        const v = liveOptions.vehicles.find((item) => item.id === u.assignedVehicleId);
        return v ? `${v.plateNo} (${v.brand} ${v.model})` : "Pool Vehicle";
      });

      const driverSummary = units.map((u) => {
        if (u.highLevelSource === "external") {
          return u.borrowedDriverName || "External Driver";
        }
        if (
          u.highLevelSource === "own" ||
          (u.highLevelSource === "pool" && u.poolSubmode === "vehicle-only")
        ) {
          const dMatch = liveOptions.drivers.find((item) => item.id === u.assignedDriverId);
          return u.roDriverName || dMatch?.fullName || "Assigned Driver";
        }
        const d = liveOptions.drivers.find((item) => item.id === u.assignedDriverId);
        const rel = liveOptions.drivers.find((item) => item.id === u.relayDriverId);
        return d
          ? rel
            ? `${d.fullName} + Relief: ${rel.fullName}`
            : d.fullName
          : "Assigned PGSO Driver";
      });

      setDoneSummary({
        primaryIdentifier: res.primaryIdentifier || res.requestNumber || "",
        requestNumbers:
          res.requestNumbers && res.requestNumbers.length > 0
            ? res.requestNumbers
            : res.requestNumber
              ? [res.requestNumber]
              : [],
        tripTicketNumbers: res.tripTicketNumbers || [],
        risNumbers: res.risNumbers || [],
        travelOrderNo: travelOrderNo.trim(),
        isUrgent: isEmergency,
        isCivilian: counterMode === "civilian",
        vehicleSummary,
        driverSummary,
        totalLiters: fuelMetrics.totalLiters,
        totalCost: fuelMetrics.totalCost,
        immediateDispatched: immediateDispatch && (res.risNumbers?.length || 0) > 0,
      });

      setPendingDisposition(null);
      toast.success(res.message || "Counter request saved");
    } catch (err: unknown) {
      setPendingDisposition(null);
      toast.error("Submission Error", {
        description:
          err instanceof Error ? err.message : "Unexpected network or database error.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (doneSummary) {
    return (
      <WalkinCompletionView
        summary={doneSummary}
        onEncodeAnother={() => {
          setDoneSummary(null);
          setStep(1);
          setTravelOrderNo("");
          setPurpose("");
          setDestination("");
          setToScan(null);
          setHeadSigned(false);
          setExecSigned(false);
          setUnits([createEmptyUnit(baselineLiters, "own")]);
        }}
      />
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header matching 03-ttp-walkin-request.html */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/trip-tickets"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-2xs"
            >
              <ArrowLeft className="size-3.5 text-muted-foreground" />
              <span>Back to Queue</span>
            </Link>
            <Badge variant="outline" className="text-[11px] font-mono">
              Next RIS: #{nextRisCounter}
            </Badge>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            New Walk-In / Counter Request
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Exact 4-step workflow matching RO New Request: Mode &amp; Auth, Trip Ticket (Convoy &amp; Pool), Fuel (RIS), and Counter Action.
          </p>
        </div>
      </div>

      {/* 4-Step Visual Progress Stepper */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-xs">
        <div className="relative grid grid-cols-4 gap-2 max-w-4xl mx-auto">
          <div
            aria-hidden="true"
            className="hidden sm:block absolute top-5 left-[12.5%] right-[12.5%] h-0.5 bg-border z-0"
          />
          <div
            aria-hidden="true"
            className="hidden sm:block absolute top-5 left-[12.5%] h-0.5 bg-primary z-0 transition-all duration-300"
            style={{ width: `${(((step - 1) / 3) * 75).toFixed(2)}%` }}
          />
          {STEPS.map((s) => {
            const isCompleted = s.id < step;
            const isCurrent = s.id === step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleGoToStep(s.id)}
                className="relative z-10 flex flex-col items-center text-center gap-2 cursor-pointer group"
              >
                <div
                  className={`size-10 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${isCompleted || isCurrent
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-card text-muted-foreground border-border group-hover:border-primary/40"
                    } ${isCurrent ? "ring-4 ring-primary/20" : ""}`}
                >
                  {isCompleted ? <Check className="size-4" /> : s.id}
                </div>
                <span
                  className={`text-xs leading-tight ${isCompleted || isCurrent
                    ? "font-bold text-primary"
                    : "font-semibold text-muted-foreground"
                    }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1 */}
      {step === 1 && (
        <section className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <FileText className="size-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    Step 1: Walk-In Type &amp; Authorization Basis
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Select counter scenario, requesting office, authorized passengers, and route destination.
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs font-semibold">
                {counterMode === "with-to"
                  ? "Standard Office Walk-In"
                  : counterMode === "urgent-no-to"
                    ? "Urgent / Skip TO First"
                    : "Civilian / Public Lending"}
              </Badge>
            </div>

            {/* 3 Counter Mode Radio Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {[
                {
                  id: "with-to" as const,
                  title: "1. Office Walk-In (With TO)",
                  pill: "Standard",
                  pillCls: "bg-primary/10 text-primary",
                  desc: "Office brings a signed Travel Order (or physical TT/RIS packet) for encoding, printing, or RIS # issuance.",
                  icon: FileText,
                },
                {
                  id: "urgent-no-to" as const,
                  title: "2. Urgent / Skip TO First",
                  pill: "TO Follows",
                  pillCls: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
                  desc: "Proceed to TT & RIS without TO. Print for RO Head + GO/PA signatures, or issue urgent release (Follow-Up TO Due).",
                  icon: Siren,
                },
                {
                  id: "civilian" as const,
                  title: "3. Civilian / Public Lending",
                  pill: "GO Memo",
                  pillCls: "bg-muted text-muted-foreground",
                  desc: "Barangay, school, or NGO lending with GO Endorsement Memo. Assigns PGSO Pool vehicle/driver (CIV-YY-NNNN).",
                  icon: HandHeart,
                },
              ].map((m) => {
                const active = counterMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleModeSwitch(m.id)}
                    className={`rounded-xl p-4 text-left transition-all space-y-1.5 cursor-pointer ${active
                      ? "border-2 border-primary bg-primary/5 shadow-2xs"
                      : "border border-border bg-card hover:border-primary/40"
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground">
                        {m.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${m.pillCls}`}
                      >
                        {m.pill}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {m.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Office & Auto Control No */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border/70">
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Requesting Provincial Office{" "}
                  <span className="text-destructive">*</span>
                </label>
                <OfficeComboboxField
                  offices={options.offices}
                  value={officeId}
                  onChange={(id) => setOfficeId(id)}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  System Trip Ticket Control No. (Auto)
                </label>
                <div className="h-9 px-3 rounded-lg border border-border bg-muted/40 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-primary">
                    {officeShort}-{yearShort}-XXXX
                  </span>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    {counterMode === "civilian" ? "GO Endorsed" : "Assigned per Office"}
                  </span>
                </div>
              </div>
            </div>

            {counterMode === "civilian" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border/70">
                <div className="space-y-1">
                  <label
                    htmlFor="walkin-field-civilianOrgName"
                    className={`block text-xs font-bold mb-1 ${
                      step1Errors.civilianOrgName ? "text-destructive" : "text-foreground"
                    }`}
                  >
                    Beneficiary Organization / Barangay{" "}
                    <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="walkin-field-civilianOrgName"
                    value={civilianOrgName}
                    aria-invalid={Boolean(step1Errors.civilianOrgName)}
                    onChange={(e) => {
                      setCivilianOrgName(e.target.value);
                      if (step1Errors.civilianOrgName) {
                        setStep1Errors((prev) => ({ ...prev, civilianOrgName: "" }));
                      }
                    }}
                    placeholder="e.g. Brgy. Camambugan Senior Citizens"
                    className={`h-9 text-xs ${
                      step1Errors.civilianOrgName
                        ? "border-destructive focus-visible:ring-destructive"
                        : ""
                    }`}
                  />
                  {step1Errors.civilianOrgName && (
                    <p className="text-xs text-destructive font-medium">
                      {step1Errors.civilianOrgName}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5">
                    Representative &amp; Contact No.
                  </label>
                  <Input
                    value={civilianRepContact}
                    onChange={(e) => setCivilianRepContact(e.target.value)}
                    placeholder="e.g. Punong Brgy. Villamor • 0917-555-0192"
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            )}

            {counterMode === "urgent-no-to" && (
              <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Urgent Dispatch Without Travel Order &mdash; Deadline: End of Next Working Day
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                    Pending Follow-Up TO
                  </span>
                </div>
                <Input
                  id="walkin-field-urgentReason"
                  value={urgentReason}
                  aria-invalid={Boolean(step1Errors.urgentReason)}
                  onChange={(e) => {
                    setUrgentReason(e.target.value);
                    if (step1Errors.urgentReason) {
                      setStep1Errors((prev) => ({ ...prev, urgentReason: "" }));
                    }
                  }}
                  placeholder="Flash flood emergency response — formal TO being routed separately..."
                  className={`h-9 text-xs bg-background ${
                    step1Errors.urgentReason
                      ? "border-destructive focus-visible:ring-destructive"
                      : ""
                  }`}
                />
                {step1Errors.urgentReason && (
                  <p className="text-xs text-destructive font-medium">
                    {step1Errors.urgentReason}
                  </p>
                )}
              </div>
            )}

            {/* Auth Doc Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {counterMode !== "urgent-no-to" && (
                <div className="space-y-1">
                  <label
                    htmlFor="walkin-field-travelOrderNo"
                    className={`block text-xs font-bold mb-1 ${
                      step1Errors.travelOrderNo ? "text-destructive" : "text-foreground"
                    }`}
                  >
                    {counterMode === "civilian"
                      ? "GO Endorsement Memo No."
                      : "Travel Order No."}{" "}
                    {counterMode === "with-to" && (
                      <span className="text-destructive">*</span>
                    )}
                  </label>
                  <Input
                    id="walkin-field-travelOrderNo"
                    value={travelOrderNo}
                    aria-invalid={Boolean(step1Errors.travelOrderNo)}
                    onChange={(e) => {
                      setTravelOrderNo(e.target.value);
                      if (step1Errors.travelOrderNo) {
                        setStep1Errors((prev) => ({ ...prev, travelOrderNo: "" }));
                      }
                    }}
                    onBlur={() => {
                      if (counterMode === "with-to") {
                        const clean = travelOrderNo.trim();
                        if (!clean || clean.length < 4) {
                          setStep1Errors((prev) => ({
                            ...prev,
                            travelOrderNo:
                              "Enter a valid Travel Order No. (min 4 characters, e.g. TO-2026-0435).",
                          }));
                        } else if (
                          clean.length > 60 ||
                          !/^[A-Za-z0-9][A-Za-z0-9\-/_.\s]{2,59}$/.test(clean)
                        ) {
                          setStep1Errors((prev) => ({
                            ...prev,
                            travelOrderNo:
                              "Travel Order No. may only contain letters, numbers, hyphens, or slashes.",
                          }));
                        }
                      }
                    }}
                    placeholder="TO-2026-0435"
                    className={`h-9 text-xs font-mono font-bold ${
                      step1Errors.travelOrderNo
                        ? "border-destructive focus-visible:ring-destructive"
                        : ""
                    }`}
                  />
                  {step1Errors.travelOrderNo && (
                    <p className="text-xs text-destructive font-medium">
                      {step1Errors.travelOrderNo}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Approving Authority
                </label>
                <Select
                  value={approvingAuthority}
                  items={APPROVER_ITEMS}
                  onValueChange={(v) => v && setApprovingAuthority(v)}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {APPROVER_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value} className="text-xs">
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  Routing Channel
                </label>
                <Select
                  value={approvalMode}
                  items={[
                    { value: "paper", label: "Paper-Based Packet (Wet Ink)" },
                    { value: "digital", label: "Digital In-System Approval" },
                  ]}
                  onValueChange={(v) =>
                    v && setApprovalMode(v as "paper" | "digital")
                  }
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paper" className="text-xs">
                      Paper-Based Packet (Wet Ink)
                    </SelectItem>
                    <SelectItem value="digital" className="text-xs">
                      Digital In-System Approval
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  DTS Routing Slip (Optional)
                </label>
                <Input
                  value={trackingSlipNo}
                  onChange={(e) => setTrackingSlipNo(e.target.value)}
                  placeholder="DTS-2026-0412"
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            {/* Head of Party + Passenger Roster */}
            <div className="space-y-4 pt-3 border-t border-border/70">
              <div className="space-y-1">
                <label
                  htmlFor="walkin-field-requesterName"
                  className={`block text-xs font-bold mb-1 ${
                    step1Errors.requesterName ? "text-destructive" : "text-foreground"
                  }`}
                >
                  Head of Party / Official Directed to Travel{" "}
                  <span className="text-destructive">*</span>
                </label>
                <Input
                  id="walkin-field-requesterName"
                  value={requesterName}
                  aria-invalid={Boolean(step1Errors.requesterName)}
                  onChange={(e) => {
                    setRequesterName(e.target.value);
                    if (step1Errors.requesterName) {
                      setStep1Errors((prev) => ({ ...prev, requesterName: "" }));
                    }
                  }}
                  placeholder="e.g. Divine Mae S. Ponciano (Social Welfare Officer III)"
                  className={`h-9 text-xs ${
                    step1Errors.requesterName
                      ? "border-destructive focus-visible:ring-destructive"
                      : ""
                  }`}
                />
                {step1Errors.requesterName && (
                  <p className="text-xs text-destructive font-medium">
                    {step1Errors.requesterName}
                  </p>
                )}
              </div>
              <PassengerManifestField
                value={passengerNames}
                passengerCount={passengerCount}
                onChange={(names, count) => {
                  setPassengerNames(names);
                  setPassengerCount(count);
                }}
              />
            </div>

            {/* Destination + GIS Matrix */}
            <div className="pt-3 border-t border-border/70 space-y-1">
              <DestinationSearchField
                value={destination}
                error={Boolean(step1Errors.destination)}
                onChange={(val) => {
                  setDestination(val);
                  if (step1Errors.destination) {
                    setStep1Errors((prev) => ({ ...prev, destination: "" }));
                  }
                }}
                onCoordinatesChange={(lat, lon) => setRouteCoords({ lat, lon })}
                onTripTypeChange={(isRoundTrip, info) => {
                  const km = isRoundTrip
                    ? info.roundTripKm || info.distanceKm
                    : info.distanceKm;
                  const liters = (
                    isRoundTrip
                      ? info.estimatedFuelLiters.roundTrip
                      : info.estimatedFuelLiters.oneWay
                  ).toFixed(1);
                  setDistanceKm(km);
                  setBaselineLiters(liters);
                  setUnits((prev) =>
                    prev.map((u) =>
                      u.fuelManuallyEdited ? u : { ...u, allocatedFuelLiters: liters }
                    )
                  );
                }}
              />
              {step1Errors.destination && (
                <p className="text-xs text-destructive font-medium">
                  {step1Errors.destination}
                </p>
              )}
            </div>

            {/* Purpose */}
            <div className="space-y-1">
              <label
                htmlFor="walkin-field-purpose"
                className={`block text-xs font-bold mb-1 ${
                  step1Errors.purpose ? "text-destructive" : "text-foreground"
                }`}
              >
                Authorized Purpose of Travel{" "}
                <span className="text-destructive">*</span>
              </label>
              <Textarea
                id="walkin-field-purpose"
                rows={2}
                value={purpose}
                aria-invalid={Boolean(step1Errors.purpose)}
                onChange={(e) => {
                  setPurpose(e.target.value);
                  if (step1Errors.purpose) {
                    setStep1Errors((prev) => ({ ...prev, purpose: "" }));
                  }
                }}
                placeholder="State official business purpose as written on the Travel Order..."
                className={`text-xs ${
                  step1Errors.purpose
                    ? "border-destructive focus-visible:ring-destructive"
                    : ""
                }`}
              />
              {step1Errors.purpose && (
                <p className="text-xs text-destructive font-medium">
                  {step1Errors.purpose}
                </p>
              )}
            </div>

            {/* Schedule Calendar & Auto Weekend Detection */}
            <div className="space-y-1">
              <TripScheduleCalendar
                departureDate={departureDate}
                departureTime={departureTime}
                returnDate={returnDate}
                returnTime={returnTime}
                onDepartureDateChange={(d) => {
                  setDepartureDate(d);
                  if (step1Errors.schedule) {
                    setStep1Errors((prev) => ({ ...prev, schedule: "" }));
                  }
                }}
                onDepartureTimeChange={(t) => {
                  setDepartureTime(t);
                  if (step1Errors.schedule) {
                    setStep1Errors((prev) => ({ ...prev, schedule: "" }));
                  }
                }}
                onReturnDateChange={(d) => {
                  setReturnDate(d);
                  if (step1Errors.schedule) {
                    setStep1Errors((prev) => ({ ...prev, schedule: "" }));
                  }
                }}
                onReturnTimeChange={(t) => {
                  setReturnTime(t);
                  if (step1Errors.schedule) {
                    setStep1Errors((prev) => ({ ...prev, schedule: "" }));
                  }
                }}
              />
              {step1Errors.schedule && (
                <p className="text-xs text-destructive font-medium">
                  {step1Errors.schedule}
                </p>
              )}
            </div>

            {isWeekendOrBackdated && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <WarningCircle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">
                    Backdated / Weekend Trip Detected
                  </span>
                  <span className="text-[11px] opacity-90">
                    PGSO automatically attaches an audit traceability tag for weekend or retroactive counter encoding.
                  </span>
                </div>
              </div>
            )}

            {/* Travel Allowance Basis */}
            <div className="pt-3 border-t border-border/70">
              <label className="block text-xs font-bold text-foreground mb-2">
                Travel Allowance Basis
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    value: "Official Time Only (Local travel within province)",
                    title: "Official Time Only",
                    desc: "Local travel within Camarines Norte; vehicle/fuel provided, no per diem claimed.",
                  },
                  {
                    value: "Entitled to Per Diems / Allowances (COA EO 77)",
                    title: "Entitled to Per Diems / Allowances",
                    desc: "Authorized for meals/lodging reimbursements per COA Memo & EO 77.",
                  },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAllowanceBasis(opt.value)}
                    className={`flex items-start gap-2.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${allowanceBasis === opt.value
                      ? "border-primary bg-primary/5"
                      : "border-border bg-muted/30 hover:bg-muted/50"
                      }`}
                  >
                    <span
                      className={`size-4 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${allowanceBasis === opt.value
                        ? "border-primary"
                        : "border-muted-foreground/40"
                        }`}
                    >
                      {allowanceBasis === opt.value && (
                        <span className="size-2 rounded-full bg-primary" />
                      )}
                    </span>
                    <div className="text-xs">
                      <span className="font-bold text-foreground block">
                        {opt.title}
                      </span>
                      <span className="text-muted-foreground text-[11px] block mt-0.5">
                        {opt.desc}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Real Upload Button: Signed TO / Paper Packet / GO Memo */}
            <div id="walkin-field-toScan" className="pt-3 border-t border-border/70 space-y-1.5">
              <WalkinFileUploadBox
                required={counterMode === "with-to" || counterMode === "civilian"}
                label={
                  counterMode === "civilian"
                    ? "Governor's Endorsement Memo Scan"
                    : "Supporting Document Scan (Signed TO / Paper Packet)"
                }
                placeholder="Attach scanned signed Travel Order, GO Memo, or Paper Packet (PDF/JPG/PNG)"
                value={toScan}
                onUploaded={(meta) => {
                  setToScan(meta);
                  if (step1Errors.toScan) {
                    setStep1Errors((prev) => ({ ...prev, toScan: "" }));
                  }
                }}
                onClear={() => setToScan(null)}
              />
              {step1Errors.toScan && (
                <p className="text-xs text-destructive font-medium">
                  {step1Errors.toScan}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <Link
              href="/trip-tickets"
              className="h-10 px-4 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center"
            >
              Cancel
            </Link>
            <Button
              type="button"
              onClick={() => handleGoToStep(2)}
              className="h-10 px-6 text-xs font-bold gap-2 cursor-pointer"
            >
              <span>Proceed to Step 2: Trip Ticket</span>
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </section>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <section className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Step 2: Driver&apos;s Trip Ticket Configuration
                </h2>
                <p className="text-xs text-muted-foreground">
                  Configure single or multi-vehicle convoy assignment, pool drivers, and compliance verification.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-md">
                {officeShort}-{yearShort}-XXXX
              </span>
            </div>

            {/* Synced Passenger Manifest Strip */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground">
                  Authorized Passengers &amp; Traveling Manifest
                </span>
                <Badge variant="outline" className="text-[11px]">
                  {passengerCount} {passengerCount === 1 ? "Passenger" : "Passengers"}
                </Badge>
              </div>
              <div className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-2">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/20 font-semibold">
                    {requesterName} (Lead)
                  </span>
                  {(passengerNames || "")
                    .split(",")
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((pax, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-md bg-card border border-border font-medium text-foreground"
                      >
                        {pax}
                      </span>
                    ))}
                </div>
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-t border-border/60 text-[11px] text-muted-foreground">
                  <span>
                    Names automatically populate signature lines on the COA Driver&apos;s Trip Ticket.
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer self-start sm:self-auto"
                  >
                    Manage Roster in Step 1
                  </button>
                </div>
              </div>
            </div>

            {/* Convoy Units */}
            <div className="space-y-5">
              {units.map((unit, idx) => {
                const siblingVehicleIds = new Set(
                  units
                    .filter((other) => other.uid !== unit.uid && other.assignedVehicleId)
                    .map((other) => other.assignedVehicleId as number)
                );
                const siblingDriverIds = new Set(
                  units
                    .filter((other) => other.uid !== unit.uid)
                    .flatMap((other) => [other.assignedDriverId, other.relayDriverId])
                    .filter((id): id is number => typeof id === "number" && id > 0)
                );
                const unitVehicles = liveOptions.vehicles.filter(
                  (v) =>
                    v.id === unit.assignedVehicleId || !siblingVehicleIds.has(v.id)
                );
                const unitDrivers = liveOptions.drivers.filter(
                  (d) =>
                    d.id === unit.assignedDriverId ||
                    d.id === unit.relayDriverId ||
                    !siblingDriverIds.has(d.id)
                );

                return (
                  <WalkinConvoyUnitCard
                    key={unit.uid}
                    unit={unit}
                    index={idx}
                    unitCode={`${officeShort}-${yearShort}-${String(idx + 1).padStart(4, "0")}`}
                    officeId={officeId}
                    officeName={selectedOffice?.name}
                    officeShort={officeShort}
                    isCivilian={counterMode === "civilian"}
                    offices={options.offices}
                    vehicles={unitVehicles}
                    drivers={unitDrivers}
                    onChange={(patch) => handleUpdateUnit(unit.uid, patch)}
                    onRemove={
                      units.length > 1 ? () => handleRemoveUnit(unit.uid) : undefined
                    }
                  />
                );
              })}
            </div>

            {units.length < effectiveMaxConvoy && (
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="size-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                    <Car className="size-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-foreground">
                        Multi-Vehicle Convoy under Same Authorization
                      </h4>
                      <span className="text-[10px] font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                        {units.length} of {effectiveMaxConvoy} Units
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Add a companion unit (up to {effectiveMaxConvoy} units per Travel Order). Each gets its own sequential TT # and RIS #.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={handleAddUnit}
                  className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="size-4" />
                  <span>Add Companion Vehicle Unit</span>
                </Button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleGoToStep(1)}
              className="h-10 text-xs font-semibold cursor-pointer"
            >
              Back to Step 1
            </Button>
            <Button
              type="button"
              onClick={() => handleGoToStep(3)}
              className="h-10 px-6 text-xs font-bold gap-2 cursor-pointer"
            >
              <span>Proceed to Step 3: Fuel (RIS)</span>
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </section>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <section className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-5 sm:p-7 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Step 3: Fuel Requisition &amp; Issue Slip (RIS) Details
                </h2>
                <p className="text-xs text-muted-foreground">
                  Sequential RIS numbers are generated centrally by PGSO in Step 4 (one sequential RIS # per vehicle unit).
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-xs text-primary">
                Next Queue: #{nextRisCounter}
              </Badge>
            </div>

            <GisRouteMap
              destinationName={destination}
              lat={routeCoords.lat}
              lon={routeCoords.lon}
              title="RIS Fuel Requisition Route Map (GIS)"
              subtitle={`Baseline fuel (~${baselineLiters} L) anchored from Daet Capitol → ${destination || "Destination"}`}
              heightClassName="h-44 sm:h-52"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl border border-border bg-muted/25">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                  GIS Round-Trip Distance
                </span>
                <span className="text-lg font-bold font-mono text-foreground mt-0.5 block">
                  {distanceKm > 0 ? `${distanceKm.toFixed(1)} km` : "Counter Standard"}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                  Official Fuel Price
                </span>
                <span className="text-lg font-bold font-mono text-foreground mt-0.5 block">
                  ₱{fuelPriceDiesel} / L Diesel
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                  Total Requisition Amount
                </span>
                <span className="text-lg font-bold font-mono text-primary mt-0.5 block">
                  ₱
                  {fuelMetrics.totalCost.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="text-[11px] text-muted-foreground block mt-0.5">
                  {fuelMetrics.totalLiters.toFixed(1)} Liters across{" "}
                  {fuelMetrics.fueledCount} of {units.length}{" "}
                  {units.length === 1 ? "vehicle" : "vehicles"}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {units.map((u, idx) => {
                const veh = liveOptions.vehicles.find(
                  (v) => v.id === u.assignedVehicleId
                );
                const isExt = u.highLevelSource === "external";
                const risTag = risPreviewMap[idx];
                const litersNum = u.noFuelNeeded
                  ? 0
                  : parseFloat(u.allocatedFuelLiters || "0") || 0;
                const unitRate = (u.fuelType || "Diesel")
                  .toLowerCase()
                  .includes("gas")
                  ? parseFloat(fuelPriceGasoline) || 66.2
                  : parseFloat(fuelPriceDiesel) || 68.5;

                return (
                  <div
                    key={u.uid}
                    className={`p-4 sm:p-5 rounded-xl border ${u.noFuelNeeded
                      ? "border-border bg-muted/20"
                      : "border-border bg-card"
                      } space-y-4 shadow-2xs`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border/70">
                      <div className="flex items-center gap-2">
                        <GasPump className="size-4 text-amber-600" />
                        <span className="font-mono text-xs font-bold text-primary">
                          Unit #{idx + 1}
                        </span>
                        <span className="text-xs font-bold text-foreground">
                          {veh
                            ? `${veh.plateNo} — ${veh.brand} ${veh.model}`
                            : u.borrowedPlateNo || "Assigned Unit"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-border bg-muted/30 text-[11px] font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(u.noFuelNeeded)}
                            onChange={(e) =>
                              handleUpdateUnit(u.uid, {
                                noFuelNeeded: e.target.checked,
                              })
                            }
                            className="size-3.5 accent-primary cursor-pointer"
                          />
                          <span>No Fuel Needed / Skip RIS</span>
                        </label>
                        <span
                          className={`px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold border ${!risTag
                            ? "bg-muted text-muted-foreground border-border"
                            : risTag === "IRP HOLD"
                              ? "bg-amber-50 text-amber-800 border-amber-300"
                              : "bg-primary/10 text-primary border-primary/20"
                            }`}
                        >
                          {!risTag
                            ? "No RIS Issued (0 L)"
                            : risTag === "IRP HOLD"
                              ? "RIS Held (Pending IRP)"
                              : `RIS on Issue: ${risTag}`}
                        </span>
                      </div>
                    </div>

                    {u.noFuelNeeded ? (
                      <div className="p-3.5 rounded-lg border border-dashed border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          <strong className="text-foreground">
                            Fuel Withdrawn: None (Tank Already Sufficient)
                          </strong>{" "}
                          &mdash; Only the Trip Ticket will be issued (0 sequential RIS numbers consumed).
                        </span>
                        <span className="font-mono font-bold text-foreground shrink-0">
                          0.0 L &bull; ₱0.00
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-foreground mb-1.5">
                              Fuel Type <span className="text-destructive">*</span>
                            </label>
                            {!isExt && veh ? (
                              <div className="relative">
                                <Input
                                  readOnly
                                  value={u.fuelType || veh.fuelType || "Diesel"}
                                  className="h-9 pr-24 bg-muted/60 text-xs font-bold cursor-not-allowed"
                                />
                                <span className="absolute right-2 top-2 text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                                  Auto-Locked
                                </span>
                              </div>
                            ) : (
                              <Select
                                value={u.fuelType || "Diesel"}
                                items={FUEL_TYPE_ITEMS}
                                onValueChange={(v) =>
                                  v && handleUpdateUnit(u.uid, { fuelType: v })
                                }
                              >
                                <SelectTrigger className="h-9 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {FUEL_TYPE_ITEMS.map((item) => (
                                    <SelectItem
                                      key={item.value}
                                      value={item.value}
                                      className="text-xs"
                                    >
                                      {item.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <label className="block text-xs font-bold text-foreground">
                                Quantity Requested (Liters){" "}
                                <span className="text-destructive">*</span>
                              </label>
                              {distanceKm > 0 && u.fuelManuallyEdited && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const rec = (distanceKm / 8.5).toFixed(1);
                                    handleUpdateUnit(u.uid, {
                                      allocatedFuelLiters: rec,
                                      fuelManuallyEdited: false,
                                    });
                                  }}
                                  className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                                >
                                  Use Est. ({(distanceKm / 8.5).toFixed(1)} L)
                                </button>
                              )}
                            </div>
                            <Input
                              type="number"
                              min={0}
                              step="0.5"
                              value={u.allocatedFuelLiters || ""}
                              onChange={(e) =>
                                handleUpdateUnit(u.uid, {
                                  allocatedFuelLiters: e.target.value,
                                  fuelManuallyEdited: true,
                                })
                              }
                              className="h-9 font-mono text-xs font-bold"
                            />
                            {distanceKm > 0 && (
                              <p className="text-[11px] text-muted-foreground mt-1">
                                Recommended ~{(distanceKm / 8.5).toFixed(1)} L for{" "}
                                {distanceKm.toFixed(1)} km (@ 8.5 km/L) &bull; editable
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-foreground mb-1.5">
                              Charge-To Fund
                            </label>
                            <Select
                              value={u.chargeTo || "Office Budget"}
                              items={[
                                {
                                  value: "Office Budget",
                                  label: `${officeShort} Fuel Budget`,
                                },
                                {
                                  value: "PGSO Central Pool",
                                  label: "PGSO Central Pool",
                                },
                              ]}
                              onValueChange={(v) =>
                                v && handleUpdateUnit(u.uid, { chargeTo: v })
                              }
                            >
                              <SelectTrigger className="h-9 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Office Budget" className="text-xs">
                                  {officeShort} Fuel Budget
                                </SelectItem>
                                <SelectItem value="PGSO Central Pool" className="text-xs">
                                  PGSO Central Pool
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="text-right text-xs text-muted-foreground">
                          Subtotal:{" "}
                          <strong className="text-foreground font-mono">
                            ₱
                            {(litersNum * unitRate).toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </strong>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleGoToStep(2)}
              className="h-10 text-xs font-semibold cursor-pointer"
            >
              Back to Step 2
            </Button>
            <Button
              type="button"
              onClick={() => handleGoToStep(4)}
              className="h-10 px-6 text-xs font-bold gap-2 cursor-pointer"
            >
              <span>Proceed to Step 4: Counter Action</span>
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </section>
      )}

      {/* STEP 4: STACKED SUMMARY CARDS (TO + TT + RIS) + COUNTER DISPOSITION */}
      {step === 4 && (
        <section className="space-y-6">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Step 4: Final Review &amp; Counter Disposition
            </h2>
            <p className="text-xs text-muted-foreground">
              Review stacked authorization, Trip Tickets, and fuel RIS vouchers before choosing counter action.
            </p>
          </div>

          {/* Card 1: TO */}
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="size-8 sm:size-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold font-mono text-xs sm:text-sm shrink-0">
                  TO
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-foreground">
                    1. Authorization &amp; Walk-In Basis Summary
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {selectedOffice?.name || "Provincial Office"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {toScan && (
                  <Badge
                    variant="outline"
                    className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border-emerald-200"
                  >
                    Scan Attached ({toScan.filename})
                  </Badge>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep(1)}
                  className="h-8 px-2 text-primary cursor-pointer"
                >
                  <PencilSimple className="size-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[11px] text-muted-foreground block">
                  Control Reference:
                </span>
                <span className="font-bold font-mono text-primary mt-0.5 block">
                  {counterMode === "urgent-no-to"
                    ? "FOLLOW-UP TO DUE"
                    : travelOrderNo}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">
                  Destination:
                </span>
                <span className="font-semibold text-foreground mt-0.5 block truncate">
                  {destination}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">
                  Authorized Period:
                </span>
                <span className="font-medium text-foreground mt-0.5 block">
                  {departureDate} ({departureTime} &ndash; {returnTime})
                </span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">
                  Approving Authority:
                </span>
                <span className="font-medium text-foreground mt-0.5 block truncate">
                  {approvingAuthority}
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: TT */}
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="size-8 sm:size-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold font-mono text-xs sm:text-sm shrink-0">
                  TT
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-foreground">
                    2. Driver&apos;s Trip Tickets
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {units.length} {units.length === 1 ? "Unit" : "Convoy Units"} configured &bull; {passengerCount} Authorized Passengers
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep(2)}
                className="h-8 px-2 text-primary cursor-pointer"
              >
                <PencilSimple className="size-4" />
              </Button>
            </div>

            <div className="space-y-2.5 text-xs">
              {units.map((u, idx) => {
                const v = liveOptions.vehicles.find((item) => item.id === u.assignedVehicleId);
                const d = liveOptions.drivers.find((item) => item.id === u.assignedDriverId);
                const vLabel =
                  u.highLevelSource === "external"
                    ? `${u.borrowedPlateNo || "External"} — ${u.borrowedModel || "Borrowed"}`
                    : v
                      ? `${v.plateNo} — ${v.brand} ${v.model}`
                      : "Pool Vehicle";
                const dLabel =
                  u.highLevelSource === "external"
                    ? u.borrowedDriverName || "External Driver"
                    : u.highLevelSource === "own" ||
                      (u.highLevelSource === "pool" && u.poolSubmode === "vehicle-only")
                      ? u.roDriverName || d?.fullName || "Assigned Driver"
                      : d?.fullName || "Pool Driver";

                return (
                  <div
                    key={u.uid}
                    className="p-3 rounded-lg border border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono font-bold text-primary mr-2">
                        Unit #{idx + 1}
                      </span>
                      <strong className="text-foreground">{vLabel}</strong>
                    </div>
                    <span className="text-muted-foreground">
                      Driver: <strong className="text-foreground">{dLabel}</strong>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 3: RIS */}
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="size-8 sm:size-9 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold font-mono text-xs sm:text-sm shrink-0">
                  RIS
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-foreground">
                    3. Requisition and Issue Slips (RIS)
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    COA Appendix 63 fuel vouchers for partner gas station issuance
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStep(3)}
                className="h-8 px-2 text-primary cursor-pointer"
              >
                <PencilSimple className="size-4" />
              </Button>
            </div>

            <div className="p-3.5 rounded-lg border border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-bold text-foreground">
                Combined Fuel Appropriation ({units.length}{" "}
                {units.length === 1 ? "Vehicle" : "Vehicles"}):
              </span>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  {fuelMetrics.totalLiters.toFixed(1)} Liters Total
                </span>
                <span className="text-base sm:text-lg font-extrabold font-mono text-primary">
                  ₱
                  {fuelMetrics.totalCost.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Card 4: Signatory Check & Counter Disposition */}
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Buildings className="size-4 text-primary" />
                <p className="text-xs font-bold text-foreground">
                  Physical Signatory Check Before Fuel / RIS Release
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  {
                    id: "head-signed",
                    checked: headSigned,
                    onToggle: () => setHeadSigned((v) => !v),
                    title: "RO Head Signature Verified (TT + RIS Requested By)",
                    sub: "Checked when the signed physical packet is already at the counter right now.",
                  },
                  {
                    id: "exec-signed",
                    checked: execSigned,
                    onToggle: () => setExecSigned((v) => !v),
                    title: "Governor / Prov. Admin Approval Verified (RIS Approved By)",
                    sub: "Required before issuing sequential RIS # (except Emergency Release).",
                  },
                ].map((chk) => (
                  <button
                    key={chk.id}
                    type="button"
                    onClick={chk.onToggle}
                    className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start justify-between gap-2 cursor-pointer ${chk.checked
                      ? "border-primary/40 bg-primary/5"
                      : "border-border bg-card hover:bg-muted/30"
                      }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`size-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${chk.checked
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-input bg-background"
                          }`}
                      >
                        {chk.checked && <Check className="size-3" />}
                      </span>
                      <div>
                        <p className="font-semibold text-foreground">{chk.title}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {chk.sub}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono font-bold shrink-0 ${chk.checked ? "text-primary" : "text-muted-foreground"
                        }`}
                    >
                      {chk.checked ? "VERIFIED" : "VERIFY"}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {hasUnverifiedExternal && (
              <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200">
                <strong>External Unit IRP Hold:</strong> At least one unit uses an{" "}
                <strong>External Borrowed Vehicle</strong> that has not cleared PGSO
                IRP OR/CR &amp; license checks yet. Unverified External units save
                into the queue (0 RIS consumed).
              </div>
            )}

            <div className="pt-4 border-t border-border space-y-3">
              <p className="text-xs font-bold text-foreground">
                Choose Counter Disposition
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleSubmitCounter("print-pending")}
                  className="p-4 rounded-xl border border-border bg-card hover:bg-muted/50 text-left space-y-1 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">
                      Save &amp; Print for Signatures
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground">
                      0 RIS #
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Saves ticket as Pending Paper Signatures &amp; prints slips for runner. Stamp RIS # inside Review Queue when returned.
                  </p>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting || !headSigned || !execSigned}
                  onClick={() => handleSubmitCounter("issued")}
                  className="p-4 rounded-xl border-2 border-primary bg-primary hover:bg-primary/90 text-primary-foreground text-left space-y-1 transition-colors cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      Issue RIS #{nextRisCounter} &amp; Dispatch
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/20 text-white">
                      Verified Now
                    </span>
                  </div>
                  <p className="text-[11px] text-primary-foreground/85 leading-relaxed">
                    Requires both signature boxes checked above. Generates RIS # so PGSO stamps the signed paper &amp; releases fuel.
                  </p>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleSubmitCounter("emergency")}
                  className="p-4 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-left space-y-1 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      Immediate Emergency Release
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900">
                      Follow-Up Due
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Issues sequential RIS #{nextRisCounter} right away (life-safety or Sunday catch-up) until signed TO arrives.
                  </p>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleGoToStep(3)}
              className="h-10 text-xs font-semibold cursor-pointer"
            >
              Back to Step 3
            </Button>
          </div>
        </section>
      )}

      <DiscardLeaveDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title="Discard Unsaved Walk-In Request?"
        description="This walk-in Trip Ticket request has not been submitted yet. Leaving now will clear all entered details and uploaded scans."
        stayLabel="Stay on Form"
        onConfirmLeave={() => confirmDiscardAndLeave("/trip-tickets")}
        onCancel={cancelLeave}
      />

      <ConfirmationModal
        isOpen={pendingDisposition !== null}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setPendingDisposition(null);
        }}
        title={
          pendingDisposition === "issued"
            ? `Issue RIS #${nextRisCounter} & Dispatch?`
            : pendingDisposition === "emergency"
              ? `Confirm Immediate Emergency Release (RIS #${nextRisCounter})?`
              : "Save & Print Pending Walk-In Request?"
        }
        description={
          pendingDisposition === "issued"
            ? `Issue sequential RIS #${nextRisCounter} (${fuelMetrics.totalLiters.toFixed(1)} L total) and dispatch ${units.length} unit(s) for ${selectedOffice?.name || "selected office"} to ${destination}?`
            : pendingDisposition === "emergency"
              ? `Issue urgent RIS #${nextRisCounter} immediately without a final Travel Order for ${selectedOffice?.name || "selected office"} (${units.length} unit(s))? Follow-up TO will remain required.`
              : `Save this walk-in packet for ${selectedOffice?.name || "selected office"} as Pending Paper Signatures (0 RIS # consumed) so slips can be printed for signatories?`
        }
        confirmText={
          pendingDisposition === "issued"
            ? "Confirm & Issue RIS"
            : pendingDisposition === "emergency"
              ? "Confirm Emergency Release"
              : "Confirm & Save Pending"
        }
        variant={pendingDisposition === "emergency" ? "warning" : "primary"}
        isLoading={isSubmitting}
        onConfirm={executeConfirmedCounterSubmit}
      />
    </div>
  );
}
