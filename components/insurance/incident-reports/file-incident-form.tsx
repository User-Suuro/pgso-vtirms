"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { DiscardLeaveDialog } from "@/components/shared/discard-leave-dialog";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { toast } from "@/lib/toast";
import { Warning, Upload, FileText, Image as ImageIcon, CircleNotch, X, UserCheck, CheckCircle } from "@phosphor-icons/react/dist/ssr";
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
import { TimePicker } from "@/components/ui/time-picker";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { GeoLocationInput } from "@/components/shared/geo-location-input";
import {
  fileIncidentSchema,
  type FileIncidentInput,
} from "@/schemas/incident-report.schema";
import { fileIncidentReportAction } from "@/actions/incident.actions";
import { DriverMultiCombobox } from "./driver-multi-combobox";
import { VehicleCombobox } from "./vehicle-combobox";
import { TravelOrderSection } from "./travel-order-section";
import type { InsuredVehicleWithIncident } from "@/types/incident.types";

interface FileIncidentFormProps {
  vehicles: InsuredVehicleWithIncident[];
  drivers: Array<{ id: number; fullName: string; licenseNo: string | null }>;
  defaultVehicleId?: number | null;
  currentUserName?: string;
}

const INCIDENT_TYPES = [
  "Collision / Vehicular Accident",
  "Mechanical / Powertrain Breakdown",
  "Exterior Body Dent & Scrapes",
  "Third-Party Property Damage",
  "Natural Calamity / Flood Damage",
  "Theft / Vandalism",
  "Other Road Incident",
];

