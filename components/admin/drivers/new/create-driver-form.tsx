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
  CreditCard,
  Buildings,
  Calendar,
  CircleNotch,
  Image as ImageIcon,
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

const INITIAL_DRIVER_FORM_VALUES: DriverFormData = {
  employeeId: "",
  fullName: "",
  email: "",
  contactNumber: "",
  capitolOffice: "Provincial General Services Office (PGSO)",
  medicalStatus: "",
  yearsOfService: "",
  position: "Driver II",
  employmentType: "Regular / Plantilla",
  assignedVehicleId: null,
  licenseNo: "",
  licenseType: "",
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

  const autoIdPreview = useMemo(() => {
    const code =
      (watchedOffice?.match(/\(([^)]+)\)/)?.[1] || watchedOffice?.slice(0, 6) || "PGSO")
        .replace(/[^A-Za-z0-9]/g, "")
        .toUpperCase() || "PGSO";
    const nextSeq = String(existingDriversCount + 1).padStart(4, "0");
    return `${code}-DRV-${nextSeq}`;
  }, [watchedOffice, existingDriversCount]);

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
      formData.append("medicalStatus", data.medicalStatus || "fit");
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
                  <span>1. Driver Details</span>
                </div>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  Basic driver information, contact details, and assigned office.
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className="font-mono text-[11px] font-semibold bg-muted/40 text-muted-foreground border-border shrink-0"
              >
                {isEditMode && initialDriver
                  ? `ID: ${initialDriver.employeeId}`
                  : `Auto ID: ${autoIdPreview}`}
              </Badge>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {/* Row 1: Full Name + Assigned Office */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Full Name <span className="text-destructive">*</span>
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
                  name="capitolOffice"
                  render={({ field, fieldState }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Assigned Office <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <OfficeCombobox
                          id="capitolOffice"
                          value={field.value}
                          onChange={field.onChange}
                          offices={offices}
                          error={Boolean(fieldState.error)}
                          placeholder="Search and select office..."
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Row 2: Email + Contact Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Email Address <span className="text-destructive">*</span>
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
                        Contact Number <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="tel"
                          inputMode="tel"
                          maxLength={20}
                          placeholder="e.g. 0917-842-1980"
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

              {/* Row 3: Position + Employment Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="position"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Position / Rank <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={(val) => {
                            if (val && val !== field.value) field.onChange(val);
                          }}
                        >
                          <SelectTrigger className="h-10 text-xs">
                            <SelectValue placeholder="Select position" />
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
                        Employment Status <span className="text-destructive">*</span>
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
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-semibold text-foreground">
                      LTO License Codes <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={100}
                        placeholder="e.g. A, A1, B, B1, B2 or 1, 2, 3"
                        className="h-10 text-xs bg-background border-border"
                      />
                    </FormControl>
                    <p className="text-[11px] text-muted-foreground">
                      Type the DL or restriction codes shown on the back of the driver&apos;s license.
                    </p>
                    <FormMessage className="text-xs text-destructive" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Section 3: Optional Photos */}
          <Card className="border-border bg-card shadow-2xs">
            <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <ImageIcon className="size-4 text-primary" />
                <span>3. Driver &amp; License Photos (Optional)</span>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Click any box below or drag and drop photos (PNG or JPG, up to 10 MB each).
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <FileUpload
                    fileType="image"
                    value={avatarFile}
                    existingUrl={!removedAvatar ? initialDriver?.avatarUrl ?? null : null}
                    onChange={(file) => {
                      setAvatarFile(file);
                      setRemovedAvatar(!file && Boolean(initialDriver?.avatarUrl));
                    }}
                    label="Profile Photo"
                    placeholder="Upload profile photo"
                    helperText="Driver headshot"
                  />
                </div>

                <div>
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
                    label="License Front"
                    placeholder="Upload front side"
                    helperText="Front of LTO card"
                  />
                </div>

                <div>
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
                    label="License Back"
                    placeholder="Upload back side"
                    helperText="Back with DL codes"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Simple Optional Leave Toggle (replaces heavy 3-card Operational Readiness section) */}
          <Card className="border-border bg-card shadow-2xs">
            <CardContent className="p-5 space-y-4">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={selectedDutyStatus === "on_leave"}
                  onChange={(e) => {
                    form.setValue("dutyStatus", e.target.checked ? "on_leave" : "standby", {
                      shouldValidate: true,
                    });
                  }}
                  className="mt-0.5 size-4 rounded border-input accent-primary cursor-pointer"
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-foreground">
                    Is this driver currently on leave?
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Leave unchecked if the driver is available for trips. Drivers marked on leave cannot be selected for new trips until their return date.
                  </p>
                </div>
              </label>

              {/* Conditional Leave Details */}
              {selectedDutyStatus === "on_leave" && (
                <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3.5 animate-in fade-in-50 duration-200">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                    <Calendar className="size-3.5" />
                    <span>Leave Details</span>
                  </div>

                  <FormField
                    control={form.control}
                    name="leavePurpose"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-semibold text-foreground">
                          Reason for Leave <span className="text-destructive">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Vacation leave, sick leave, training"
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
                              placeholder="MM/DD/YYYY"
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
                            Return Date <span className="text-destructive">*</span>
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
