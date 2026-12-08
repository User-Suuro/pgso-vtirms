"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { scrollToInvalidField, useSingleFormError } from "@/hooks/use-single-form-error";
import { CaretRight, Check, CheckCircle, ListBullets, PaperPlaneTilt, Warning } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import {
  getRoScheduleAvailabilityAction,
  resubmitRoFullRequestAction,
  submitRoRequestAction,
} from "@/actions/ro.actions";
import { finalizeRoBatchRequestsAction } from "@/actions/trip-ticket.actions";
import {
  roNewRequestSchema,
  type RoNewRequestInput,
} from "@/schemas/ro-request.schema";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import type {
  RoNewRequestOptions,
  RoRequestEditPayload,
  RoSubmittedBatchSummary,
} from "@/types/ro.types";
import { Step1TravelOrder } from "@/components/ro/new-request/step1-travel-order";
import {
  Step2TripTicket,
  type BorrowedFileMap,
} from "@/components/ro/new-request/step2-trip-ticket";
import { Step3FuelRis } from "@/components/ro/new-request/step3-fuel-ris";
import { Step4ReviewSubmit } from "@/components/ro/new-request/step4-review-submit";
import { RoSubmittedScreen } from "@/components/ro/new-request/ro-submitted-screen";

interface RoNewRequestWizardProps {
  options: RoNewRequestOptions;
  initialTravelOrderNo?: string;
  initialVehicleId?: number;
  editPayload?: RoRequestEditPayload | null;
}

const STEP_LABELS = [
  { id: 1, title: "1. Travel Details" },
  { id: 2, title: "2. Trip Ticket" },
  { id: 3, title: "3. Fuel (RIS)" },
  { id: 4, title: "4. Preview & Submit" },
];

