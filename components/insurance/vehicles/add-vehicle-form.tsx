"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { OfficeCombobox } from "@/components/shared/office-combobox";
import { BrandCombobox } from "@/components/shared/brand-combobox";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { DiscardLeaveDialog } from "@/components/shared/discard-leave-dialog";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { Car, FileText, Buildings, Gauge, Camera, CircleNotch, CheckCircle } from "@phosphor-icons/react/dist/ssr";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "@/lib/toast";
import {
  vehicleSchema,
  type VehicleFormData,
  VEHICLE_BRANDS,
  VEHICLE_TYPES,
  FUEL_TYPES,
  OWNERSHIP_TYPES,
} from "@/schemas/vehicle.schema";
import { createVehicleAction, updateVehicleAction } from "@/actions/vehicle.actions";
import { VehiclePhotoUploadGrid } from "./vehicle-photo-upload-grid";
import { VehicleInitialComplianceSection } from "./vehicle-initial-compliance-section";
import type { OfficeWithEmployees } from "@/actions/office.actions";
import type { VehicleWithDetails } from "@/types/vehicle.types";

type EditableVehicleStatusOverride =
  | "auto"
  | "under_repair"
  | "unserviceable"
  | "condemned"
  | "inactive";

const STATUS_OVERRIDE_OPTIONS: ReadonlyArray<{
  value: EditableVehicleStatusOverride;
  label: string;
}> = [
  { value: "auto", label: "Auto (Determined by LTO & GSIS Compliance)" },
  { value: "under_repair", label: "Under Repair" },
  { value: "inactive", label: "Inactive / Parked" },
  { value: "unserviceable", label: "Unserviceable" },
  { value: "condemned", label: "Condemned" },
];

function getInitialDateWindow() {
  const now = new Date();
  const today = now.toISOString().split("T")[0];
  const nextYearDate = new Date(now);
  nextYearDate.setFullYear(now.getFullYear() + 1);
  return {
    today,
    nextYear: nextYearDate.toISOString().split("T")[0],
  };
}

function normalizeFuelType(rawFuel: string | null | undefined): VehicleFormData["fuelType"] {
  const match = FUEL_TYPES.find((f) => f.toLowerCase() === (rawFuel || "").trim().toLowerCase());
  return match ?? "Diesel";
}

function getInitialStatusOverride(
  vehicle?: VehicleWithDetails
): EditableVehicleStatusOverride {
  if (!vehicle) return "auto";
  if (
    vehicle.status === "under_repair" ||
    vehicle.status === "unserviceable" ||
    vehicle.status === "condemned" ||
    vehicle.status === "inactive"
  ) {
    return vehicle.status;
  }
  return "auto";
}

interface AddVehicleFormProps {
  offices: OfficeWithEmployees[];
  existingBrands?: string[];
  mode?: "create" | "edit";
  initialVehicle?: VehicleWithDetails;
}

