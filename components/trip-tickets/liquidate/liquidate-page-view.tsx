"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import {
  ArrowLeft,
  CaretRight,
  Check,
  FileText,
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
import { Switch } from "@/components/ui/switch";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { PassengerManifestCard } from "@/components/trip-tickets/details/passenger-manifest-card";
import { FollowUpToCard } from "@/components/trip-tickets/shared/follow-up-to-card";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import {
  LiquidationMissionReference,
  type LiquidationDocKey,
} from "./liquidation-mission-reference";
import { LiquidationItineraryEditor } from "./liquidation-itinerary-editor";
import { LiquidationFuelCard } from "./liquidation-fuel-card";
import { LiquidationOdometerManifestCard } from "./liquidation-odometer-manifest-card";
import { LiquidationRightRail } from "./liquidation-right-rail";
import { InlineResetButton } from "./inline-reset-button";
import {
  liquidateTripTicketSchema,
  type LiquidateTripTicketInput,
} from "@/schemas/trip-ticket.schema";
import { liquidateTripTicketAction } from "@/actions/trip-ticket.actions";
import { formatDate } from "@/lib/format-date";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";
import { cn } from "@/lib/utils";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

interface LiquidatePageViewProps {
  record: TripTicketDetailRecord;
  portalMode?: "ttp" | "ro";
  fuelPriceDiesel?: string;
  fuelPriceGasoline?: string;
}