export function RoNewRequestWizard({
  options,
  initialTravelOrderNo,
  initialVehicleId,
  editPayload,
}: RoNewRequestWizardProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(editPayload?.initialStep ?? 1);
  const [toScan, setToScan] = useState<UploadedScanMeta | null>(
    editPayload?.toScan || null
  );
  const [extraDocScans, setExtraDocScans] = useState<
    Record<string, UploadedScanMeta | null>
  >({});
  const [borrowedFiles, setBorrowedFiles] = useState<Record<number, BorrowedFileMap>>(
    editPayload
      ? {
        0: {
          agreement: editPayload.borrowedFiles.agreement || null,
          orcr: editPayload.borrowedFiles.orcr || null,
          license: editPayload.borrowedFiles.license || null,
        },
      }
      : {}
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingSubmitValues, setPendingSubmitValues] =
    useState<RoNewRequestInput | null>(null);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isSameToLocked, setIsSameToLocked] = useState(false);
  const [submittedSummary, setSubmittedSummary] =
    useState<RoSubmittedBatchSummary | null>(null);
  const [batchRequestNumbers, setBatchRequestNumbers] = useState<string[]>([]);
  const [draftTravelOrderNo, setDraftTravelOrderNo] = useState<string>("");
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [busyVehicleIds, setBusyVehicleIds] = useState<number[]>([]);
  const [busyDriverIds, setBusyDriverIds] = useState<number[]>([]);
  const [editedSteps, setEditedSteps] = useState<number[]>([]);
  const activeDraftToRef = useRef<string>("");
  const activeDraftReqNosRef = useRef<string[]>([]);
  const submittedSummaryRef = useRef<RoSubmittedBatchSummary | null>(null);
  const allowLeaveRef = useRef(false);

  const preselectedVeh = initialVehicleId
    ? options.officeVehicles.find((v) => v.id === initialVehicleId)
    : undefined;
  const defaultVehicleId = preselectedVeh?.id ?? 0;

  const todayIso = options.todayIso || editPayload?.values.departureDate || "2026-01-01";

  const buildBlankDefaultValues = useCallback(
    (preserveInitialParams = false): RoNewRequestInput => ({
      documentType: "travel_order",
      isEmergency: false,
      urgentReason: "",
      travelOrderNo: preserveInitialParams ? initialTravelOrderNo || "" : "",
      travelOrderDateIssued: "",
      approvingAuthority: "Don Eduardo S. Padilla (Provincial Administrator / By Authority)",
      approvingAuthorityOther: "",
      travelOrderFileId: null,
      officials: [
        {
          name: options.userName,
          designation: options.userPosition,
        },
      ],
      destination: "",
      distanceKm: 21.0,
      durationMinutes: 38,
      baselineFuelLiters: 5.3,
      purpose: "",
      departureDate: todayIso,
      departureTime: "07:30",
      returnDate: todayIso,
      returnTime: "17:00",
      returnTimeUponCompletion: false,
      allowanceBasis: "official_time",
      chargeTo: options.officeShort || options.officeName,
      remarks: "",
      tankBalanceLiters: "",
      vehicleSource: options.officeVehicles.length > 0 ? "own" : "pool",
      poolProvision: "both",
      poolReason: "",
      poolTerrain: "Paved National Highway / Daet Town Center",
      ownUnits: [
        {
          vehicleId: preserveInitialParams ? defaultVehicleId : 0,
          driverId: options.officeDrivers[0]?.id ?? 0,
          relayDriverId: null,
          fuelLiters: "",
        },
      ],
      poolUnits: [
        {
          seaterCount: 8,
          preferredVehicleType: "Passenger Van (12-15 Seaters • HiAce)",
          cargoSpecs: "",
          vehicleId: preserveInitialParams ? preselectedVeh?.id ?? null : null,
          driverId: options.officeDrivers[0]?.id ?? null,
          fuelLiters: "",
        },
      ],
      borrowedUnits: [
        {
          lendingOffice: "",
          plateNo: "",
          model: "",
          vehicleType: "15-Seater Passenger Van",
          driverSource: options.officeDrivers.length > 0 ? "own" : "external",
          driverId: options.officeDrivers[0]?.id ?? null,
          externalDriverName: "",
          externalDriverLicense: "",
          agreementFileId: null,
          orcrFileId: null,
          driverLicenseFileId: null,
          fuelLiters: "",
        },
      ],
      approvalMode: "paper",
    }),
    [
      defaultVehicleId,
      initialTravelOrderNo,
      options.officeDrivers,
      options.officeVehicles.length,
      options.userName,
      options.userPosition,
      preselectedVeh?.id,
      todayIso,
    ]
  );

  const initialFormDefaults = useMemo(
    () => editPayload?.values ?? buildBlankDefaultValues(true),
    [buildBlankDefaultValues, editPayload?.values]
  );

  const form = useForm<RoNewRequestInput>({
    resolver: zodResolver(roNewRequestSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    defaultValues: initialFormDefaults,
  });
  useSingleFormError(form);

  const watchedDepDate = form.watch("departureDate");
  const watchedRetDate = form.watch("returnDate");
  const watchedDepTime = form.watch("departureTime");
  const watchedRetTime = form.watch("returnTime");

  useEffect(() => {
    if (!watchedDepDate) return;
    let cancelled = false;

    getRoScheduleAvailabilityAction({
      departureDate: watchedDepDate,
      returnDate:
        watchedRetDate && watchedRetDate >= watchedDepDate
          ? watchedRetDate
          : watchedDepDate,
      departureTime: watchedDepTime,
      returnTime: watchedRetTime,
      excludeRequestId: editPayload?.requestId,
    })
      .then((res) => {
        if (cancelled) return;
        setBusyVehicleIds(res.busyVehicleIds);
        setBusyDriverIds(res.busyDriverIds);

        const busyVehSet = new Set(res.busyVehicleIds);
        const busyDrvSet = new Set(res.busyDriverIds);
        let clearedAny = false;

        const curOwn = form.getValues("ownUnits");
        curOwn.forEach((u, idx) => {
          if (u.vehicleId && busyVehSet.has(u.vehicleId)) {
            form.setValue(`ownUnits.${idx}.vehicleId`, 0);
            clearedAny = true;
          }
          if (u.driverId && busyDrvSet.has(u.driverId)) {
            const firstAvail = options.officeDrivers.find(
              (d) => !busyDrvSet.has(d.id) && !d.isLicenseExpired
            );
            form.setValue(`ownUnits.${idx}.driverId`, firstAvail?.id ?? 0);
            clearedAny = true;
          }
          if (u.relayDriverId && busyDrvSet.has(u.relayDriverId)) {
            form.setValue(`ownUnits.${idx}.relayDriverId`, null);
            clearedAny = true;
          }
        });

        const curPool = form.getValues("poolUnits");
        curPool.forEach((u, idx) => {
          if (u.vehicleId && busyVehSet.has(u.vehicleId)) {
            form.setValue(`poolUnits.${idx}.vehicleId`, null);
            clearedAny = true;
          }
          if (u.driverId && busyDrvSet.has(u.driverId)) {
            const candidatePool = options.poolDrivers?.length
              ? options.poolDrivers
              : options.officeDrivers;
            const firstAvail = candidatePool.find(
              (d) => !busyDrvSet.has(d.id) && !d.isLicenseExpired
            );
            form.setValue(`poolUnits.${idx}.driverId`, firstAvail?.id ?? null);
            clearedAny = true;
          }
        });

        const curBorrowed = form.getValues("borrowedUnits");
        curBorrowed.forEach((u, idx) => {
          if (u.driverId && busyDrvSet.has(u.driverId)) {
            const firstAvail = options.officeDrivers.find(
              (d) => !busyDrvSet.has(d.id) && !d.isLicenseExpired
            );
            form.setValue(`borrowedUnits.${idx}.driverId`, firstAvail?.id ?? null);
            clearedAny = true;
          }
        });

        if (clearedAny && currentStep > 1) {
          toast.warning("Schedule conflict detected", {
            description:
              "A vehicle or driver booked during these dates was removed from selection.",
          });
        }
      })
      .catch((err) => {
        console.error("Failed to check RO schedule conflicts:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [
    watchedDepDate,
    watchedRetDate,
    watchedDepTime,
    watchedRetTime,
    editPayload?.requestId,
    form,
    options.officeDrivers,
    currentStep,
  ]);

  const effectiveOptions = useMemo<RoNewRequestOptions>(() => {
    const busyVehSet = new Set(busyVehicleIds);
    const busyDrvSet = new Set(busyDriverIds);
    return {
      ...options,
      officeVehicles: options.officeVehicles.filter((v) => !busyVehSet.has(v.id)),
      officeDrivers: options.officeDrivers.filter((d) => !busyDrvSet.has(d.id)),
    };
  }, [options, busyVehicleIds, busyDriverIds]);

  const hasBorrowedUploads = Object.values(borrowedFiles).some(
    (entry) => Boolean(entry?.agreement || entry?.orcr || entry?.license)
  );
  const hasUnsavedChanges =
    !submittedSummary &&
    (form.formState.isDirty ||
      Boolean(toScan) ||
      hasBorrowedUploads ||
      currentStep > 1 ||
      Boolean(editPayload));

  const resetWizardToFresh = useCallback(
    (resetOpts?: { skipUrlSync?: boolean; skipScroll?: boolean }) => {
      if (activeDraftReqNosRef.current.length > 0) {
        void finalizeRoBatchRequestsAction(
          activeDraftToRef.current,
          activeDraftReqNosRef.current
        );
      }
      activeDraftToRef.current = "";
      activeDraftReqNosRef.current = [];
      submittedSummaryRef.current = null;
      setDraftTravelOrderNo("");
      setBatchRequestNumbers([]);
      setToScan(null);
      setBorrowedFiles({});
      setIsSameToLocked(false);
      setSubmittedSummary(null);
      setCurrentStep(1);
      form.reset(buildBlankDefaultValues(false));
      form.clearErrors();
      if (
        !resetOpts?.skipUrlSync &&
        typeof window !== "undefined" &&
        window.location.search
      ) {
        router.replace("/ro/requests/new");
      }
      if (!resetOpts?.skipScroll && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [buildBlankDefaultValues, form, router]
  );

  useEffect(() => {
    activeDraftToRef.current = draftTravelOrderNo;
    activeDraftReqNosRef.current = batchRequestNumbers;
    submittedSummaryRef.current = submittedSummary;
  }, [draftTravelOrderNo, batchRequestNumbers, submittedSummary]);

  useEffect(() => {
    if (hasUnsavedChanges) {
      allowLeaveRef.current = false;
    }
  }, [hasUnsavedChanges]);

  // Warn before browser refresh/tab close when form has unsaved progress
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (allowLeaveRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Warn user when clicking top nav tabs or links while unsaved, and clear form on New Request
  useEffect(() => {
    const handleCaptureClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute("download") || anchor.target === "_blank") return;

      const hrefAttr = anchor.getAttribute("href") || "";
      if (!hrefAttr || hrefAttr.startsWith("#") || hrefAttr.startsWith("mailto:") || hrefAttr.startsWith("tel:")) {
        return;
      }

      let destPath = hrefAttr;
      try {
        const parsedUrl = new URL(anchor.href, window.location.origin);
        if (parsedUrl.origin !== window.location.origin) return;
        destPath = `${parsedUrl.pathname}${parsedUrl.search}`;
      } catch {
        // Use raw hrefAttr fallback
      }

      const isNewRequestLink = destPath === "/ro/requests/new";

      if (hasUnsavedChanges && !allowLeaveRef.current) {
        e.preventDefault();
        e.stopPropagation();
        setPendingNavHref(destPath);
        setDiscardDialogOpen(true);
        return;
      }

      if (isNewRequestLink && window.location.pathname === "/ro/requests/new") {
        e.preventDefault();
        e.stopPropagation();
        resetWizardToFresh();
      }
    };

    window.addEventListener("click", handleCaptureClick, true);
    return () => window.removeEventListener("click", handleCaptureClick, true);
  }, [hasUnsavedChanges, resetWizardToFresh]);

  const resetWizardToFreshRef = useRef(resetWizardToFresh);
  useEffect(() => {
    resetWizardToFreshRef.current = resetWizardToFresh;
  }, [resetWizardToFresh]);

  // Automatically finalize Request-with-Same-TO batch and clear post-submission state ONLY on unmount
  useEffect(() => {
    return () => {
      if (activeDraftReqNosRef.current.length > 0) {
        void finalizeRoBatchRequestsAction(
          activeDraftToRef.current,
          activeDraftReqNosRef.current
        );
      }
      if (submittedSummaryRef.current) {
        resetWizardToFreshRef.current({ skipUrlSync: true, skipScroll: true });
      }
    };
  }, []);

  const markStepEdited = useCallback((stepNum: number) => {
    setEditedSteps((prev) => (prev.includes(stepNum) ? prev : [...prev, stepNum]));
  }, []);

  const handleBorrowedFileChange = (idx: number, patch: Partial<BorrowedFileMap>) => {
    setBorrowedFiles((prev) => ({
      ...prev,
      [idx]: { ...(prev[idx] || {}), ...patch },
    }));
    markStepEdited(1);
  };

  const focusAndShowSingleError = (
    path: string,
    message: string,
    targetStep?: number
  ) => {
    form.clearErrors();
    form.setError(path as keyof RoNewRequestInput, {
      type: "manual",
      message,
    });
    if (targetStep && targetStep !== currentStep) {
      setCurrentStep(targetStep);
    }
    setTimeout(() => {
      scrollToInvalidField(path);
      try {
        form.setFocus(path as keyof RoNewRequestInput);
      } catch {
        // Non-focusable custom controls still show highlighted border + message
      }
    }, 50);
    toast.error(message);
  };

  const getStepForIssuePath = (path: string, _vehicleSource: string): number => {
    if (path.endsWith(".fuelLiters") || path === "tankBalanceLiters") {
      return 3;
    }
    if (path.startsWith("officials") || path === "chargeTo" || path === "remarks") {
      return 2;
    }
    if (path === "approvalMode") {
      return 4;
    }
    return 1;
  };

  const findComplianceHoldIssue = (
    values: RoNewRequestInput
  ): { path: string; message: string; step: number } | null => {
    const isVehHold = (v: (typeof options.officeVehicles)[number] | undefined) =>
      Boolean(
        v &&
        (v.ltoExpiryLabel === "Compliance Hold" ||
          v.status === "unserviceable" ||
          v.status === "under_repair" ||
          v.status === "condemned" ||
          v.status === "inactive")
      );

    if (values.vehicleSource === "own") {
      const seenDrivers = new Set<number>();
      for (let i = 0; i < values.ownUnits.length; i++) {
        const veh = options.officeVehicles.find((v) => v.id === values.ownUnits[i].vehicleId);
        if (veh && isVehHold(veh)) {
          return {
            path: `ownUnits.${i}.vehicleId`,
            message: `${veh.plateNo} is on Compliance Hold / Unserviceable and cannot be dispatched. Choose another unit or request PGSO Central Pool.`,
            step: 2,
          };
        }
        const drvId = values.ownUnits[i].driverId;
        if (drvId && seenDrivers.has(drvId)) {
          return {
            path: `ownUnits.${i}.driverId`,
            message: "This driver is already assigned to another convoy unit in this request.",
            step: 2,
          };
        }
        if (drvId) seenDrivers.add(drvId);
        const relayId = values.ownUnits[i].relayDriverId;
        if (relayId && seenDrivers.has(relayId)) {
          return {
            path: `ownUnits.${i}.relayDriverId`,
            message: "Alternate/relief driver is already assigned to another unit in this request.",
            step: 2,
          };
        }
        if (relayId) seenDrivers.add(relayId);
      }
    } else if (values.vehicleSource === "pool" && values.poolProvision === "driver") {
      for (let i = 0; i < values.poolUnits.length; i++) {
        const veh = options.officeVehicles.find(
          (v) => v.id === values.poolUnits[i].vehicleId
        );
        if (veh && isVehHold(veh)) {
          return {
            path: `poolUnits.${i}.vehicleId`,
            message: `${veh.plateNo} is on Compliance Hold / Unserviceable and cannot be dispatched.`,
            step: 2,
          };
        }
      }
    } else if (values.vehicleSource === "pool" && values.poolProvision === "vehicle") {
      const seenDrivers = new Set<number>();
      for (let i = 0; i < values.poolUnits.length; i++) {
        const drvId = values.poolUnits[i].driverId;
        if (drvId && seenDrivers.has(drvId)) {
          return {
            path: `poolUnits.${i}.driverId`,
            message: "This driver is already assigned to another convoy unit in this request.",
            step: 2,
          };
        }
        if (drvId) seenDrivers.add(drvId);
      }
    } else if (values.vehicleSource === "borrowed") {
      const seenDrivers = new Set<number>();
      for (let i = 0; i < values.borrowedUnits.length; i++) {
        const unit = values.borrowedUnits[i];
        if (unit.driverSource === "own" && unit.driverId) {
          if (seenDrivers.has(unit.driverId)) {
            return {
              path: `borrowedUnits.${i}.driverId`,
              message: "This driver is already assigned to another convoy unit in this request.",
              step: 2,
            };
          }
          seenDrivers.add(unit.driverId);
        }
      }
    }
    return null;
  };

  const validateAndAdvance = async (nextStep: number) => {
    form.clearErrors();
    const values = form.getValues();
    const parsed = roNewRequestSchema.safeParse(values);

    if (!parsed.success) {
      const stepPriority =
        nextStep === 2
          ? [
            "urgentReason",
            "travelOrderNo",
            "travelOrderDateIssued",
            "approvingAuthority",
            "officials",
            "destination",
            "purpose",
            "departureDate",
            "departureTime",
            "returnDate",
            "returnTime",
            "allowanceBasis",
            "travelOrderFileId",
          ]
          : nextStep === 3
            ? [
              "poolReason",
              "poolTerrain",
              "ownUnits",
              "poolUnits",
              "borrowedUnits",
            ]
            : ["ownUnits", "poolUnits", "borrowedUnits"];

      const currentStepLimit = nextStep - 1;
      const stepIssues = parsed.error.issues.filter((issue) => {
        const p = issue.path.join(".");
        return getStepForIssuePath(p, values.vehicleSource) <= currentStepLimit;
      });

      if (stepIssues.length > 0) {
        const sorted = [...stepIssues].sort((a, b) => {
          const ap = a.path.join(".");
          const bp = b.path.join(".");
          const ai = stepPriority.findIndex((k) => ap === k || ap.startsWith(`${k}.`));
          const bi = stepPriority.findIndex((k) => bp === k || bp.startsWith(`${k}.`));
          return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
        });
        const first = sorted[0];
        const firstPath = first.path.join(".");
        const firstStep = getStepForIssuePath(firstPath, values.vehicleSource);
        focusAndShowSingleError(firstPath, first.message, firstStep);
        return;
      }
    }

    if (nextStep >= 3) {
      const holdIssue = findComplianceHoldIssue(values);
      if (holdIssue) {
        focusAndShowSingleError(holdIssue.path, holdIssue.message, holdIssue.step);
        return;
      }
    }

    setCurrentStep(nextStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const triggerSubmitValidation = () => {
    form.clearErrors();
    const values = form.getValues();
    const parsed = roNewRequestSchema.safeParse(values);

    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const firstPath = first.path.join(".");
      const targetStep = getStepForIssuePath(firstPath, values.vehicleSource);
      focusAndShowSingleError(firstPath, first.message, targetStep);
      return;
    }

    const holdIssue = findComplianceHoldIssue(values);
    if (holdIssue) {
      focusAndShowSingleError(holdIssue.path, holdIssue.message, holdIssue.step);
      return;
    }

    setPendingSubmitValues(parsed.data);
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (currentStep !== 4) return;
    triggerSubmitValidation();
  };

  const executeConfirmedRoSubmit = async () => {
    if (!pendingSubmitValues) return;
    const values = pendingSubmitValues;
    setPendingSubmitValues(null);
    await handleFinalSubmit(values);
  };

  const handleFinalSubmit = async (values: RoNewRequestInput) => {
    try {
      setIsSubmitting(true);
      if (editPayload) {
        const res = await resubmitRoFullRequestAction(editPayload.requestId, values);
        if (!res.success) {
          if (res.error && res.error.toLowerCase().includes("travel order")) {
            focusAndShowSingleError("travelOrderNo", res.error, 1);
          } else {
            toast.error("Resubmission Failed", {
              description: res.error || "Please review all required fields.",
            });
          }
          return;
        }
        toast.success(
          editPayload.status === "deficiency_flagged"
            ? "Request Updated & Resubmitted"
            : "Request Updated",
          { description: res.message }
        );
        router.push("/ro/requests");
        router.refresh();
        return;
      }

      const res = await submitRoRequestAction(values);
      if (!res.success || !res.summary) {
        if (res.error && res.error.toLowerCase().includes("travel order")) {
          focusAndShowSingleError("travelOrderNo", res.error, 1);
        } else {
          toast.error("Submission Failed", {
            description: res.error || "Please review all required fields.",
          });
        }
        return;
      }

      const nextBatch = [...batchRequestNumbers, ...res.summary.requestNumbers];
      setBatchRequestNumbers(nextBatch);
      setDraftTravelOrderNo(res.summary.travelOrderNo);
      setSubmittedSummary(res.summary);
      toast.success("Request Saved to Queue", {
        description: `${res.summary.requestNumbers.join(", ")} ready under ${res.summary.travelOrderNo}.`,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      toast.error("Submission Error", {
        description: err instanceof Error ? err.message : "Unable to submit request.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestWithSameTo = () => {
    setSubmittedSummary(null);
    setIsSameToLocked(true);
    // Default next request to PGSO Central Pool with fresh unit selections for mixed convoy workflow
    form.setValue("vehicleSource", "pool");
    form.setValue("poolProvision", "both");
    form.setValue("poolReason", "");
    form.setValue("ownUnits", [
      {
        vehicleId: defaultVehicleId,
        driverId: options.officeDrivers[0]?.id ?? 0,
        relayDriverId: null,
        fuelLiters: "",
      },
    ]);
    form.setValue("poolUnits", [
      {
        seaterCount: 8,
        preferredVehicleType: "Passenger Van (12-15 Seaters • HiAce)",
        cargoSpecs: "",
        vehicleId: preselectedVeh?.id ?? options.officeVehicles[0]?.id ?? null,
        driverId: options.officeDrivers[0]?.id ?? null,
        fuelLiters: "",
      },
    ]);
    form.setValue("borrowedUnits", [
      {
        lendingOffice: "",
        plateNo: "",
        model: "",
        vehicleType: "15-Seater Passenger Van",
        driverSource: options.officeDrivers.length > 0 ? "own" : "external",
        driverId: options.officeDrivers[0]?.id ?? null,
        externalDriverName: "",
        externalDriverLicense: "",
        agreementFileId: null,
        orcrFileId: null,
        driverLicenseFileId: null,
        fuelLiters: "",
      },
    ]);
    setBorrowedFiles({});
    setCurrentStep(2);
    toast.info("Continuing with Same Travel Order", {
      description: `Travel Order ${draftTravelOrderNo} locked — configure your additional vehicle.`,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const finalizeAndNavigate = async (targetPath: string) => {
    try {
      setIsFinalizing(true);
      allowLeaveRef.current = true;
      const travelOrderLabel = submittedSummary?.travelOrderNo;
      const res = await finalizeRoBatchRequestsAction(
        draftTravelOrderNo,
        batchRequestNumbers
      );
      resetWizardToFresh({ skipUrlSync: true, skipScroll: true });
      if (res.success && (res.releasedCount || 0) > 0) {
        toast.success("Submitted to Approval Queue", {
          description: travelOrderLabel
            ? `${res.releasedCount} request(s) under ${travelOrderLabel} forwarded.`
            : `${res.releasedCount} request(s) forwarded.`,
        });
      }
      router.push(targetPath);
      router.refresh();
    } finally {
      setIsFinalizing(false);
    }
  };

  const handleBackToMyRequests = async () => {
    await finalizeAndNavigate("/ro/requests");
  };

  const handleViewSubmittedDetails = async () => {
    if (!submittedSummary) return;
    await finalizeAndNavigate(
      `/ro/requests/${encodeURIComponent(submittedSummary.primaryIdentifier)}`
    );
  };

  if (submittedSummary) {
    return (
      <RoSubmittedScreen
        summary={submittedSummary}
        batchCount={batchRequestNumbers.length}
        maxConvoyUnitsCap={options.maxConvoyUnitsCap ?? 5}
        isOfficeHead={options.isOfficeHead}
        isFinalizing={isFinalizing}
        onRequestWithSameTo={handleRequestWithSameTo}
        onViewRequestDetails={handleViewSubmittedDetails}
        onBackToMyRequests={handleBackToMyRequests}
      />
    );
  }

  const progressWidth = `${((currentStep - 1) / (STEP_LABELS.length - 1)) * 100}%`;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
        <Link
          href="/dashboard"
          className="font-bold text-primary hover:underline transition-colors"
        >
          Dashboard
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" />
        <span className="font-bold text-foreground truncate">New Trip Ticket Request</span>
      </nav>

      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
        <div className="min-w-0 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
              {options.officeName}
            </span>
            <span className="text-xs text-muted-foreground font-mono">
              FY {new Date().getFullYear()} Fleet Operations
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-1.5">
            {editPayload
              ? `Edit & Resubmit ${editPayload.requestNumber}`
              : "New Trip Ticket Request"}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 leading-relaxed">
            {editPayload
              ? "Fix the highlighted section below and confirm on Step 4 to send your updated request back to the approval queue."
              : "Official 4-step workflow: attach Governor-approved Travel Order, configure Driver's Trip Ticket, requisition fuel (RIS), and submit for dispatch."}
          </p>
        </div>

        <Link
          href="/ro/requests"
          className="h-10 px-4 rounded-lg border border-border bg-card text-foreground text-xs font-semibold hover:bg-muted transition-colors inline-flex items-center gap-2 shadow-2xs whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <ListBullets className="size-4 text-muted-foreground" />
          <span>View Active Requests</span>
        </Link>
      </div>

      {/* 4-Step Wizard Stepper */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-xs">
        <div className="relative flex items-center justify-between max-w-4xl mx-auto">
          <div className="absolute top-5 left-8 right-8 h-0.5 bg-border z-0 overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{
                width: `${((currentStep - 1) / (STEP_LABELS.length - 1)) * 100}%`,
              }}
            />
          </div>

          {STEP_LABELS.map((step) => {
            const isCompleted = step.id < currentStep;
            const isActive = step.id === currentStep;
            const isFlagged = Boolean(editPayload?.flaggedSteps.includes(step.id));
            const isFlaggedFixed = isFlagged && editedSteps.includes(step.id);
            const displayTitle =
              step.id === 4 && editPayload ? "4. Preview & Resubmit" : step.title;
            return (
              <button
                key={step.id}
                type="button"
                suppressHydrationWarning
                onClick={() => {
                  if (editPayload || step.id < currentStep) {
                    setCurrentStep(step.id);
                  } else if (step.id > currentStep) {
                    void validateAndAdvance(step.id);
                  }
                }}
                className="relative z-10 flex flex-col items-center gap-2 cursor-pointer"
              >
                <div className="relative rounded-full bg-card">
                  <div
                    className={`size-10 rounded-full font-bold text-sm flex items-center justify-center transition-all ${
                      isFlaggedFixed
                        ? isActive
                          ? "bg-emerald-600 text-white shadow-xs ring-4 ring-emerald-500/20"
                          : "bg-emerald-50 dark:bg-emerald-950 border-2 border-emerald-600 text-emerald-700 dark:text-emerald-200"
                        : isActive && isFlagged
                          ? "bg-rose-600 text-white shadow-xs ring-4 ring-rose-500/25"
                          : isFlagged
                            ? "bg-rose-50 dark:bg-rose-950 border-2 border-rose-600 text-rose-700 dark:text-rose-200"
                            : isActive
                              ? "bg-primary text-primary-foreground shadow-xs ring-4 ring-primary/20"
                              : isCompleted
                                ? "bg-primary text-primary-foreground shadow-xs"
                                : "bg-card border-2 border-border text-muted-foreground"
                    }`}
                  >
                    {isFlaggedFixed || (isCompleted && !isFlagged) ? (
                      <Check className="size-4" />
                    ) : (
                      step.id
                    )}
                  </div>
                </div>
                <span
                  className={`text-xs transition-colors hidden sm:inline ${
                    isFlaggedFixed
                      ? "font-bold text-emerald-700 dark:text-emerald-400"
                      : isFlagged
                        ? "font-bold text-rose-600"
                        : isActive
                          ? "font-bold text-primary"
                          : isCompleted
                            ? "font-semibold text-primary"
                            : "font-medium text-muted-foreground"
                  }`}
                >
                  {displayTitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Persistent Return / Deficiency Card across all 4 steps */}
      {editPayload && (editPayload.deficiencyReason || editPayload.deficiencyRemarks) && (() => {
        const allFlaggedUpdated =
          editPayload.flaggedSteps.length > 0 &&
          editPayload.flaggedSteps.every((s) => editedSteps.includes(s));
        return (
          <div
            className={`rounded-xl border px-4 py-3.5 sm:px-5 sm:py-4 text-xs transition-colors ${
              allFlaggedUpdated
                ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                : "border-rose-200 bg-rose-50/40 dark:border-rose-500/30 dark:bg-rose-500/10"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div
                  className={`size-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    allFlaggedUpdated
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
                  }`}
                >
                  {allFlaggedUpdated ? (
                    <CheckCircle className="size-4" />
                  ) : (
                    <Warning className="size-4" />
                  )}
                </div>

                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-bold ${
                        allFlaggedUpdated
                          ? "text-emerald-800 dark:text-emerald-200"
                          : "text-rose-800 dark:text-rose-200"
                      }`}
                    >
                      {allFlaggedUpdated
                        ? "Ready to Resubmit"
                        : "Returned for Revision"}
                    </span>

                    {editPayload.flaggedItems.map((item) => {
                      const isFixed = item.step !== null && editedSteps.includes(item.step);
                      if (item.step === null) {
                        return (
                          <span
                            key={item.label}
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border bg-background border-rose-200 text-rose-700 dark:border-rose-500/30 dark:text-rose-300"
                          >
                            {item.label}
                          </span>
                        );
                      }
                      const targetStep = item.step;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setCurrentStep(targetStep)}
                          title={`Jump to Step ${targetStep}`}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                            isFixed
                              ? "bg-background border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/40 dark:text-emerald-300"
                              : "bg-background border-rose-200 text-rose-700 hover:border-rose-400 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-300"
                          }`}
                        >
                          {isFixed && <Check className="size-3 text-emerald-600" />}
                          <span>{item.label}</span>
                          <span className="font-mono text-[10px] opacity-70">
                            &bull; {isFixed ? "Updated" : `Step ${targetStep}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {editPayload.deficiencyRemarks && (
                    <p className="text-xs text-foreground/80 leading-relaxed">
                      <span className="font-semibold text-foreground">PGSO Note:</span>{" "}
                      {editPayload.deficiencyRemarks}
                    </p>
                  )}
                </div>
              </div>

              {currentStep < 4 && (
                <Button
                  type="button"
                  variant={allFlaggedUpdated ? "default" : "outline"}
                  size="sm"
                  disabled={isSubmitting}
                  onClick={triggerSubmitValidation}
                  className={`h-9 px-3.5 text-xs font-semibold gap-1.5 shrink-0 self-start sm:self-center cursor-pointer ${
                    allFlaggedUpdated
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                      : "bg-background hover:bg-muted text-foreground border-border"
                  }`}
                >
                  <PaperPlaneTilt className="size-3.5" />
                  <span>{isSubmitting ? "Submitting..." : "Save & Resubmit"}</span>
                </Button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Form Content */}
      <FormProvider {...form}>
        <Form {...form}>
          <form
            onSubmit={handleFormSubmit}
            onKeyDown={(e) => {
              if (e.key === "Enter" && currentStep < 4) {
                const target = e.target as HTMLElement | null;
                if (target && target.tagName === "INPUT") {
                  e.preventDefault();
                  target.blur();
                }
              }
            }}
            onChangeCapture={(e) => {
              const target = e.target as HTMLElement | null;
              const fieldName = target?.getAttribute("name");
              if (fieldName) {
                form.clearErrors(fieldName as keyof RoNewRequestInput);
              }
              if (editPayload) {
                markStepEdited(currentStep);
              }
            }}
            className="space-y-6"
          >
            {currentStep === 1 && (
              <Step1TravelOrder
                options={effectiveOptions}
                toScan={toScan}
                onToScanChange={(scan) => {
                  setToScan(scan);
                  if (editPayload) markStepEdited(1);
                }}
                extraDocScans={extraDocScans}
                onExtraDocScanChange={(docKey, scan) => {
                  setExtraDocScans((prev) => ({ ...prev, [docKey]: scan }));
                  if (editPayload) markStepEdited(1);
                }}
                borrowedFiles={borrowedFiles}
                onBorrowedFileChange={handleBorrowedFileChange}
                busyVehicleIds={busyVehicleIds}
                busyDriverIds={busyDriverIds}
                isSameToLocked={isSameToLocked}
                onProceedNext={() => void validateAndAdvance(2)}
              />
            )}

            {currentStep === 2 && (
              <Step2TripTicket
                options={effectiveOptions}
                isSameToLocked={isSameToLocked}
                onGoToStep={(s) => setCurrentStep(s)}
                onProceedNext={() => void validateAndAdvance(3)}
              />
            )}

            {currentStep === 3 && (
              <Step3FuelRis
                options={effectiveOptions}
                onGoToStep={(s) => setCurrentStep(s)}
                onProceedNext={() => void validateAndAdvance(4)}
              />
            )}

            {currentStep === 4 && (
              <Step4ReviewSubmit
                options={effectiveOptions}
                hasToScan={Boolean(toScan)}
                toScan={toScan}
                extraDocScans={extraDocScans}
                isSameToLocked={isSameToLocked}
                isSubmitting={isSubmitting}
                isEditing={Boolean(editPayload)}
                onGoToStep={(s) => setCurrentStep(s)}
              />
            )}
          </form>
        </Form>
      </FormProvider>

      <AlertDialog
        open={discardDialogOpen}
        onOpenChange={(open) => {
          setDiscardDialogOpen(open);
          if (!open) setPendingNavHref(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center shrink-0 border border-destructive/20">
                <Warning className="size-5" />
              </div>
              <div>
                <AlertDialogTitle>Discard Unsaved Trip Request?</AlertDialogTitle>
                <p className="text-xs text-muted-foreground font-medium">
                  No draft will be saved
                </p>
              </div>
            </div>
            <AlertDialogDescription className="pt-2">
              This request has not been submitted yet and will not be saved as a draft. Leaving now will clear all entered fields and uploaded files.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDiscardDialogOpen(false);
                setPendingNavHref(null);
              }}
              className="cursor-pointer"
            >
              Stay on Request
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                const target = pendingNavHref;
                setDiscardDialogOpen(false);
                setPendingNavHref(null);
                if (!target || target === "/ro/requests/new") {
                  resetWizardToFresh();
                  return;
                }
                resetWizardToFresh({ skipUrlSync: true, skipScroll: true });
                allowLeaveRef.current = true;
                router.push(target);
                setTimeout(() => {
                  allowLeaveRef.current = false;
                }, 300);
              }}
              className="cursor-pointer"
            >
              Discard &amp; Leave
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ConfirmationModal
        isOpen={pendingSubmitValues !== null}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setPendingSubmitValues(null);
        }}
        title={editPayload ? "Save & Resubmit Travel Request?" : "Submit Trip Ticket Request?"}
        description={
          editPayload
            ? `Resubmit updated travel request (${editPayload.requestNumber}) to ${pendingSubmitValues?.destination || "destination"}?`
            : `Submit travel request for ${options.officeShort} (${pendingSubmitValues?.isEmergency ? "Urgent / Emergency" : pendingSubmitValues?.travelOrderNo || "TO Pending"}) to ${pendingSubmitValues?.destination || "destination"}?`
        }
        confirmText={editPayload ? "Confirm & Resubmit" : "Confirm & Submit Request"}
        variant="primary"
        isLoading={isSubmitting}
        onConfirm={executeConfirmedRoSubmit}
      />
    </div>
  );
}
