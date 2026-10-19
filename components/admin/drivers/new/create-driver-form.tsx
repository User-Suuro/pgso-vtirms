"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, UserCheck, ShieldCheck, CreditCard, Buildings, Calendar, CircleNotch, Image as ImageIcon, Warning } from "@phosphor-icons/react/dist/ssr";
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
import { Card, CardContent, CardHeader, CardDescription } from "@/components/ui/card";
import { FileUpload } from "@/components/shared/file-upload";
import { toast } from "@/lib/toast";
import { driverSchema, type DriverFormData } from "@/schemas/driver.schema";
import { createDriverAction } from "@/actions/driver.actions";

interface CreateDriverFormProps {
  offices?: Array<{ id: number; officeName: string }>;
}

export function CreateDriverForm({
  offices: _offices = [],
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
      position: "Driver II",
      employmentType: "Regular / Plantilla",
      yearsOfService: "1 Yrs Service",
      assignedVehicleId: null,
      medicalStatus: "Annual Physical Passed",
      licenseNo: "",
      licenseType: "Codes 1, 2, 3 (Heavy Vehicles)",
      licenseExpiry: "",
      dutyStatus: "standby",
      leavePurpose: "",
      leaveStartDate: "",
      leaveReturnDate: "",
    },
    mode: "onTouched",
  });

  const selectedDutyStatus = form.watch("dutyStatus");

  function onInvalid(errors: FieldErrors<DriverFormData>) {
    const errorKeys = Object.keys(errors) as (keyof DriverFormData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please complete all required driver credentials.";
      toast.warning("Incomplete Driver Form", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  async function onSubmit(data: DriverFormData) {
    setIsSubmitting(true);
    const toastId = toast.loading("Registering driver...", {
      description: `Enrolling ${data.fullName} in the provincial driver roster...`,
    });

    try {
      const formData = new FormData();
      formData.append("employeeId", data.employeeId);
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
        toast.error("Registration failed", {
          description: res.error || "Please verify all required driver credentials.",
        });
        return;
      }

      toast.dismiss(toastId);
      toast.success("Driver Registered Successfully", {
        description: `${data.fullName} is now enrolled in the provincial driver roster.`,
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
        <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">
          {/* Section 1: Personal & Station Information */}
          <Card className="border-border bg-card shadow-2xs">
            <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Buildings className="size-4 text-primary" />
                <span>1. Driver Personnel & Station Assignment</span>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Official employee identification, contact details, and capitol department assignment.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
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
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Employee ID Code <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. PGSO-DRV-009"
                          className="h-10 text-xs bg-background font-mono border-border"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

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
                          placeholder="e.g. +63 917 842 1980"
                          className="h-10 text-xs bg-background font-mono border-border"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="capitolOffice"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Assigned Station / Department <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. Provincial General Services Office (PGSO)"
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
                        <select
                          className="w-full h-10 px-3 rounded-md text-xs bg-background border border-border text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          value={field.value}
                          onChange={(e) => field.onChange(e.target.value)}
                        >
                          <option value="Regular / Plantilla">Regular / Plantilla</option>
                          <option value="Contract of Service">Contract of Service</option>
                          <option value="Casual / Job Order">Casual / Job Order</option>
                        </select>
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="yearsOfService"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-medium text-foreground">
                        Years of Service
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. 12 Yrs Service"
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
            </CardContent>
          </Card>

          {/* Section 2: LTO Professional License Credentials */}
          <Card className="border-border bg-card shadow-2xs">
            <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <CreditCard className="size-4 text-primary" />
                <span>2. Land Transportation Office (LTO) License Credentials</span>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Professional driver license code, heavy vehicle restriction codes, and validity period.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                  name="licenseType"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-xs font-semibold text-foreground">
                        Restriction / DL Codes <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. Codes 1, 2, 3 (Heavy Vehicles)"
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