export function LiquidatePageView({
  record,
  portalMode = "ttp",
  fuelPriceDiesel = "68.50",
  fuelPriceGasoline = "66.20",
}: LiquidatePageViewProps) {
  const router = useRouter();
  const isSinglePass = portalMode === "ttp" && isSinglePassLiquidation(record);
  const [includeDriverRating, setIncludeDriverRating] = useState(false);
  const ticketKey = record.tripTicketNumber || record.businessIdentifier;
  const listHref =
    portalMode === "ro" ? "/ro/requests" : "/trip-tickets?tab=liquidation";
  const detailHref =
    portalMode === "ro"
      ? `/ro/requests/${encodeURIComponent(ticketKey)}`
      : `/trip-tickets/${encodeURIComponent(ticketKey)}`;
  const printHref =
    portalMode === "ro"
      ? `/ro/print/${encodeURIComponent(ticketKey)}`
      : `/trip-tickets/print/${encodeURIComponent(ticketKey)}`;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingLiquidationValues, setPendingLiquidationValues] =
    useState<LiquidateTripTicketInput | null>(null);
  const [scanFocus, setScanFocus] = useState<LiquidationDocKey | null>(null);
  const [physicalTicketScan, setPhysicalTicketScan] =
    useState<UploadedScanMeta | null>(
      record.documents.physicalTicketFileId &&
        record.documents.physicalTicketFileUrl
        ? {
            fileId: record.documents.physicalTicketFileId,
            filename:
              record.documents.physicalTicketFileName ||
              "Signed Physical Trip Ticket",
            url: record.documents.physicalTicketFileUrl,
          }
        : null
    );
  const [fuelReceiptScan, setFuelReceiptScan] =
    useState<UploadedScanMeta | null>(
      record.driverFieldLog?.fuelReceiptFileId &&
        record.driverFieldLog?.fuelReceiptUrl
        ? {
            fileId: record.driverFieldLog.fuelReceiptFileId,
            filename:
              record.driverFieldLog.fuelReceiptFileName ||
              (record.driverFieldLog.fuelReceiptNo
                ? `Fuel_Receipt_${record.driverFieldLog.fuelReceiptNo}.jpg`
                : `Fuel_Receipt_${ticketKey}.jpg`),
            url: record.driverFieldLog.fuelReceiptUrl,
          }
        : null
    );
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

  const [boardedPassengers, setBoardedPassengers] = useState<
    Record<string, boolean>
  >(() => {
    const savedBoarded = record.liquidation?.boardedPassengers;
    const savedSet = savedBoarded
      ? new Set(savedBoarded.map((n) => n.trim().toLowerCase()))
      : null;

    const map: Record<string, boolean> = {};
    const names = (record.passengerNames || "")
      .split(/[,\n;|]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const name of names) {
      map[name] = savedSet ? savedSet.has(name.toLowerCase()) : true;
    }
    for (const extra of record.driverFieldLog?.passengerSignoffs ?? []) {
      if (extra.name && !(extra.name in map)) {
        map[extra.name] = savedSet ? savedSet.has(extra.name.toLowerCase()) : true;
      }
    }
    return map;
  });

  const handleToggleBoarded = (name: string, boarded: boolean) => {
    setBoardedPassengers((prev) => ({ ...prev, [name]: boarded }));
  };

  const baselineOdo =
    record.liquidation?.startingOdometer ??
    record.driverFieldLog?.departureOdometer ??
    record.vehicle?.odometerKm ??
    0;
  const priorBalance = parseFloat(record.vehicle?.fuelBalanceLiters || "0") || 0;
  const risIssued =
    parseFloat(
      record.ris?.netIssuedLiters ||
        record.ris?.allocatedLiters ||
        record.estimatedFuelLiters ||
        "0"
    ) || 0;
  const totalInTank = priorBalance + risIssued;
  const fuelTypeLabel =
    record.ris?.fuelType ||
    record.fuelType ||
    record.vehicle?.fuelType ||
    "Diesel";
  const activeFuelRate = fuelTypeLabel.toLowerCase().includes("gas")
    ? parseFloat(fuelPriceGasoline) || 66.2
    : parseFloat(fuelPriceDiesel) || 68.5;

  const needsFollowUpTo = Boolean(
    record.isEmergency &&
      (!record.travelOrderNo ||
        record.travelOrderNo === "EMERGENCY-DISPATCH-PENDING")
  );

  const defaultTripDate = record.departureDate
    ? String(record.departureDate).slice(0, 10)
    : "";
  const initialStops = useMemo(
    () =>
      record.itineraryStops && record.itineraryStops.length > 0
        ? record.itineraryStops.map((s) => ({
            tripDate: (s.tripDate || "").trim() || defaultTripDate,
            fromPlace: (s.fromPlace || "").trim(),
            toPlace: (s.toPlace || "").trim(),
            departureTime: (s.departureTime || "").trim(),
            arrivalTime: (s.arrivalTime || "").trim(),
            kmsTravelled: Number(s.kmsTravelled || 0),
            purpose: (s.purpose || record.purpose || "").trim(),
          }))
        : [],
    [record.itineraryStops, record.purpose, defaultTripDate]
  );

  const initialStopsTotalKm = useMemo(
    () => initialStops.reduce((sum, s) => sum + (Number(s.kmsTravelled) || 0), 0),
    [initialStops]
  );

  const driverLoggedFuel =
    record.driverFieldLog?.fuelConsumedLiters &&
    /^\d+(\.\d{1,2})?$/.test(record.driverFieldLog.fuelConsumedLiters.trim())
      ? record.driverFieldLog.fuelConsumedLiters.trim()
      : "";
  const initialFuelConsumed =
    record.liquidation?.actualFuelConsumedLiters || driverLoggedFuel || "";
  const rawSavedCost = (record.liquidation?.fuelCost || "").replace(/[₱,\s]/g, "").trim();
  const initialFuelCost = rawSavedCost
    ? (() => {
        const [intPart, decPart] = rawSavedCost.split(".");
        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return decPart !== undefined ? `${formattedInt}.${decPart.slice(0, 2)}` : formattedInt;
      })()
    : "";
  const initialFuelReceiptNo = record.driverFieldLog?.fuelReceiptNo || "";
  const initialReturnDate = record.liquidation?.actualReturnDate
    ? String(record.liquidation.actualReturnDate).slice(0, 10)
    : record.returnDate || new Date().toISOString().split("T")[0];
  const driverLoggedEndOdo =
    typeof record.driverFieldLog?.arrivalOdometer === "number" &&
    record.driverFieldLog.arrivalOdometer >= baselineOdo
      ? record.driverFieldLog.arrivalOdometer
      : null;
  const initialEndingOdo =
    record.liquidation?.endingOdometer ??
    driverLoggedEndOdo ??
    (record.driverFieldLog?.odometerDamaged &&
    typeof record.driverFieldLog?.estimatedDistanceKm === "number"
      ? baselineOdo + record.driverFieldLog.estimatedDistanceKm
      : baselineOdo + initialStopsTotalKm);
  const initialHasOdoOverride = Boolean(
    record.liquidation?.hasOdometerOverride ??
      record.driverFieldLog?.odometerDamaged ??
      false
  );
  const initialDiscrepancyRemarks =
    record.liquidation?.odometerDiscrepancyRemarks ||
    (record.driverFieldLog?.odometerDamaged
      ? "Driver reported odometer damaged on the Driver Portal field log."
      : "");
  const rawSavedRemarks =
    record.liquidation?.remarks || record.driverFieldLog?.notes || "";
  const initialRemarks = rawSavedRemarks
    .replace(
      /^\[(ODOMETER DISCREPANCY REASON|RO OPTIONAL DUPLICATE HARDCOPY|PGSO AUDIT REASON):[^\]]*\]\s*/gm,
      ""
    )
    .trim();

  const form = useForm<LiquidateTripTicketInput>({
    resolver: zodResolver(liquidateTripTicketSchema),
    mode: "onTouched",
    shouldUnregister: false,
    defaultValues: {
      tripTicketId: record.id,
      startingOdometer: baselineOdo,
      endingOdometer: initialEndingOdo,
      actualFuelConsumedLiters: initialFuelConsumed,
      fuelCost: initialFuelCost,
      excessFuelCreditedLiters:
        record.liquidation?.excessFuelCreditedLiters || "0.0",
      actualReturnDate: initialReturnDate,
      fuelReceiptFileId: record.driverFieldLog?.fuelReceiptFileId || null,
      fuelReceiptNo: initialFuelReceiptNo,
      destination: record.destination,
      purpose: record.purpose,
      auditEditReason: "",
      auditVarianceConfirmed: false,
      remarks: initialRemarks,
      stops: initialStops,
      hasOdometerOverride: initialHasOdoOverride,
      odometerDiscrepancyRemarks: initialDiscrepancyRemarks,
      physicalTicketFileId: record.documents.physicalTicketFileId || null,
      signedCopyReceived: Boolean(
        record.documents.physicalTicketFileId || record.signedCopyReceivedAt
      ),
      sendingDuplicateCopyToPgso: false,
      driverRatingOverall: record.liquidation?.driverRatingOverall ?? 5,
      driverRatingPunctuality: record.liquidation?.driverRatingPunctuality ?? 5,
      driverRatingSafety: record.liquidation?.driverRatingSafety ?? 5,
      driverRatingProfessionalism:
        record.liquidation?.driverRatingProfessionalism ?? 5,
      driverRatingRemarks: record.liquidation?.driverRatingRemarks || "",
    },
  });
  useSingleFormError(form);

  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: "stops",
  });

  const hasOdometerOverride = form.watch("hasOdometerOverride") || false;
  const startingOdo = form.watch("startingOdometer") || 0;
  const endingOdo = form.watch("endingOdometer") || 0;
  const totalDistance = Math.max(0, endingOdo - startingOdo);
  const discrepancyRemarks = form.watch("odometerDiscrepancyRemarks") || "";
  const actualFuelRaw = form.watch("actualFuelConsumedLiters") || "";
  const actualConsumed = parseFloat(actualFuelRaw) || 0;
  const endingTankBalance = Math.max(0, totalInTank - actualConsumed);
  const calculatedCredit = Math.max(0, risIssued - actualConsumed).toFixed(1);
  const isOverTank = totalInTank > 0 && actualConsumed > totalInTank + 0.05;
  const watchedFuelCost = form.watch("fuelCost") || "";
  const watchedFuelCostNum =
    parseFloat(watchedFuelCost.replace(/[₱,\s]/g, "")) || 0;
  const watchedFuelReceiptNo = (form.watch("fuelReceiptNo") || "").trim();
  const hasPhysicalTicketAttachment = Boolean(physicalTicketScan?.fileId);
  const hasFuelReceiptAttachment = Boolean(fuelReceiptScan?.fileId);
  const requiresFuelReceipt =
    portalMode === "ro" &&
    (risIssued > 0 || watchedFuelCostNum > 0 || Boolean(watchedFuelReceiptNo));
  const isSignedCopyReceived = Boolean(form.watch("signedCopyReceived"));
  const watchedRemarks = form.watch("remarks") ?? "";
  const isRemarksEdited = watchedRemarks !== initialRemarks;

  const baselineExpectedFuel =
    totalDistance > 0 ? totalDistance / 8 : risIssued;
  const fuelVariancePct =
    baselineExpectedFuel > 0 && actualConsumed > 0
      ? Math.round(
          ((actualConsumed - baselineExpectedFuel) / baselineExpectedFuel) *
            100
        )
      : 0;
  const isFuelVarianceExceeded =
    actualConsumed > 0 && Math.abs(fuelVariancePct) > 20;

  const rawStops = form.watch("stops");
  const watchedStops = useMemo(() => rawStops || [], [rawStops]);
  const stopsTotalKm = watchedStops.reduce(
    (sum, s) => sum + (Number(s.kmsTravelled) || 0),
    0
  );

  const isItineraryEdited = useMemo(() => {
    if (watchedStops.length !== initialStops.length) return true;
    return watchedStops.some((stop, idx) => {
      const orig = initialStops[idx];
      if (!orig) return true;
      return (
        ((stop.tripDate || "").trim() || defaultTripDate) !==
          ((orig.tripDate || "").trim() || defaultTripDate) ||
        (stop.departureTime || "").trim() !== (orig.departureTime || "").trim() ||
        (stop.fromPlace || "").trim() !== (orig.fromPlace || "").trim() ||
        (stop.toPlace || "").trim() !== (orig.toPlace || "").trim() ||
        Math.abs(Number(stop.kmsTravelled || 0) - Number(orig.kmsTravelled || 0)) > 0.001
      );
    });
  }, [watchedStops, initialStops, defaultTripDate]);

  useEffect(() => {
    if (!hasOdometerOverride && !record.liquidation && driverLoggedEndOdo === null) {
      form.setValue("startingOdometer", baselineOdo, { shouldValidate: true });
      form.setValue("endingOdometer", baselineOdo + stopsTotalKm, {
        shouldValidate: true,
      });
    }
  }, [hasOdometerOverride, baselineOdo, stopsTotalKm, record.liquidation, driverLoggedEndOdo, form]);

  const stagedDiffs = useMemo(() => {
    if (portalMode !== "ttp" || isSinglePass) return [];
    const diffs: { label: string; before: string; after: string }[] = [];

    if (
      record.liquidation &&
      actualFuelRaw.trim() &&
      Math.abs(
        (parseFloat(actualFuelRaw) || 0) -
          (parseFloat(record.liquidation.actualFuelConsumedLiters || "0") || 0)
      ) > 0.001
    ) {
      diffs.push({
        label: "Fuel Consumed",
        before: `${parseFloat(record.liquidation.actualFuelConsumedLiters).toFixed(1)} L`,
        after: `${actualConsumed.toFixed(1)} L`,
      });
    }
    const savedCostNum = parseFloat(rawSavedCost || "0") || 0;
    if (record.liquidation && Math.abs(watchedFuelCostNum - savedCostNum) > 0.001) {
      diffs.push({
        label: "Total Fuel Paid",
        before: `₱${savedCostNum.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        after: `₱${watchedFuelCostNum.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      });
    }
    if (record.liquidation && startingOdo !== record.liquidation.startingOdometer) {
      diffs.push({
        label: "Starting Odometer",
        before: `${record.liquidation.startingOdometer.toLocaleString("en-US")} km`,
        after: `${startingOdo.toLocaleString("en-US")} km`,
      });
    }
    if (record.liquidation && endingOdo !== record.liquidation.endingOdometer) {
      diffs.push({
        label: "Ending Odometer",
        before: `${record.liquidation.endingOdometer.toLocaleString("en-US")} km`,
        after: `${endingOdo.toLocaleString("en-US")} km`,
      });
    }
    if (isItineraryEdited) {
      diffs.push({
        label: "Itinerary Distance",
        before: `${initialStopsTotalKm.toFixed(1)} km (${initialStops.length} legs)`,
        after: `${stopsTotalKm.toFixed(1)} km (${watchedStops.length} legs)`,
      });
    }
    return diffs;
  }, [
    portalMode,
    isSinglePass,
    record.liquidation,
    actualFuelRaw,
    actualConsumed,
    rawSavedCost,
    watchedFuelCostNum,
    startingOdo,
    endingOdo,
    isItineraryEdited,
    stopsTotalKm,
    initialStopsTotalKm,
    watchedStops.length,
    initialStops.length,
  ]);

  useEffect(() => {
    if (stagedDiffs.length === 0) {
      form.clearErrors("auditEditReason");
      if (form.getValues("auditEditReason")) {
        form.setValue("auditEditReason", "", { shouldValidate: false });
      }
    }
  }, [stagedDiffs.length, form]);

  useEffect(() => {
    const kmDiff = Math.abs(stopsTotalKm - initialStopsTotalKm);
    const kmDiffPct =
      initialStopsTotalKm > 0
        ? Math.round((kmDiff / initialStopsTotalKm) * 100)
        : stopsTotalKm > 0 && initialStopsTotalKm === 0
          ? 100
          : 0;
    if (!(kmDiff > 2 && kmDiffPct > 20)) {
      form.clearErrors("auditVarianceConfirmed");
      if (form.getValues("auditVarianceConfirmed")) {
        form.setValue("auditVarianceConfirmed", false, { shouldValidate: false });
      }
    }
  }, [stopsTotalKm, initialStopsTotalKm, form]);

  const isOdometerValid =
    endingOdo >= startingOdo &&
    (!hasOdometerOverride || discrepancyRemarks.trim().length >= 5);
  const isFuelValid =
    actualFuelRaw.trim().length > 0 &&
    /^\d+(\.\d{1,2})?$/.test(actualFuelRaw.trim()) &&
    actualConsumed >= 0 &&
    actualConsumed <= 5000;

  const isPaperChannel = record.approvalMode === "paper" || record.isWalkIn;
  const categoryLabels: Record<string, string> = {
    pgso_pool: "PGSO Central Pool",
    own_vehicle: "RO Own Vehicle",
    borrowed_unit: "Borrowed Agency Unit",
    convoy: "Multi-Vehicle Convoy",
    emergency: "Emergency Priority",
  };
  const convoyUnits = useMemo(
    () => record.convoyUnits || [],
    [record.convoyUnits]
  );
  const isConvoy = convoyUnits.length > 1;
  const routingModeLabel = record.isWalkIn
    ? "Walk-In"
    : isPaperChannel
      ? "Paper"
      : "Digital";
  const channelBadge = isConvoy
    ? `Convoy (${convoyUnits.length} Units)`
    : `${routingModeLabel} • ${categoryLabels[record.requestType] || "Pool Mission"}`;

  const uploadedDocs = useMemo(
    () => [
      {
        key: "to" as const,
        label: "Official Travel Order (TO)",
        filename: record.documents.travelOrderFileName,
        url: record.documents.travelOrderFileUrl,
        missingMessage: record.isEmergency
          ? "Emergency Dispatch — Follow-up Travel Order scan pending attachment."
          : "No Travel Order scan uploaded on this trip ticket.",
        printableHref: `/api/trip-tickets/${encodeURIComponent(ticketKey)}/document?doc=to`,
        isElectronicDigitalRecord:
          Boolean(record.travelOrderNo) && !record.isEmergency,
        digitalRef: record.travelOrderNo || undefined,
      },
      {
        key: "tt" as const,
        label: "Driver's Trip Ticket (TT)",
        filename: record.documents.tripTicketFileName,
        url: record.documents.tripTicketFileUrl,
        missingMessage:
          "Generated dynamically via printable Trip Ticket form.",
        printableHref: `/api/trip-tickets/${encodeURIComponent(ticketKey)}/document?doc=tt`,
        isElectronicDigitalRecord: Boolean(record.tripTicketNumber),
        digitalRef: record.tripTicketNumber || undefined,
      },
      ...(physicalTicketScan
        ? [
            {
              key: "physical_tt" as const,
              label: "Signed Physical Trip Ticket Copy",
              filename: physicalTicketScan.filename,
              url: physicalTicketScan.url,
              missingMessage:
                "No signed physical Trip Ticket uploaded yet.",
              printableHref: physicalTicketScan.url,
            },
          ]
        : []),
      ...(record.driverFieldLog?.odometerPhotoUrl
        ? [
            {
              key: "odo_photo" as const,
              label: "Driver Return Odometer Photo",
              filename: `Odometer_${ticketKey}.jpg`,
              url: record.driverFieldLog.odometerPhotoUrl,
              missingMessage:
                "No return odometer cluster photo uploaded by driver.",
            },
          ]
        : []),
      ...(fuelReceiptScan
        ? [
            {
              key: "fuel_receipt" as const,
              label: "Fuel Station Receipt Photo",
              filename: fuelReceiptScan.filename,
              url: fuelReceiptScan.url,
              missingMessage:
                "No gas station fuel receipt uploaded.",
            },
          ]
        : []),
      {
        key: "ris" as const,
        label: "Requisition & Issue Slip (RIS)",
        filename: record.documents.risFileName,
        url: record.documents.risFileUrl,
        missingMessage: "No physical RIS receipt attached yet.",
        printableHref: `/api/trip-tickets/${encodeURIComponent(ticketKey)}/document?doc=ris`,
        isElectronicDigitalRecord: Boolean(record.ris?.risNumber),
        digitalRef: record.ris?.risNumber || undefined,
      },
      ...(record.documents.goEndorsementMemoFileUrl
        ? [
            {
              key: "memo" as const,
              label: "GO Endorsement Memo",
              filename: record.documents.goEndorsementMemoFileName,
              url: record.documents.goEndorsementMemoFileUrl,
              missingMessage: "No GO Endorsement Memo attached.",
            },
          ]
        : []),
      ...(record.requestType === "borrowed_unit" ||
      record.documents.borrowedAgreementFileUrl
        ? [
            {
              key: "borrowed" as const,
              label: "Borrowed Lending Authorization / MOA",
              filename: record.documents.borrowedAgreementFileName,
              url: record.documents.borrowedAgreementFileUrl,
              missingMessage:
                "No signed Borrowed Vehicle MOA uploaded.",
            },
            {
              key: "borrowed_orcr" as const,
              label: "Borrowed Vehicle LTO OR/CR",
              filename: record.documents.borrowedOrcrFileName,
              url: record.documents.borrowedOrcrFileUrl,
              missingMessage:
                "No Borrowed Vehicle LTO OR/CR copy attached.",
            },
            {
              key: "borrowed_lic" as const,
              label: "External Driver License Copy",
              filename: record.documents.borrowedDriverLicenseFileName,
              url: record.documents.borrowedDriverLicenseFileUrl,
              missingMessage:
                "No External Driver License copy attached.",
            },
          ]
        : []),
    ],
    [record, ticketKey, physicalTicketScan, fuelReceiptScan]
  );

  const promptRemoveLeg = (idx: number) => {
    const stop = form.getValues(`stops.${idx}`);
    const hasInfo = Boolean(
      stop?.fromPlace?.trim() ||
        stop?.toPlace?.trim() ||
        Number(stop?.kmsTravelled) > 0 ||
        stop?.purpose?.trim() ||
        stop?.departureTime?.trim()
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
    const lastStop =
      fields.length > 0 ? form.getValues(`stops.${fields.length - 1}`) : null;
    const prevTo = lastStop?.toPlace || record.destination || "";
    append({
      tripDate: defaultTripDate,
      fromPlace: prevTo,
      toPlace: "",
      departureTime: "",
      arrivalTime: "",
      kmsTravelled: 0,
      purpose: record.purpose || "",
    });
  };

  const handleResetStopsToSaved = () => {
    replace(initialStops);
    form.clearErrors("auditEditReason");
    form.clearErrors("auditVarianceConfirmed");
    form.setValue("auditEditReason", "", { shouldValidate: false });
    form.setValue("auditVarianceConfirmed", false, { shouldValidate: false });
    toast.info("Itinerary Restored", {
      description: "Restored itinerary legs to the original saved entries.",
    });
  };

  const onSubmit = async (values: LiquidateTripTicketInput) => {
    if (values.endingOdometer < values.startingOdometer) {
      form.setError("endingOdometer", {
        message:
          "Ending odometer reading must be greater than or equal to starting odometer.",
      });
      toast.warning("Invalid Odometer Reading", {
        description:
          "Ending odometer cannot be lower than starting odometer.",
      });
      return;
    }

    if (isOverTank) {
      form.setError("actualFuelConsumedLiters", {
        message: `Consumed liters (${actualConsumed.toFixed(1)} L) cannot exceed Total Fuel in Tank (${totalInTank.toFixed(1)} L).`,
      });
      toast.warning("Fuel Exceeds Tank Total", {
        description:
          "Adjust fuel consumed so it stays within Prior Balance + RIS Issued.",
      });
      return;
    }

    const kmDiff = Math.abs(stopsTotalKm - initialStopsTotalKm);
    const kmDiffPct =
      initialStopsTotalKm > 0
        ? Math.round((kmDiff / initialStopsTotalKm) * 100)
        : stopsTotalKm > 0 && initialStopsTotalKm === 0
          ? 100
          : 0;
    if (
      portalMode === "ttp" &&
      !isSinglePass &&
      kmDiff > 2 &&
      kmDiffPct > 20 &&
      !values.auditVarianceConfirmed
    ) {
      form.setError("auditVarianceConfirmed", {
        message:
          "Confirm the kilometer variance notice above (>20% and >2 km change) before closing.",
      });
      toast.warning("Variance Confirmation Required", {
        description:
          "Tick the variance confirmation checkbox in Section 2 before finalizing audit.",
      });
      return;
    }

    if (
      portalMode === "ttp" &&
      stagedDiffs.length > 0 &&
      (!values.auditEditReason || values.auditEditReason.trim().length < 5)
    ) {
      form.setError("auditEditReason", {
        message:
          "Provide a PGSO audit adjustment reason explaining the edited values.",
      });
      toast.warning("Audit Adjustment Reason Required", {
        description:
          "Explain your PGSO adjustments in Section 2 before closing liquidation.",
      });
      return;
    }

    if (portalMode === "ro" && requiresFuelReceipt && !fuelReceiptScan?.fileId) {
      form.setError("fuelReceiptFileId", {
        message:
          "Attach a photo or scan of the gas station fuel receipt before submitting liquidation to PGSO.",
      });
      toast.warning("Fuel Receipt Photo Required", {
        description:
          "Requesting Office must attach the gas station fuel receipt in Section 4 before submitting.",
      });
      return;
    }

    if (portalMode === "ro" && !physicalTicketScan?.fileId) {
      form.setError("physicalTicketFileId", {
        message:
          "Attach a photo or scan of the signed physical Trip Ticket before submitting liquidation.",
      });
      toast.warning("Signed Physical Trip Ticket Required", {
        description:
          "Requesting Office must attach the signed physical Trip Ticket scan before submitting.",
      });
      return;
    }

    if (
      portalMode !== "ro" &&
      values.signedCopyReceived &&
      !physicalTicketScan?.fileId
    ) {
      form.setError("physicalTicketFileId", {
        message:
          "Attach the signed physical Trip Ticket photo or scan while Signed Physical Trip Ticket Copy Received is toggled on.",
      });
      toast.warning("Signed Physical Trip Ticket Required", {
        description:
          "Attach the signed Trip Ticket file in Section 6, or toggle off if not received.",
      });
      return;
    }

    setPendingLiquidationValues(values);
  };

  const executeConfirmedLiquidation = async () => {
    if (!pendingLiquidationValues) return;
    const values = pendingLiquidationValues;

    const boardedList = Object.entries(boardedPassengers)
      .filter(([, checked]) => checked)
      .map(([name]) => name);

    try {
      setIsSubmitting(true);
      const res = await liquidateTripTicketAction({
        ...values,
        ...(isSinglePass && !includeDriverRating
          ? {
              driverRatingOverall: undefined,
              driverRatingPunctuality: undefined,
              driverRatingSafety: undefined,
              driverRatingProfessionalism: undefined,
              driverRatingRemarks: undefined,
            }
          : {}),
        tripTicketId: record.id,
        boardedPassengers: boardedList,
        fuelReceiptFileId: fuelReceiptScan?.fileId ?? null,
        physicalTicketFileId:
          portalMode === "ro" || values.signedCopyReceived
            ? (physicalTicketScan?.fileId ?? null)
            : null,
        signedCopyReceived: Boolean(values.signedCopyReceived),
        excessFuelCreditedLiters: calculatedCredit,
        fuelVariancePercent: `${fuelVariancePct > 0 ? "+" : ""}${fuelVariancePct}%`,
      });

      setPendingLiquidationValues(null);

      if (res.success) {
        toast.success(
          portalMode === "ro"
            ? "Liquidation Submitted to PGSO"
            : "Trip Ticket Liquidated",
          {
            description:
              res.message || "Post-trip liquidation processed cleanly.",
          }
        );
        router.push(detailHref);
        router.refresh();
      } else {
        toast.error("Liquidation Failed", {
          description: res.error || "Failed to process liquidation",
        });
      }
    } catch (err: unknown) {
      setPendingLiquidationValues(null);
      const msg =
        err instanceof Error ? err.message : "An unexpected error occurred";
      toast.error("Submission Error", {
        description: msg,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 w-full">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs sm:text-sm"
      >
        <Link
          href={listHref}
          className="font-bold text-primary hover:underline transition-colors"
        >
          {portalMode === "ro" ? "My Requests" : "Trip Tickets Queue"}
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" />
        <span className="font-bold text-foreground truncate">
          Post-Trip Liquidation Audit
        </span>
      </nav>

      {/* Top Navigation & Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          href={listHref}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-2xs w-fit"
        >
          <ArrowLeft className="size-3.5 text-muted-foreground shrink-0" />
          <span>
            {portalMode === "ro"
              ? "Back to My Requests"
              : "Back to Trip Tickets Queue"}
          </span>
        </Link>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium bg-card border border-border text-muted-foreground">
            <span>RIS Allocation:</span>
            <strong className="font-mono text-foreground font-bold">
              {record.ris?.risNumber ? `${record.ris.risNumber} • ` : ""}
              {risIssued.toFixed(1)} L {fuelTypeLabel}
            </strong>
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
              needsFollowUpTo
                ? "bg-amber-500/10 text-amber-800 border-amber-500/30 dark:text-amber-300"
                : record.liquidation && portalMode === "ttp"
                  ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300"
                  : "bg-primary/10 text-primary border-primary/25"
            }`}
          >
            <span
              className={`size-2 rounded-full ${
                needsFollowUpTo
                  ? "bg-amber-500"
                  : record.liquidation && portalMode === "ttp"
                    ? "bg-emerald-500"
                    : "bg-primary"
              }`}
            />
            <span>
              {needsFollowUpTo
                ? "Follow-Up TO Required"
                : record.liquidation && portalMode === "ttp"
                  ? "RO Submitted • Ready for PGSO Audit"
                  : isSinglePass
                    ? "PGSO Single-Pass Liquidation"
                    : "Awaiting Liquidation Audit"}
            </span>
          </span>
        </div>
      </div>

      {/* Page Title Header */}
      <div className="pb-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Post-Trip Liquidation Audit:{" "}
            <span className="font-mono text-primary">{ticketKey}</span>
          </h1>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
            {channelBadge}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          {record.requestingOffice} &bull; {record.destination} &bull; Travel
          Date: {formatDate(record.departureDate)}
        </p>
      </div>

      {/* TWO-COLUMN WORKSPACE */}
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* LEFT 8 COLUMNS */}
          <div className="lg:col-span-8 space-y-5">
            {/* 5-Circle Progress Stepper */}
            <section className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-2xs">
              <div className="relative grid grid-cols-5 gap-2 max-w-4xl mx-auto">
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute top-5 left-[10%] right-[10%] h-0.5 bg-border z-0"
                />
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute top-5 left-[10%] h-0.5 bg-primary z-0 transition-all duration-300"
                  style={{ width: "80%" }}
                />
                {[
                  { step: 1, label: "1. Submitted / TO Attached", done: true },
                  { step: 2, label: "2. Head & GO/PA Signed", done: true },
                  { step: 3, label: "3. PGSO Verify & RIS #", done: true },
                  { step: 4, label: "4. In Transit", done: true },
                  { step: 5, label: "5. Post-Trip Audit", done: false },
                ].map((s) => {
                  const isCurrent = !s.done;
                  return (
                    <div
                      key={s.step}
                      className="relative z-10 flex flex-col items-center text-center gap-2"
                    >
                      <div className="size-10 rounded-full flex items-center justify-center text-xs font-bold border-2 bg-primary text-primary-foreground border-primary shadow-xs ring-4 ring-primary/20">
                        {s.done ? <Check className="size-4" /> : s.step}
                      </div>
                      <span
                        className={`text-[11px] leading-tight ${
                          isCurrent || s.done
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

            {/* Grouped Convoy Units Bar */}
            {isConvoy && (
              <section className="rounded-xl border border-blue-200 dark:border-primary/30 bg-blue-50/40 dark:bg-primary/5 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary text-primary-foreground shrink-0">
                      Convoy Units
                    </span>
                    <p className="text-xs font-semibold text-foreground">
                      {convoyUnits.length} vehicles linked to{" "}
                      <span className="font-mono">{record.travelOrderNo}</span>{" "}
                      &mdash; audit each unit&apos;s trip ticket separately.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {convoyUnits.map((unit) => {
                    const unitTarget =
                      portalMode === "ro"
                        ? `/ro/liquidate/${encodeURIComponent(unit.tripTicketNumber || unit.identifier)}`
                        : `/trip-tickets/liquidate/${encodeURIComponent(unit.tripTicketNumber || unit.identifier)}`;
                    return (
                      <Link
                        key={unit.id}
                        href={unitTarget}
                        className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                          unit.isCurrent
                            ? "bg-card border-primary ring-2 ring-primary/20 shadow-2xs"
                            : "bg-card/80 border-border hover:bg-card"
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-bold text-primary block">
                            {unit.identifier}
                          </span>
                          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                            {unit.vehicleLabel}
                          </p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border bg-muted text-foreground border-border">
                          {unit.risNumber || "Unit"}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Follow-Up Travel Order Gate for Emergency Dispatches */}
            {needsFollowUpTo && (
              <FollowUpToCard
                tripRequestId={record.tripRequestId || record.id}
                currentTravelOrderNo={record.travelOrderNo}
                onSuccess={() => router.refresh()}
              />
            )}

            {/* 1. LOCKED PRE-TRIP & FUEL ISSUANCE BASELINE (View TO) */}
            <LiquidationMissionReference
              record={record}
              onOpenDoc={(key) => setScanFocus(key)}
            />

            {/* 2. FIELD ITINERARY OF TRAVEL (View TT) */}
            <LiquidationItineraryEditor
              form={form}
              record={record}
              portalMode={portalMode}
              fields={fields}
              initialStops={initialStops}
              stopsTotalKm={stopsTotalKm}
              initialStopsTotalKm={initialStopsTotalKm}
              isItineraryEdited={isItineraryEdited}
              stagedDiffs={stagedDiffs}
              onAddLeg={handleAddWaypointLeg}
              onResetStops={handleResetStopsToSaved}
              onPromptRemoveLeg={promptRemoveLeg}
              onOpenDoc={(key) => setScanFocus(key)}
            />

            {/* 3. ODOMETER VERIFICATION */}
            <LiquidationOdometerManifestCard
              form={form}
              record={record}
              portalMode={portalMode}
              baselineOdo={baselineOdo}
              initialEndingOdo={initialEndingOdo}
              initialDiscrepancyRemarks={initialDiscrepancyRemarks}
              totalDistance={totalDistance}
              stopsTotalKm={stopsTotalKm}
              actualConsumed={actualConsumed}
              onOpenDoc={(key) => setScanFocus(key)}
            />

            {/* 4. FUEL & TANK BALANCE (View RIS) */}
            <LiquidationFuelCard
              form={form}
              record={record}
              portalMode={portalMode}
              priorBalance={priorBalance}
              risIssued={risIssued}
              totalInTank={totalInTank}
              actualConsumed={actualConsumed}
              endingTankBalance={endingTankBalance}
              totalDistance={totalDistance}
              fuelTypeLabel={fuelTypeLabel}
              activeFuelRate={activeFuelRate}
              fuelVariancePct={fuelVariancePct}
              isFuelVarianceExceeded={isFuelVarianceExceeded}
              initialFuelConsumed={initialFuelConsumed}
              initialFuelCost={initialFuelCost}
              initialFuelReceiptNo={initialFuelReceiptNo}
              fuelReceiptScan={fuelReceiptScan}
              onFuelReceiptUploaded={(meta) => {
                setFuelReceiptScan(meta);
                form.setValue("fuelReceiptFileId", meta.fileId, {
                  shouldValidate: true,
                });
                form.clearErrors("fuelReceiptFileId");
              }}
              onFuelReceiptCleared={() => {
                setFuelReceiptScan(null);
                form.setValue("fuelReceiptFileId", null, {
                  shouldValidate: true,
                });
              }}
              onOpenDoc={(key) => setScanFocus(key)}
            />

            {/* 5. PASSENGER MANIFEST & SIGNATURES (Separate Card) */}
            <PassengerManifestCard
              requesterName={record.requesterName}
              requestingOffice={record.requestingOffice}
              passengerNames={record.passengerNames}
              passengerCount={record.passengerCount}
              driverFieldLog={record.driverFieldLog}
              cardTitle="5. Passenger Manifest & Signatures"
              editableBoarding
              boardedPassengers={boardedPassengers}
              onToggleBoarded={handleToggleBoarded}
            />

            {/* 6. OPTIONAL NOTES & OPTIONAL PHYSICAL TT ATTACHMENT */}
            <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
              <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="size-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <FileText className="size-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-foreground">
                      6. Notes &amp; Signed Physical Trip Ticket{" "}
                      {portalMode === "ro" || isSinglePass ? "& Driver Rating" : ""}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-1">
                      {portalMode === "ro"
                        ? "Attach the signed Trip Ticket scan, rate the driver, and submit to PGSO."
                        : isSinglePass
                          ? "Optional notes, signed Trip Ticket scan, and driver rating. Closes the trip in one step."
                          : "Optional audit notes and optional signed physical Trip Ticket attachment."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6 space-y-5">
                <FormField
                  control={form.control}
                  name="remarks"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <FormLabel className="text-xs font-semibold text-foreground">
                          {portalMode === "ro"
                            ? "RO Submission Remarks (Optional)"
                            : "PGSO Liquidation Notes (Optional)"}
                        </FormLabel>
                        <InlineResetButton
                          visible={isRemarksEdited}
                          title="Reset notes"
                          onClick={() =>
                            form.setValue("remarks", initialRemarks, {
                              shouldValidate: true,
                            })
                          }
                        />
                      </div>
                      <FormControl>
                        <Textarea
                          rows={2}
                          placeholder="Add notes on fuel receipts, route detours, or field observations..."
                          className="text-xs"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {portalMode === "ro" ? (
                  <>
                    <div className="space-y-1">
                      <WalkinFileUploadBox
                        label="Signed Physical Trip Ticket Scan / Photo"
                        placeholder="Upload photo or PDF of the physical Trip Ticket signed by passenger & driver."
                        required
                        uploadButtonLabel="Attach"
                        value={physicalTicketScan}
                        onUploaded={(meta) => {
                          setPhysicalTicketScan(meta);
                          form.setValue("physicalTicketFileId", meta.fileId, {
                            shouldValidate: true,
                          });
                          form.setValue("signedCopyReceived", true, {
                            shouldValidate: true,
                          });
                          form.clearErrors([
                            "physicalTicketFileId",
                            "signedCopyReceived",
                          ]);
                        }}
                        onClear={() => {
                          setPhysicalTicketScan(null);
                          form.setValue("physicalTicketFileId", null, {
                            shouldValidate: true,
                          });
                        }}
                      />
                      {form.formState.errors.physicalTicketFileId?.message && (
                        <p className="text-xs font-medium text-destructive">
                          {form.formState.errors.physicalTicketFileId.message}
                        </p>
                      )}
                    </div>

                    <FormField
                      control={form.control}
                      name="sendingDuplicateCopyToPgso"
                      render={({ field }) => (
                        <FormItem className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-4 py-3">
                          <div className="space-y-0.5">
                            <FormLabel className="text-xs font-semibold text-foreground cursor-pointer">
                              Also Send Duplicate Physical Copy to PGSO (Optional)
                            </FormLabel>
                            <p className="text-[11px] text-muted-foreground">
                              Optional: toggle on if your office is also sending a
                              physical duplicate copy to the PGSO counter.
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
                  </>
                ) : (
                  <div className="space-y-3">
                    <FormField
                      control={form.control}
                      name="signedCopyReceived"
                      render={({ field }) => (
                        <FormItem className="rounded-lg border border-border bg-muted/20 px-4 py-3 space-y-1">
                          <div className="flex items-center justify-between gap-3">
                            <div className="space-y-0.5">
                              <FormLabel className="text-xs font-semibold text-foreground cursor-pointer">
                                Signed Physical Trip Ticket Copy Received
                              </FormLabel>
                              <p className="text-[11px] text-muted-foreground">
                                Toggle on when attaching or verifying a signed physical Trip Ticket copy (attachment required when toggled on).
                              </p>
                            </div>
                            <FormControl>
                              <Switch
                                checked={Boolean(field.value)}
                                onCheckedChange={(checked) => {
                                  field.onChange(checked);
                                  if (!checked) {
                                    form.clearErrors([
                                      "signedCopyReceived",
                                      "physicalTicketFileId",
                                    ]);
                                  }
                                }}
                              />
                            </FormControl>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Hidden unless Signed Physical Trip Ticket Copy Received is toggled ON */}
                    {isSignedCopyReceived && (
                      <div className="space-y-2">
                        <WalkinFileUploadBox
                          label="Signed Physical Trip Ticket Scan / Photo"
                          placeholder="Attach photo or PDF of the physical Trip Ticket signed by passenger & driver."
                          required
                          uploadButtonLabel="Attach"
                          value={physicalTicketScan}
                          onUploaded={(meta) => {
                            setPhysicalTicketScan(meta);
                            form.setValue("physicalTicketFileId", meta.fileId, {
                              shouldValidate: true,
                            });
                            form.clearErrors([
                              "physicalTicketFileId",
                              "signedCopyReceived",
                            ]);
                          }}
                          onClear={() => {
                            setPhysicalTicketScan(null);
                            form.setValue("physicalTicketFileId", null, {
                              shouldValidate: true,
                            });
                          }}
                        />

                        {!physicalTicketScan && (
                          <p className="text-xs text-destructive font-medium">
                            Attach a signed physical Trip Ticket scan or photo above before liquidating, or turn off the toggle.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* RO rates the driver; on PGSO single-pass trips TTP can add an optional rating */}
                {(portalMode === "ro" || isSinglePass) && (
                  <div className="space-y-3 pt-4 border-t border-border">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-foreground">
                        Post-Trip Driver Rating (1–5 Scale)
                        {isSinglePass && (
                          <span className="ml-2 text-[11px] font-medium text-muted-foreground">
                            Optional
                          </span>
                        )}
                      </p>
                      {isSinglePass ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-muted-foreground">
                            Rate this driver
                          </span>
                          <Switch
                            checked={includeDriverRating}
                            onCheckedChange={setIncludeDriverRating}
                          />
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          Submitted with your RO liquidation to PGSO
                        </span>
                      )}
                    </div>
                    {(portalMode === "ro" || includeDriverRating) && (
                    <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(
                        [
                          { name: "driverRatingOverall", label: "Overall" },
                          {
                            name: "driverRatingPunctuality",
                            label: "Punctuality",
                          },
                          { name: "driverRatingSafety", label: "Road Safety" },
                          {
                            name: "driverRatingProfessionalism",
                            label: "Conduct",
                          },
                        ] as const
                      ).map((criterion) => {
                        const currentVal = form.watch(criterion.name) ?? 5;
                        return (
                          <div
                            key={criterion.name}
                            className="p-3 rounded-lg border border-border bg-muted/15 space-y-2"
                          >
                            <span className="text-[11px] font-medium text-muted-foreground block">
                              {criterion.label}
                            </span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((score) => (
                                <button
                                  key={score}
                                  type="button"
                                  onClick={() =>
                                    form.setValue(criterion.name, score)
                                  }
                                  className={cn(
                                    "size-6 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer",
                                    currentVal === score
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-background border border-border text-muted-foreground hover:text-foreground"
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
                    </>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT 4 COLUMNS (STICKY RAIL) */}
          <LiquidationRightRail
            record={record}
            portalMode={portalMode}
            isSinglePass={isSinglePass}
            listHref={listHref}
            detailHref={detailHref}
            printHref={printHref}
            totalDistance={totalDistance}
            actualConsumed={actualConsumed}
            calculatedCredit={calculatedCredit}
            endingTankBalance={endingTankBalance}
            isOverTank={isOverTank}
            stopsCount={fields.length}
            stopsTotalKm={stopsTotalKm}
            isOdometerValid={isOdometerValid}
            isFuelValid={isFuelValid}
            requiresFuelReceipt={requiresFuelReceipt}
            hasFuelReceiptAttachment={hasFuelReceiptAttachment}
            hasPhysicalTicketAttachment={hasPhysicalTicketAttachment}
            isSignedCopyReceived={isSignedCopyReceived}
            needsFollowUpTo={needsFollowUpTo}
            isSubmitting={isSubmitting}
          />
        </form>
      </Form>

      {/* Contextual Document Preview Modal */}
      <DocumentPreviewModal
        open={Boolean(scanFocus)}
        onOpenChange={(open) => {
          if (!open) setScanFocus(null);
        }}
        title="Trip Ticket Documents & Evidence Scans"
        subtitle={`${ticketKey} (${record.travelOrderNo || "TO Pending"})`}
        documents={uploadedDocs}
        activeKey={scanFocus || "to"}
        onSelectKey={(k) => setScanFocus(k as LiquidationDocKey)}
      />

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

      <ConfirmationModal
        isOpen={pendingLiquidationValues !== null}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setPendingLiquidationValues(null);
        }}
        title={
          portalMode === "ro"
            ? "Submit Post-Trip Liquidation to PGSO?"
            : "Approve Liquidation & Close COA Audit?"
        }
        description={
          portalMode === "ro"
            ? `Submit liquidation for ${ticketKey} (${totalDistance.toLocaleString()} km logged, ${actualConsumed.toFixed(1)} L fuel consumed, ${endingTankBalance.toFixed(1)} L remaining tank balance) to PGSO for final audit?`
            : `Finalize and close Trip Ticket ${ticketKey} (${totalDistance.toLocaleString()} km logged, ${actualConsumed.toFixed(1)} L fuel consumed, ${endingTankBalance.toFixed(1)} L remaining tank balance)? Once closed, vehicle odometer and fuel ledger balances update permanently.`
        }
        confirmText={
          portalMode === "ro"
            ? "Confirm & Submit to PGSO"
            : "Confirm & Close Audit"
        }
        variant="primary"
        isLoading={isSubmitting}
        onConfirm={executeConfirmedLiquidation}
      />
    </div>
  );
}
