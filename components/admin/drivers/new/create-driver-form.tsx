"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import {
  ArrowLeft,
  UserCheck,
  ShieldCheck,
  CreditCard,
  Buildings,
  Calendar,
  CircleNotch,
  Image as ImageIcon,
  Warning,
  CaretUp,
  CaretDown,
  Check,
} from "@phosphor-icons/react/dist/ssr";
import { DiscardLeaveDialog } from "@/components/shared/discard-leave-dialog";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardDescription } from "@/components/ui/card";
import { FileUpload } from "@/components/shared/file-upload";
import { OfficeCombobox, type OfficeOption } from "@/components/shared/office-combobox";
import { formatPhContactNumber } from "@/lib/format-phone";
import { formatPhLtoLicenseNo } from "@/lib/validation-patterns";
import { toast } from "@/lib/toast";
import { DRIVER_RANK_OPTIONS, type DriverItem } from "@/types/driver.types";
import { driverSchema, type DriverFormData } from "@/schemas/driver.schema";
import { createDriverAction, updateDriverAction } from "@/actions/driver.actions";

function toInputDate(raw: string | null | undefined): string {
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().split("T")[0];
}

const LTO_RESTRICTION_OPTIONS = [
  { code: "1", label: "Code 1", detail: "Motorcycle / Tricycle" },
  { code: "2", label: "Code 2", detail: "Light Vehicles (≤ 4,500 kg)" },
  { code: "3", label: "Code 3", detail: "Heavy Vehicles (> 4,500 kg)" },
  { code: "4", label: "Code 4", detail: "Automatic Clutch (≤ 4,500 kg)" },
  { code: "8", label: "Code 8", detail: "Heavy Articulated / Coaster" },
] as const;

function parseRestrictionCodes(value: string): string[] {
  const matches = value.match(/\b[1-8]\b/g);
  return matches ? Array.from(new Set(matches)) : [];
}

function formatRestrictionCodes(codes: string[]): string {
  if (codes.length === 0) return "";
  const sorted = [...codes].sort((a, b) => Number(a) - Number(b));
  const suffix = sorted.includes("3") || sorted.includes("8") ? " (Heavy Vehicles)" : "";
  return `Codes ${sorted.join(", ")}${suffix}`;
}

const INITIAL_DRIVER_FORM_VALUES: DriverFormData = {
  employeeId: "",
  fullName: "",
  email: "",
  contactNumber: "",
  capitolOffice: "Provincial General Services Office (PGSO)",
  medicalStatus: "Annual Physical Passed",
  yearsOfService: "1",
  position: "Driver II",
  employmentType: "Regular / Plantilla",
  assignedVehicleId: null,
  licenseNo: "",
  licenseType: "Codes 1, 2, 3 (Heavy Vehicles)",
  licenseExpiry: "",
  dutyStatus: "standby",
  leavePurpose: "",
  leaveStartDate: "",
  leaveReturnDate: "",
};

interface DriverVehicleOption {
  id: number;
  plateNo: string;
  brand: string;
  model: string;
  assignedOffice?: string | null;
}

interface CreateDriverFormProps {
  offices?: (OfficeOption | string)[];
  vehicles?: DriverVehicleOption[];
  existingDriversCount?: number;
  mode?: "create" | "edit";
  initialDriver?: DriverItem;
}

