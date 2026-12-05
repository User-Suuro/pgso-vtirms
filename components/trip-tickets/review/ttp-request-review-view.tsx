"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarBlank,
  CaretRight,
  Car,
  Check,
  CheckCircle,
  Eye,
  Printer,
  WarningCircle,
  ArrowCounterClockwise,
  XCircle,
  GasPump,
  Speedometer,
  FileText,
  UploadSimple,
  Stamp,
  SteeringWheel,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { VehicleComboboxField } from "@/components/trip-tickets/new/vehicle-combobox-field";
import { DriverComboboxField } from "@/components/trip-tickets/new/driver-combobox-field";
import { LiquidationAuditCard } from "@/components/trip-tickets/shared/liquidation-audit-card";
import { FollowUpToCard } from "@/components/trip-tickets/shared/follow-up-to-card";
import { PassengerChips } from "@/components/shared/passenger-chips";
import { DeficiencyNoticeModal } from "@/components/trip-tickets/modals/deficiency-notice-modal";
import { RejectRequestModal } from "@/components/trip-tickets/modals/reject-request-modal";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { TimeInputField } from "@/components/shared/time-input-field";
import { InteractiveTripTicketSheet } from "@/components/trip-tickets/shared/interactive-trip-ticket-sheet";
import { InteractiveRisSheet } from "@/components/trip-tickets/shared/interactive-ris-sheet";
import {
  completeTripAction,
  cancelTripTicketAction,
  dispatchTripTicketAction,
  rescheduleTripTicketAction,
  saveTripTicketDocumentAction,
} from "@/actions/trip-ticket.actions";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { formatDate, formatTime } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";
import { markQueueIdsViewed } from "@/lib/user-preferences";
import type {
  AvailableDriverOption,
  AvailableVehicleOption,
  TripRequestWithDetails,
  TripTicketDetailRecord,
} from "@/types/trip-ticket.types";

interface TtpRequestReviewViewProps {
  record: TripTicketDetailRecord;
  vehicles: AvailableVehicleOption[];
  drivers: AvailableDriverOption[];
  nextRisCounter: number;
  fuelPriceDiesel: string;
  fuelPriceGasoline: string;
  todayIso?: string;
}

type DocFocusType =
  | "to"
  | "tt"
  | "ris"
  | "memo"
  | "borrowed"
  | "borrowed_orcr"
  | "borrowed_lic"
  | null;