export function AddVehicleForm({
  offices,
  existingBrands = [],
  mode = "create",
  initialVehicle,
}: AddVehicleFormProps) {
  const isEdit = mode === "edit" && Boolean(initialVehicle);
  const router = useRouter();
  const profilePath = initialVehicle
    ? `/vehicles/${encodeURIComponent(initialVehicle.chassisNo)}`
    : "/vehicles";
  const currentFormPath = isEdit && initialVehicle
    ? `/vehicles/${encodeURIComponent(initialVehicle.chassisNo)}/edit`
    : "/vehicles/new";

  // 4 Photographic Angle File States
  const [frontImage, setFrontImage] = useState<File | null>(null);
  const [frontImageError, setFrontImageError] = useState<string | undefined>(undefined);
  const [removedFrontImage, setRemovedFrontImage] = useState(false);

  const [angleImage, setAngleImage] = useState<File | null>(null);
  const [angleImageError, setAngleImageError] = useState<string | undefined>(undefined);
  const [removedAngleImage, setRemovedAngleImage] = useState(false);

  const [sideImage, setSideImage] = useState<File | null>(null);
  const [sideImageError, setSideImageError] = useState<string | undefined>(undefined);
  const [removedSideImage, setRemovedSideImage] = useState(false);

  const [rearImage, setRearImage] = useState<File | null>(null);
  const [rearImageError, setRearImageError] = useState<string | undefined>(undefined);
  const [removedRearImage, setRemovedRearImage] = useState(false);

  // Optional Initial / Latest LTO & GSIS Document Scans
  const [ltoReceiptFile, setLtoReceiptFile] = useState<File | null>(null);
  const [removedLtoReceiptFile, setRemovedLtoReceiptFile] = useState(false);
  const [ltoCrFile, setLtoCrFile] = useState<File | null>(null);
  const [removedLtoCrFile, setRemovedLtoCrFile] = useState(false);
  const [gsisPolicyFile, setGsisPolicyFile] = useState<File | null>(null);
  const [removedGsisPolicyFile, setRemovedGsisPolicyFile] = useState(false);
  const [gsisReceiptFile, setGsisReceiptFile] = useState<File | null>(null);
  const [removedGsisReceiptFile, setRemovedGsisReceiptFile] = useState(false);

  const [statusOverride, setStatusOverride] = useState<EditableVehicleStatusOverride>(() =>
    getInitialStatusOverride(initialVehicle)
  );

  // Dynamic brand list with basic data cleaning (case-insensitive unique, sorted)
  const [availableBrands, setAvailableBrands] = useState<string[]>(() => {
    const brandMap = new Map<string, string>();
    for (const b of VEHICLE_BRANDS) {
      brandMap.set(b.trim().toLowerCase(), b.trim());
    }
    for (const b of existingBrands) {
      const trimmed = b.trim();
      if (trimmed && !brandMap.has(trimmed.toLowerCase())) {
        brandMap.set(trimmed.toLowerCase(), trimmed);
      }
    }
    return Array.from(brandMap.values()).sort((a, b) => a.localeCompare(b));
  });

  const [isOtherBrand, setIsOtherBrand] = useState(false);
  const [isOtherVehicleType, setIsOtherVehicleType] = useState(false);

  const [availableVehicleTypes, setAvailableVehicleTypes] = useState<string[]>(() => {
    const typeMap = new Map<string, string>();
    for (const t of VEHICLE_TYPES) {
      typeMap.set(t.trim().toLowerCase(), t.trim());
    }
    const existingType = initialVehicle?.vehicleType?.trim();
    if (existingType && !typeMap.has(existingType.toLowerCase())) {
      typeMap.set(existingType.toLowerCase(), existingType);
    }
    return Array.from(typeMap.values());
  });

  function handleToggleOtherVehicleType(checked: boolean, currentType: string) {
    setIsOtherVehicleType(checked);
    if (!checked && currentType?.trim()) {
      const trimmed = currentType.trim();
      setAvailableVehicleTypes((prev) => {
        if (!prev.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
          return [...prev, trimmed];
        }
        return prev;
      });
    }
  }

  function handleCustomVehicleTypeInput(val: string, formOnChange: (v: string) => void) {
    formOnChange(val);
    if (val.trim()) {
      const trimmed = val.trim();
      setAvailableVehicleTypes((prev) => {
        if (!prev.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
          return [...prev, trimmed];
        }
        return prev;
      });
    }
  }

  function handleToggleOtherBrand(checked: boolean, currentBrand: string) {
    setIsOtherBrand(checked);
    if (!checked && currentBrand?.trim()) {
      const trimmed = currentBrand.trim();
      setAvailableBrands((prev) => {
        if (!prev.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
          return [...prev, trimmed].sort((a, b) => a.localeCompare(b));
        }
        return prev;
      });
    }
  }

  function handleCustomBrandInput(val: string, formOnChange: (v: string) => void) {
    formOnChange(val);
    if (val.trim()) {
      const trimmed = val.trim();
      setAvailableBrands((prev) => {
        if (!prev.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
          return [...prev, trimmed].sort((a, b) => a.localeCompare(b));
        }
        return prev;
      });
    }
  }

  const [{ today: initialToday, nextYear: initialNextYear }] = useState(getInitialDateWindow);

  const existingReg = initialVehicle?.latestRegistration;
  const existingIns = initialVehicle?.latestInsurance;

  const initialFormValues = useMemo<VehicleFormData>(
    () =>
      initialVehicle
        ? {
            plateNo: initialVehicle.plateNo || "",
            chassisNo: initialVehicle.chassisNo || "",
            engineNo: initialVehicle.engineNo || "",
            brand: initialVehicle.brand || "",
            model: initialVehicle.model || "",
            yearModel: initialVehicle.yearModel || new Date().getFullYear().toString(),
            vehicleType: initialVehicle.vehicleType || "",
            fuelType: normalizeFuelType(initialVehicle.fuelType),
            color: initialVehicle.color || "",
            assignedOffice:
              initialVehicle.assignedOffice || "Provincial General Services Office (PGSO)",
            officeId: initialVehicle.officeId ?? null,
            ownershipType: initialVehicle.ownershipType || "pgcn_owned",
            odometerKm: String(initialVehicle.odometerKm ?? 0),
            fuelBalanceLiters: initialVehicle.fuelBalanceLiters || "0.0",
            tankCapacityLiters: initialVehicle.tankCapacityLiters || "60.0",
            dateAcquired: initialVehicle.dateAcquired || initialToday,
            includeLtoRegistration: Boolean(existingReg),
            ltoRegistrationOrNo: existingReg?.registrationOrNo || "",
            ltoCrNo: existingReg?.crNo || "",
            ltoMvFileNo: existingReg?.mvFileNo || "",
            ltoEmissionOrNo: existingReg?.emissionOrNo || "",
            ltoAmount: existingReg?.ltoAmount || "",
            ltoDateRegistered: existingReg?.dateRegistered || initialToday,
            ltoExpiryDate: existingReg?.expiryDate || initialNextYear,
            includeGsisInsurance: Boolean(existingIns),
            gsisPolicyNo: existingIns?.policyNo || "",
            gsisCocNo: existingIns?.cocNo || "",
            gsisOrNo: existingIns?.gsisOrNo || "",
            gsisAmount: existingIns?.gsisAmount || "",
            gsisDateInsured: existingIns?.dateInsured || initialToday,
            gsisExpiryDate: existingIns?.expiryDate || initialNextYear,
          }
        : {
            plateNo: "",
            chassisNo: "",
            engineNo: "",
            brand: "",
            model: "",
            yearModel: new Date().getFullYear().toString(),
            vehicleType: "",
            fuelType: "Diesel",
            color: "",
            assignedOffice: "Provincial General Services Office (PGSO)",
            officeId: null,
            ownershipType: "pgcn_owned",
            odometerKm: "0",
            fuelBalanceLiters: "0.0",
            tankCapacityLiters: "60.0",
            dateAcquired: initialToday,
            includeLtoRegistration: true,
            ltoRegistrationOrNo: "",
            ltoCrNo: "",
            ltoMvFileNo: "",
            ltoEmissionOrNo: "",
            ltoAmount: "",
            ltoDateRegistered: initialToday,
            ltoExpiryDate: initialNextYear,
            includeGsisInsurance: true,
            gsisPolicyNo: "",
            gsisCocNo: "",
            gsisOrNo: "",
            gsisAmount: "",
            gsisDateInsured: initialToday,
            gsisExpiryDate: initialNextYear,
          },
    [initialVehicle, existingReg, existingIns, initialToday, initialNextYear]
  );

  const form = useForm<VehicleFormData>({
    resolver: zodResolver(vehicleSchema),
    mode: "onTouched",
    defaultValues: initialFormValues,
  });
  useSingleFormError(form);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const focus = params.get("focus");
    const targetId =
      focus === "lto" || window.location.hash === "#compliance-lto"
        ? "compliance-lto"
        : focus === "gsis" || window.location.hash === "#compliance-gsis"
        ? "compliance-gsis"
        : null;

    if (!targetId) return;

    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);

    return () => window.clearTimeout(timer);
  }, []);

  const watchedValues = useWatch({ control: form.control });

  const isFormModified = useMemo(() => {
    if (!watchedValues) return false;
    return (Object.keys(initialFormValues) as Array<keyof VehicleFormData>).some(
      (key) => (watchedValues[key] ?? "") !== (initialFormValues[key] ?? "")
    );
  }, [watchedValues, initialFormValues]);

  const resetVehicleForm = useCallback(() => {
    form.reset(initialFormValues);
    setIsOtherBrand(false);
    setIsOtherVehicleType(false);
    setStatusOverride(getInitialStatusOverride(initialVehicle));
    setFrontImage(null);
    setFrontImageError(undefined);
    setRemovedFrontImage(false);
    setAngleImage(null);
    setAngleImageError(undefined);
    setRemovedAngleImage(false);
    setSideImage(null);
    setSideImageError(undefined);
    setRemovedSideImage(false);
    setRearImage(null);
    setRearImageError(undefined);
    setRemovedRearImage(false);
    setLtoReceiptFile(null);
    setRemovedLtoReceiptFile(false);
    setLtoCrFile(null);
    setRemovedLtoCrFile(false);
    setGsisPolicyFile(null);
    setRemovedGsisPolicyFile(false);
    setGsisReceiptFile(null);
    setRemovedGsisReceiptFile(false);
  }, [form, initialFormValues, initialVehicle]);

  const hasUnsavedChanges =
    isFormModified ||
    statusOverride !== getInitialStatusOverride(initialVehicle) ||
    Boolean(
      frontImage ||
        angleImage ||
        sideImage ||
        rearImage ||
        ltoReceiptFile ||
        ltoCrFile ||
        gsisPolicyFile ||
        gsisReceiptFile ||
        removedFrontImage ||
        removedAngleImage ||
        removedSideImage ||
        removedRearImage ||
        removedLtoReceiptFile ||
        removedLtoCrFile ||
        removedGsisPolicyFile ||
        removedGsisReceiptFile
    );

  const {
    discardDialogOpen,
    setDiscardDialogOpen,
    cancelLeave,
    allowNextNavigation,
    confirmDiscardAndLeave,
  } = useUnsavedChangesGuard({
    hasUnsavedChanges,
    onDiscard: resetVehicleForm,
    currentPath: currentFormPath,
  });

  const { isSubmitting: isFormHookSubmitting } = form.formState;
  const [isConfirmSubmitting, setIsConfirmSubmitting] = useState(false);
  const [pendingVehicleData, setPendingVehicleData] =
    useState<VehicleFormData | null>(null);
  const isSubmitting = isFormHookSubmitting || isConfirmSubmitting;

  function onInvalid(errors: FieldErrors<VehicleFormData>) {
    const errorKeys = Object.keys(errors) as (keyof VehicleFormData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please fill in all required fields.";
      toast.warning("Incomplete Form", {
        description: String(firstError),
      });
      try {
        form.setFocus(firstKey);
      } catch {
        // Non-focusable custom controls (e.g. DatePicker triggers) handle inline errors gracefully
      }
    }
  }

  async function onSubmit(data: VehicleFormData) {
    setFrontImageError(undefined);
    setAngleImageError(undefined);
    setSideImageError(undefined);
    setRearImageError(undefined);

    const imageSlots = [
      { file: frontImage, setError: setFrontImageError, label: "Front View" },
      { file: angleImage, setError: setAngleImageError, label: "Front 3/4 Angle" },
      { file: sideImage, setError: setSideImageError, label: "Side Profile" },
      { file: rearImage, setError: setRearImageError, label: "Rear / Cargo Bed" },
    ];

    let hasClientFileError = false;
    for (const slot of imageSlots) {
      if (slot.file) {
        if (slot.file.size === 0) {
          const errorMsg = `File "${slot.file.name}" is empty (0 bytes). Empty files are rejected.`;
          slot.setError(errorMsg);
          toast.warning("File Rejected", { description: errorMsg });
          hasClientFileError = true;
        } else if (slot.file.size > 10 * 1024 * 1024) {
          const sizeFormatted = (slot.file.size / (1024 * 1024)).toFixed(2);
          const errorMsg = `File "${slot.file.name}" (${sizeFormatted} MB) exceeds the limit of 10 MB.`;
          slot.setError(errorMsg);
          toast.warning("File Limit Exceeded", { description: errorMsg });
          hasClientFileError = true;
        }
      }
    }

    if (hasClientFileError) {
      return;
    }

    setPendingVehicleData(data);
  }

  async function executeConfirmedVehicleSubmit() {
    if (!pendingVehicleData) return;
    const data = pendingVehicleData;
    setIsConfirmSubmitting(true);

    const toastId = toast.loading(
      isEdit ? "Saving vehicle updates..." : "Registering vehicle...",
      {
        description: isEdit
          ? `Updating ${data.plateNo} (${data.model}) records...`
          : `Uploading photos and registering ${data.plateNo} (${data.model}) into fleet...`,
      }
    );

    try {
      const formData = new FormData();
      formData.append("plateNo", data.plateNo);
      formData.append("chassisNo", data.chassisNo);
      formData.append("engineNo", data.engineNo);
      formData.append("brand", data.brand);
      formData.append("model", data.model);
      formData.append("yearModel", data.yearModel);
      formData.append("vehicleType", data.vehicleType);
      formData.append("fuelType", data.fuelType);
      formData.append("color", data.color);
      formData.append("assignedOffice", data.assignedOffice);
      if (data.officeId !== null && data.officeId !== undefined) {
        formData.append("officeId", String(data.officeId));
      }
      formData.append("ownershipType", data.ownershipType);
      formData.append("odometerKm", String(data.odometerKm));
      formData.append("fuelBalanceLiters", data.fuelBalanceLiters);
      formData.append("tankCapacityLiters", data.tankCapacityLiters || "60.0");
      formData.append("dateAcquired", data.dateAcquired);
      if (isEdit) {
        formData.append("statusOverride", statusOverride);
      }

      formData.append("includeLtoRegistration", String(data.includeLtoRegistration));
      if (data.includeLtoRegistration) {
        if (data.ltoRegistrationOrNo) formData.append("ltoRegistrationOrNo", data.ltoRegistrationOrNo);
        if (data.ltoCrNo) formData.append("ltoCrNo", data.ltoCrNo);
        if (data.ltoMvFileNo) formData.append("ltoMvFileNo", data.ltoMvFileNo);
        if (data.ltoEmissionOrNo) formData.append("ltoEmissionOrNo", data.ltoEmissionOrNo);
        if (data.ltoAmount) formData.append("ltoAmount", data.ltoAmount);
        if (data.ltoDateRegistered) formData.append("ltoDateRegistered", data.ltoDateRegistered);
        if (data.ltoExpiryDate) formData.append("ltoExpiryDate", data.ltoExpiryDate);
        if (ltoReceiptFile) formData.append("ltoReceiptFile", ltoReceiptFile);
        else if (removedLtoReceiptFile) formData.append("removeLtoReceiptFile", "true");
        if (ltoCrFile) formData.append("ltoCrFile", ltoCrFile);
        else if (removedLtoCrFile) formData.append("removeLtoCrFile", "true");
      }

      formData.append("includeGsisInsurance", String(data.includeGsisInsurance));
      if (data.includeGsisInsurance) {
        if (data.gsisPolicyNo) formData.append("gsisPolicyNo", data.gsisPolicyNo);
        if (data.gsisCocNo) formData.append("gsisCocNo", data.gsisCocNo);
        if (data.gsisOrNo) formData.append("gsisOrNo", data.gsisOrNo);
        if (data.gsisAmount) formData.append("gsisAmount", data.gsisAmount);
        if (data.gsisDateInsured) formData.append("gsisDateInsured", data.gsisDateInsured);
        if (data.gsisExpiryDate) formData.append("gsisExpiryDate", data.gsisExpiryDate);
        if (gsisPolicyFile) formData.append("gsisPolicyFile", gsisPolicyFile);
        else if (removedGsisPolicyFile) formData.append("removeGsisPolicyFile", "true");
        if (gsisReceiptFile) formData.append("gsisReceiptFile", gsisReceiptFile);
        else if (removedGsisReceiptFile) formData.append("removeGsisReceiptFile", "true");
      }

      if (frontImage) {
        formData.append("frontImage", frontImage);
        formData.append("image", frontImage);
      } else if (removedFrontImage) {
        formData.append("removeFrontImage", "true");
      }
      if (angleImage) {
        formData.append("angleImage", angleImage);
      } else if (removedAngleImage) {
        formData.append("removeAngleImage", "true");
      }
      if (sideImage) {
        formData.append("sideImage", sideImage);
      } else if (removedSideImage) {
        formData.append("removeSideImage", "true");
      }
      if (rearImage) {
        formData.append("rearImage", rearImage);
      } else if (removedRearImage) {
        formData.append("removeRearImage", "true");
      }

      const result =
        isEdit && initialVehicle
          ? await updateVehicleAction(initialVehicle.id, formData)
          : await createVehicleAction(formData);

      setPendingVehicleData(null);

      if (!result.success) {
        toast.dismiss(toastId);
        if (result.fieldError) {
          if (result.fieldError.field === "frontImage" || result.fieldError.field === "image") {
            setFrontImageError(result.fieldError.message);
          } else if (result.fieldError.field === "angleImage") {
            setAngleImageError(result.fieldError.message);
          } else if (result.fieldError.field === "sideImage") {
            setSideImageError(result.fieldError.message);
          } else if (result.fieldError.field === "rearImage") {
            setRearImageError(result.fieldError.message);
          } else {
            form.setError(result.fieldError.field, {
              type: "server",
              message: result.fieldError.message,
            });
            try {
              form.setFocus(result.fieldError.field);
            } catch {
              // Ignore non-focusable fields
            }
          }
        }
        toast.error(isEdit ? "Update Failed" : "Registration Failed", {
          description: result.error || "Please verify the vehicle information.",
        });
        return;
      }

      toast.dismiss(toastId);
      toast.success(isEdit ? "Vehicle Updated Successfully" : "Vehicle Registered Successfully", {
        description: isEdit
          ? `${data.plateNo} (${data.model}) information and records have been saved.`
          : `${data.plateNo} (${data.model}) has been added to the fleet inventory.`,
      });

      allowNextNavigation();
      router.push(
        isEdit
          ? `/vehicles/${encodeURIComponent(result.chassisNo || data.chassisNo)}`
          : "/vehicles"
      );
      router.refresh();
    } catch (err) {
      setPendingVehicleData(null);
      toast.dismiss(toastId);
      toast.error(isEdit ? "Update Error" : "Registration Error", {
        description:
          err instanceof Error
            ? err.message
            : "An unexpected network or server error occurred. Please try again.",
      });
    } finally {
      setIsConfirmSubmitting(false);
    }
  }

  function handleOfficeChange(
    value: string,
    onChange: (val: string) => void
  ) {
    onChange(value);
    if (value.includes("PGSO")) {
      form.setValue("officeId", null);
    } else {
      const match = offices.find((o) => o.officeName === value);
      form.setValue("officeId", match ? match.id : null);
    }
  }

  const vehicleOfficeOptions = useMemo(
    () => [
      {
        officeName: "Provincial General Services Office (PGSO)",
        shortCode: "PGSO",
        logoUrl: "/logo.svg",
      },
      ...offices,
    ],
    [offices]
  );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6" noValidate>
        {/* Section 1: Vehicle Identification */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileText className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Vehicle Identification & Plate Details
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Official registration credentials assigned by LTO and manufacturer serials.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="plateNo"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Plate Number <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. SAB-3412 or 0504-000012345"
                      className="h-10 px-3 text-xs sm:text-sm uppercase font-mono tracking-wider"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="chassisNo"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Chassis Number (VIN) <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. MR0JB8DD2L3534390"
                      className="h-10 px-3 text-xs sm:text-sm uppercase font-mono tracking-wider"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="engineNo"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Engine Number <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. 2GD-839102"
                      className="h-10 px-3 text-xs sm:text-sm uppercase font-mono tracking-wider"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="tankCapacityLiters"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Max Tank Capacity (Liters)
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.5"
                      min={1}
                      max={1000}
                      placeholder="e.g. 60.0"
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                      {...field}
                      value={field.value ?? "60.0"}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Section 2: Classification & Specs */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative z-20">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Car className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Classification & Mechanical Specifications
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Make, model, classification category, and engine propulsion fuel.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="brand"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <FormLabel className="text-xs font-semibold">
                      Make / Brand <span className="text-destructive">*</span>
                    </FormLabel>
                    <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer select-none transition-colors">
                      <input
                        type="checkbox"
                        checked={isOtherBrand}
                        onChange={(e) => handleToggleOtherBrand(e.target.checked, field.value)}
                        className="size-4 rounded border-input text-primary focus:ring-primary/40 cursor-pointer accent-primary"
                      />
                      <span className="font-medium">Other brand</span>
                    </label>
                  </div>
                  <FormControl>
                    {isOtherBrand ? (
                      <div className="relative">
                        <Input
                          value={field.value}
                          onChange={(e) => handleCustomBrandInput(e.target.value, field.onChange)}
                          placeholder="Type custom brand name (e.g. Mazda, Subaru)..."
                          className="h-10 px-3 text-xs sm:text-sm font-semibold"
                          autoFocus
                        />
                      </div>
                    ) : (
                      <BrandCombobox
                        value={field.value}
                        onChange={(val) => {
                          field.onChange(val);
                          if (val && !availableBrands.some((b) => b.toLowerCase() === val.toLowerCase())) {
                            setAvailableBrands((prev) => [...prev, val].sort((a, b) => a.localeCompare(b)));
                          }
                        }}
                        brands={availableBrands}
                        onSelectOther={(customVal) => {
                          setIsOtherBrand(true);
                          if (customVal) {
                            field.onChange(customVal);
                            if (!availableBrands.some((b) => b.toLowerCase() === customVal.toLowerCase())) {
                              setAvailableBrands((prev) => [...prev, customVal].sort((a, b) => a.localeCompare(b)));
                            }
                          }
                        }}
                        placeholder="Select or search vehicle brand..."
                        error={Boolean(form.formState.errors.brand)}
                      />
                    )}
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="model"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Model Name <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. Hilux 4x4 Double Cab"
                      className="h-10 px-3 text-xs sm:text-sm font-semibold"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="yearModel"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Year Model <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. 2024"
                      maxLength={4}
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="vehicleType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <FormLabel className="text-xs font-semibold">
                      Vehicle Category / Type <span className="text-destructive">*</span>
                    </FormLabel>
                    <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer select-none transition-colors">
                      <input
                        type="checkbox"
                        checked={isOtherVehicleType}
                        onChange={(e) => handleToggleOtherVehicleType(e.target.checked, field.value)}
                        className="size-4 rounded border-input text-primary focus:ring-primary/40 cursor-pointer accent-primary"
                      />
                      <span className="font-medium">Other type</span>
                    </label>
                  </div>
                  <FormControl>
                    {isOtherVehicleType ? (
                      <Input
                        value={field.value}
                        onChange={(e) => handleCustomVehicleTypeInput(e.target.value, field.onChange)}
                        placeholder="Type custom vehicle type (e.g. Shuttle, Water Tanker)..."
                        className="h-10 px-3 text-xs sm:text-sm font-semibold"
                        autoFocus
                      />
                    ) : (
                      <Select
                        value={field.value || ""}
                        onValueChange={(val) => {
                          if (val === "__OTHER_VEHICLE_TYPE__") {
                            setIsOtherVehicleType(true);
                            field.onChange("");
                            return;
                          }
                          if (val && val !== field.value) field.onChange(val);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select Category" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableVehicleTypes.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                          <SelectItem
                            value="__OTHER_VEHICLE_TYPE__"
                            className="border-t border-border mt-1 pt-2 font-semibold text-primary"
                          >
                            + Other (Specify custom type)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fuelType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Fuel Type <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onValueChange={(val) => {
                        if (val && val !== field.value) field.onChange(val);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Fuel Type" />
                      </SelectTrigger>
                      <SelectContent>
                        {FUEL_TYPES.map((fuel) => (
                          <SelectItem key={fuel} value={fuel}>
                            {fuel}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Exterior Color <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. Silver Metallic"
                      className="h-10 px-3 text-xs sm:text-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="seatingCapacity"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Max Passengers (Seating Capacity)
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={60}
                      placeholder="e.g. 5, 7, or 15"
                      className="h-10 px-3 text-xs sm:text-sm"
                      value={field.value ?? ""}
                      onChange={(e) =>
                        field.onChange(e.target.value ? Number(e.target.value) : undefined)
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="tankCapacityLiters"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Max Tank Capacity (Liters)
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.5"
                      min={1}
                      max={1000}
                      placeholder="e.g. 60.0"
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                      {...field}
                      value={field.value ?? "60.0"}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Section 3: Custody & Department Assignment */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative z-10">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Buildings className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Custody, Department Assignment & Ownership
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Designate whether the vehicle is in the PGSO central motor pool or assigned to an office.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="assignedOffice"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Assigned Department / Pool <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <OfficeCombobox
                      value={field.value}
                      onChange={(val) => handleOfficeChange(val, field.onChange)}
                      offices={vehicleOfficeOptions}
                      placeholder="Search and select Department or Pool..."
                    />
                  </FormControl>
                  <p className="text-[11px] text-muted-foreground">
                    Vehicles assigned to PGSO serve the central pool. Requester office assignments designate dedicated departmental units.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="ownershipType"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Acquisition Ownership Type <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      items={OWNERSHIP_TYPES}
                      onValueChange={(val) => {
                        if (val && val !== field.value) field.onChange(val);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select ownership type" />
                      </SelectTrigger>
                      <SelectContent>
                        {OWNERSHIP_TYPES.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <p className="text-[11px] text-muted-foreground">
                    Determines depreciation, insurance policy category, and COA asset reporting.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isEdit && (
              <div className="sm:col-span-2 pt-2 border-t border-border/60 space-y-1.5">
                <label className="text-xs font-semibold text-foreground block">
                  Operational Status Override
                </label>
                <Select
                  value={statusOverride}
                  items={STATUS_OVERRIDE_OPTIONS}
                  onValueChange={(val) => {
                    if (val && val !== statusOverride) {
                      setStatusOverride(val as EditableVehicleStatusOverride);
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select operational status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OVERRIDE_OPTIONS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Keep Auto to compute readiness from LTO &amp; GSIS compliance, or flag as Under Repair / Inactive / Condemned.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section 4: Initial Readings & Acquisition */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Gauge className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Initial Readings & Acquisition Date
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Baseline odometer kilometers and fuel reservoir level upon receipt.
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="odometerKm"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Initial Odometer (KM) <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      type="number"
                      min={0}
                      step={1}
                      placeholder="0"
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") {
                          field.onChange("");
                          return;
                        }
                        const digits = raw.replace(/[^0-9]/g, "");
                        if (digits === "") {
                          field.onChange("");
                          return;
                        }
                        field.onChange(digits.replace(/^0+(?=\d)/, ""));
                      }}
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="fuelBalanceLiters"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Initial Fuel Balance (Liters) <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="decimal"
                      placeholder="e.g. 15.0"
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="dateAcquired"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Acquisition Date <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <DatePicker
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Select acquisition date"
                      className="h-10 text-xs sm:text-sm bg-background"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="tankCapacityLiters"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <FormLabel className="text-xs font-semibold">
                    Max Tank Capacity (Liters)
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.5"
                      min={1}
                      max={1000}
                      placeholder="e.g. 60.0"
                      className="h-10 px-3 text-xs sm:text-sm font-mono"
                      {...field}
                      value={field.value ?? "60.0"}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Section 5 & 6: Initial / Latest LTO Registration (OR/CR) & GSIS Insurance */}
        <VehicleInitialComplianceSection
          form={form}
          disabled={isSubmitting}
          ltoReceiptFile={ltoReceiptFile}
          existingLtoReceiptUrl={removedLtoReceiptFile ? null : existingReg?.receiptFileUrl}
          onLtoReceiptFileChange={(file) => {
            setLtoReceiptFile(file);
            if (file) setRemovedLtoReceiptFile(false);
            else if (existingReg?.receiptFileUrl) setRemovedLtoReceiptFile(true);
          }}
          ltoCrFile={ltoCrFile}
          existingLtoCrUrl={removedLtoCrFile ? null : existingReg?.crFileUrl}
          onLtoCrFileChange={(file) => {
            setLtoCrFile(file);
            if (file) setRemovedLtoCrFile(false);
            else if (existingReg?.crFileUrl) setRemovedLtoCrFile(true);
          }}
          gsisPolicyFile={gsisPolicyFile}
          existingGsisPolicyUrl={removedGsisPolicyFile ? null : existingIns?.policyFileUrl}
          onGsisPolicyFileChange={(file) => {
            setGsisPolicyFile(file);
            if (file) setRemovedGsisPolicyFile(false);
            else if (existingIns?.policyFileUrl) setRemovedGsisPolicyFile(true);
          }}
          gsisReceiptFile={gsisReceiptFile}
          existingGsisReceiptUrl={removedGsisReceiptFile ? null : existingIns?.receiptFileUrl}
          onGsisReceiptFileChange={(file) => {
            setGsisReceiptFile(file);
            if (file) setRemovedGsisReceiptFile(false);
            else if (existingIns?.receiptFileUrl) setRemovedGsisReceiptFile(true);
          }}
        />

        {/* Section 7: Vehicle Photographic Records (4 Exterior Angles) */}
        <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative z-0">
          <CardHeader className="p-4 sm:p-5 bg-muted/20 border-b border-border/80 flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Camera className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-foreground">
                  Vehicle Photographic Records (4 Exterior Angles)
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Upload photos for the 4 standard vehicle inspection angles (Front, 3/4 Angle, Side Profile, and Rear / Cargo Bed).
                </p>
              </div>
            </div>
            <span className="hidden sm:inline-flex text-[11px] font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 shrink-0">
              4 Angles Supported
            </span>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <VehiclePhotoUploadGrid
              frontImage={frontImage}
              existingFrontUrl={
                removedFrontImage
                  ? null
                  : initialVehicle?.frontImageUrl || initialVehicle?.imageUrl
              }
              onFrontImageChange={(file) => {
                setFrontImage(file);
                setFrontImageError(undefined);
                if (file) setRemovedFrontImage(false);
                else if (initialVehicle?.frontImageUrl || initialVehicle?.imageUrl) {
                  setRemovedFrontImage(true);
                }
              }}
              frontImageError={frontImageError}
              angleImage={angleImage}
              existingAngleUrl={removedAngleImage ? null : initialVehicle?.angleImageUrl}
              onAngleImageChange={(file) => {
                setAngleImage(file);
                setAngleImageError(undefined);
                if (file) setRemovedAngleImage(false);
                else if (initialVehicle?.angleImageUrl) setRemovedAngleImage(true);
              }}
              angleImageError={angleImageError}
              sideImage={sideImage}
              existingSideUrl={removedSideImage ? null : initialVehicle?.sideImageUrl}
              onSideImageChange={(file) => {
                setSideImage(file);
                setSideImageError(undefined);
                if (file) setRemovedSideImage(false);
                else if (initialVehicle?.sideImageUrl) setRemovedSideImage(true);
              }}
              sideImageError={sideImageError}
              rearImage={rearImage}
              existingRearUrl={removedRearImage ? null : initialVehicle?.rearImageUrl}
              onRearImageChange={(file) => {
                setRearImage(file);
                setRearImageError(undefined);
                if (file) setRemovedRearImage(false);
                else if (initialVehicle?.rearImageUrl) setRemovedRearImage(true);
              }}
              rearImageError={rearImageError}
              disabled={isSubmitting}
            />
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-border">
          <Link href={profilePath} className="w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              className="w-full sm:w-auto h-10 px-5 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Cancel
            </Button>
          </Link>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto h-10 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs sm:text-sm gap-2 rounded-lg shadow-sm cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <CircleNotch className="size-4 animate-spin" />
                <span>{isEdit ? "Saving Changes..." : "Registering Vehicle..."}</span>
              </>
            ) : (
              <>
                <CheckCircle className="size-4" />
                <span>{isEdit ? "Save Vehicle Changes" : "Register Vehicle"}</span>
              </>
            )}
          </Button>
        </div>
      </form>

      <DiscardLeaveDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        description={
          isEdit
            ? "You have unsaved edits to this vehicle record. If you leave now, your changes will be discarded."
            : "You have unsaved vehicle registration details in this form. If you leave now, all entered fields and uploaded vehicle photos will be cleared."
        }
        onCancel={cancelLeave}
        onConfirmLeave={() => confirmDiscardAndLeave(profilePath)}
      />

      <ConfirmationModal
        isOpen={pendingVehicleData !== null}
        onOpenChange={(open) => {
          if (!open && !isConfirmSubmitting) setPendingVehicleData(null);
        }}
        title={isEdit ? "Save Vehicle Changes?" : "Register New Fleet Vehicle?"}
        description={
          isEdit
            ? `Save updated specs, assignment, and compliance documents for ${pendingVehicleData?.plateNo || initialVehicle?.plateNo} (${pendingVehicleData?.brand || ""} ${pendingVehicleData?.model || ""})?`
            : `Enroll ${pendingVehicleData?.plateNo || "this vehicle"} (${pendingVehicleData?.brand || ""} ${pendingVehicleData?.model || ""}, Chassis: ${pendingVehicleData?.chassisNo || ""}) into the PGSO fleet registry?`
        }
        confirmText={isEdit ? "Confirm & Save Changes" : "Confirm & Register Vehicle"}
        variant="primary"
        isLoading={isConfirmSubmitting}
        onConfirm={executeConfirmedVehicleSubmit}
      />
    </Form>
  );
}