export function CreateDriverForm({
  offices = [],
  vehicles = [],
  existingDriversCount = 0,
  mode = "create",
  initialDriver,
}: CreateDriverFormProps) {
  const router = useRouter();
  const isEditMode = mode === "edit" && Boolean(initialDriver);
  const targetAfterLeave =
    isEditMode && initialDriver
      ? `/drivers/${encodeURIComponent(initialDriver.employeeId)}`
      : "/drivers";
  const currentRoutePath =
    isEditMode && initialDriver
      ? `/drivers/${encodeURIComponent(initialDriver.employeeId)}/edit`
      : "/drivers/new";

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDriverData, setPendingDriverData] =
    useState<DriverFormData | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [frontLicenseFile, setFrontLicenseFile] = useState<File | null>(null);
  const [backLicenseFile, setBackLicenseFile] = useState<File | null>(null);
  const [removedAvatar, setRemovedAvatar] = useState(false);
  const [removedFrontLicense, setRemovedFrontLicense] = useState(false);
  const [removedBackLicense, setRemovedBackLicense] = useState(false);

  const initialFormValues = useMemo<DriverFormData>(() => {
    if (!initialDriver) return INITIAL_DRIVER_FORM_VALUES;
    return {
      employeeId: initialDriver.employeeId || "",
      fullName: initialDriver.fullName || "",
      email: initialDriver.email || "",
      contactNumber: initialDriver.contactNumber || "",
      capitolOffice:
        initialDriver.capitolOffice || "Provincial General Services Office (PGSO)",
      medicalStatus: initialDriver.medicalStatus || "Annual Physical Passed",
      yearsOfService: initialDriver.yearsOfService || "",
      position: initialDriver.position || "Driver II",
      employmentType: initialDriver.employmentType || "Regular / Plantilla",
      assignedVehicleId: initialDriver.assignedVehicleId ?? null,
      licenseNo: initialDriver.licenseNo || "",
      licenseType: initialDriver.licenseType || "Codes 1, 2, 3 (Heavy Vehicles)",
      licenseExpiry: toInputDate(initialDriver.licenseExpiry),
      dutyStatus: initialDriver.dutyStatus || "standby",
      leavePurpose: initialDriver.leavePurpose || "",
      leaveStartDate: toInputDate(initialDriver.leaveStartDate),
      leaveReturnDate: toInputDate(initialDriver.leaveReturnDate),
    };
  }, [initialDriver]);

  const rankOptions = useMemo(() => {
    const existingRank = initialDriver?.position?.trim();
    if (existingRank && !DRIVER_RANK_OPTIONS.some((r) => r === existingRank)) {
      return [existingRank, ...DRIVER_RANK_OPTIONS];
    }
    return [...DRIVER_RANK_OPTIONS];
  }, [initialDriver?.position]);

  const employmentTypeOptions = useMemo(() => {
    const defaults = ["Regular / Plantilla", "Contract of Service", "Casual / Job Order"];
    const existingType = initialDriver?.employmentType?.trim();
    if (existingType && !defaults.includes(existingType)) {
      return [existingType, ...defaults];
    }
    return defaults;
  }, [initialDriver?.employmentType]);

  const form = useForm<DriverFormData>({
    resolver: zodResolver(driverSchema),
    defaultValues: initialFormValues,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  useSingleFormError(form);

  const watchedValues = useWatch({ control: form.control });

  const isFormModified = useMemo(() => {
    if (!watchedValues) return false;
    return (Object.keys(initialFormValues) as Array<keyof DriverFormData>).some(
      (key) => (watchedValues[key] ?? "") !== (initialFormValues[key] ?? "")
    );
  }, [watchedValues, initialFormValues]);

  const hasUnsavedChanges =
    isFormModified ||
    Boolean(avatarFile) ||
    Boolean(frontLicenseFile) ||
    Boolean(backLicenseFile) ||
    removedAvatar ||
    removedFrontLicense ||
    removedBackLicense;

  const resetDriverForm = useCallback(() => {
    form.reset(initialFormValues);
    form.clearErrors();
    setAvatarFile(null);
    setFrontLicenseFile(null);
    setBackLicenseFile(null);
    setRemovedAvatar(false);
    setRemovedFrontLicense(false);
    setRemovedBackLicense(false);
  }, [form, initialFormValues]);

  const {
    discardDialogOpen,
    setDiscardDialogOpen,
    attemptNavigation,
    confirmDiscardAndLeave,
    cancelLeave,
    allowNextNavigation,
  } = useUnsavedChangesGuard({
    hasUnsavedChanges,
    currentPath: currentRoutePath,
    onDiscard: resetDriverForm,
  });

  const handleLeaveAttempt = attemptNavigation;

  const selectedDutyStatus = useWatch({ control: form.control, name: "dutyStatus" });
  const watchedOffice = useWatch({ control: form.control, name: "capitolOffice" });
  const watchedLicenseType = useWatch({ control: form.control, name: "licenseType" });

  const selectedCodes = useMemo(
    () => parseRestrictionCodes(watchedLicenseType || ""),
    [watchedLicenseType]
  );

  const autoIdPreview = useMemo(() => {
    const code =
      (watchedOffice?.match(/\(([^)]+)\)/)?.[1] || watchedOffice?.slice(0, 6) || "PGSO")
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase() || "PGSO";
    const nextSeq = String(existingDriversCount + 1).padStart(4, "0");
    return `${code}-DRV-${nextSeq}`;
  }, [watchedOffice, existingDriversCount]);

  function handleToggleRestrictionCode(code: string) {
    const current = parseRestrictionCodes(form.getValues("licenseType") || "");
    const next = current.includes(code)
      ? current.filter((c) => c !== code)
      : [...current, code];
    form.setValue("licenseType", formatRestrictionCodes(next), {
      shouldValidate: true,
    });
  }

  function handleStepYears(delta: number) {
    const raw = form.getValues("yearsOfService") || "0";
    const current = Number.parseInt(raw, 10);
    const safeCurrent = Number.isNaN(current) ? 0 : current;
    const next = Math.min(60, Math.max(0, safeCurrent + delta));
    form.setValue("yearsOfService", String(next), { shouldValidate: true });
  }

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.clearErrors();

    const rawValues = form.getValues();
    const parsed = driverSchema.safeParse(rawValues);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const firstField = firstIssue?.path?.[0] as keyof DriverFormData | undefined;
      if (firstField) {
        form.setError(firstField, {
          type: "manual",
          message: firstIssue.message,
        });
        try {
          form.setFocus(firstField);
        } catch {
          if (firstField === "capitolOffice") {
            document.getElementById("capitolOffice")?.focus();
          }
        }
      }
      toast.warning("Incomplete Driver Form", {
        description: firstIssue?.message || "Please complete the highlighted field.",
      });
      return;
    }

    setPendingDriverData(parsed.data);
  }

  async function executeConfirmedDriverSubmit() {
    if (!pendingDriverData) return;
    await submitDriver(pendingDriverData);
    setPendingDriverData(null);
  }

  async function submitDriver(data: DriverFormData) {
    setIsSubmitting(true);
    const toastId = toast.loading(
      isEditMode ? "Saving driver changes..." : "Registering driver...",
      {
        description: isEditMode
          ? `Updating profile and LTO credentials for ${data.fullName}...`
          : `Enrolling ${data.fullName} in the provincial driver roster...`,
      }
    );

    try {
      const formData = new FormData();
      if (data.employeeId?.trim()) {
        formData.append("employeeId", data.employeeId.trim().toUpperCase());
      }
      formData.append("fullName", data.fullName);
      formData.append("email", data.email);
      formData.append("contactNumber", data.contactNumber);
      formData.append("capitolOffice", data.capitolOffice);
      formData.append("position", data.position);
      formData.append("employmentType", data.employmentType);
      if (data.yearsOfService) formData.append("yearsOfService", data.yearsOfService);
      if (data.assignedVehicleId) {
        formData.append("assignedVehicleId", String(data.assignedVehicleId));
      }
      formData.append("medicalStatus", data.medicalStatus);
      formData.append("licenseNo", data.licenseNo);
      formData.append("licenseType", data.licenseType);
      formData.append("licenseExpiry", data.licenseExpiry);
      formData.append("dutyStatus", data.dutyStatus);

      if (data.dutyStatus === "on_leave") {
        if (data.leavePurpose) formData.append("leavePurpose", data.leavePurpose);
        if (data.leaveStartDate) formData.append("leaveStartDate", data.leaveStartDate);
        if (data.leaveReturnDate) formData.append("leaveReturnDate", data.leaveReturnDate);
      }

      if (avatarFile) {
        formData.append("avatarImage", avatarFile);
      } else if (isEditMode && removedAvatar) {
        formData.append("removeAvatarImage", "true");
      }

      if (frontLicenseFile) {
        formData.append("licenseFrontImage", frontLicenseFile);
      } else if (isEditMode && removedFrontLicense) {
        formData.append("removeLicenseFrontImage", "true");
      }

      if (backLicenseFile) {
        formData.append("licenseBackImage", backLicenseFile);
      } else if (isEditMode && removedBackLicense) {
        formData.append("removeLicenseBackImage", "true");
      }

      const res =
        isEditMode && initialDriver
          ? await updateDriverAction(initialDriver.id, formData)
          : await createDriverAction(formData);

      if (!res.success) {
        toast.dismiss(toastId);
        if (res.fieldError) {
          form.setError(res.fieldError.field, {
            type: "server",
            message: res.fieldError.message,
          });
        }
        toast.error(isEditMode ? "Update failed" : "Registration failed", {
          description: res.error || "Please verify all required driver credentials.",
        });
        return;
      }

      toast.dismiss(toastId);
      toast.success(
        isEditMode ? "Driver Details Updated" : "Driver Registered Successfully",
        {
          description: isEditMode
            ? `Saved updated records for ${data.fullName}.`
            : `${data.fullName} (${res.employeeId || autoIdPreview}) is now enrolled.`,
        }
      );

      resetDriverForm();
      allowNextNavigation();

      if (res.employeeId) {
        router.push(`/drivers/${encodeURIComponent(res.employeeId)}`);
      } else if (res.driverId) {
        router.push(`/drivers/${res.driverId}`);
      } else {
        router.push(targetAfterLeave);
      }
      router.refresh();
    } catch {
      toast.dismiss(toastId);
      toast.error("Network or server error", {
        description: isEditMode
          ? "Could not update driver details. Please try again."
          : "Could not register driver. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Navigation & Breadcrumbs */}
      <div className="space-y-3">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs text-muted-foreground"
        >
          <Link href="/dashboard" className="hover:text-foreground transition-colors">
            Dashboard
          </Link>
          <span>/</span>
          <Link href="/drivers" className="hover:text-foreground transition-colors">
            Driver Management
          </Link>
          {isEditMode && initialDriver ? (
            <>
              <span>/</span>
              <Link
                href={`/drivers/${encodeURIComponent(initialDriver.employeeId)}`}
                className="hover:text-foreground transition-colors"
              >
                {initialDriver.fullName}
              </Link>
              <span>/</span>
              <span className="font-semibold text-foreground">Edit Driver Details</span>
            </>
          ) : (
            <>
              <span>/</span>
              <span className="font-semibold text-foreground">Register Driver</span>
            </>
          )}
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="size-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <UserCheck className="size-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                {isEditMode
                  ? `Edit Driver Details — ${initialDriver?.fullName}`
                  : "Register Certified Provincial Driver"}
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isEditMode
                  ? "Update driver personnel records, official rank, LTO license credentials, and photographic records."
                  : "Enroll provincial chauffeurs, LTO professional qualifications, duty readiness, and optional license photographs."}
              </p>
            </div>
          </div>

          <Link
            href={targetAfterLeave}
            className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted/40 transition-colors shrink-0"
          >
            <ArrowLeft className="size-3.5" />
            <span>{isEditMode ? "Back to Driver Profile" : "Back to Drivers Directory"}</span>
          </Link>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
          {/* Section 1: Personal & Station Information */}
          <Card className="border-border bg-card shadow-2xs overflow-visible relative z-20">
            <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10 rounded-t-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 space-y-0">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <Buildings className="size-4 text-primary" />
                  <span>1. Driver Personnel & Station Assignment</span>
                </div>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  Personal identification, contact details, and capitol department assignment.
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className="font-mono text-[11px] font-semibold bg-muted/40 text-muted-foreground border-border shrink-0"
              >
                {isEditMode && initialDriver
                  ? `Driver ID: ${initialDriver.employeeId}`
                  : `Auto ID: ${autoIdPreview}`}
              </Badge>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {/* Row 1: Full Legal Name + Optional Employee ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Full Legal Name <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. Danilo C. Navarro"
                          className="h-10 text-xs bg-background border-border"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="employeeId"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-medium text-foreground">
                        Employee / Driver ID (Optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={50}
                          placeholder={`Auto-generate (${autoIdPreview}) if blank`}
                          className="h-10 text-xs bg-background font-mono uppercase border-border"
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Row 2: Official Email + Contact Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Official Capitol Email <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="e.g. danilo.navarro@camarinesnorte.gov.ph"
                          className="h-10 text-xs bg-background border-border"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactNumber"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Official Mobile / Contact Number <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="tel"
                          inputMode="tel"
                          maxLength={20}
                          placeholder="e.g. 0917-842-1980 or +63-917-842-1980"
                          onChange={(e) =>
                            field.onChange(formatPhContactNumber(e.target.value))
                          }
                          className="h-10 text-xs bg-background font-mono border-border"
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Row 3 (2-Column Row Above): Assigned Department (Searchable) + Physical & Medical Fitness */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="capitolOffice"
                  render={({ field, fieldState }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Assigned Station / Department <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <OfficeCombobox
                          id="capitolOffice"
                          value={field.value}
                          onChange={field.onChange}
                          offices={offices}
                          error={Boolean(fieldState.error)}
                          placeholder="Search and select Capitol Office..."
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="medicalStatus"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Physical & Medical Fitness <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. Annual Physical Passed"
                          className="h-10 text-xs bg-background border-border"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Row 4 (3-Column Row Below): Years of Service (Number + Up/Down Steppers) + Designation + Appointment Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="yearsOfService"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-medium text-foreground">
                        Years of Service
                      </FormLabel>
                      <FormControl>
                        <div className="relative flex items-center">
                          <Input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={60}
                            step={1}
                            placeholder="0"
                            className="h-10 pr-9 text-xs font-mono bg-background border-border [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            value={field.value ?? ""}
                            onChange={(e) => {
                              const digitsOnly = e.target.value.replace(/[^0-9]/g, "");
                              field.onChange(digitsOnly);
                            }}
                            onBlur={field.onBlur}
                            name={field.name}
                            ref={field.ref}
                          />
                          <div className="absolute right-1 inset-y-1 flex flex-col border-l border-border pl-0.5">
                            <button
                              type="button"
                              onClick={() => handleStepYears(1)}
                              aria-label="Increase years of service"
                              className="flex-1 px-1.5 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted rounded-t cursor-pointer"
                            >
                              <CaretUp className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStepYears(-1)}
                              aria-label="Decrease years of service"
                              className="flex-1 px-1.5 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted rounded-b cursor-pointer"
                            >
                              <CaretDown className="size-3" />
                            </button>
                          </div>
                        </div>
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="position"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Designation / Official Rank <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={(val) => {
                            if (val && val !== field.value) field.onChange(val);
                          }}
                        >
                          <SelectTrigger className="h-10 text-xs">
                            <SelectValue placeholder="Select official rank" />
                          </SelectTrigger>
                          <SelectContent>
                            {rankOptions.map((rank) => (
                              <SelectItem key={rank} value={rank} className="text-xs">
                                {rank}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="employmentType"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Appointment Status <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={(val) => {
                            if (val && val !== field.value) field.onChange(val);
                          }}
                        >
                          <SelectTrigger className="h-10 text-xs">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                          <SelectContent>
                            {employmentTypeOptions.map((typeOption) => (
                              <SelectItem key={typeOption} value={typeOption} className="text-xs">
                                {typeOption}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Row 5: Optional Assigned Dedicated Vehicle */}
              <FormField
                control={form.control}
                name="assignedVehicleId"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-medium text-foreground">
                      Assigned Dedicated Vehicle (Optional)
                    </FormLabel>
                    <FormControl>
                      <Select
                        value={field.value ? String(field.value) : "none"}
                        onValueChange={(val) => {
                          const nextVal = !val || val === "none" ? null : Number(val);
                          if (nextVal !== (field.value ?? null)) {
                            field.onChange(nextVal);
                          }
                        }}
                      >
                        <SelectTrigger className="h-10 text-xs">
                          <span data-slot="select-value" className="flex flex-1 text-left truncate">
                            {(() => {
                              const match = vehicles.find((v) => v.id === field.value);
                              return match
                                ? `${match.plateNo} — ${match.brand} ${match.model}`
                                : "None (Pool / Unassigned)";
                            })()}
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none" className="text-xs">
                            None (Pool / Unassigned)
                          </SelectItem>
                          {vehicles.map((v) => (
                            <SelectItem key={v.id} value={String(v.id)} className="text-xs">
                              {v.plateNo} &mdash; {v.brand} {v.model}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage className="text-xs text-destructive" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Section 2: LTO Professional License Credentials */}
          <Card className="border-border bg-card shadow-2xs overflow-visible relative z-10">
            <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10 rounded-t-xl">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <CreditCard className="size-4 text-primary" />
                <span>2. Land Transportation Office (LTO) License Credentials</span>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Professional driver license code, heavy vehicle restriction codes, and validity period.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="licenseNo"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        LTO License Number <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={14}
                          placeholder="e.g. D02-14-089123"
                          onChange={(e) =>
                            field.onChange(formatPhLtoLicenseNo(e.target.value))
                          }
                          className="h-10 text-xs bg-background font-mono font-bold uppercase border-border"
                        />
                      </FormControl>
                      <p className="text-[11px] text-muted-foreground">
                        Philippine LTO format: Office Code (3 chars) &ndash; Year (2 digits) &ndash; Serial (6&ndash;7 digits)
                      </p>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="licenseExpiry"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        License Expiry Date <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <DatePicker
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="MM/DD/YYYY"
                          className="h-10 text-xs bg-background"
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="licenseType"
                render={() => (
                  <FormItem className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Restriction / DL Codes <span className="text-destructive">*</span>
                      </FormLabel>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        Selected: {watchedLicenseType || "None"}
                      </span>
                    </div>
                    <FormControl>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {LTO_RESTRICTION_OPTIONS.map((opt) => {
                          const checked = selectedCodes.includes(opt.code);
                          return (
                            <label
                              key={opt.code}
                              className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors select-none ${
                                checked
                                  ? "border-primary bg-primary/5 text-foreground"
                                  : "border-border bg-background hover:bg-muted/40 text-muted-foreground"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={checked}
                                onChange={() => handleToggleRestrictionCode(opt.code)}
                              />
                              <span
                                aria-hidden="true"
                                className={`mt-0.5 size-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                  checked
                                    ? "bg-primary border-primary text-primary-foreground"
                                    : "bg-card border-input"
                                }`}
                              >
                                {checked && <Check className="size-3" />}
                              </span>
                              <div className="min-w-0 leading-tight">
                                <p className="text-xs font-semibold text-foreground">
                                  {opt.label}
                                </p>
                                <p className="text-[11px] text-muted-foreground mt-0.5">
                                  {opt.detail}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormMessage className="text-xs text-destructive" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Section 3: Optional Driver License Photographs */}
          <Card className="border-border bg-card shadow-2xs">
            <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <ImageIcon className="size-4 text-primary" />
                <span>3. Driver&apos;s License Photographic Record (Optional)</span>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Attach scanned or photographed front and back sides of the official LTO driver&apos;s license card.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <p className="text-xs font-bold text-foreground mb-1.5">
                    Driver Profile Photo (Optional)
                  </p>
                  <FileUpload
                    fileType="image"
                    value={avatarFile}
                    existingUrl={!removedAvatar ? initialDriver?.avatarUrl ?? null : null}
                    onChange={(file) => {
                      setAvatarFile(file);
                      setRemovedAvatar(!file && Boolean(initialDriver?.avatarUrl));
                    }}
                    label="Driver Portrait"
                    helperText="Profile avatar photo (PNG, JPG up to 10MB)"
                  />
                </div>

                <div>
                  <p className="text-xs font-bold text-foreground mb-1.5">
                    Front of Driver&apos;s License (Optional)
                  </p>
                  <FileUpload
                    fileType="image"
                    value={frontLicenseFile}
                    existingUrl={
                      !removedFrontLicense ? initialDriver?.licenseFrontImageUrl ?? null : null
                    }
                    onChange={(file) => {
                      setFrontLicenseFile(file);
                      setRemovedFrontLicense(!file && Boolean(initialDriver?.licenseFrontImageUrl));
                    }}
                    label="Front Side"
                    helperText="Upload clear image of license front (PNG, JPG up to 10MB)"
                  />
                </div>

                <div>
                  <p className="text-xs font-bold text-foreground mb-1.5">
                    Back of Driver&apos;s License (Optional)
                  </p>
                  <FileUpload
                    fileType="image"
                    value={backLicenseFile}
                    existingUrl={
                      !removedBackLicense ? initialDriver?.licenseBackImageUrl ?? null : null
                    }
                    onChange={(file) => {
                      setBackLicenseFile(file);
                      setRemovedBackLicense(!file && Boolean(initialDriver?.licenseBackImageUrl));
                    }}
                    label="Back Side"
                    helperText="Upload clear image of license back with restriction codes (up to 10MB)"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 4: Operational Duty & Leave Readiness */}
          <Card className="border-border bg-card shadow-2xs">
            <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Calendar className="size-4 text-primary" />
                <span>4. Operational Readiness & Duty / Leave Parameters</span>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Set initial duty status (Standby Pool, Active On-Duty, or Official Leave).
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <FormField
                control={form.control}
                name="dutyStatus"
                render={({ field }) => (
                  <FormItem className="space-y-2">
                    <FormLabel className="text-xs font-bold text-foreground">
                      Initial Duty Status <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <button
                          type="button"
                          onClick={() => field.onChange("standby")}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                            field.value === "standby"
                              ? "bg-blue-500/10 border-blue-500 text-blue-700 dark:text-blue-300 font-bold shadow-xs"
                              : "bg-background border-border hover:bg-muted/40 text-muted-foreground"
                          }`}
                        >
                          <ShieldCheck className="size-4 text-blue-600 mt-0.5 shrink-0" />
                          <div>
                            <p className="text-xs font-bold text-foreground">Standby Pool</p>
                            <p className="text-[11px] text-muted-foreground font-normal">
                              Available at Motorpool for upcoming mission assignments.
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => field.onChange("on_duty")}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                            field.value === "on_duty"
                              ? "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold shadow-xs"
                              : "bg-background border-border hover:bg-muted/40 text-muted-foreground"
                          }`}
                        >
                          <UserCheck className="size-4 text-emerald-600 mt-0.5 shrink-0" />
                          <div>
                            <p className="text-xs font-bold text-foreground">Active On-Duty</p>
                            <p className="text-[11px] text-muted-foreground font-normal">
                              Immediately dispatched or actively on road travel.
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => field.onChange("on_leave")}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                            field.value === "on_leave"
                              ? "bg-amber-500/10 border-amber-500 text-amber-700 dark:text-amber-300 font-bold shadow-xs"
                              : "bg-background border-border hover:bg-muted/40 text-muted-foreground"
                          }`}
                        >
                          <Warning className="size-4 text-amber-600 mt-0.5 shrink-0" />
                          <div>
                            <p className="text-xs font-bold text-foreground">On Official Leave</p>
                            <p className="text-[11px] text-muted-foreground font-normal">
                              Unavailable for dispatches. Requires stated purpose and return date.
                            </p>
                          </div>
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage className="text-xs text-destructive" />
                  </FormItem>
                )}
              />

              {/* Conditional Leave Section */}
              {selectedDutyStatus === "on_leave" && (
                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3.5 animate-in fade-in-50 duration-200">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                    <Calendar className="size-3.5" />
                    <span>Official Leave Authorization Details</span>
                  </div>

                  <FormField
                    control={form.control}
                    name="leavePurpose"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-semibold text-foreground">
                          Purpose of Leave <span className="text-destructive">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Medical Leave, Vacation Leave, Provincial Training..."
                            className="h-10 text-xs bg-background border-border"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-xs text-destructive" />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="leaveStartDate"
                      render={({ field }) => (
                        <FormItem className="space-y-1">
                          <FormLabel className="text-xs font-medium text-foreground">
                            Leave Start Date
                          </FormLabel>
                          <FormControl>
                            <DatePicker
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select leave start date"
                              className="h-10 text-xs bg-background"
                            />
                          </FormControl>
                          <FormMessage className="text-xs text-destructive" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="leaveReturnDate"
                      render={({ field }) => (
                        <FormItem className="space-y-1">
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Expected Date of Return <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <DatePicker
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select date of return"
                              className="h-10 text-xs bg-background"
                            />
                          </FormControl>
                          <FormMessage className="text-xs text-destructive" />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Form Action Controls */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleLeaveAttempt(targetAfterLeave)}
              className="h-10 px-5 text-xs font-semibold rounded-lg border border-border bg-background hover:bg-muted/40 transition-colors cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-6 text-xs font-bold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <CircleNotch className="size-4 animate-spin" />
                  <span>{isEditMode ? "Saving Changes..." : "Registering Driver..."}</span>
                </>
              ) : (
                <>
                  <UserCheck className="size-4" />
                  <span>{isEditMode ? "Save Driver Changes" : "Register Certified Driver"}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>

      <DiscardLeaveDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title={isEditMode ? "Discard Unsaved Driver Changes?" : "Discard Unsaved Driver Form?"}
        description={
          isEditMode
            ? "Your edits to this driver profile have not been saved yet. Leaving now will discard all modified fields and newly selected photos."
            : "This driver registration has not been submitted yet and will not be saved as a draft. Leaving now will clear all entered fields and uploaded photos."
        }
        stayLabel="Stay on Form"
        onConfirmLeave={() => confirmDiscardAndLeave(targetAfterLeave)}
        onCancel={cancelLeave}
      />

      <ConfirmationModal
        isOpen={pendingDriverData !== null}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setPendingDriverData(null);
        }}
        title={isEditMode ? "Save Driver Changes?" : "Register Certified Driver?"}
        description={
          isEditMode
            ? `Save updated personnel details, LTO license records, and duty configuration for ${pendingDriverData?.fullName || initialDriver?.fullName}?`
            : `Enroll ${pendingDriverData?.fullName || "this driver"} (${pendingDriverData?.position || "Driver"}) with LTO license ${pendingDriverData?.licenseNo || ""} into the provincial roster?`
        }
        confirmText={isEditMode ? "Confirm & Save Changes" : "Confirm & Register Driver"}
        variant="primary"
        isLoading={isSubmitting}
        onConfirm={executeConfirmedDriverSubmit}
      />
    </div>
  );
}
