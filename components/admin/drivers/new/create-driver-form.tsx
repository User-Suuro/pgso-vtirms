"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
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
import { toast } from "@/lib/toast";
import { driverSchema, type DriverFormData } from "@/schemas/driver.schema";
import { createDriverAction } from "@/actions/driver.actions";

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

interface CreateDriverFormProps {
  offices?: (OfficeOption | string)[];
  existingDriversCount?: number;
}

export function CreateDriverForm({
  offices = [],
  existingDriversCount = 0,
}: CreateDriverFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [frontLicenseFile, setFrontLicenseFile] = useState<File | null>(null);
  const [backLicenseFile, setBackLicenseFile] = useState<File | null>(null);

  const form = useForm<DriverFormData>({
    resolver: zodResolver(driverSchema),
    defaultValues: {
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
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  useSingleFormError(form);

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

    await submitDriver(parsed.data);
  }

  async function submitDriver(data: DriverFormData) {
    setIsSubmitting(true);
    const toastId = toast.loading("Registering driver...", {
      description: `Enrolling ${data.fullName} in the provincial driver roster...`,
    });

    try {
      const formData = new FormData();
      formData.append("fullName", data.fullName);
      formData.append("email", data.email);
      formData.append("contactNumber", data.contactNumber);
      formData.append("capitolOffice", data.capitolOffice);
      formData.append("position", data.position);
      formData.append("employmentType", data.employmentType);
      if (data.yearsOfService) formData.append("yearsOfService", data.yearsOfService);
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

      if (frontLicenseFile) {
        formData.append("licenseFrontImage", frontLicenseFile);
      }
      if (backLicenseFile) {
        formData.append("licenseBackImage", backLicenseFile);
      }

      const res = await createDriverAction(formData);
      if (!res.success) {
        toast.dismiss(toastId);
        if (res.fieldError) {
          form.setError(res.fieldError.field, {
            type: "server",
            message: res.fieldError.message,
          });
        }
        toast.error("Registration failed", {
          description: res.error || "Please verify all required driver credentials.",
        });
        return;
      }

      toast.dismiss(toastId);
      toast.success("Driver Registered Successfully", {
        description: `${data.fullName} (${res.employeeId || autoIdPreview}) is now enrolled.`,
      });

      if (res.employeeId) {
        router.push(`/drivers/${encodeURIComponent(res.employeeId)}`);
      } else if (res.driverId) {
        router.push(`/drivers/${res.driverId}`);
      } else {
        router.push("/drivers");
      }
      router.refresh();
    } catch {
      toast.dismiss(toastId);
      toast.error("Network or server error", {
        description: "Could not register driver. Please try again.",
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
          <span>/</span>
          <span className="font-semibold text-foreground">Register Driver</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="size-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <UserCheck className="size-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                Register Certified Provincial Driver
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Enroll provincial chauffeurs, LTO professional qualifications, duty readiness, and optional license photographs.
              </p>
            </div>
          </div>

          <Link
            href="/drivers"
            className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-lg border border-border bg-background hover:bg-muted/40 transition-colors shrink-0"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Drivers Directory</span>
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
                Auto ID: {autoIdPreview}
              </Badge>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {/* Row 1: Full Legal Name (Auto Employee ID generated automatically) */}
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
                          placeholder="e.g. 0917-842-1980 or +63 917 842 1980"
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
                        <Input
                          placeholder="e.g. Driver II"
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
                            if (val !== null) field.onChange(val);
                          }}
                        >
                          <SelectTrigger className="h-10 text-xs">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Regular / Plantilla" className="text-xs">Regular / Plantilla</SelectItem>
                            <SelectItem value="Contract of Service" className="text-xs">Contract of Service</SelectItem>
                            <SelectItem value="Casual / Job Order" className="text-xs">Casual / Job Order</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>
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
                          placeholder="e.g. D02-14-089123"
                          className="h-10 text-xs bg-background font-mono font-bold border-border"
                          {...field}
                        />
                      </FormControl>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <p className="text-xs font-bold text-foreground mb-1.5">
                    Front of Driver&apos;s License (Optional)
                  </p>
                  <FileUpload
                    fileType="image"
                    value={frontLicenseFile}
                    onChange={(file) => setFrontLicenseFile(file)}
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
                    onChange={(file) => setBackLicenseFile(file)}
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
            <Link
              href="/drivers"
              className="h-10 px-5 text-xs font-semibold rounded-lg border border-border bg-background hover:bg-muted/40 transition-colors inline-flex items-center justify-center"
            >
              Cancel
            </Link>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-6 text-xs font-bold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <CircleNotch className="size-4 animate-spin" />
                  <span>Registering Driver...</span>
                </>
              ) : (
                <>
                  <UserCheck className="size-4" />
                  <span>Register Certified Driver</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