export function FileIncidentForm({
  vehicles,
  drivers,
  defaultVehicleId,
  currentUserName = "Current Officer",
}: FileIncidentFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingIncidentValues, setPendingIncidentValues] =
    useState<FileIncidentInput | null>(null);
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [damageImage, setDamageImage] = useState<File | null>(null);
  const [damageImage2, setDamageImage2] = useState<File | null>(null);
  const [damageImagePreview, setDamageImagePreview] = useState<string | null>(null);
  const [damageImage2Preview, setDamageImage2Preview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const form = useForm<FileIncidentInput>({
    resolver: zodResolver(fileIncidentSchema),
    mode: "onTouched",
    defaultValues: {
      vehicleId: defaultVehicleId || (vehicles.length > 0 ? vehicles[0].id : undefined),
      incidentDate: new Date().toISOString().split("T")[0],
      incidentTime: "10:00",
      location: "",
      driverNames: [],
      incidentType: "Collision / Vehicular Accident",
      severity: "moderate",
      description: "",
      estimatedCost: "",
      travelOrderMode: "no_travel_order",
      travelOrderNo: "",
      noTravelOrderReason: "Parked in Provincial Compound / Garage",
    },
  });
  useSingleFormError(form);

  const resetIncidentForm = useCallback(() => {
    form.reset();
    setReportFile(null);
    setDamageImage(null);
    setDamageImage2(null);
    setDamageImagePreview(null);
    setDamageImage2Preview(null);
    setFileError(null);
  }, [form]);

  const hasUnsavedChanges =
    form.formState.isDirty ||
    Boolean(reportFile || damageImage || damageImage2);

  const {
    discardDialogOpen,
    setDiscardDialogOpen,
    cancelLeave,
    allowNextNavigation,
    confirmDiscardAndLeave,
  } = useUnsavedChangesGuard({
    hasUnsavedChanges,
    onDiscard: resetIncidentForm,
    currentPath: "/incident-reports/new",
  });

  function handleDamageImageChange(file: File | null) {
    setDamageImage(file);
    if (file) {
      const url = URL.createObjectURL(file);
      setDamageImagePreview(url);
    } else {
      setDamageImagePreview(null);
    }
  }

  function handleDamageImage2Change(file: File | null) {
    setDamageImage2(file);
    if (file) {
      const url = URL.createObjectURL(file);
      setDamageImage2Preview(url);
    } else {
      setDamageImage2Preview(null);
    }
  }

  function onInvalid(errors: FieldErrors<FileIncidentInput>) {
    const errorKeys = Object.keys(errors) as (keyof FileIncidentInput)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please complete all required incident details.";
      toast.warning("Incomplete Incident Report", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  function onSubmit(values: FileIncidentInput) {
    if (!reportFile) {
      setFileError("Incident Report / Police Blotter document is required.");
      toast.warning("Missing Document", {
        description: "Official Incident Report or Police Blotter document is required.",
      });
      return;
    }
    if (!damageImage) {
      setFileError("Primary damage photograph is required.");
      toast.warning("Missing Photograph", {
        description: "Primary vehicle damage photograph is required.",
      });
      return;
    }
    setFileError(null);
    setPendingIncidentValues(values);
  }

  async function executeConfirmedIncidentSubmit() {
    if (!pendingIncidentValues || !reportFile || !damageImage) return;
    const values = pendingIncidentValues;
    setIsSubmitting(true);

    const toastId = toast.loading("Filing incident report...", {
      description: "Uploading incident documentation and damage photos...",
    });

    try {
      const formData = new FormData();
      formData.append("vehicleId", String(values.vehicleId));
      formData.append("incidentDate", values.incidentDate);
      if (values.incidentTime) formData.append("incidentTime", values.incidentTime);
      formData.append("location", values.location);
      formData.append("driverNames", JSON.stringify(values.driverNames));
      formData.append("incidentType", values.incidentType);
      formData.append("severity", values.severity);
      formData.append("description", values.description);
      if (values.estimatedCost) formData.append("estimatedCost", values.estimatedCost);
      formData.append("travelOrderMode", values.travelOrderMode || "no_travel_order");
      if (values.travelOrderNo) formData.append("travelOrderNo", values.travelOrderNo);
      if (values.noTravelOrderReason) formData.append("noTravelOrderReason", values.noTravelOrderReason);

      formData.append("reportFile", reportFile);
      formData.append("damageImage", damageImage);
      if (damageImage2) formData.append("damageImage2", damageImage2);

      const res = await fileIncidentReportAction(formData);
      setPendingIncidentValues(null);

      if (res.success) {
        toast.dismiss(toastId);
        toast.success("Incident Report Filed Successfully", {
          description: `Incident report ${res.incidentNumber} filed successfully. Status marked as For GSIS Approval / Auditing.`,
        });
        allowNextNavigation();
        router.push("/incident-reports");
      } else {
        toast.dismiss(toastId);
        toast.error("Failed to File Report", {
          description: res.error || "Please verify all incident report information.",
        });
      }
    } catch (err: unknown) {
      setPendingIncidentValues(null);
      toast.dismiss(toastId);
      toast.error("Submission Error", {
        description: err instanceof Error ? err.message : "An unexpected server or network error occurred.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const selectedVehicleId = useWatch({
    control: form.control,
    name: "vehicleId",
  });
  const travelOrderMode = useWatch({
    control: form.control,
    name: "travelOrderMode",
  });
  const travelOrderNo = useWatch({
    control: form.control,
    name: "travelOrderNo",
  });
  const noTravelOrderReason = useWatch({
    control: form.control,
    name: "noTravelOrderReason",
  });

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">
        {/* Section 1: Vehicle & Session Assignment */}
        <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-bold text-foreground">
              1. Fleet Vehicle & Reporting Authority
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Select the affected provincial fleet vehicle and verify reporting credentials.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Vehicle Select */}
            <FormField
              control={form.control}
              name="vehicleId"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Insured Fleet Vehicle <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <VehicleCombobox
                      vehicles={vehicles}
                      value={field.value}
                      onChange={(id) => field.onChange(id)}
                      error={!!fieldState.error}
                    />
                  </FormControl>
                  <FormMessage className="text-xs text-destructive" />
                </FormItem>
              )}
            />

            {/* Reporting Officer (Auto from Session) */}
            <div>
              <label className="text-xs font-semibold text-foreground block mb-2">
                Reporting Officer (Current Session)
              </label>
              <div className="h-10 px-3 rounded-lg border border-border bg-muted/40 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <UserCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{currentUserName}</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                  Logged In Officer
                </span>
              </div>
            </div>
          </div>

          {/* Selected Vehicle Info Banner */}
          {selectedVehicle && (
            <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-mono font-bold text-foreground">
                  {selectedVehicle.plateNo}
                </span>{" "}
                <span className="text-muted-foreground">
                  ({selectedVehicle.brand} {selectedVehicle.model})
                </span>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Chassis: <span className="font-mono">{selectedVehicle.chassisNo}</span> • Assigned: {selectedVehicle.assignedOffice}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">GSIS Policy:</span>
                <span className="font-mono font-semibold text-primary">
                  {selectedVehicle.policyNo || "Standard Coverage"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Travel Order & Dispatch Authorization */}
        <TravelOrderSection
          mode={travelOrderMode || "no_travel_order"}
          onModeChange={(mode) => form.setValue("travelOrderMode", mode, { shouldValidate: true })}
          travelOrderNo={travelOrderNo || ""}
          onTravelOrderNoChange={(val) => form.setValue("travelOrderNo", val)}
          noTravelOrderReason={noTravelOrderReason || ""}
          onNoTravelOrderReasonChange={(val) => form.setValue("noTravelOrderReason", val)}
        />

        {/* Section 3: Incident Occurrence & Drivers Involved */}
        <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-bold text-foreground">
              3. Occurrence Details & Drivers Involved
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Specify time, location, incident classification, and all drivers involved.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {/* Incident Date */}
            <FormField
              control={form.control}
              name="incidentDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Date of Incident <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <DatePicker
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Select date of incident"
                      className="text-xs h-9 bg-background"
                    />
                  </FormControl>
                  <FormMessage className="text-xs text-destructive" />
                </FormItem>
              )}
            />

            {/* Incident Time */}
            <FormField
              control={form.control}
              name="incidentTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">Approximate Time</FormLabel>
                  <FormControl>
                    <TimePicker
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Select time"
                      className="text-xs h-9 bg-background"
                    />
                  </FormControl>
                  <FormMessage className="text-xs text-destructive" />
                </FormItem>
              )}
            />

            {/* Incident Type */}
            <FormField
              control={form.control}
              name="incidentType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Incident Classification <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select
                      className="w-full h-9 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                    >
                      {INCIDENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage className="text-xs text-destructive" />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Exact Location */}
            <FormField
              control={form.control}
              name="location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Incident Location / Landmark <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <GeoLocationInput
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="e.g. Maharlika Highway, Daet / Capalonga RHU"
                      error={!!form.formState.errors.location}
                    />
                  </FormControl>
                  <FormMessage className="text-xs text-destructive" />
                </FormItem>
              )}
            />

            {/* Severity Level */}
            <FormField
              control={form.control}
              name="severity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Damage Severity Level <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <div className="grid grid-cols-3 gap-2">
                      {(["minor", "moderate", "severe"] as const).map((sev) => (
                        <button
                          key={sev}
                          type="button"
                          onClick={() => field.onChange(sev)}
                          className={`h-9 px-3 rounded-lg text-xs font-semibold capitalize border transition-all ${
                            field.value === sev
                              ? sev === "severe"
                                ? "bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-400 font-bold"
                                : sev === "moderate"
                                ? "bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-400 font-bold"
                                : "bg-blue-500/15 border-blue-500 text-blue-600 dark:text-blue-400 font-bold"
                              : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
                          }`}
                        >
                          {sev}
                        </button>
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage className="text-xs text-destructive" />
                </FormItem>
              )}
            />
          </div>

          {/* Multiple Driver Selection */}
          <FormField
            control={form.control}
            name="driverNames"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold">
                  Driver(s) Involved (Searchable & Multi-Select) <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <DriverMultiCombobox
                    drivers={drivers}
                    selectedDrivers={field.value || []}
                    onChange={(names) => field.onChange(names)}
                  />
                </FormControl>
                <FormMessage className="text-xs text-destructive" />
              </FormItem>
            )}
          />

          {/* Incident Narrative / Circumstances */}
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold">
                  Damage Narrative & Incident Circumstances <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Provide a detailed description of the event: road condition, collision angles, damaged components, and parties involved..."
                    className="min-h-[100px] text-xs resize-y"
                    {...field}
                  />
                </FormControl>
                <FormMessage className="text-xs text-destructive" />
              </FormItem>
            )}
          />

          {/* Initial Cost Estimate (Optional) */}
          <FormField
            control={form.control}
            name="estimatedCost"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold">
                  Initial Damage Cost Estimate (Optional)
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. ₱45,000.00"
                    {...field}
                    className="text-xs font-mono max-w-sm"
                  />
                </FormControl>
                <FormMessage className="text-xs text-destructive" />
              </FormItem>
            )}
          />
        </div>

        {/* Section 4: Evidence & Backing Documents */}
        <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-bold text-foreground">
              4. Evidence & Backing Documents
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Submit police blotter / driver affidavit and clear photographic evidence of physical damage.
            </p>
          </div>

          {fileError && (
            <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-xs font-medium flex items-center gap-2">
              <Warning className="size-4 shrink-0" />
              <span>{fileError}</span>
            </div>
          )}

          {/* Document Upload: Police Blotter / Driver Affidavit */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <FileText className="size-3.5 text-primary" />
              <span>Police Blotter / Driver Affidavit Document (PDF/Doc)</span>
              <span className="text-destructive">*</span>
            </label>

            {reportFile ? (
              <div className="p-3 rounded-lg border border-border bg-muted/20 flex items-center justify-between">
                <div className="flex items-center gap-2 truncate">
                  <CheckCircle className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs font-mono text-foreground truncate">
                    {reportFile.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    ({(reportFile.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="size-7 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => setReportFile(null)}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            ) : (
              <div className="border border-dashed border-input hover:border-primary/50 transition-colors rounded-lg p-4 text-center cursor-pointer bg-background relative">
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setReportFile(f);
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <Upload className="size-5 text-muted-foreground mx-auto mb-1.5" />
                <span className="text-xs font-semibold text-foreground block">
                  Click to upload Police Blotter or Affidavit
                </span>
                <span className="text-[10px] text-muted-foreground block mt-0.5">
                  PDF or Word document (Max 25MB)
                </span>
              </div>
            )}
          </div>

          {/* Photographic Evidence Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {/* Primary Damage Photo */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ImageIcon className="size-3.5 text-amber-500" />
                <span>Primary Physical Damage Photo</span>
                <span className="text-destructive">*</span>
              </label>

              {damageImagePreview ? (
                <div className="relative h-44 rounded-lg overflow-hidden border border-border bg-black/90">
                  <Image
                    src={damageImagePreview}
                    alt="Primary Damage Preview"
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="object-contain"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="absolute top-2 right-2 size-7 p-0"
                    onClick={() => handleDamageImageChange(null)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="h-44 border border-dashed border-input hover:border-primary/50 transition-colors rounded-lg flex flex-col items-center justify-center p-3 text-center cursor-pointer bg-background relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleDamageImageChange(f);
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <ImageIcon className="size-6 text-muted-foreground mb-1.5" />
                  <span className="text-xs font-semibold text-foreground block">
                    Upload Damage Angle #1
                  </span>
                  <span className="text-[10px] text-muted-foreground block mt-0.5">
                    JPEG, PNG or WebP (Max 10MB)
                  </span>
                </div>
              )}
            </div>

            {/* Secondary Damage Photo (Optional) */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ImageIcon className="size-3.5 text-blue-500" />
                <span>Secondary Damage Photo (Optional)</span>
              </label>

              {damageImage2Preview ? (
                <div className="relative h-44 rounded-lg overflow-hidden border border-border bg-black/90">
                  <Image
                    src={damageImage2Preview}
                    alt="Secondary Damage Preview"
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="object-contain"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="absolute top-2 right-2 size-7 p-0"
                    onClick={() => handleDamageImage2Change(null)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="h-44 border border-dashed border-input hover:border-primary/50 transition-colors rounded-lg flex flex-col items-center justify-center p-3 text-center cursor-pointer bg-background relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleDamageImage2Change(f);
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <ImageIcon className="size-6 text-muted-foreground mb-1.5" />
                  <span className="text-xs font-semibold text-foreground block">
                    Upload Damage Angle #2
                  </span>
                  <span className="text-[10px] text-muted-foreground block mt-0.5">
                    Alternative angle or wide shot
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <Link href="/incident-reports">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              className="w-full sm:w-auto text-xs"
            >
              Cancel & Return to Incident List
            </Button>
          </Link>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto font-semibold text-xs sm:text-sm bg-amber-600 hover:bg-amber-700 text-white gap-2"
          >
            {isSubmitting ? (
              <>
                <CircleNotch className="size-4 animate-spin" />
                <span>Submitting Incident Claim...</span>
              </>
            ) : (
              <>
                <Warning className="size-4" />
                <span>Submit & Forward for GSIS Insurance Auditing</span>
              </>
            )}
          </Button>
        </div>
      </form>

      <DiscardLeaveDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        description="You have unsaved incident report details in this form. If you leave now, all entered fields and uploaded documents or photos will be cleared."
        onCancel={cancelLeave}
        onConfirmLeave={() => confirmDiscardAndLeave("/incident-reports")}
      />

      <ConfirmationModal
        isOpen={pendingIncidentValues !== null}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setPendingIncidentValues(null);
        }}
        title="Submit Vehicle Incident Report?"
        description={`File this ${pendingIncidentValues?.severity || ""} incident report for ${selectedVehicle?.plateNo || "selected vehicle"} at ${pendingIncidentValues?.location || "recorded location"} and forward it for GSIS insurance auditing?`}
        confirmText="Confirm & File Report"
        variant="warning"
        isLoading={isSubmitting}
        onConfirm={executeConfirmedIncidentSubmit}
      />
    </Form>
  );
}
