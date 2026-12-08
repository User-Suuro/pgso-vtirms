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
  ClockCounterClockwise,
  FileText,
  Lock,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { LiquidationRevisionModal } from "@/components/trip-tickets/modals/liquidation-revision-modal";
import { InteractiveTripTicketSheet } from "@/components/trip-tickets/shared/interactive-trip-ticket-sheet";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import { type LiquidationDocKey } from "./liquidation-mission-reference";
import { LiquidationFuelCard } from "./liquidation-fuel-card";
import { LiquidationRightRail } from "./liquidation-right-rail";
import { InlineResetButton } from "./inline-reset-button";
import {
  liquidateTripTicketSchema,
  type LiquidateTripTicketInput,
} from "@/schemas/trip-ticket.schema";
import {
  amendClosedLiquidationAction,
  liquidateTripTicketAction,
  verifyAdminPasswordForLiquidationEditAction,
} from "@/actions/trip-ticket.actions";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import { isSinglePassLiquidation } from "@/lib/trip-liquidation-mode";
import {
  isLiquidationRevisionReason,
  parseLiquidationRevisionIssues,
} from "@/lib/deficiency-issues";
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
  const isClosed = record.ticketStatus === "liquidated_closed";
  const isLiquidationReturned =
    !isClosed && isLiquidationRevisionReason(record.deficiencyReason);
  const returnedLiquidationAreas = parseLiquidationRevisionIssues(
    record.deficiencyReason
  );
  const isSinglePass = portalMode === "ttp" && isSinglePassLiquidation(record);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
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
  const [justSubmittedCurrent, setJustSubmittedCurrent] = useState(false);
  const [pendingExitHref, setPendingExitHref] = useState<string | null>(null);
  const [isAmendingClosed, setIsAmendingClosed] = useState(false);
  const [adminAuthOpen, setAdminAuthOpen] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [isVerifyingAdmin, setIsVerifyingAdmin] = useState(false);
  const [verifiedAdminPassword, setVerifiedAdminPassword] = useState("");
  const [amendmentNote, setAmendmentNote] = useState("");
  const [amendmentNoteError, setAmendmentNoteError] = useState<string | null>(null);
  const [liquidationViewVersion, setLiquidationViewVersion] = useState<
    "amended" | "original"
  >("amended");
  const hasOriginalSnapshot = Boolean(record.liquidation?.originalSnapshot);
  const canAmendClosed =
    isClosed &&
    portalMode === "ttp" &&
    !record.liquidation?.amendedAt &&
    !hasOriginalSnapshot;
  const viewingOriginal =
    isClosed &&
    !isAmendingClosed &&
    hasOriginalSnapshot &&
    liquidationViewVersion === "original";
  const isRoSubmitted =
    portalMode === "ro" &&
    !isLiquidationReturned &&
    (Boolean(record.liquidation) || justSubmittedCurrent);
  const isReadOnlyView = (isClosed && !isAmendingClosed) || isRoSubmitted;
  const [scanFocus, setScanFocus] = useState<LiquidationDocKey | null>(null);
  const [physicalTicketScan, setPhysicalTicketScan] =
    useState<UploadedScanMeta | null>(() => {
      const fileId =
        record.documents.physicalTicketFileId ||
        record.documents.tripTicketFileId ||
        null;
      const url =
        record.documents.physicalTicketFileUrl ||
        record.documents.tripTicketFileUrl ||
        null;
      if (fileId && url) {
        return {
          fileId,
          filename:
            record.documents.physicalTicketFileName ||
            record.documents.tripTicketFileName ||
            "Signed Physical Trip Ticket",
          url,
        };
      }
      return null;
    });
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
  const defaultPriorBalance = parseFloat(record.vehicle?.fuelBalanceLiters || "0") || 0;
  const [priorBalanceOverride, setPriorBalanceOverride] = useState<string>(
    defaultPriorBalance.toFixed(1)
  );
  const [tankBalanceNote, setTankBalanceNote] = useState<string>("");
  const isTankBalanceEdited =
    Math.abs((parseFloat(priorBalanceOverride) || 0) - defaultPriorBalance) > 0.01;
  const priorBalance =
    portalMode === "ttp"
      ? parseFloat(priorBalanceOverride) || 0
      : defaultPriorBalance;
  const risIssued =
    parseFloat(
      record.ris?.netIssuedLiters ||
        record.ris?.allocatedLiters ||
        "0"
    ) || 0;
  const hasFuelRis = Boolean(record.ris) && risIssued > 0;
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
  const initialFuelConsumed = !hasFuelRis
    ? "0"
    : record.liquidation?.actualFuelConsumedLiters || driverLoggedFuel || "";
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
  const savedStationMatch = rawSavedRemarks.match(/\[FUEL STATION:\s*([^\]]+)\]/);
  const savedPoMatch = rawSavedRemarks.match(/\[PO NUMBER:\s*([^\]]+)\]/);
  const savedLostReceiptMatch = rawSavedRemarks.match(
    /\[LOST FUEL RECEIPT JUSTIFICATION:\s*([^\]]+)\]/
  );
  const initialPoNumber = savedPoMatch?.[1]?.trim() || "";
  const initialFuelStationName =
    savedStationMatch?.[1]?.trim() ||
    (record.ris?.depotSource &&
    record.ris.depotSource.toLowerCase() !== "partner gas station"
      ? record.ris.depotSource
      : "");
  const initialHasLostFuelReceipt = Boolean(savedLostReceiptMatch);
  const initialLostFuelReceiptRemarks = savedLostReceiptMatch?.[1]?.trim() || "";
  const initialRemarks = rawSavedRemarks
    .replace(
      /^\[(ODOMETER DISCREPANCY REASON|RO OPTIONAL DUPLICATE HARDCOPY|PGSO AUDIT REASON|PO NUMBER|FUEL STATION|LOST FUEL RECEIPT JUSTIFICATION):[^\]]*\]\s*/gm,
      ""
    )
    .trim();

  const form = useForm<LiquidateTripTicketInput>({
    resolver: zodResolver(liquidateTripTicketSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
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
      fuelStationName: initialFuelStationName,
      poNumber: initialPoNumber,
      hasLostFuelReceipt: initialHasLostFuelReceipt,
      lostFuelReceiptRemarks: initialLostFuelReceiptRemarks,
      destination: record.destination,
      purpose: record.purpose,
      auditEditReason: "",
      auditVarianceConfirmed: false,
      remarks: initialRemarks,
      stops: initialStops,
      hasOdometerOverride: initialHasOdoOverride,
      odometerDiscrepancyRemarks: initialDiscrepancyRemarks,
  physicalTicketFileId:
    record.documents.physicalTicketFileId ||
    record.documents.tripTicketFileId ||
    null,
  signedCopyReceived: Boolean(
    record.documents.physicalTicketFileId ||
      record.documents.tripTicketFileId ||
      record.signedCopyReceivedAt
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

  const rawStops = form.watch("stops");
  const watchedStops = useMemo(() => rawStops || [], [rawStops]);
  const stopsTotalKm = watchedStops.reduce(
    (sum, s) => sum + (Number(s.kmsTravelled) || 0),
    0
  );

  const hasOdometerOverride = form.watch("hasOdometerOverride") || false;
  const startingOdo = form.watch("startingOdometer") || 0;
  const endingOdo = form.watch("endingOdometer") || 0;
  const totalDistance = hasOdometerOverride
    ? stopsTotalKm
    : Math.max(0, endingOdo - startingOdo);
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
  const watchedFuelStationName = (form.watch("fuelStationName") || "").trim();
  const hasLostFuelReceipt = Boolean(form.watch("hasLostFuelReceipt"));
  const watchedLostReceiptRemarks = (form.watch("lostFuelReceiptRemarks") || "").trim();
  const hasPhysicalTicketAttachment = Boolean(
    physicalTicketScan?.fileId ||
      record.documents.tripTicketFileId ||
      record.documents.physicalTicketFileId
  );
  const hasFuelReceiptAttachment = Boolean(fuelReceiptScan?.fileId);
  const requiresFuelReceipt =
    hasFuelRis &&
    !hasLostFuelReceipt &&
    (risIssued > 0 || watchedFuelCostNum > 0 || Boolean(watchedFuelReceiptNo));
  const isSignedCopyReceived = Boolean(form.watch("signedCopyReceived"));
  const watchedRemarks = form.watch("remarks") ?? "";
  const isRemarksEdited = watchedRemarks !== initialRemarks;
  const [fuelUnitPrice, setFuelUnitPrice] = useState<string>(() => {
    const costNum = parseFloat(initialFuelCost) || 0;
    const litersNum = parseFloat(initialFuelConsumed) || risIssued || 0;
    if (costNum > 0 && litersNum > 0) {
      return (costNum / litersNum).toFixed(2);
    }
    return activeFuelRate > 0 ? activeFuelRate.toFixed(2) : "";
  });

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

  type UndoSnapshot = {
    startingOdometer: number;
    endingOdometer: number;
    actualFuelConsumedLiters: string;
    fuelCost: string;
    fuelUnitPrice: string;
    remarks: string;
    hasOdometerOverride: boolean;
    odometerDiscrepancyRemarks: string;
    stops: LiquidateTripTicketInput["stops"];
  };
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);

  const pushUndoSnapshot = () => {
    const vals = form.getValues();
    setUndoStack((prev) => [
      ...prev.slice(-24),
      {
        startingOdometer: vals.startingOdometer,
        endingOdometer: vals.endingOdometer,
        actualFuelConsumedLiters: vals.actualFuelConsumedLiters || "",
        fuelCost: vals.fuelCost || "",
        fuelUnitPrice,
        remarks: vals.remarks || "",
        hasOdometerOverride: Boolean(vals.hasOdometerOverride),
        odometerDiscrepancyRemarks: vals.odometerDiscrepancyRemarks || "",
        stops: (vals.stops || []).map((s) => ({ ...s })),
      },
    ]);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    form.setValue("startingOdometer", last.startingOdometer, { shouldValidate: true });
    form.setValue("endingOdometer", last.endingOdometer, { shouldValidate: true });
    form.setValue("actualFuelConsumedLiters", last.actualFuelConsumedLiters, { shouldValidate: true });
    form.setValue("fuelCost", last.fuelCost, { shouldValidate: true });
    setFuelUnitPrice(last.fuelUnitPrice);
    form.setValue("remarks", last.remarks, { shouldValidate: true });
    form.setValue("hasOdometerOverride", last.hasOdometerOverride, { shouldValidate: true });
    form.setValue("odometerDiscrepancyRemarks", last.odometerDiscrepancyRemarks, { shouldValidate: true });
    replace(last.stops || []);
  };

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
    if (hasOdometerOverride) {
      form.setValue("endingOdometer", startingOdo + stopsTotalKm, {
        shouldValidate: true,
      });
    } else if (!record.liquidation && driverLoggedEndOdo === null) {
      form.setValue("startingOdometer", baselineOdo, { shouldValidate: true });
      form.setValue("endingOdometer", baselineOdo + stopsTotalKm, {
        shouldValidate: true,
      });
    }
  }, [hasOdometerOverride, startingOdo, baselineOdo, stopsTotalKm, record.liquidation, driverLoggedEndOdo, form]);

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
  const areAllStopsComplete =
    watchedStops.length > 0 &&
    watchedStops.every(
      (s) => Boolean((s.fromPlace || "").trim()) && Boolean((s.toPlace || "").trim())
    );
  const isFuelValid =
    actualFuelRaw.trim().length > 0 &&
    /^\d+(\.\d{1,2})?$/.test(actualFuelRaw.trim()) &&
    actualConsumed >= 0 &&
    actualConsumed <= 5000 &&
    (!hasFuelRis ||
      (Boolean(watchedFuelStationName) &&
        (hasLostFuelReceipt
          ? watchedLostReceiptRemarks.length >= 5
          : watchedFuelCostNum > 0 && Boolean(watchedFuelReceiptNo))));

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
  const unsubmittedOtherConvoyUnits = useMemo(() => {
    if (!isConvoy) return [];
    return convoyUnits.filter((u) => {
      if (u.isCurrent) return false;
      if (portalMode === "ro") {
        return !u.hasLiquidation && u.ticketStatus !== "liquidated_closed";
      }
      return u.ticketStatus !== "liquidated_closed";
    });
  }, [isConvoy, convoyUnits, portalMode]);

  const handleNavigateOut = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetHref: string
  ) => {
    const isCurrentDone =
      justSubmittedCurrent ||
      (portalMode === "ro"
        ? Boolean(record.liquidation) || record.ticketStatus === "liquidated_closed"
        : record.ticketStatus === "liquidated_closed");
    if (isCurrentDone && unsubmittedOtherConvoyUnits.length > 0) {
      e.preventDefault();
      setPendingExitHref(targetHref);
    }
  };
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
      ...(hasFuelRis
        ? [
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
          ]
        : []),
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

    if (
      !isAmendingClosed &&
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
          "Explain your PGSO adjustments in PGSO Liquidation Notes before closing liquidation.",
      });
      return;
    }

    if (hasFuelRis && !watchedFuelStationName) {
      form.setError("fuelStationName", {
        message: "Enter the fuel station or supplier name.",
      });
      toast.warning("Fuel Station Required", {
        description: "Enter the Fuel Station / Supplier in Fuel and Receipt.",
      });
      return;
    }

    if (requiresFuelReceipt && watchedFuelCostNum <= 0) {
      form.setError("fuelCost", {
        message:
          "Enter the Total Fuel Amount Paid from the receipt in the Digital Trip Ticket, or check 'Fuel receipt lost or unavailable'.",
      });
      toast.warning("Fuel Amount Required", {
        description:
          "Enter the peso Amount from the gas station receipt in the Digital Trip Ticket above.",
      });
      return;
    }

    if (requiresFuelReceipt && !watchedFuelReceiptNo) {
      form.setError("fuelReceiptNo", {
        message:
          "Enter the gas station Official Receipt (OR) number, or check 'Fuel receipt lost or unavailable'.",
      });
      toast.warning("Official Receipt (OR) Number Required", {
        description:
          "Enter the OR number in Fuel and Receipt, or mark the receipt as lost/unavailable with an explanation.",
      });
      return;
    }

    if (requiresFuelReceipt && !fuelReceiptScan?.fileId) {
      form.setError("fuelReceiptFileId", {
        message:
          "Attach a photo or scan of the gas station fuel receipt, or check 'Fuel receipt lost or unavailable'.",
      });
      toast.warning("Fuel Receipt Photo Required", {
        description:
          "Attach the gas station fuel receipt in Fuel and Receipt before submitting or closing.",
      });
      return;
    }

    if (hasFuelRis && hasLostFuelReceipt && watchedLostReceiptRemarks.length < 5) {
      form.setError("lostFuelReceiptRemarks", {
        message: "Provide a brief explanation for the missing fuel receipt (min 5 characters).",
      });
      toast.warning("Explanation Required", {
        description: "Explain why the fuel receipt is unavailable before submitting.",
      });
      return;
    }

    const resolvedPhysicalTicketFileId =
      values.physicalTicketFileId ||
      physicalTicketScan?.fileId ||
      record.documents.physicalTicketFileId ||
      record.documents.tripTicketFileId ||
      null;

    if (portalMode === "ro" && !resolvedPhysicalTicketFileId) {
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

    setPendingLiquidationValues(values);
  };

  const handleVerifyAdminForAmendment = async () => {
    setAdminAuthError(null);
    setAmendmentNoteError(null);

    if (!adminPasswordInput.trim()) {
      setAdminAuthError("Enter the administrator password.");
      return;
    }
    if (amendmentNote.trim().length < 5) {
      setAmendmentNoteError(
        "Enter a brief reason for amending this closed liquidation (minimum 5 characters)."
      );
      return;
    }

    try {
      setIsVerifyingAdmin(true);
      const res = await verifyAdminPasswordForLiquidationEditAction(
        adminPasswordInput
      );
      if (!res.success) {
        setAdminAuthError(res.error || "Incorrect administrator password.");
        return;
      }
      setVerifiedAdminPassword(adminPasswordInput);
      setAdminPasswordInput("");
      setAdminAuthOpen(false);
      setIsAmendingClosed(true);
      toast.success("Editing Unlocked", {
        description:
          "You can now update this liquidation. After saving, it can't be edited again.",
      });
    } catch (err: unknown) {
      setAdminAuthError(
        err instanceof Error ? err.message : "Failed to verify administrator password."
      );
    } finally {
      setIsVerifyingAdmin(false);
    }
  };

  const executeConfirmedLiquidation = async () => {
    if (!pendingLiquidationValues) return;
    const values = pendingLiquidationValues;

    const boardedList = Object.entries(boardedPassengers)
      .filter(([, checked]) => checked)
      .map(([name]) => name);

    try {
      setIsSubmitting(true);

      if (isAmendingClosed) {
        const res = await amendClosedLiquidationAction({
          ...values,
          tripTicketId: record.id,
          excessFuelCreditedLiters: calculatedCredit,
          adminPassword: verifiedAdminPassword,
          amendmentNote: amendmentNote.trim(),
        });

        setPendingLiquidationValues(null);

        if (res.success) {
          setIsAmendingClosed(false);
          setVerifiedAdminPassword("");
          setAmendmentNote("");
          setLiquidationViewVersion("amended");
          toast.success("Liquidation Updated", {
            description:
              "Changes saved. You can switch between the latest and previous versions anytime.",
          });
          router.refresh();
        } else {
          toast.error("Amendment Failed", {
            description: res.error || "Could not save amended liquidation.",
          });
        }
        return;
      }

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
            ? (values.physicalTicketFileId ||
                physicalTicketScan?.fileId ||
                record.documents.physicalTicketFileId ||
                record.documents.tripTicketFileId ||
                null)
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

        if (unsubmittedOtherConvoyUnits.length > 0) {
          setJustSubmittedCurrent(true);
          router.refresh();
        } else {
          router.push(detailHref);
          router.refresh();
        }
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
          onClick={(e) => handleNavigateOut(e, listHref)}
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
          onClick={(e) => handleNavigateOut(e, listHref)}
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
          {hasFuelRis && (
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium bg-card border border-border text-muted-foreground">
              <span>RIS Allocation:</span>
              <strong className="font-mono text-foreground font-bold">
                {record.ris?.risNumber ? `${record.ris.risNumber} • ` : ""}
                {risIssued.toFixed(1)} L {fuelTypeLabel}
              </strong>
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
              needsFollowUpTo
                ? "bg-amber-500/10 text-amber-800 border-amber-500/30 dark:text-amber-300"
                : record.liquidation || justSubmittedCurrent
                  ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300"
                  : "bg-primary/10 text-primary border-primary/25"
            }`}
          >
            <span
              className={`size-2 rounded-full ${
                needsFollowUpTo
                  ? "bg-amber-500"
                  : record.liquidation || justSubmittedCurrent
                    ? "bg-emerald-500"
                    : "bg-primary"
              }`}
            />
            <span>
              {isClosed
                ? "Liquidation Finalized • Read-Only"
                : needsFollowUpTo
                  ? "Follow-Up TO Required"
                  : record.liquidation || justSubmittedCurrent
                    ? portalMode === "ttp"
                      ? "RO Submitted • Ready for PGSO Audit"
                      : "Submitted to PGSO • Pending COA Audit"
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
                  { step: 5, label: "5. Post-Trip Audit", done: isClosed },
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

            {/* Liquidation Returned for Revision Notice */}
            {isLiquidationReturned && (
              <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/5 flex items-start gap-3">
                <WarningCircle className="size-5 text-destructive shrink-0 mt-0.5" />
                <div className="space-y-1.5 text-xs min-w-0">
                  <p className="font-bold text-destructive">
                    {portalMode === "ro"
                      ? "Liquidation Returned by PGSO for Revision"
                      : "Liquidation Returned to Requesting Office"}
                  </p>
                  {returnedLiquidationAreas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {returnedLiquidationAreas.map((area) => (
                        <span
                          key={area}
                          className="px-2 py-0.5 rounded bg-card border border-destructive/25 text-[11px] font-semibold text-foreground"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  )}
                  {record.deficiencyRemarks && (
                    <p className="text-foreground leading-relaxed">
                      {record.deficiencyRemarks}
                    </p>
                  )}
                </div>
              </div>
            )}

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
                    const isUnitClosed = unit.ticketStatus === "liquidated_closed";
                    const isUnitSubmitted = Boolean(unit.hasLiquidation) && !isUnitClosed;
                    const unitStatusLabel = isUnitClosed
                      ? "Closed"
                      : isUnitSubmitted
                        ? "Submitted"
                        : "Not Submitted";
                    const unitStatusCls = isUnitClosed
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                      : isUnitSubmitted
                        ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                        : "bg-muted text-muted-foreground border-border";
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
                            {unit.risNumber ? ` • ${unit.risNumber}` : ""}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border ${unitStatusCls}`}
                        >
                          {unitStatusLabel}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* EDITING CLOSED LIQUIDATION BANNER */}
            {isAmendingClosed && (
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 flex items-start gap-3">
                <Lock className="size-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs min-w-0">
                  <p className="font-bold text-amber-900 dark:text-amber-300">
                    Editing Closed Liquidation
                  </p>
                  <p className="text-amber-800/90 dark:text-amber-200/80 leading-relaxed">
                    Reason: <span className="font-semibold">{amendmentNote}</span>. Please review your entries carefully — once saved, this liquidation can&apos;t be edited again. The previous version will stay saved for reference.
                  </p>
                </div>
              </div>
            )}

            {/* LATEST vs PREVIOUS VERSION SWITCHER */}
            {isClosed && hasOriginalSnapshot && !isAmendingClosed && record.liquidation && (
              <section className="rounded-xl border border-border bg-card p-4 space-y-3 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="size-9 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
                      <ClockCounterClockwise className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground">
                        Updated Liquidation
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Updated by {record.liquidation.amendedBy || "PGSO"}
                        {record.liquidation.amendedAt
                          ? ` on ${formatDate(record.liquidation.amendedAt)}`
                          : ""}
                        {record.liquidation.amendmentNote
                          ? ` • Reason: "${record.liquidation.amendmentNote}"`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1 shrink-0 w-fit">
                    <button
                      type="button"
                      onClick={() => setLiquidationViewVersion("amended")}
                      className={cn(
                        "px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                        liquidationViewVersion === "amended"
                          ? "bg-card text-foreground shadow-2xs border border-border"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Latest Version
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiquidationViewVersion("original")}
                      className={cn(
                        "px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                        liquidationViewVersion === "original"
                          ? "bg-card text-foreground shadow-2xs border border-border"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Previous Version
                    </button>
                  </div>
                </div>
                {viewingOriginal && (
                  <div className="px-3 py-2 rounded-lg bg-muted/50 border border-border text-[11px] text-muted-foreground">
                    You are viewing the <strong className="text-foreground">Previous Version</strong> saved before the update. Switch back to <strong className="text-foreground">Latest Version</strong> to see the current official record.
                  </div>
                )}
              </section>
            )}

            {/* DIGITAL DRIVER'S TRIP TICKET (MAIN LIQUIDATION FORM / FINAL PRINTABLE RECORD WHEN SUBMITTED OR CLOSED) */}
            <div className="overflow-x-auto px-2 pt-1 pb-6">
              {(() => {
                const origSnap = viewingOriginal
                  ? record.liquidation?.originalSnapshot || null
                  : null;
                const displayStops = origSnap
                  ? (origSnap.itineraryStops || []).map((s) => ({
                      travelDateTime: [s.tripDate, s.departureTime]
                        .filter(Boolean)
                        .join(" "),
                      origin: s.fromPlace,
                      destination: s.toPlace,
                      distanceKm: Number(s.kmsTravelled) || 0,
                    }))
                  : watchedStops.map((s) => ({
                      travelDateTime: [s.tripDate, s.departureTime]
                        .filter(Boolean)
                        .join(" "),
                      origin: s.fromPlace,
                      destination: s.toPlace,
                      distanceKm: Number(s.kmsTravelled) || 0,
                    }));
                const displayStartOdo = origSnap
                  ? String(origSnap.startingOdometer)
                  : String(startingOdo);
                const displayEndOdo = origSnap
                  ? String(origSnap.endingOdometer)
                  : String(endingOdo);
                const displayDistance = origSnap
                  ? origSnap.totalDistanceKm
                  : totalDistance;
                const displayConsumedNum = origSnap
                  ? parseFloat(origSnap.actualFuelConsumedLiters || "0") || 0
                  : actualConsumed;
                const displayEndingTank = origSnap
                  ? Math.max(0, totalInTank - displayConsumedNum)
                  : endingTankBalance;
                const displayFuelAmount = origSnap
                  ? origSnap.fuelCost || ""
                  : watchedFuelCost;
                const displayRemarks = origSnap
                  ? origSnap.remarks || ""
                  : watchedRemarks;

                return (
              <InteractiveTripTicketSheet
                readOnly
                liquidationEditable={!isReadOnlyView}
                fuelEditable={hasFuelRis}
                fuelConsumedEditable={hasFuelRis || totalInTank > 0}
                officeName={record.requestingOffice}
                officeShort={getOfficeShortcut(record.requestingOffice)}
                officeLogoUrl={record.requestingOfficeLogoUrl}
                tripTicketNo={record.tripTicketNumber || record.businessIdentifier}
                issuanceDateLabel={formatDate(
                  record.ris?.issuedAt || record.createdAt
                )}
                plateNo={
                  record.vehicle?.plateNo ||
                  record.borrowedDetails?.plateNo ||
                  "TBD"
                }
                vehicleModel={
                  record.vehicle
                    ? `${record.vehicle.brand} ${record.vehicle.model}`
                    : record.borrowedDetails?.model || ""
                }
                driverName={
                  record.driver?.fullName ||
                  record.borrowedDetails?.driverName ||
                  "Assigned Driver"
                }
                relayDriverName={record.relayDriver?.fullName || null}
                fuelType={fuelTypeLabel}
                fuelLiters={risIssued > 0 ? risIssued.toFixed(1) : ""}
                destination={record.destination}
                purpose={record.purpose}
                chargeTo={getOfficeShortcut(record.requestingOffice)}
                poNumber={form.watch("poNumber") || ""}
                onPoNumberChange={
                  portalMode === "ttp" && !isReadOnlyView
                    ? (val) => form.setValue("poNumber", val, { shouldValidate: false })
                    : undefined
                }
                requestorName={record.requesterName}
                passengers={(record.passengerNames || "")
                  .split(/[;\n,]+/)
                  .map((p) => p.trim())
                  .filter(
                    (p) =>
                      Boolean(p) &&
                      p.toLowerCase() !==
                        (record.requesterName || "").trim().toLowerCase()
                  )
                  .map((name) => ({ name }))}
                headSignatory={record.officeHeadSignerName || ""}
                headSignatureUrl={
                  record.approvalMode === "digital"
                    ? record.officeHeadSignatureUrl
                    : null
                }
                isHeadDigitallySigned={Boolean(
                  record.approvalMode === "digital" && record.officeHeadApprovedAt
                )}
                headSignedAtLabel={
                  record.approvalMode === "digital" && record.officeHeadApprovedAt
                    ? `${formatDate(record.officeHeadApprovedAt)} • ${new Date(
                        record.officeHeadApprovedAt
                      ).toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                        hour12: true,
                        timeZone: "Asia/Manila",
                      })}`
                    : null
                }
                watermarkText=""
                fuelUnitPrice={fuelUnitPrice}
                canUndo={undoStack.length > 0}
                onUndo={handleUndo}
                onFuelUnitPriceChange={(val) => {
                  pushUndoSnapshot();
                  setFuelUnitPrice(val);
                  const unitNum = parseFloat(val);
                  const litersBasis = actualConsumed > 0 ? actualConsumed : risIssued;
                  if (!Number.isNaN(unitNum) && litersBasis > 0) {
                    form.setValue("fuelCost", (unitNum * litersBasis).toFixed(2), {
                      shouldValidate: true,
                    });
                  }
                }}
                fuelAmount={displayFuelAmount}
                onFuelAmountChange={(val) => {
                  pushUndoSnapshot();
                  form.setValue("fuelCost", val, { shouldValidate: true });
                  const amtNum = parseFloat(val);
                  const litersBasis = actualConsumed > 0 ? actualConsumed : risIssued;
                  if (!Number.isNaN(amtNum) && litersBasis > 0) {
                    setFuelUnitPrice((amtNum / litersBasis).toFixed(2));
                  }
                }}
                itineraryStops={displayStops}
                onItineraryStopChange={(idx, patch) => {
                  pushUndoSnapshot();
                  if (patch.origin !== undefined) {
                    form.setValue(`stops.${idx}.fromPlace`, patch.origin, {
                      shouldValidate: true,
                    });
                  }
                  if (patch.destination !== undefined) {
                    form.setValue(`stops.${idx}.toPlace`, patch.destination, {
                      shouldValidate: true,
                    });
                  }
                  if (patch.distanceKm !== undefined) {
                    form.setValue(`stops.${idx}.kmsTravelled`, patch.distanceKm, {
                      shouldValidate: true,
                    });
                  }
                  if (patch.travelDateTime !== undefined) {
                    const trimmed = patch.travelDateTime.trim();
                    const dateMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:\s+(.*))?$/);
                    if (dateMatch) {
                      form.setValue(`stops.${idx}.tripDate`, dateMatch[1], {
                        shouldValidate: true,
                      });
                      form.setValue(
                        `stops.${idx}.departureTime`,
                        (dateMatch[2] || "").trim(),
                        { shouldValidate: true }
                      );
                    } else {
                      form.setValue(`stops.${idx}.departureTime`, trimmed, {
                        shouldValidate: true,
                      });
                    }
                  }
                }}
                onAddItineraryStop={() => {
                  pushUndoSnapshot();
                  handleAddWaypointLeg();
                }}
                onRemoveItineraryStop={promptRemoveLeg}
                startOdometer={displayStartOdo}
                onStartOdometerChange={(val) => {
                  pushUndoSnapshot();
                  form.setValue("startingOdometer", Number(val) || 0, {
                    shouldValidate: true,
                  });
                }}
                endOdometer={displayEndOdo}
                onEndOdometerChange={(val) => {
                  pushUndoSnapshot();
                  form.setValue("endingOdometer", Number(val) || 0, {
                    shouldValidate: true,
                  });
                }}
                tankPriorBalance={
                  portalMode === "ttp" && hasFuelRis
                    ? priorBalanceOverride
                    : `${priorBalance.toFixed(1)} L`
                }
                canEditTankBalance={portalMode === "ttp" && hasFuelRis && !isReadOnlyView}
                showTankBalanceNote={isTankBalanceEdited}
                onTankPriorBalanceChange={(val) => setPriorBalanceOverride(val)}
                tankBalanceNote={tankBalanceNote}
                onTankBalanceNoteChange={(val) => setTankBalanceNote(val)}
                tankIssuedOnStock={`${risIssued.toFixed(1)} L`}
                tankTotalFuel={`${totalInTank.toFixed(1)} L`}
                actualFuelConsumed={
                  isReadOnlyView
                    ? hasFuelRis || displayConsumedNum > 0
                      ? `${displayDistance} km / ${displayConsumedNum.toFixed(1)} L`
                      : `${displayDistance} km`
                    : actualFuelRaw
                }
                onActualFuelConsumedChange={(val) => {
                  pushUndoSnapshot();
                  form.setValue("actualFuelConsumedLiters", val, {
                    shouldValidate: true,
                  });
                  const litersNum = parseFloat(val);
                  const unitNum = parseFloat(fuelUnitPrice);
                  if (!Number.isNaN(litersNum) && !Number.isNaN(unitNum)) {
                    form.setValue("fuelCost", (litersNum * unitNum).toFixed(2), {
                      shouldValidate: true,
                    });
                  }
                }}
                totalDistanceKm={displayDistance}
                tankEndingBalance={`${displayEndingTank.toFixed(1)} L`}
                hasBrokenOdometer={hasOdometerOverride}
                onHasBrokenOdometerChange={(checked) => {
                  pushUndoSnapshot();
                  form.setValue("hasOdometerOverride", checked, {
                    shouldValidate: true,
                  });
                }}
                brokenOdometerRemarks={discrepancyRemarks}
                onBrokenOdometerRemarksChange={(val) => {
                  pushUndoSnapshot();
                  form.setValue("odometerDiscrepancyRemarks", val, {
                    shouldValidate: true,
                  });
                }}
                isFuelOverTank={isOverTank}
                remarks={displayRemarks}
                onRemarksChange={(val) => {
                  pushUndoSnapshot();
                  form.setValue("remarks", val, { shouldValidate: true });
                }}
              />
                );
              })()}
            </div>

            {/* FUEL & RECEIPT (Visible in read-only mode when submitted/closed, inputs disabled) */}
            {hasFuelRis && (
                <LiquidationFuelCard
                  form={form}
                  record={record}
                  portalMode={portalMode}
                  isReadOnly={isReadOnlyView}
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
            )}

            {/* DRIVER RATING & TRIP NOTES (Visible in read-only mode when submitted/closed, inputs disabled) */}
            <fieldset disabled={isReadOnlyView} className="min-w-0">
            <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
              <div className="px-4 sm:px-6 pt-6 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="size-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <FileText className="size-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-foreground">
                      {portalMode === "ro" || isSinglePass
                        ? "Driver Rating & Trip Notes"
                        : "PGSO Liquidation Notes"}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-1">
                      {portalMode === "ro"
                        ? "Rate the driver and add any post-trip remarks for PGSO."
                        : isSinglePass
                          ? "Optional trip notes, signed Trip Ticket verification, and driver rating."
                          : "Optional audit notes and signed physical Trip Ticket verification."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6 space-y-5">
                {portalMode === "ttp" && !isSinglePass && stagedDiffs.length > 0 && !isReadOnlyView && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-amber-900 dark:text-amber-300">
                        PGSO Audit Adjustment Note Required
                      </p>
                      <p className="text-[11px] text-amber-800/90 dark:text-amber-200/80">
                        You modified RO&apos;s submitted figures ({stagedDiffs.map((d) => `${d.label}: ${d.before} → ${d.after}`).join(" • ")}). Explain your adjustment below for COA audit logs.
                      </p>
                    </div>
                    <FormField
                      control={form.control}
                      name="auditEditReason"
                      render={({ field }) => (
                        <FormItem className="space-y-1">
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Audit Adjustment Reason <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Textarea
                              rows={2}
                              placeholder="Explain why itinerary legs, odometer, or fuel figures were adjusted..."
                              className="text-xs bg-background"
                              {...field}
                              onChange={(e) => {
                                field.onChange(e);
                                form.clearErrors("auditEditReason");
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="remarks"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <FormLabel className="text-xs font-semibold text-foreground">
                          {portalMode === "ro"
                            ? "Trip Notes (Optional)"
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
            </fieldset>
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
            areAllStopsComplete={areAllStopsComplete}
            isOdometerValid={isOdometerValid}
            isFuelValid={isFuelValid}
            hasFuelAmount={watchedFuelCostNum > 0 || hasLostFuelReceipt}
            requiresFuelReceipt={requiresFuelReceipt}
            hasFuelReceiptAttachment={hasFuelReceiptAttachment}
            hasPhysicalTicketAttachment={hasPhysicalTicketAttachment}
            isSignedCopyReceived={isSignedCopyReceived}
            needsFollowUpTo={needsFollowUpTo}
            isRoSubmitted={isRoSubmitted}
            isLiquidationReturned={isLiquidationReturned}
            isAmendingClosed={isAmendingClosed}
            canAmendClosed={canAmendClosed}
            isSubmitting={isSubmitting}
            onOpenDoc={(key) => setScanFocus(key)}
            onNavigateOut={handleNavigateOut}
            onOpenReturnModal={
              portalMode === "ttp" && !isSinglePass && !isClosed && Boolean(record.liquidation)
                ? () => setReturnModalOpen(true)
                : undefined
            }
            onOpenAmendModal={
              canAmendClosed
                ? () => {
                    setAdminAuthError(null);
                    setAmendmentNoteError(null);
                    setAdminAuthOpen(true);
                  }
                : undefined
            }
            onCancelAmend={() => {
              setIsAmendingClosed(false);
              setVerifiedAdminPassword("");
              form.reset();
            }}
            onTtScanUploaded={(fileId) => {
              setPhysicalTicketScan((prev) => ({
                fileId,
                filename: prev?.filename || "Signed Physical Trip Ticket",
                url: prev?.url || record.documents.tripTicketFileUrl || "",
              }));
              form.setValue("physicalTicketFileId", fileId, {
                shouldValidate: true,
              });
              form.setValue("signedCopyReceived", true, {
                shouldValidate: true,
              });
              form.clearErrors(["physicalTicketFileId", "signedCopyReceived"]);
            }}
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
          isAmendingClosed
            ? "Save Updated Liquidation?"
            : portalMode === "ro"
              ? "Submit Post-Trip Liquidation to PGSO?"
              : "Approve Liquidation & Close COA Audit?"
        }
        description={
          isAmendingClosed
            ? `Save your updated figures for ${ticketKey} (${totalDistance.toLocaleString()} km logged, ${actualConsumed.toFixed(1)} L fuel consumed)? After saving, this liquidation can't be edited again, and the previous version will stay viewable for reference.`
            : portalMode === "ro"
              ? hasFuelRis
                ? `Submit liquidation for ${ticketKey} (${totalDistance.toLocaleString()} km logged, ${actualConsumed.toFixed(1)} L fuel consumed, ${endingTankBalance.toFixed(1)} L remaining tank balance) to PGSO for final audit?`
                : `Submit liquidation for ${ticketKey} (${totalDistance.toLocaleString()} km logged) to PGSO for final audit?`
              : hasFuelRis
                ? `Finalize and close Trip Ticket ${ticketKey} (${totalDistance.toLocaleString()} km logged, ${actualConsumed.toFixed(1)} L fuel consumed, ${endingTankBalance.toFixed(1)} L remaining tank balance)? Once closed, vehicle odometer and fuel ledger balances update permanently.`
                : `Finalize and close Trip Ticket ${ticketKey} (${totalDistance.toLocaleString()} km logged)? Once closed, vehicle odometer records update permanently.`
        }
        confirmText={
          isAmendingClosed
            ? "Save Changes"
            : portalMode === "ro"
              ? "Confirm & Submit to PGSO"
              : "Confirm & Close Audit"
        }
        variant="primary"
        isLoading={isSubmitting}
        onConfirm={executeConfirmedLiquidation}
      />

      <ConfirmationModal
        isOpen={pendingExitHref !== null && unsubmittedOtherConvoyUnits.length > 0}
        onOpenChange={(open) => {
          if (!open) {
            const target = pendingExitHref;
            setPendingExitHref(null);
            if (target) {
              router.push(target);
            }
          }
        }}
        title={
          portalMode === "ro"
            ? "Remaining Convoy Unit Not Yet Submitted"
            : "Remaining Convoy Unit Not Yet Closed"
        }
        description={
          unsubmittedOtherConvoyUnits.length > 0
            ? `${unsubmittedOtherConvoyUnits.length} other convoy unit${unsubmittedOtherConvoyUnits.length === 1 ? "" : "s"} (${unsubmittedOtherConvoyUnits.map((u) => u.identifier).join(", ")}) ${unsubmittedOtherConvoyUnits.length === 1 ? "is" : "are"} not yet ${portalMode === "ro" ? "submitted" : "closed"}. Proceed to ${unsubmittedOtherConvoyUnits[0].identifier} before leaving?`
            : ""
        }
        confirmText={
          unsubmittedOtherConvoyUnits.length > 0
            ? `Proceed to ${unsubmittedOtherConvoyUnits[0].identifier}`
            : "Proceed"
        }
        cancelText="Leave Anyway"
        variant="warning"
        onConfirm={() => {
          const nextUnit = unsubmittedOtherConvoyUnits[0];
          setPendingExitHref(null);
          if (nextUnit) {
            const nextHref =
              portalMode === "ro"
                ? `/ro/liquidate/${encodeURIComponent(nextUnit.tripTicketNumber || nextUnit.identifier)}`
                : `/trip-tickets/liquidate/${encodeURIComponent(nextUnit.tripTicketNumber || nextUnit.identifier)}`;
            router.push(nextHref);
            router.refresh();
          }
        }}
      />
      <LiquidationRevisionModal
        open={returnModalOpen}
        onOpenChange={setReturnModalOpen}
        tripTicketId={record.id}
        tripTicketNumber={ticketKey}
        requestingOffice={record.requestingOffice}
        hasFuelRis={hasFuelRis}
        onSuccess={() => {
          router.push(detailHref);
          router.refresh();
        }}
      />

      {/* Admin Password Authorization Modal for One-Time Closed Liquidation Amendment */}
      <Dialog
        open={adminAuthOpen}
        onOpenChange={(open) => {
          if (!isVerifyingAdmin) {
            setAdminAuthOpen(open);
            if (!open) {
              setAdminPasswordInput("");
              setAdminAuthError(null);
              setAmendmentNoteError(null);
            }
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <ShieldCheck className="size-5 text-primary" />
              <span>Admin Password Required</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              Enter an administrator password to edit this closed liquidation. Just a heads-up: once you save your changes, it can&apos;t be edited again, and the previous version will stay saved for viewing.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-amend-password"
                className={cn(
                  "text-xs font-semibold block",
                  adminAuthError ? "text-destructive" : "text-foreground"
                )}
              >
                Administrator Password <span className="text-destructive">*</span>
              </label>
              <Input
                id="admin-amend-password"
                type="password"
                value={adminPasswordInput}
                onChange={(e) => {
                  setAdminPasswordInput(e.target.value);
                  setAdminAuthError(null);
                }}
                placeholder="Enter PGSO Admin password"
                aria-invalid={Boolean(adminAuthError)}
                className={cn(
                  "h-10 text-xs",
                  adminAuthError && "border-destructive ring-destructive"
                )}
              />
              {adminAuthError && (
                <p className="text-xs text-destructive mt-1">{adminAuthError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-amend-note"
                className={cn(
                  "text-xs font-semibold block",
                  amendmentNoteError ? "text-destructive" : "text-foreground"
                )}
              >
                Reason for Edit <span className="text-destructive">*</span>
              </label>
              <Textarea
                id="admin-amend-note"
                rows={3}
                value={amendmentNote}
                onChange={(e) => {
                  setAmendmentNote(e.target.value);
                  setAmendmentNoteError(null);
                }}
                placeholder="Explain the correction (e.g. corrected odometer reading or fuel receipt amount)..."
                aria-invalid={Boolean(amendmentNoteError)}
                className={cn(
                  "text-xs",
                  amendmentNoteError && "border-destructive ring-destructive"
                )}
              />
              {amendmentNoteError && (
                <p className="text-xs text-destructive mt-1">{amendmentNoteError}</p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isVerifyingAdmin}
              onClick={() => setAdminAuthOpen(false)}
              className="h-10 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isVerifyingAdmin}
              onClick={handleVerifyAdminForAmendment}
              className="h-10 text-xs font-semibold cursor-pointer"
            >
              {isVerifyingAdmin ? "Checking..." : "Continue to Edit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