export function TtpRequestReviewView({
  record,
  vehicles,
  drivers,
  nextRisCounter,
  fuelPriceDiesel,
  fuelPriceGasoline,
  todayIso,
}: TtpRequestReviewViewProps) {
  const router = useRouter();
  const officeShort = getOfficeShortcut(record.requestingOffice);

  const isLiquidatedOrClosed =
    record.ticketStatus === "liquidated_closed" ||
    record.requestStatus === "liquidated";

  const isCancelledOrVoided =
    record.ticketStatus === "cancelled_pre_issuance" ||
    record.ticketStatus === "voided_post_issuance" ||
    record.requestStatus === "cancelled";

  const isAlreadyDispatchedOrClosed =
    isLiquidatedOrClosed ||
    (record.isTripTicket &&
      (record.ticketStatus === "scheduled" ||
        record.ticketStatus === "in_transit" ||
        record.ticketStatus === "completed_awaiting_liquidation" ||
        Boolean(record.ris)));

  const isEarlyPreview =
    !isAlreadyDispatchedOrClosed && record.requestStatus === "pending_executive";
  const isDeficiencyLocked =
    !isAlreadyDispatchedOrClosed && record.requestStatus === "deficiency_flagged";
  const isPaperChannel = record.approvalMode === "paper" || record.isWalkIn;

  const isPendingDispatch =
    !isAlreadyDispatchedOrClosed &&
    !isCancelledOrVoided &&
    (!record.isTripTicket ||
      record.requestStatus === "pending_executive" ||
      record.requestStatus === "pending_dispatch" ||
      record.requestStatus === "approved" ||
      record.requestStatus === "deficiency_flagged");

  const effectiveTodayIso = useMemo(() => {
    if (todayIso) return todayIso;
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
  }, [todayIso]);

  const effectiveEndDate = record.returnDate || record.departureDate;
  const isInvalidatedPastDue =
    isPendingDispatch &&
    !record.isEmergency &&
    Boolean(effectiveEndDate && effectiveTodayIso && effectiveEndDate < effectiveTodayIso);

  const isEditablePendingDispatch =
    isPendingDispatch && !isEarlyPreview && !isInvalidatedPastDue;

  // Control number derived from RO request (read-only — never edited by PGSO)
  const tripTicketNumber = useMemo(() => {
    if (record.tripTicketNumber) return record.tripTicketNumber.toUpperCase();
    const raw = (record.requestNumber || "").toUpperCase();
    if (raw.startsWith("REQ-")) {
      const suffix = raw.split("-").pop() || String(record.id).padStart(4, "0");
      return `${officeShort.toUpperCase()}-26-${suffix.padStart(4, "0")}`;
    }
    return raw;
  }, [record.tripTicketNumber, record.requestNumber, record.id, officeShort]);

  // Determine strictly whether PGSO Pool assignment is needed
  const isExternalBorrowed =
    record.requestType === "borrowed_unit" && Boolean(record.borrowedDetails?.plateNo);
  const needsPoolVehicle =
    isEditablePendingDispatch && !isExternalBorrowed && !record.vehicle;
  const needsPoolDriver =
    isEditablePendingDispatch &&
    !record.driver &&
    !record.borrowedDetails?.driverName &&
    !isExternalBorrowed;

  const [selectedVehicleId, setSelectedVehicleId] = useState<number>(
    record.vehicle?.id || 0
  );
  const [selectedDriverId, setSelectedDriverId] = useState<number>(
    record.driver?.id || 0
  );
  const [relayDriverId, setRelayDriverId] = useState<number | undefined>(
    record.relayDriver?.id || undefined
  );

  // Interactive PGSO verification checklist toggles (Paper channel requires manual physical check)
  const requiresManualToVerify =
    isPaperChannel && (!record.isEmergency || Boolean(record.travelOrderNo));
  const [verifiedTo, setVerifiedTo] = useState(false);
  const [verifiedTt, setVerifiedTt] = useState(false);
  const [verifiedRis, setVerifiedRis] = useState(false);

  const [scanFocus, setScanFocus] = useState<DocFocusType>(null);
  const [formPreviewTab, setFormPreviewTab] = useState<"tt" | "ris" | null>(null);
  const [uploadingStage, setUploadingStage] = useState<"trip_ticket" | "ris" | null>(null);
  const [isPaperStampConfirmed, setIsPaperStampConfirmed] = useState(false);
  const ttScanInputRef = useRef<HTMLInputElement | null>(null);
  const risScanInputRef = useRef<HTMLInputElement | null>(null);
  const [isDeficiencyOpen, setIsDeficiencyOpen] = useState(false);
  const [isRejectPoolOpen, setIsRejectPoolOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [rescheduleDepDate, setRescheduleDepDate] = useState(record.departureDate);
  const [rescheduleDepTime, setRescheduleDepTime] = useState(
    record.departureTime || "08:00"
  );
  const [rescheduleRetDate, setRescheduleRetDate] = useState(
    record.returnDate || record.departureDate
  );
  const [rescheduleRetTime, setRescheduleRetTime] = useState(
    record.returnTime || "17:00"
  );
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const [isDispatchConfirmOpen, setIsDispatchConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Mark incoming request as seen/viewed on mount so the TTP queue clears its NEW indicator
  useEffect(() => {
    const reqId = record.tripRequestId || record.id;
    if (reqId) {
      markQueueIdsViewed([`req-${reqId}`], "ttp");
    }
  }, [record.tripRequestId, record.id]);

  const isPoolRequest =
    record.requestType === "pgso_pool" || needsPoolVehicle || needsPoolDriver;

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || null,
    [vehicles, selectedVehicleId]
  );
  const selectedDriver = useMemo(
    () => drivers.find((d) => d.id === selectedDriverId) || null,
    [drivers, selectedDriverId]
  );

  // Live preview record reflecting any newly selected pool vehicle/driver before dispatch
  const previewRecord = useMemo<TripTicketDetailRecord>(() => {
    const resolvedVehicle =
      record.vehicle ||
      (selectedVehicle
        ? {
            id: selectedVehicle.id,
            plateNo: selectedVehicle.plateNo,
            brand: selectedVehicle.brand,
            model: selectedVehicle.model,
            vehicleType: selectedVehicle.vehicleType,
            fuelType: selectedVehicle.fuelType,
            odometerKm: selectedVehicle.odometerKm,
            fuelBalanceLiters: selectedVehicle.fuelBalanceLiters,
            assignedOffice: selectedVehicle.assignedOffice,
            status: selectedVehicle.status,
          }
        : null);

    const resolvedDriver =
      record.driver ||
      (selectedDriver
        ? {
            id: selectedDriver.id,
            fullName: selectedDriver.fullName,
            employeeId: selectedDriver.employeeId,
            contactNumber: null,
            licenseNo: selectedDriver.licenseNo || null,
            licenseType: null,
            dutyStatus: selectedDriver.dutyStatus,
          }
        : null);

    return {
      ...record,
      tripTicketNumber: record.tripTicketNumber || tripTicketNumber,
      vehicle: resolvedVehicle,
      driver: resolvedDriver,
    };
  }, [record, selectedVehicle, selectedDriver, tripTicketNumber]);

  const handleUploadPreTripScan = async (
    stage: "trip_ticket" | "ris",
    file: File | null
  ) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.error("File Too Large", {
        description: "Please upload an image or PDF scan smaller than 15 MB.",
      });
      return;
    }

    const label = stage === "trip_ticket" ? "Signed Trip Ticket" : "Signed RIS";
    const toastId = toast.loading(`Uploading ${label} scan...`, {
      description: file.name,
    });
    setUploadingStage(stage);

    try {
      const formData = new FormData();
      formData.append(
        "identifier",
        record.tripTicketNumber || record.requestNumber || record.businessIdentifier
      );
      formData.append("stage", stage);
      formData.append("documentFile", file);

      const res = await saveTripTicketDocumentAction(formData);
      toast.dismiss(toastId);

      if (res.success) {
        toast.success(`${label} Scan Attached`, {
          description: `${file.name} is now linked to this record for review.`,
        });
        router.refresh();
      } else {
        toast.error("Upload Failed", {
          description: res.error || `Could not attach ${label} scan.`,
        });
      }
    } catch (err: unknown) {
      toast.dismiss(toastId);
      toast.error("Upload Error", {
        description: err instanceof Error ? err.message : "Unexpected upload error.",
      });
    } finally {
      setUploadingStage(null);
      if (stage === "trip_ticket" && ttScanInputRef.current) {
        ttScanInputRef.current.value = "";
      }
      if (stage === "ris" && risScanInputRef.current) {
        risScanInputRef.current.value = "";
      }
    }
  };

  const activeVehicle = record.vehicle || selectedVehicle;
  const hasVehicleReady = Boolean(
    isExternalBorrowed || record.vehicle || selectedVehicle
  );
  const hasDriverReady = Boolean(
    record.borrowedDetails?.driverName || record.driver || selectedDriver
  );

  const isVehicleCompliant = useMemo(() => {
    if (isExternalBorrowed) return true;
    const vStatus = record.vehicle?.status || selectedVehicle?.status;
    if (!vStatus) return false;
    return (
      vStatus === "compliant_active" ||
      vStatus === "exempt_active" ||
      vStatus === "expiring_soon"
    );
  }, [isExternalBorrowed, record.vehicle, selectedVehicle]);

  // Read-only RO Fuel Requisition numbers
  const allocatedLitersStr =
    record.ris?.allocatedLiters ||
    record.ris?.netIssuedLiters ||
    record.estimatedFuelLiters ||
    "0.0";
  const fuelTypeLabel =
    record.ris?.fuelType ||
    record.fuelType ||
    activeVehicle?.fuelType ||
    "Diesel";
  const tankDeductionStr =
    record.ris?.tankDeductionLiters ||
    activeVehicle?.fuelBalanceLiters ||
    "0.0";

  const activeFuelRate = fuelTypeLabel.toLowerCase().includes("gas")
    ? parseFloat(fuelPriceGasoline) || 66.2
    : parseFloat(fuelPriceDiesel) || 68.5;
  const allocatedLitersNum = parseFloat(allocatedLitersStr || "0") || 0;
  const netIssuedLiters = record.ris
    ? parseFloat(record.ris.netIssuedLiters || "0") || 0
    : allocatedLitersNum;
  const displayFuelLiters = allocatedLitersNum > 0 ? allocatedLitersNum : netIssuedLiters;
  const hasTankDeduction =
    Boolean(record.ris) && Math.abs(netIssuedLiters - displayFuelLiters) >= 0.05;
  const estimatedFuelCost = (displayFuelLiters * activeFuelRate).toLocaleString(
    "en-US",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  );

  // 5-circle stepper calculation (fixed 5 steps: Submitted -> Signed -> PGSO Verify -> In Transit -> Post-Trip Audit)
  const activeStepNumber = useMemo(() => {
    if (isLiquidatedOrClosed || record.ticketStatus === "completed_awaiting_liquidation") {
      return 5;
    }
    if (!isPendingDispatch) return 4;
    if (isEarlyPreview) return 2;
    return 3;
  }, [isLiquidatedOrClosed, record.ticketStatus, isPendingDispatch, isEarlyPreview]);

  const manualVerifyCount = isPaperChannel
    ? (requiresManualToVerify ? 1 : 0) + 2
    : 0;
  const digitalAutoStampCount = !isPaperChannel ? 2 : 0;

  const checklistTotal =
    1 +
    digitalAutoStampCount +
    (needsPoolVehicle ? 1 : 0) +
    (needsPoolDriver ? 1 : 0) +
    manualVerifyCount;

  const checklistDone =
    (isVehicleCompliant ? 1 : 0) +
    (!isPaperChannel ? (isEarlyPreview ? 1 : 2) : 0) +
    (needsPoolVehicle ? (selectedVehicle ? 1 : 0) : 0) +
    (needsPoolDriver ? (selectedDriver ? 1 : 0) : 0) +
    (isPaperChannel
      ? (requiresManualToVerify && verifiedTo ? 1 : 0) +
      (verifiedTt ? 1 : 0) +
      (verifiedRis ? 1 : 0)
      : 0);

  const paperVerificationsComplete =
    !isPaperChannel ||
    ((!requiresManualToVerify || verifiedTo) && verifiedTt && verifiedRis);

  const canGenerateRis =
    isEditablePendingDispatch &&
    !isDeficiencyLocked &&
    isVehicleCompliant &&
    hasVehicleReady &&
    hasDriverReady &&
    paperVerificationsComplete;

  const categoryLabels: Record<string, string> = {
    pgso_pool: "PGSO Pool",
    own_vehicle: "Office Vehicle",
    borrowed_unit: "Borrowed Vehicle",
    convoy: "Convoy",
    emergency: "Emergency",
  };

  const convoyUnits = useMemo(
    () => record.convoyUnits || [],
    [record.convoyUnits]
  );
  const isConvoy = convoyUnits.length > 1;
  const convoyIssuedCount = convoyUnits.filter((u) => Boolean(u.risNumber)).length;

  const pageTitleIdentifier = useMemo(() => {
    if (isConvoy) {
      return convoyUnits
        .map((u, idx) =>
          idx === 0 ? u.identifier : u.identifier.split("-").pop() || u.identifier
        )
        .join(" & ");
    }
    return record.tripTicketNumber || record.businessIdentifier;
  }, [isConvoy, convoyUnits, record.tripTicketNumber, record.businessIdentifier]);

  const routingModeLabel = record.isWalkIn
    ? "Walk-In"
    : isPaperChannel
      ? "Paper"
      : "Digital";
  const channelBadge = isConvoy
    ? `Convoy (${convoyUnits.length} Units)`
    : `${routingModeLabel} • ${categoryLabels[record.requestType] || "Pool Mission"}`;

  // Supporting uploaded documents for TO / TT / RIS preview modal
  const uploadedDocs = useMemo(() => {
    const items = [
      {
        key: "to" as const,
        label: "Official Travel Order (TO)",
        refNo: record.documents.travelOrderNo || record.travelOrderNo || "Pending Ref",
        fileName: record.documents.travelOrderFileName,
        url: record.documents.travelOrderFileUrl,
      },
      {
        key: "tt" as const,
        label: "Driver's Trip Ticket (TT)",
        refNo: record.documents.tripTicketNumber || tripTicketNumber,
        fileName: record.documents.tripTicketFileName,
        url: record.documents.tripTicketFileUrl,
      },
      {
        key: "ris" as const,
        label: "Requisition & Issue Slip (RIS)",
        refNo: record.documents.risNumber || `Next Queue #${nextRisCounter}`,
        fileName: record.documents.risFileName,
        url: record.documents.risFileUrl,
      },
      ...(record.documents.goEndorsementMemoFileUrl
        ? [
          {
            key: "memo" as const,
            label: "GO Endorsement Memo",
            refNo: record.travelOrderNo || "Public Lending",
            fileName: record.documents.goEndorsementMemoFileName,
            url: record.documents.goEndorsementMemoFileUrl,
          },
        ]
        : []),
      ...(record.documents.borrowedAgreementFileUrl
        ? [
          {
            key: "borrowed" as const,
            label: "Borrowed Consent / MOA",
            refNo: record.borrowedDetails?.lendingOffice || "N/A",
            fileName: record.documents.borrowedAgreementFileName,
            url: record.documents.borrowedAgreementFileUrl,
          },
        ]
        : []),
      ...(record.documents.borrowedOrcrFileUrl
        ? [
          {
            key: "borrowed_orcr" as const,
            label: "External LTO OR/CR",
            refNo: record.borrowedDetails?.plateNo || "N/A",
            fileName: record.documents.borrowedOrcrFileName,
            url: record.documents.borrowedOrcrFileUrl,
          },
        ]
        : []),
      ...(record.documents.borrowedDriverLicenseFileUrl
        ? [
          {
            key: "borrowed_lic" as const,
            label: "External Driver License",
            refNo: record.borrowedDetails?.driverName || "N/A",
            fileName: record.documents.borrowedDriverLicenseFileName,
            url: record.documents.borrowedDriverLicenseFileUrl,
          },
        ]
        : []),
    ];
    return items;
  }, [record, tripTicketNumber, nextRisCounter]);

  const requestAdapter: TripRequestWithDetails = useMemo(
    () => ({
      id: record.tripRequestId || record.id,
      requestNumber: record.requestNumber,
      requestType: record.requestType,
      officeId: null,
      requestingOffice: record.requestingOffice,
      requesterName: record.requesterName,
      purpose: record.purpose,
      destination: record.destination,
      departureDate: record.departureDate,
      departureTime: record.departureTime || null,
      returnDate: record.returnDate,
      returnTime: record.returnTime || null,
      passengerCount: record.passengerCount,
      passengerNames: record.passengerNames || null,
      requestedVehicleId: record.vehicle?.id || null,
      requestedDriverId: record.driver?.id || null,
      borrowedLendingOffice: record.borrowedDetails?.lendingOffice || null,
      borrowedPlateNo: record.borrowedDetails?.plateNo || null,
      borrowedModel: record.borrowedDetails?.model || null,
      borrowedDriverName: record.borrowedDetails?.driverName || null,
      travelOrderNo: record.travelOrderNo || null,
      trackingSlipNo: record.trackingSlipNo || null,
      estimatedFuelLiters: allocatedLitersStr,
      fuelType: fuelTypeLabel,
      isWalkIn: record.isWalkIn,
      isEmergency: record.isEmergency,
      status: record.requestStatus,
      deficiencyReason: record.deficiencyReason || null,
      deficiencyRemarks: record.deficiencyRemarks || null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }),
    [record, allocatedLitersStr, fuelTypeLabel]
  );

  const handleApproveAndIssueRis = async () => {
    try {
      setIsSubmitting(true);
      const res = await dispatchTripTicketAction({
        requestId: record.tripRequestId || record.id,
        travelOrderNo: record.travelOrderNo || undefined,
        tripTicketNumber,
        vehicleId: isExternalBorrowed ? 0 : selectedVehicleId,
        driverId: isExternalBorrowed && !selectedDriverId ? 0 : selectedDriverId,
        relayDriverId,
        allocatedLiters: allocatedLitersStr,
        fuelType: fuelTypeLabel,
        depotSource: "Partner Gas Station",
        tankDeductionLiters: tankDeductionStr,
        remarks: "",
      });

      if (res.success) {
        toast.success(`RIS #${nextRisCounter} & Trip Ticket Issued`, {
          description:
            res.message || `Trip Ticket ${tripTicketNumber} approved for dispatch.`,
        });
        router.push(
          `/trip-tickets/${encodeURIComponent(res.tripTicketNumber || tripTicketNumber)}`
        );
        router.refresh();
      } else {
        toast.error("Approval & Dispatch Failed", {
          description: res.error || "Unable to issue Trip Ticket and RIS.",
        });
      }
    } catch (err: unknown) {
      toast.error("Submission Error", {
        description:
          err instanceof Error ? err.message : "Unexpected error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setRescheduleError(null);
    if (!record.isTripTicket) return;

    if (rescheduleRetDate < rescheduleDepDate) {
      setRescheduleError("Return date cannot be earlier than departure date.");
      return;
    }
    if (
      rescheduleRetDate === rescheduleDepDate &&
      rescheduleRetTime <= rescheduleDepTime
    ) {
      setRescheduleError(
        "Return time must be later than departure time for same-day travel."
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await rescheduleTripTicketAction({
        tripTicketId: record.id,
        departureDate: rescheduleDepDate,
        departureTime: rescheduleDepTime,
        returnDate: rescheduleRetDate,
        returnTime: rescheduleRetTime,
      });
      if (!res.success) {
        setRescheduleError(res.error || "Unable to reschedule Trip Ticket.");
        toast.error("Reschedule Failed", { description: res.error });
        return;
      }
      toast.success("Schedule Updated", { description: res.message });
      setIsRescheduleOpen(false);
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkReturned = async () => {
    if (!record.isTripTicket) return;
    try {
      setIsSubmitting(true);
      const res = await completeTripAction(record.id);
      if (res.success) {
        toast.success("Mission Returned", {
          description: "Ready for Post-Trip Liquidation Audit.",
        });
        router.push(
          `/trip-tickets/liquidate/${encodeURIComponent(
            record.tripTicketNumber || record.businessIdentifier
          )}`
        );
      } else {
        toast.error("Update Failed", { description: res.error });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmVoid = async () => {
    try {
      setIsSubmitting(true);
      if (record.isTripTicket) {
        const res = await cancelTripTicketAction(
          record.id,
          "Cancelled by PGSO TTP officer during review."
        );
        if (res.success) {
          toast.success("Trip Ticket Cancelled");
          router.push("/trip-tickets");
        } else {
          toast.error("Cancel Failed", { description: res.error });
        }
      } else {
        setIsCancelConfirmOpen(false);
        setIsDeficiencyOpen(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const topStatus = isCancelledOrVoided
    ? {
      label: "Cancelled / Voided",
      cls: "bg-muted text-muted-foreground border-border",
      dot: "bg-muted-foreground",
    }
    : isInvalidatedPastDue
      ? {
        label: "Invalidated • Past Travel Date",
        cls: "bg-destructive/10 text-destructive border-destructive/30",
        dot: "bg-destructive",
      }
      : isLiquidatedOrClosed
        ? {
          label: "COA Audited & Closed",
          cls: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
          dot: "bg-emerald-600",
        }
        : record.ticketStatus === "completed_awaiting_liquidation"
          ? {
            label: "Awaiting Liquidation Audit",
            cls: "bg-primary/10 text-primary border-primary/25",
            dot: "bg-primary",
          }
          : record.ticketStatus === "scheduled"
            ? {
              label: "Dispatched • Scheduled",
              cls: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
              dot: "bg-emerald-600",
            }
            : record.isTripTicket
              ? {
                label: "Dispatched / In Transit",
                cls: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
                dot: "bg-emerald-600",
              }
              : record.requestStatus === "deficiency_flagged"
                ? {
                  label: "Returned with Deficiency",
                  cls: "bg-destructive/10 text-destructive border-destructive/30",
                  dot: "bg-destructive",
                }
                : isEarlyPreview
                  ? {
                    label: "Waiting GO / PA Sign-Off (View-Only)",
                    cls: "bg-primary/10 text-primary border-primary/25",
                    dot: "bg-primary",
                  }
                  : {
                    label: "Ready for PGSO Verification",
                    cls: "bg-amber-500/10 text-amber-800 border-amber-500/30",
                    dot: "bg-amber-500",
                  };

  const urgentMatch = (record.purpose || "").match(/\s*(?:—|--|-)?\s*\[Urgent:\s*([^\]]+)\]\s*$/i);
  const extractedUrgentReason = urgentMatch?.[1]?.trim() || "";
  const cleanPurpose = (record.purpose || "")
    .replace(/\s*(?:—|--|-)?\s*\[Urgent:\s*[^\]]+\]\s*$/i, "")
    .trim();

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-12 w-full">
      {/* 1. Top Navigation & Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          href="/trip-tickets"
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-2xs w-fit"
        >
          <ArrowLeft className="size-3.5 text-muted-foreground shrink-0" />
          <span>Back to Trip Tickets Queue</span>
        </Link>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium bg-card border border-border text-muted-foreground">
            <span>Next PGSO RIS Sequence:</span>
            <strong className="font-mono text-foreground font-bold">
              #{nextRisCounter}
            </strong>
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${topStatus.cls}`}
          >
            <span className={`size-2 rounded-full ${topStatus.dot}`} />
            <span>{topStatus.label}</span>
          </span>
        </div>
      </div>

      {/* 2. Request Title Header */}
      <div className="pt-3 pb-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {isConvoy ? "Convoy Request Review:" : "Request Review:"}{" "}
            <span className="font-mono text-primary">{pageTitleIdentifier}</span>
          </h1>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
            {channelBadge}
          </span>
        </div>
      </div>

      {/* 3. TWO-COLUMN WORKSPACE (Left 8: Stepper + Convoy Bar + Read-Only Sections | Right 4: Sticky Checklist + Activity Log) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 COLUMNS */}
        <div className="lg:col-span-8 space-y-5">
          {/* A. 5-Circle Progress Stepper with Connected Blue Track */}
          <section className="rounded-xl border border-border bg-card py-5 px-2 sm:px-3 shadow-2xs">
            <div className="relative grid grid-cols-5 gap-3 w-full">
              <div
                aria-hidden="true"
                className="hidden sm:block absolute top-5 left-[10%] right-[10%] h-0.5 bg-border z-0"
              />
              <div
                aria-hidden="true"
                className="hidden sm:block absolute top-5 left-[10%] h-0.5 bg-primary z-0 transition-all duration-300"
                style={{
                  width: `${(((Math.max(1, Math.min(5, activeStepNumber)) - 1) / 4) * 80).toFixed(2)}%`,
                }}
              />
              {[
                { step: 1, label: "1. Submitted / TO Attached" },
                { step: 2, label: "2. Head & GO/PA Signed" },
                { step: 3, label: "3. PGSO Verify & RIS #" },
                {
                  step: 4,
                  label:
                    record.ticketStatus === "in_transit" || activeStepNumber >= 5
                      ? "4. In Transit"
                      : "4. Ready / Dispatched",
                },
                {
                  step: 5,
                  label: isLiquidatedOrClosed
                    ? "5. Audited & Closed"
                    : "5. Post-Trip Audit",
                },
              ].map((s) => {
                const isCompleted =
                  s.step < activeStepNumber ||
                  (s.step === 4 && !isPendingDispatch) ||
                  (s.step === 5 && isLiquidatedOrClosed);
                const isCurrent = s.step === activeStepNumber && !isCompleted;
                return (
                  <div
                    key={s.step}
                    className="relative z-10 flex flex-col items-center text-center gap-2"
                  >
                    <div
                      className={`size-10 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${isCompleted
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : isCurrent
                          ? "bg-primary text-primary-foreground border-primary shadow-xs ring-4 ring-primary/20"
                          : "bg-card text-muted-foreground border-border"
                        }`}
                    >
                      {isCompleted ? <Check className="size-4" /> : s.step}
                    </div>
                    <span
                      className={`text-[11px] leading-tight ${isCurrent || isCompleted
                        ? "font-bold text-primary"
                        : "font-medium text-muted-foreground"
                        }`}
                    >
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Contextual Gate Banner (Red for Invalidated / Deficiency, Amber for Early Preview / Emergency Priority) */}
          {isInvalidatedPastDue ? (
            <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-rose-900 dark:text-rose-200 flex items-start gap-3">
              <WarningCircle className="size-5 text-destructive shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-destructive">
                  Invalidated Request &mdash; Past Travel Date ({formatDate(record.departureDate)})
                </p>
                <p className="mt-0.5 text-rose-800/90 dark:text-rose-200/90">
                  The scheduled travel date for this pending request has already passed without dispatch. Issuing an RIS or dispatching this record is locked.
                </p>
              </div>
            </div>
          ) : record.requestStatus === "deficiency_flagged" ? (
            <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-rose-900 dark:text-rose-200 flex items-start gap-3">
              <WarningCircle className="size-5 text-destructive shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-destructive">
                  Returned with Deficiency:{" "}
                  {record.deficiencyReason || "Pending Compliance"}
                </p>
                <p className="mt-0.5 text-rose-800/90 dark:text-rose-200/90">
                  {record.deficiencyRemarks ||
                    "Waiting for Requesting Office rectification before RIS release."}
                </p>
              </div>
            </div>
          ) : isEarlyPreview ? (
            <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-300 flex items-center gap-3">
              <WarningCircle className="size-5 text-amber-600 shrink-0" />
              <p className="text-xs font-bold">
                Early Preview Only &mdash; Not Editable Until Governor / Prov. Admin Signs
              </p>
            </div>
          ) : record.isEmergency &&
            (!record.travelOrderNo ||
              record.travelOrderNo === "EMERGENCY-DISPATCH-PENDING") ? (
            <FollowUpToCard
              tripRequestId={record.tripRequestId || record.id}
              currentTravelOrderNo={record.travelOrderNo}
              urgentReason={extractedUrgentReason}
              onSuccess={() => router.refresh()}
            />
          ) : record.isEmergency ? (
            <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-300 flex items-start gap-3">
              <WarningCircle className="size-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold">Emergency Dispatch Priority</p>
                <p className="mt-0.5 opacity-90">
                  Signed Follow-Up Travel Order ({record.travelOrderNo}) verified and linked.
                </p>
              </div>
            </div>
          ) : null}

          {/* Grouped Convoy Units Bar (Matches 02-ttp-request-review.html when TO has 2+ vehicles) */}
          {isConvoy && (
            <section className="rounded-xl border border-blue-200 dark:border-primary/30 bg-blue-50/40 dark:bg-primary/5 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary text-primary-foreground shrink-0">
                    Convoy Units
                  </span>
                  <p className="text-xs text-muted-foreground">
                    {convoyUnits.length} vehicles under the same Travel Order &mdash; verify
                    and generate a separate RIS number for each unit.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {convoyUnits.map((unit) => (
                  <Link
                    key={unit.id}
                    href={unit.href}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${unit.isCurrent
                      ? "bg-card border-primary ring-2 ring-primary/20 shadow-2xs"
                      : "bg-card/80 border-border hover:bg-card"
                      }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-primary">
                          {unit.identifier}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-muted text-foreground">
                          {unit.isWalkIn ? "Walk-In Counter" : "Digital Approval"}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {unit.vehicleLabel}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border ${unit.risNumber
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                        : "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                        }`}
                    >
                      {unit.risNumber ? unit.risNumber : "Needs RIS"}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* SECTION 1: TRAVEL ORDER DETAILS (100% Read-Only per 02-ttp-request-review.html) */}
          <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 font-bold text-xs">
                  TO
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    1. Travel Order (TO) Details
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Encoded by Requesting Office (Read-only for PGSO verification)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {record.isTripTicket &&
                  (record.ticketStatus === "scheduled" ||
                    record.ticketStatus === "in_transit") && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setRescheduleDepDate(record.departureDate);
                        setRescheduleDepTime(record.departureTime || "08:00");
                        setRescheduleRetDate(
                          record.returnDate || record.departureDate
                        );
                        setRescheduleRetTime(record.returnTime || "17:00");
                        setRescheduleError(null);
                        setIsRescheduleOpen(true);
                      }}
                      className="h-9 px-3 text-xs font-semibold gap-2 cursor-pointer"
                    >
                      <CalendarBlank className="size-4 text-primary" />
                      <span>Reschedule Date</span>
                    </Button>
                  )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setScanFocus("to")}
                  className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
                >
                  <Eye className="size-4 text-muted-foreground" />
                  <span>View Uploaded TO</span>
                </Button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Requesting Office
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-foreground">
                    {officeShort}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground">
                    {record.isEmergency
                      ? "Emergency Trip (Scan to follow)"
                      : record.documents.travelOrderFileName
                        ? "Requestor attached Scanned TO"
                        : "Supporting document"}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Travel Schedule
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {formatDate(record.departureDate)}
                    {record.returnDate && record.returnDate !== record.departureDate
                      ? ` – ${formatDate(record.returnDate)}`
                      : ""}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground">
                    {formatTime(record.departureTime || "08:00")} –{" "}
                    {formatTime(record.returnTime || "17:00")}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Requestor &amp; Passengers
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-foreground">
                    {record.requesterName}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground">
                    {record.passengerCount}{" "}
                    {record.passengerCount === 1 ? "Passenger" : "Passengers"}
                  </dd>
                </div>
              </dl>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 pt-4 border-t border-border/60">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Destination
                  </dt>
                  <dd className="mt-1 text-xs sm:text-sm font-medium text-foreground">
                    {record.destination}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Purpose
                  </dt>
                  <dd className="mt-1 text-xs sm:text-sm font-medium text-foreground leading-relaxed">
                    {cleanPurpose || "—"}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* SECTION 2: DRIVER'S TRIP TICKET (TT) & ASSET ASSIGNMENT */}
          <section className="rounded-xl border border-border bg-card shadow-xs overflow-visible">
            <div className="p-5 sm:p-6 border-b border-border rounded-t-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shrink-0">
                  TT
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-foreground">
                      2. Trip Ticket Details
                    </h2>
                    <Badge variant="outline" className="text-[10px] font-semibold">
                      {record.isWalkIn
                        ? "Walk-In"
                        : isPaperChannel
                          ? "Paper"
                          : "Digital"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Vehicle, Driver &amp; Passenger Details
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormPreviewTab("tt")}
                  className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <FileText className="size-4 text-primary" />
                  <span>Preview</span>
                </Button>
                {Boolean(record.documents.tripTicketFileUrl) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setScanFocus("tt")}
                    className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Eye className="size-4 text-muted-foreground" />
                    <span>View Uploaded TT</span>
                  </Button>
                )}
                {isPaperChannel && !isCancelledOrVoided && (
                  <>
                    <input
                      ref={ttScanInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        void handleUploadPreTripScan("trip_ticket", file);
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingStage === "trip_ticket"}
                      onClick={() => ttScanInputRef.current?.click()}
                      className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer border-dashed"
                      title="Optional: attach a photo or PDF scan of the physical wet-signed Trip Ticket"
                    >
                      <UploadSimple className="size-4 text-primary" />
                      <span>
                        {uploadingStage === "trip_ticket"
                          ? "Uploading..."
                          : record.documents.tripTicketFileUrl
                            ? "Replace Scan"
                            : "Attach Scan"}
                      </span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Vehicle & Driver Card Strip */}
              <div className="p-4 rounded-xl bg-muted/40 border border-border space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-10 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                      <SteeringWheel className="size-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <strong className="text-sm font-bold text-foreground truncate">
                          {record.vehicle
                            ? `${record.vehicle.plateNo} — ${record.vehicle.brand} ${record.vehicle.model}`
                            : record.borrowedDetails?.plateNo
                              ? `${record.borrowedDetails.plateNo} — ${record.borrowedDetails.model || "Borrowed Vehicle"}`
                              : selectedVehicle
                                ? `${selectedVehicle.plateNo} — ${selectedVehicle.brand} ${selectedVehicle.model}`
                                : "Awaiting PGSO Vehicle Selection"}
                        </strong>
                        {hasVehicleReady && !isExternalBorrowed && (
                          <>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                isVehicleCompliant
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                                  : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                              }`}
                            >
                              {isVehicleCompliant ? "Insured" : "Insurance Hold"}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                isVehicleCompliant
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                                  : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20"
                              }`}
                            >
                              {isVehicleCompliant ? "Registered" : "LTO Hold"}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-medium text-muted-foreground">
                          {record.driver?.fullName ||
                            record.borrowedDetails?.driverName ||
                            selectedDriver?.fullName ||
                            "Awaiting Driver Selection"}
                          {(record.driver?.licenseNo || selectedDriver?.licenseNo) && (
                            <span className="font-mono text-[11px] text-muted-foreground/80">
                              {" "}• {record.driver?.licenseNo || selectedDriver?.licenseNo}
                            </span>
                          )}
                        </span>
                        {hasDriverReady && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20">
                            Valid
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {activeVehicle && (
                    <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground shrink-0">
                      <span className="inline-flex items-center gap-1">
                        <Speedometer className="size-3.5" />
                        {(activeVehicle.odometerKm || 0).toLocaleString()} km
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GasPump className="size-3.5" />
                        {activeVehicle.fuelBalanceLiters || "0.0"} L
                      </span>
                    </div>
                  )}
                </div>

                {/* Borrowed / External Vehicle & Driver Documents Strip */}
                {(record.requestType === "borrowed_unit" ||
                  Boolean(
                    record.documents.borrowedAgreementFileUrl ||
                    record.documents.borrowedOrcrFileUrl ||
                    record.documents.borrowedDriverLicenseFileUrl
                  )) && (
                    <div className="pt-3 border-t border-border/70 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Borrowed / External Compliance Documents
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setScanFocus("borrowed")}
                          className="h-7 px-2.5 text-[11px] font-semibold gap-1 cursor-pointer"
                        >
                          <Eye className="size-3.5 text-primary" />
                          <span>View Borrowed Docs</span>
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        {[
                          {
                            key: "borrowed" as const,
                            label: "Lending Consent / Memo",
                            name: record.documents.borrowedAgreementFileName,
                            url: record.documents.borrowedAgreementFileUrl,
                          },
                          {
                            key: "borrowed_orcr" as const,
                            label: "External LTO OR/CR",
                            name: record.documents.borrowedOrcrFileName,
                            url: record.documents.borrowedOrcrFileUrl,
                          },
                          {
                            key: "borrowed_lic" as const,
                            label: "External Driver License",
                            name: record.documents.borrowedDriverLicenseFileName,
                            url: record.documents.borrowedDriverLicenseFileUrl,
                          },
                        ].map((doc) => (
                          <div
                            key={doc.label}
                            className="p-2.5 rounded-lg border border-border bg-card flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-foreground truncate">
                                {doc.label}
                              </p>
                              <p className="text-[10px] font-mono text-muted-foreground truncate">
                                {doc.name || "Not uploaded"}
                              </p>
                            </div>
                            {doc.url ? (
                              <button
                                type="button"
                                onClick={() => setScanFocus(doc.key)}
                                className="px-2 py-1 rounded bg-primary/10 text-primary text-[10px] font-bold hover:bg-primary/20 shrink-0 cursor-pointer"
                              >
                                Preview
                              </button>
                            ) : (
                              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium shrink-0">
                                Missing
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Inline Pool Vehicle & Driver Pickers ONLY when request needs PGSO assignment */}
                {isPendingDispatch && (needsPoolVehicle || needsPoolDriver) && (
                  <div className="pt-4 border-t border-border space-y-4">
                    {needsPoolVehicle && (
                      <div>
                        <label className="block text-xs font-bold text-foreground mb-1.5">
                          Assign PGSO Central Pool Vehicle{" "}
                          <span className="text-destructive">*</span>
                        </label>
                        <VehicleComboboxField
                          vehicles={vehicles}
                          value={selectedVehicleId}
                          onChange={(vId) => setSelectedVehicleId(vId)}
                          onClear={() => setSelectedVehicleId(0)}
                        />
                      </div>
                    )}

                    {needsPoolDriver && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-foreground mb-1.5">
                            Assign Primary PGSO Driver{" "}
                            <span className="text-destructive">*</span>
                          </label>
                          <DriverComboboxField
                            hideHeader
                            drivers={drivers}
                            excludeIds={relayDriverId ? [relayDriverId] : []}
                            value={selectedDriverId}
                            onChange={(dId) => {
                              setSelectedDriverId(dId);
                              if (relayDriverId === dId) {
                                setRelayDriverId(undefined);
                              }
                            }}
                            onClear={() => setSelectedDriverId(0)}
                            placeholder="Search available driver..."
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-foreground mb-1.5">
                            PGSO Decision: Add Relief / Co-Driver?
                          </label>
                          <DriverComboboxField
                            hideHeader
                            drivers={drivers}
                            excludeIds={selectedDriverId ? [selectedDriverId] : []}
                            value={relayDriverId === selectedDriverId ? undefined : relayDriverId}
                            onChange={(dId) => {
                              if (dId !== selectedDriverId) {
                                setRelayDriverId(dId);
                              }
                            }}
                            onClear={() => setRelayDriverId(undefined)}
                            placeholder="1 Driver Only (Sufficient)"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Passengers
                </p>
                <div className="mt-1.5">
                  <PassengerChips
                    raw={record.passengerNames}
                    fallbackName={record.requesterName}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3: RIS & NUMBERING */}
          <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-lg bg-amber-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  RIS
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    3. RIS &amp; Numbering
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Review fuel quantity and issue the next RIS number
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormPreviewTab("ris")}
                  className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <FileText className="size-4 text-amber-600" />
                  <span>Preview</span>
                </Button>
                {Boolean(record.documents.risFileUrl) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setScanFocus("ris")}
                    className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Eye className="size-4 text-muted-foreground" />
                    <span>View Uploaded RIS</span>
                  </Button>
                )}
                {isPaperChannel && !isCancelledOrVoided && (
                  <>
                    <input
                      ref={risScanInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        void handleUploadPreTripScan("ris", file);
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingStage === "ris"}
                      onClick={() => risScanInputRef.current?.click()}
                      className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer border-dashed"
                      title="Optional: attach a photo or PDF scan of the physical wet-signed RIS copy"
                    >
                      <UploadSimple className="size-4 text-amber-600" />
                      <span>
                        {uploadingStage === "ris"
                          ? "Uploading..."
                          : record.documents.risFileUrl
                            ? "Replace Scan"
                            : "Attach Scan"}
                      </span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {record.ris ? (
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Issued Sequential RIS Voucher
                    </span>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold border-emerald-500/40 text-emerald-700 bg-background"
                    >
                      Stamped
                    </Badge>
                  </div>
                  <div className="text-lg font-bold font-mono text-foreground">
                    {record.ris.risNumber}
                    {record.ris.risSequenceNo
                      ? ` (#${record.ris.risSequenceNo})`
                      : ""}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Issued via{" "}
                    {/motorpool.*depot/i.test(record.ris.depotSource || "")
                      ? "Partner Gas Station"
                      : record.ris.depotSource || "Partner Gas Station"}{" "}
                    on {formatDate(record.ris.issuedAt)}
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 dark:bg-amber-950/20 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Pending PGSO Sequential RIS #
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                      Unnumbered
                    </span>
                  </div>
                  <div className="text-lg font-bold italic text-foreground">
                    Next RIS: RIS-{new Date().getFullYear()}-{String(nextRisCounter).padStart(4, "0")}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Complete the checklist on the right to issue the RIS number.
                  </p>
                </div>
              )}

              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Fuel Quantity
                  </dt>
                  <dd className="mt-1 text-sm font-bold font-mono text-foreground">
                    {displayFuelLiters.toFixed(1)} Liters
                  </dd>
                  <dd className="text-xs text-muted-foreground">
                    {fuelTypeLabel}
                    {hasTankDeduction
                      ? ` • Net RIS: ${netIssuedLiters.toFixed(1)} L`
                      : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Charge To
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-foreground">
                    {officeShort}
                  </dd>
                  <dd className="text-xs text-muted-foreground">
                    Price filled at Gas Station
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {record.liquidation && (
            <LiquidationAuditCard
              liquidation={record.liquidation}
              itineraryStops={record.itineraryStops}
            />
          )}
        </div>

        {/* RIGHT 4 COLUMNS (STICKY RAIL) matching 02-ttp-request-review.html */}
        <aside className="lg:col-span-4 lg:sticky lg:top-6 space-y-5">
          {/* STICKY CARD 1: PGSO VERIFICATION CHECKLIST */}
          <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 pb-4 border-b border-border flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  PGSO Verification Checklist
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Confirm each item before issuing RIS
                </p>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border shrink-0 ${checklistDone === checklistTotal
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                  : "bg-muted text-muted-foreground border-border"
                  }`}
              >
                {checklistDone}/{checklistTotal}
              </span>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="space-y-2.5 text-xs">
                {/* Auto compliance row: Grey while unassigned, Green when auto-verified valid */}
                <div
                  className={`p-3 rounded-lg border flex items-start justify-between gap-2 ${!hasVehicleReady
                    ? "border-border bg-muted/20"
                    : isVehicleCompliant
                      ? "border-emerald-500/30 bg-emerald-500/10"
                      : "border-destructive/30 bg-destructive/10"
                    }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`size-4 rounded flex items-center justify-center shrink-0 mt-0.5 ${!hasVehicleReady
                        ? "border border-muted-foreground/40 bg-background text-muted-foreground"
                        : isVehicleCompliant
                          ? "bg-emerald-600 text-white"
                          : "bg-destructive text-white"
                        }`}
                    >
                      {hasVehicleReady && <Check className="size-3" />}
                    </div>
                    <div>
                      <p className="font-bold text-foreground">
                        {isExternalBorrowed
                          ? "Borrowed Vehicle Agreement"
                          : "Vehicle Registered & Insured"}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {activeVehicle?.plateNo ||
                          record.borrowedDetails?.plateNo ||
                          "Assign pool vehicle on the left to auto-check"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-bold shrink-0 ${!hasVehicleReady
                      ? "text-muted-foreground"
                      : isVehicleCompliant
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-destructive"
                      }`}
                  >
                    AUTO
                  </span>
                </div>

                {/* Digital Approval Automatic Sign-Off Stamps OR Early-Preview Executive Lock */}
                {!isPaperChannel && (
                  <>
                    <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="size-4 rounded bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="size-3" />
                        </span>
                        <div>
                          <p className="font-bold text-foreground">
                            RO Head Digital Stamp Recorded
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {record.requesterName}
                            {record.officeHeadApprovedAt
                              ? ` • Signed ${formatDate(record.officeHeadApprovedAt)}`
                              : " • Digitally endorsed"}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                        AUTO
                      </span>
                    </div>

                    <div
                      className={`p-3 rounded-lg border flex items-start justify-between gap-2 ${isEarlyPreview
                        ? "border-border bg-muted/30"
                        : "border-emerald-500/30 bg-emerald-500/10"
                        }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`size-4 rounded flex items-center justify-center shrink-0 mt-0.5 ${isEarlyPreview
                            ? "border border-muted-foreground/40 bg-background text-muted-foreground"
                            : "bg-emerald-600 text-white"
                            }`}
                        >
                          {!isEarlyPreview && <Check className="size-3" />}
                        </span>
                        <div>
                          <p className="font-bold text-foreground">
                            {isEarlyPreview
                              ? "Governor / Prov. Admin Digital Approval"
                              : "Governor / Prov. Admin Digital Stamp Recorded"}
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {isEarlyPreview
                              ? "Waiting in GO / PA inbox — editing & RIS locked"
                              : `${record.executiveApprovedByTitle || "Provincial Governor / PA"} signed digitally`}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold shrink-0 ${isEarlyPreview
                          ? "text-muted-foreground"
                          : "text-emerald-700 dark:text-emerald-400"
                          }`}
                      >
                        {isEarlyPreview ? "LOCKED" : "AUTO"}
                      </span>
                    </div>
                  </>
                )}

                {/* Pool assignment status indicators: Grey while pending, Green once assigned */}
                {needsPoolVehicle && (
                  <div
                    className={`p-3 rounded-lg border flex items-start justify-between gap-2 ${selectedVehicle
                      ? "border-emerald-500/30 bg-emerald-500/10"
                      : "border-border bg-muted/20"
                      }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`size-4 rounded flex items-center justify-center shrink-0 mt-0.5 ${selectedVehicle
                          ? "bg-emerald-600 text-white"
                          : "border border-muted-foreground/40 bg-background"
                          }`}
                      >
                        {selectedVehicle && <Check className="size-3" />}
                      </span>
                      <div>
                        <p className="font-bold text-foreground">
                          Assign PGSO Pool Vehicle
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {selectedVehicle
                            ? `${selectedVehicle.plateNo} — ${selectedVehicle.brand} ${selectedVehicle.model}`
                            : "Select available unit on Section 2"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${selectedVehicle
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground"
                        }`}
                    >
                      {selectedVehicle ? "Assigned" : "Assign Left"}
                    </span>
                  </div>
                )}

                {needsPoolDriver && (
                  <div
                    className={`p-3 rounded-lg border flex items-start justify-between gap-2 ${selectedDriver
                      ? "border-emerald-500/30 bg-emerald-500/10"
                      : "border-border bg-muted/20"
                      }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`size-4 rounded flex items-center justify-center shrink-0 mt-0.5 ${selectedDriver
                          ? "bg-emerald-600 text-white"
                          : "border border-muted-foreground/40 bg-background"
                          }`}
                      >
                        {selectedDriver && <Check className="size-3" />}
                      </span>
                      <div>
                        <p className="font-bold text-foreground">
                          Assign PGSO Pool Driver
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {selectedDriver
                            ? selectedDriver.fullName
                            : "Select driver on Section 2"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${selectedDriver
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground"
                        }`}
                    >
                      {selectedDriver ? "Assigned" : "Assign Left"}
                    </span>
                  </div>
                )}

                {/* Paper / Counter Interactive Wet-Ink Verification Checkboxes: Grey when unchecked, Blue when checked */}
                {isPaperChannel &&
                  [
                    ...(requiresManualToVerify
                      ? [
                        {
                          id: "chk-to",
                          checked: verifiedTo,
                          onToggle: () => setVerifiedTo((v) => !v),
                          title: "Travel Order signed",
                          sub: `Matches ${formatDate(record.departureDate)} schedule`,
                        },
                      ]
                      : []),
                    {
                      id: "chk-tt",
                      checked: verifiedTt,
                      onToggle: () => setVerifiedTt((v) => !v),
                      title: "Trip Ticket signed",
                      sub: `${record.driver?.fullName || record.borrowedDetails?.driverName || selectedDriver?.fullName || "Driver TBD"} • ${record.passengerCount} ${record.passengerCount === 1 ? "Passenger" : "Passengers"}`,
                    },
                    {
                      id: "chk-ris",
                      checked: verifiedRis,
                      onToggle: () => setVerifiedRis((v) => !v),
                      title: "RIS signed",
                      sub: `${netIssuedLiters.toFixed(1)} L ${fuelTypeLabel}`,
                    },
                  ].map((chk) => (
                    <button
                      key={chk.id}
                      type="button"
                      disabled={!isEditablePendingDispatch}
                      onClick={chk.onToggle}
                      className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start justify-between gap-2 ${!isEditablePendingDispatch
                        ? "border-border bg-muted/20 opacity-80 cursor-default"
                        : chk.checked
                          ? "border-primary/40 bg-primary/5 cursor-pointer"
                          : "border-border bg-card hover:bg-muted/30 cursor-pointer"
                        }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`size-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${!isEditablePendingDispatch || chk.checked
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-input bg-background"
                            }`}
                        >
                          {(!isEditablePendingDispatch || chk.checked) && (
                            <Check className="size-3" />
                          )}
                        </span>
                        <div>
                          <p className="font-semibold text-foreground">{chk.title}</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {chk.sub}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold shrink-0 ${!isEditablePendingDispatch || chk.checked
                          ? "text-primary"
                          : "text-muted-foreground"
                          }`}
                      >
                        {!isEditablePendingDispatch || chk.checked
                          ? "VERIFIED"
                          : "VERIFY"}
                      </span>
                    </button>
                  ))}
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-border space-y-2.5">
                {isPendingDispatch ? (
                  <>
                    <Button
                      type="button"
                      disabled={isSubmitting || !canGenerateRis}
                      onClick={() => {
                        setIsPaperStampConfirmed(false);
                        setIsDispatchConfirmOpen(true);
                      }}
                      className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs gap-2 cursor-pointer shadow-xs"
                    >
                      <CheckCircle className="size-4" />
                      <span>
                        {isInvalidatedPastDue
                          ? "Invalidated (Travel Date Passed)"
                          : isSubmitting
                            ? "Generating RIS & Dispatching..."
                            : `Generate RIS #${nextRisCounter} & Approve`}
                      </span>
                    </Button>
                    {!canGenerateRis && (
                      <p className="text-[11px] text-center text-muted-foreground">
                        {isInvalidatedPastDue
                          ? "Invalidated past-due request cannot be dispatched or issued an RIS."
                          : isEarlyPreview
                            ? "Locked in Early Preview until Governor or Provincial Administrator digitally signs."
                            : isDeficiencyLocked
                              ? "Locked until the Requesting Office fixes and resubmits the returned items."
                              : "Check all required items above before generating RIS #."}
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isEarlyPreview}
                        onClick={() => setIsDeficiencyOpen(true)}
                        className="h-9 text-xs font-semibold border-amber-300 bg-amber-50/70 hover:bg-amber-100 text-amber-900 gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ArrowCounterClockwise className="size-3.5 text-amber-600" />
                        <span>Return to RO</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        disabled={isEarlyPreview}
                        onClick={() => {
                          if (isPoolRequest) {
                            setIsRejectPoolOpen(true);
                          } else {
                            setIsCancelConfirmOpen(true);
                          }
                        }}
                        className="h-9 text-xs font-semibold border-rose-300 bg-rose-50/70 hover:bg-rose-100 text-rose-800 gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="size-3.5 text-rose-600" />
                        <span>Reject Request</span>
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <Link
                      href={`/trip-tickets/print/${encodeURIComponent(
                        record.tripTicketNumber || record.businessIdentifier
                      )}`}
                      className="w-full h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
                    >
                      <Printer className="size-4" />
                      <span>Print Official Trip Ticket &amp; RIS</span>
                    </Link>

                    {record.ticketStatus === "in_transit" ||
                      record.ticketStatus === "scheduled" ? (
                      isSinglePassLiquidation(record) ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isSubmitting}
                          onClick={handleMarkReturned}
                          className="w-full h-9 text-xs font-semibold gap-1.5 cursor-pointer"
                        >
                          <CheckCircle className="size-4 text-primary" />
                          <span>Mark Returned &amp; Liquidate</span>
                        </Button>
                      ) : (
                        <div className="w-full rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                          <p className="font-semibold text-foreground">
                            Awaiting {officeShort} RO
                          </p>
                          <p className="mt-0.5">
                            The requesting office marks this trip returned together with the initial liquidation. PGSO audits it afterwards.
                          </p>
                        </div>
                      )
                    ) : record.ticketStatus ===
                      "completed_awaiting_liquidation" ? (
                      !record.liquidation && !isSinglePassLiquidation(record) ? (
                        <div className="w-full rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                          <p className="font-semibold text-foreground">
                            Awaiting {officeShort} RO liquidation
                          </p>
                          <p className="mt-0.5">
                            Final PGSO audit opens once the requesting office submits the initial liquidation.
                          </p>
                        </div>
                      ) : (
                        <Link
                          href={`/trip-tickets/liquidate/${encodeURIComponent(
                            record.tripTicketNumber || record.businessIdentifier
                          )}`}
                          className="w-full h-9 px-4 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors"
                        >
                          <FileText className="size-4 text-primary" />
                          <span>
                            {isSinglePassLiquidation(record)
                              ? "Open Post-Trip Liquidation"
                              : "Open Post-Trip Liquidation Audit"}
                          </span>
                        </Link>
                      )
                    ) : null}

                    <p className="text-[11px] text-center text-muted-foreground">
                      Pre-dispatch Return and Reject actions are locked once RIS is
                      issued or closed.
                    </p>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* STICKY CARD 2: REQUEST ACTIVITY TIMELINE */}
          <section className="rounded-xl border border-border bg-card p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="text-sm font-bold text-foreground">
                Request Activity Timeline
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground">
                {record.tripTicketNumber || record.businessIdentifier}
              </span>
            </div>

            <div className="space-y-3.5 text-xs max-h-80 overflow-y-auto minimal-scrollbar pr-1">
              {(!record.activityLogs ||
                !record.activityLogs.some((l) => l.actionType === "submitted")) && (
                  <div className="flex gap-2.5">
                    <span className="size-2 rounded-full bg-primary mt-1.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground">Request Recorded</p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDate(record.createdAt)} &bull; {record.requesterName} (
                        {officeShort})
                      </p>
                    </div>
                  </div>
                )}

              {(record.activityLogs || []).map((log) => {
                const dotColor =
                  log.actionType === "returned" || log.actionType === "cancelled"
                    ? "bg-rose-500"
                    : log.actionType === "resubmitted" || log.actionType === "updated"
                      ? "bg-blue-600"
                      : log.actionType === "dispatched" ||
                        log.actionType === "liquidated" ||
                        log.actionType === "endorsed" ||
                        log.actionType === "executive_approved" ||
                        log.actionType === "completed"
                        ? "bg-emerald-500"
                        : "bg-primary";

                return (
                  <div key={log.id} className="flex gap-2.5">
                    <span className={`size-2 rounded-full ${dotColor} mt-1.5 shrink-0`} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-semibold text-foreground">{log.summary}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {log.createdAt ? formatDate(log.createdAt) : "Recorded"} &bull;{" "}
                        {log.actorName} ({log.actorRole})
                      </p>

                      {log.flaggedItems && log.flaggedItems.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {log.flaggedItems.map((tag) => (
                            <span
                              key={`${log.id}-${tag}`}
                              className="inline-flex items-center px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-[10px] font-semibold"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {log.note && (
                        <p className="text-[11px] text-foreground/85 leading-relaxed">
                          {log.note}
                        </p>
                      )}

                      {log.changes && log.changes.length > 0 && (
                        <div className="mt-1 rounded-lg border border-border bg-muted/40 p-2 space-y-1">
                          {log.changes.map((chg, idx) => (
                            <div
                              key={`${log.id}-${chg.field}-${idx}`}
                              className="text-[11px] leading-snug wrap-break-word"
                            >
                              <span className="font-semibold text-foreground">
                                {chg.field}:{" "}
                              </span>
                              <span className="line-through text-muted-foreground">
                                {chg.before}
                              </span>
                              <span className="mx-1 text-muted-foreground">&rarr;</span>
                              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                                {chg.after}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {record.ris &&
                !(record.activityLogs || []).some((l) => l.actionType === "dispatched") && (
                  <div className="flex gap-2.5">
                    <span className="size-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground">
                        Sequential RIS &amp; Trip Ticket Issued ({record.ris.risNumber})
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDate(record.ris.issuedAt)} &bull;{" "}
                        {record.ris.netIssuedLiters} L {record.ris.fuelType}
                      </p>
                    </div>
                  </div>
                )}

              {record.liquidation &&
                !(record.activityLogs || []).some((l) => l.actionType === "liquidated") && (
                  <div className="flex gap-2.5">
                    <span className="size-2 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-foreground">
                        COA Liquidation Audit Closed
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDate(record.liquidation.liquidatedAt)} &bull;{" "}
                        {record.liquidation.totalDistanceKm} km &bull; Audited by{" "}
                        {record.liquidation.liquidatedBy || "PGSO"}
                      </p>
                    </div>
                  </div>
                )}
            </div>
          </section>
        </aside>
      </div>

      {/* Uploaded Document Preview Modal (TO / TT / RIS / Borrowed) */}
      <DocumentPreviewModal
        open={Boolean(scanFocus)}
        onOpenChange={(open) => {
          if (!open) setScanFocus(null);
        }}
        title="Official Travel Order & Supporting Scans"
        subtitle={`${record.tripTicketNumber || record.businessIdentifier} (${record.travelOrderNo || "TO Pending"})`}
        documents={uploadedDocs}
        activeKey={scanFocus || "to"}
        onSelectKey={(k) => setScanFocus(k as DocFocusType)}
      />

      {/* Reschedule Dispatch Window Modal */}
      <Dialog open={isRescheduleOpen} onOpenChange={setIsRescheduleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <CalendarBlank className="size-5 text-primary" />
              <span>Reschedule Dispatch Window</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Update the authorized departure and return schedule for{" "}
              <span className="font-mono font-bold text-foreground">
                {record.tripTicketNumber || record.businessIdentifier}
              </span>{" "}
              (unlocks driver start when a prior date lapsed past 5:00 PM).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRescheduleSubmit} className="space-y-4 text-xs">
            {rescheduleError && (
              <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive font-medium">
                {rescheduleError}
              </div>
            )}

            <div className="space-y-2">
              <label className="block font-bold text-foreground">
                New Departure Date &amp; Start Time{" "}
                <span className="text-destructive">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-start">
                <Input
                  type="date"
                  value={rescheduleDepDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setRescheduleDepDate(next);
                    if (rescheduleRetDate < next) {
                      setRescheduleRetDate(next);
                    }
                    setRescheduleError(null);
                  }}
                  className="h-10 text-xs"
                />
                <TimeInputField
                  value={rescheduleDepTime}
                  onChange={(t) => {
                    setRescheduleDepTime(t);
                    setRescheduleError(null);
                  }}
                  ariaLabel="New departure start time"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-foreground">
                New Return Date &amp; Expected Return Time{" "}
                <span className="text-destructive">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-start">
                <Input
                  type="date"
                  value={rescheduleRetDate}
                  onChange={(e) => {
                    setRescheduleRetDate(e.target.value);
                    setRescheduleError(null);
                  }}
                  className="h-10 text-xs"
                />
                <TimeInputField
                  value={rescheduleRetTime}
                  onChange={(t) => {
                    setRescheduleRetTime(t);
                    setRescheduleError(null);
                  }}
                  ariaLabel="New expected return time"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => setIsRescheduleOpen(false)}
                className="text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="text-xs font-bold cursor-pointer"
              >
                {isSubmitting ? "Saving..." : "Save New Schedule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DeficiencyNoticeModal
        open={isDeficiencyOpen}
        onOpenChange={setIsDeficiencyOpen}
        request={requestAdapter}
        onSuccess={() => {
          startRouteProgress();
          router.push("/trip-tickets");
          router.refresh();
        }}
      />

      <RejectRequestModal
        open={isRejectPoolOpen}
        onOpenChange={setIsRejectPoolOpen}
        request={requestAdapter}
        onSuccess={() => {
          startRouteProgress();
          router.push("/trip-tickets");
          router.refresh();
        }}
      />

      <ConfirmationModal
        isOpen={isCancelConfirmOpen}
        onOpenChange={setIsCancelConfirmOpen}
        title="Reject / Return Travel Request?"
        description="Specify deficiency feedback or reject this request before sequential RIS numbering."
        confirmText="Open Deficiency / Return Notice"
        onConfirm={handleConfirmVoid}
        variant="destructive"
      />

      {/* Official Digital TT & RIS Format Preview Modal */}
      <Dialog
        open={Boolean(formPreviewTab)}
        onOpenChange={(open) => {
          if (!open) setFormPreviewTab(null);
        }}
      >
        <DialogContent className="sm:max-w-5xl max-h-[92vh] flex flex-col gap-4 p-0 overflow-hidden bg-card">
          <DialogHeader className="px-5 pt-5 pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pr-12">
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                Official Document Format Preview
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Standard PGSO Trip Ticket &amp; COA Appendix 63 Fuel RIS layout for{" "}
                <span className="font-mono font-semibold text-foreground">
                  {tripTicketNumber}
                </span>
              </DialogDescription>
            </div>
            <div className="inline-flex items-center rounded-lg border border-border bg-muted p-1 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setFormPreviewTab("tt")}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  formPreviewTab === "tt"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Driver&apos;s Trip Ticket
              </button>
              <button
                type="button"
                onClick={() => setFormPreviewTab("ris")}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  formPreviewTab === "ris"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Fuel RIS Voucher
              </button>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 bg-muted/25">
            <div className="max-w-[880px] mx-auto">
              {formPreviewTab === "tt" && (
                <InteractiveTripTicketSheet
                  readOnly
                  officeName={previewRecord.requestingOffice}
                  officeShort={officeShort}
                  officeLogoUrl={previewRecord.requestingOfficeLogoUrl}
                  tripTicketNo={previewRecord.tripTicketNumber || undefined}
                  issuanceDateLabel={formatDate(
                    previewRecord.ris?.issuedAt || previewRecord.createdAt
                  )}
                  plateNo={
                    previewRecord.vehicle?.plateNo ||
                    previewRecord.borrowedDetails?.plateNo ||
                    "TBD"
                  }
                  vehicleModel={
                    previewRecord.vehicle
                      ? `${previewRecord.vehicle.brand} ${previewRecord.vehicle.model}`
                      : previewRecord.borrowedDetails?.model || ""
                  }
                  driverName={
                    previewRecord.driver?.fullName ||
                    previewRecord.borrowedDetails?.driverName ||
                    "Assigned Driver"
                  }
                  fuelType={fuelTypeLabel}
                  fuelLiters={displayFuelLiters > 0 ? String(displayFuelLiters) : ""}
                  destination={previewRecord.destination}
                  purpose={previewRecord.purpose}
                  chargeTo={officeShort}
                  requestorName={previewRecord.requesterName || ""}
                  passengers={(previewRecord.passengerNames || "")
                    .split(/[;\n,]+/)
                    .map((p) => p.trim())
                    .filter(
                      (p) =>
                        Boolean(p) &&
                        p.toLowerCase() !==
                          (previewRecord.requesterName || "").trim().toLowerCase()
                    )
                    .map((name) => ({ name }))}
                  headSignatory={previewRecord.officeHeadSignerName || ""}
                  watermarkText={isPendingDispatch ? "PREVIEW" : ""}
                />
              )}
              {formPreviewTab === "ris" && (
                <InteractiveRisSheet
                  readOnly
                  officeName={previewRecord.requestingOffice}
                  officeCode={officeShort}
                  dateLabel={formatDate(
                    previewRecord.ris?.issuedAt || previewRecord.departureDate
                  )}
                  destination={previewRecord.destination}
                  purpose={previewRecord.purpose}
                  chargeTo={officeShort}
                  watermarkText={isPendingDispatch ? "PREVIEW" : ""}
                  units={[
                    {
                      id: `ttp-preview-ris-${previewRecord.id}`,
                      risNoLabel:
                        previewRecord.ris?.risNumber ||
                        `RIS-${new Date().getFullYear()}-${String(nextRisCounter).padStart(4, "0")}`,
                      plateNo:
                        previewRecord.vehicle?.plateNo ||
                        previewRecord.borrowedDetails?.plateNo ||
                        "TBD",
                      vehicleModel: previewRecord.vehicle
                        ? `${previewRecord.vehicle.brand} ${previewRecord.vehicle.model}`
                        : previewRecord.borrowedDetails?.model || "",
                      driverName:
                        previewRecord.driver?.fullName ||
                        previewRecord.borrowedDetails?.driverName ||
                        "Assigned Driver",
                      fuelType: fuelTypeLabel,
                      fuelLiters: displayFuelLiters > 0 ? String(displayFuelLiters) : "",
                    },
                  ]}
                />
              )}
            </div>
          </div>

          <DialogFooter className="px-5 py-3 border-t border-border bg-card flex items-center justify-between sm:justify-between gap-2">
            <p className="text-[11px] text-muted-foreground">
              {isPendingDispatch
                ? `Pre-issuance preview — RIS #${nextRisCounter} will be assigned once you approve and issue dispatch.`
                : "Issued official document view."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormPreviewTab(null)}
              className="h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              Close Preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isPaperChannel ? (
        <Dialog
          open={isDispatchConfirmOpen}
          onOpenChange={(open) => {
            if (!open && !isSubmitting) {
              setIsDispatchConfirmOpen(false);
              setIsPaperStampConfirmed(false);
            }
          }}
        >
          <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-card border-border gap-0">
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
                    Before releasing this dispatch, stamp the sequential RIS number below onto the physical paper RIS form.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="p-5 sm:p-6 space-y-4 text-xs">
              <div className="rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 p-4 text-center space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Number to Stamp on Physical RIS
                </p>
                <p className="text-2xl sm:text-3xl font-black font-mono text-primary tracking-tight">
                  RIS #{nextRisCounter}
                </p>
                <p className="text-[11px] font-mono text-muted-foreground">
                  Control Ref: RIS-{tripTicketNumber.replace("TT-", "")} &bull; TT: {tripTicketNumber}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Requesting Office:</span>
                  <span className="font-semibold text-foreground text-right">{record.requestingOffice}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Fuel Allocation:</span>
                  <span className="font-mono font-bold text-foreground">
                    {netIssuedLiters.toFixed(1)} L ({fuelTypeLabel})
                  </span>
                </div>
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-border bg-card hover:bg-muted/30 cursor-pointer select-none transition-colors">
                <input
                  type="checkbox"
                  checked={isPaperStampConfirmed}
                  onChange={(e) => setIsPaperStampConfirmed(e.target.checked)}
                  className="mt-0.5 size-4 rounded border-input accent-primary cursor-pointer shrink-0"
                />
                <span className="text-xs font-semibold text-foreground leading-snug">
                  I verify that I have physically stamped{" "}
                  <span className="font-mono text-primary font-bold">
                    RIS #{nextRisCounter}
                  </span>{" "}
                  onto the hardcopy Requisition &amp; Issue Slip (RIS) form.
                </span>
              </label>
            </div>

            <DialogFooter className="p-4 sm:px-6 border-t border-border bg-muted/15 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  setIsDispatchConfirmOpen(false);
                  setIsPaperStampConfirmed(false);
                }}
                className="h-9 px-4 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={isSubmitting || !isPaperStampConfirmed}
                onClick={async () => {
                  setIsDispatchConfirmOpen(false);
                  setIsPaperStampConfirmed(false);
                  await handleApproveAndIssueRis();
                }}
                className="h-9 px-4 text-xs font-bold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
              >
                <CheckCircle className="size-4" />
                <span>
                  {isSubmitting
                    ? "Issuing..."
                    : `Confirm Stamped & Issue RIS #${nextRisCounter}`}
                </span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : (
        <ConfirmationModal
          isOpen={isDispatchConfirmOpen}
          onOpenChange={(open) => {
            if (!open && !isSubmitting) setIsDispatchConfirmOpen(false);
          }}
          title={`Generate RIS #${nextRisCounter} & Approve Dispatch?`}
          description={`Issue central sequential RIS #${nextRisCounter} (${netIssuedLiters.toFixed(1)} L ${fuelTypeLabel}) and approve Trip Ticket ${tripTicketNumber} for ${record.requestingOffice}?`}
          confirmText={`Confirm & Issue RIS #${nextRisCounter}`}
          variant="primary"
          isLoading={isSubmitting}
          onConfirm={async () => {
            setIsDispatchConfirmOpen(false);
            await handleApproveAndIssueRis();
          }}
        />
      )}
    </div>
  );
}
