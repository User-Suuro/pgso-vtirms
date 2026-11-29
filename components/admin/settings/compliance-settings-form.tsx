"use client";

import { useState } from "react";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import {
  CheckCircle,
  ArrowCounterClockwise,
  CircleNotch,
  Warning,
  Info,
  Calendar,
  Car,
  Clock,
  CalendarCheck,
  GasPump,
} from "@phosphor-icons/react/dist/ssr";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { toast } from "@/lib/toast";
import {
  systemSettingsSchema,
  type SystemSettingsFormData,
} from "@/schemas/settings.schema";
import {
  updateSystemSettingsAction,
  resetSystemSettingsAction,
} from "@/actions/settings.actions";
import {
  type SystemSettings,
  DEFAULT_RENEWAL_WINDOW_MONTHS,
  DEFAULT_EXPIRING_THRESHOLD_DAYS,
  DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS,
  DEFAULT_MAX_CONVOY_VEHICLES,
  MIN_CONVOY_VEHICLES_LIMIT,
  MAX_CONVOY_VEHICLES_LIMIT,
  DEFAULT_FUEL_PRICE_DIESEL,
  DEFAULT_FUEL_PRICE_GASOLINE,
} from "@/types/settings.types";

interface ComplianceSettingsFormProps {
  initialSettings: SystemSettings;
  onSettingsUpdated?: (settings: SystemSettings) => void;
}

const RENEWAL_MONTH_PRESETS = [
  { months: 1, label: "1 Month (30 Days)", description: "Strictest window" },
  { months: 2, label: "2 Months (60 Days)", description: "Short window" },
  {
    months: 3,
    label: "3 Months (90 Days)",
    description: "Default / Standard Provincial Policy",
    isDefault: true,
  },
  { months: 4, label: "4 Months (120 Days)", description: "Extended window" },
  { months: 6, label: "6 Months (180 Days)", description: "Bi-annual window" },
];

const THRESHOLD_DAY_PRESETS = [
  { days: 15, label: "15 Days" },
  { days: 30, label: "30 Days (Default)", isDefault: true },
  { days: 45, label: "45 Days" },
  { days: 60, label: "60 Days" },
];

const INACTIVITY_DAY_PRESETS = [
  { days: 7, label: "7 Days (1 Week - Default)", isDefault: true },
  { days: 14, label: "14 Days (2 Weeks)" },
  { days: 30, label: "30 Days (1 Month)" },
  { days: 60, label: "60 Days (2 Months)" },
];

const CONVOY_VEHICLE_PRESETS = [
  { units: 1, label: "1 Unit (Single Vehicle Only)" },
  { units: 2, label: "2 Units" },
  { units: 3, label: "3 Units (Small Convoy)" },
  { units: 5, label: "5 Units (Default)", isDefault: true },
  { units: 8, label: "8 Units (Extended Mission)" },
  { units: 10, label: "10 Units (Major Operations)" },
];

export function ComplianceSettingsForm({
  initialSettings,
  onSettingsUpdated,
}: ComplianceSettingsFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingSettingsData, setPendingSettingsData] =
    useState<SystemSettingsFormData | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const defaultDiesel = initialSettings.fuelPriceDiesel ?? DEFAULT_FUEL_PRICE_DIESEL;
  const defaultGasoline = initialSettings.fuelPriceGasoline ?? DEFAULT_FUEL_PRICE_GASOLINE;
  const defaultMaxConvoy =
    initialSettings.maxConvoyVehicles ?? DEFAULT_MAX_CONVOY_VEHICLES;

  const form = useForm<SystemSettingsFormData>({
    resolver: zodResolver(systemSettingsSchema),
    defaultValues: {
      renewalWindowMonths:
        initialSettings.renewalWindowMonths ?? DEFAULT_RENEWAL_WINDOW_MONTHS,
      expiringThresholdDays:
        initialSettings.expiringThresholdDays ?? DEFAULT_EXPIRING_THRESHOLD_DAYS,
      userInactivityThresholdDays:
        initialSettings.userInactivityThresholdDays ?? DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS,
      maxConvoyVehicles: defaultMaxConvoy,
      fuelPriceDiesel: defaultDiesel,
      fuelPriceGasoline: defaultGasoline,
    },
    mode: "onTouched",
  });
  useSingleFormError(form);

  const watchedMonths =
    useWatch({ control: form.control, name: "renewalWindowMonths" }) ??
    DEFAULT_RENEWAL_WINDOW_MONTHS;
  const watchedDays =
    useWatch({ control: form.control, name: "expiringThresholdDays" }) ??
    DEFAULT_EXPIRING_THRESHOLD_DAYS;
  const watchedInactivityDays =
    useWatch({ control: form.control, name: "userInactivityThresholdDays" }) ??
    DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS;
  const watchedMaxConvoy =
    useWatch({ control: form.control, name: "maxConvoyVehicles" }) ??
    defaultMaxConvoy;
  const watchedDiesel =
    useWatch({ control: form.control, name: "fuelPriceDiesel" }) ?? defaultDiesel;
  const watchedGasoline =
    useWatch({ control: form.control, name: "fuelPriceGasoline" }) ?? defaultGasoline;
  const calculatedRenewalDays = Number(watchedMonths) * 30;

  function onInvalid(errors: FieldErrors<SystemSettingsFormData>) {
    const errorKeys = Object.keys(errors) as (keyof SystemSettingsFormData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please check the settings fields.";
      toast.warning("Incomplete Settings", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  function onSubmit(data: SystemSettingsFormData) {
    setPendingSettingsData(data);
  }

  async function executeConfirmedSettingsSave() {
    if (!pendingSettingsData) return;
    const data = pendingSettingsData;
    setIsSubmitting(true);
    const toastId = toast.loading("Saving settings...", {
      description: "Applying compliance window policies...",
    });

    try {
      const result = await updateSystemSettingsAction(data);
      setPendingSettingsData(null);

      if (!result.success) {
        toast.dismiss(toastId);
        toast.error("Settings Update Failed", {
          description: result.error || "Unable to save system settings.",
        });
        return;
      }

      toast.dismiss(toastId);
      toast.success("Settings Saved Successfully", {
        description: `Renewal window: ${data.renewalWindowMonths} mo • Max convoy limit: ${data.maxConvoyVehicles ?? DEFAULT_MAX_CONVOY_VEHICLES} vehicle(s) per TO.`,
      });

      if (result.settings && onSettingsUpdated) {
        onSettingsUpdated(result.settings);
      }
    } catch (error: unknown) {
      setPendingSettingsData(null);
      toast.dismiss(toastId);
      toast.error("Unexpected Error", {
        description:
          error instanceof Error ? error.message : "An unexpected error occurred while saving.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetToDefaults() {
    setIsResetting(true);
    const toastId = toast.loading("Resetting settings...", {
      description: "Restoring default provincial compliance values...",
    });

    try {
      const result = await resetSystemSettingsAction();

      if (!result.success) {
        toast.dismiss(toastId);
        toast.error("Reset Failed", {
          description: result.error || "Unable to reset settings to default values.",
        });
        return;
      }

      form.setValue("renewalWindowMonths", DEFAULT_RENEWAL_WINDOW_MONTHS, {
        shouldValidate: true,
      });
      form.setValue("expiringThresholdDays", DEFAULT_EXPIRING_THRESHOLD_DAYS, {
        shouldValidate: true,
      });
      form.setValue("userInactivityThresholdDays", DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS, {
        shouldValidate: true,
      });
      form.setValue("maxConvoyVehicles", DEFAULT_MAX_CONVOY_VEHICLES, {
        shouldValidate: true,
      });

      toast.dismiss(toastId);
      toast.success("Reset to Defaults", {
        description: "Settings restored: 3 months renewal window, 30 days expiry threshold, 5 max convoy vehicles per TO, 7 days user inactivity.",
      });

      if (result.settings && onSettingsUpdated) {
        onSettingsUpdated(result.settings);
      }
      setIsResetModalOpen(false);
    } catch (error: unknown) {
      toast.dismiss(toastId);
      toast.error("Reset Error", {
        description:
          error instanceof Error ? error.message : "An unexpected error occurred during reset.",
      });
    } finally {
      setIsResetting(false);
    }
  }

  const isFormModified =
    watchedMonths !== initialSettings.renewalWindowMonths ||
    watchedDays !== initialSettings.expiringThresholdDays ||
    watchedInactivityDays !== initialSettings.userInactivityThresholdDays ||
    watchedMaxConvoy !== defaultMaxConvoy ||
    watchedDiesel !== defaultDiesel ||
    watchedGasoline !== defaultGasoline;

  const fuelUpdatedLabel = initialSettings.fuelPriceUpdatedAt
    ? `● Updated ${new Date(initialSettings.fuelPriceUpdatedAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`
    : "● Weekly Daet Reference Active";

  return (
    <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
      <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border bg-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="size-10 rounded-lg bg-muted border border-border text-muted-foreground flex items-center justify-center shrink-0">
              <CalendarCheck className="size-5" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                Fuel Benchmark &amp; Compliance Configuration
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm text-muted-foreground">
                Manage Tuesday Daet weekly fuel rates, document renewal advance windows, and warning triggers.
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={
                watchedMonths === DEFAULT_RENEWAL_WINDOW_MONTHS
                  ? "text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                  : "text-xs font-semibold text-amber-700 dark:text-amber-400"
              }
            >
              {watchedMonths === DEFAULT_RENEWAL_WINDOW_MONTHS
                ? "● 3-Month Default Active"
                : `● Custom: ${watchedMonths} Months`}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 pt-6 pb-6 space-y-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">
            {/* Tuesday Fuel Adjustment Notice */}
            <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/10 flex items-start gap-3">
              <Info className="size-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300">
                  Weekly Tuesday Daet Fuel Price Calibration
                </p>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                  Provincial motorpool benchmark rates reset every Tuesday. Publishing updates RIS issuance costing and COA Form 48 liquidation calculations without altering historical records.
                </p>
              </div>
            </div>

            {/* Weekly Official Fuel Pricing (Daet Depot) */}
            <div className="space-y-4 p-4 sm:p-5 rounded-xl border border-border bg-muted/20">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-lg bg-muted border border-border text-muted-foreground flex items-center justify-center shrink-0">
                    <GasPump className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Weekly Official Fuel Pricing (Daet Depot &amp; Partner Stations)
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Official reference rates for Trip Ticket RIS issuance and post-trip liquidation accounting
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 font-mono whitespace-nowrap shrink-0">
                  {fuelUpdatedLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fuelPriceDiesel"
                  render={({ field }) => (
                    <FormItem className="p-4 rounded-xl border border-border bg-card space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <FormLabel className="text-xs sm:text-sm font-semibold text-foreground">
                          Diesel Price per Liter <span className="text-destructive">*</span>
                        </FormLabel>
                        <span className="text-[11px] font-mono text-muted-foreground">PHP / Liter</span>
                      </div>
                      <FormControl>
                        <div className="relative flex items-center">
                          <span className="absolute left-3 text-sm font-semibold font-mono text-muted-foreground">
                            ₱
                          </span>
                          <Input
                            name={field.name}
                            type="text"
                            inputMode="decimal"
                            maxLength={10}
                            placeholder="68.50"
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            className="h-10 pl-7 font-bold font-mono text-sm"
                          />
                        </div>
                      </FormControl>
                      <FormDescription className="text-[11px] text-muted-foreground">
                        Standard provincial utility, Coaster, &amp; rescue fleet
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="fuelPriceGasoline"
                  render={({ field }) => (
                    <FormItem className="p-4 rounded-xl border border-border bg-card space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <FormLabel className="text-xs sm:text-sm font-semibold text-foreground">
                          Gasoline (Unleaded / Premium) <span className="text-destructive">*</span>
                        </FormLabel>
                        <span className="text-[11px] font-mono text-muted-foreground">PHP / Liter</span>
                      </div>
                      <FormControl>
                        <div className="relative flex items-center">
                          <span className="absolute left-3 text-sm font-semibold font-mono text-muted-foreground">
                            ₱
                          </span>
                          <Input
                            name={field.name}
                            type="text"
                            inputMode="decimal"
                            maxLength={10}
                            placeholder="66.20"
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            className="h-10 pl-7 font-bold font-mono text-sm"
                          />
                        </div>
                      </FormControl>
                      <FormDescription className="text-[11px] text-muted-foreground">
                        Light service vehicles and municipal liaison units
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
            {/* Setting 1: Renewal Advance Window (Months) */}
            <div className="space-y-4 p-4 sm:p-5 rounded-xl border border-border bg-muted/10">
              <FormField
                control={form.control}
                name="renewalWindowMonths"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <FormLabel className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <Calendar className="size-4 text-primary" />
                        <span>Renewal Advance Eligibility Window (Months)</span>
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                        {calculatedRenewalDays} Days Prior to Expiry
                      </span>
                    </div>

                    <FormDescription className="text-xs text-muted-foreground leading-relaxed">
                      Provincial vehicles with complete documents will be locked from renewal until their
                      expiration date is within this number of months. Default policy is{" "}
                      <strong>3 months (90 days)</strong>.
                    </FormDescription>

                    {/* Numeric Input & Quick Presets */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                      <FormControl>
                        <div className="w-full sm:w-44">
                          <Input
                            name={field.name}
                            type="number"
                            min={1}
                            max={12}
                            step={1}
                            placeholder="3"
                            value={field.value ?? 3}
                            onChange={(e) =>
                              field.onChange(e.target.value === "" ? 0 : Number(e.target.value))
                            }
                            onBlur={field.onBlur}
                            className="h-10 text-sm font-bold font-mono text-center"
                          />
                        </div>
                      </FormControl>
                      <span className="text-xs font-semibold text-muted-foreground self-center">
                        Month(s) ahead
                      </span>
                    </div>

                    {/* Preset Buttons */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-semibold text-muted-foreground block">
                        Quick Preset Windows:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {RENEWAL_MONTH_PRESETS.map((preset) => {
                          const isSelected = Number(watchedMonths) === preset.months;
                          return (
                            <button
                              key={preset.months}
                              type="button"
                              onClick={() => {
                                form.setValue("renewalWindowMonths", preset.months, {
                                  shouldValidate: true,
                                  shouldTouch: true,
                                });
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                                isSelected
                                  ? "bg-primary text-primary-foreground border-primary shadow-xs ring-1 ring-primary/40 font-bold"
                                  : "bg-card text-foreground border-border hover:bg-muted"
                              }`}
                            >
                              <span>{preset.label}</span>
                              {preset.isDefault && (
                                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                                  isSelected ? "bg-white/20 text-white" : "bg-primary/10 text-primary"
                                }`}>
                                  Default
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Dynamic Live Policy Summary Box */}
              <div className="p-3.5 rounded-xl border border-border/80 bg-background/80 flex items-start gap-3 text-xs leading-relaxed">
                <Info className="size-4 text-primary shrink-0 mt-0.5" />
                <div className="text-muted-foreground">
                  <strong className="text-foreground font-semibold">Active Enforcement Preview: </strong>
                  A vehicle expiring on any given date can only be renewed when its remaining validity is{" "}
                  <strong className="text-foreground">≤ {calculatedRenewalDays} days ({watchedMonths} months)</strong>.
                  Vehicles with more than {watchedMonths} months of valid LTO or GSIS protection will have the
                  renewal form locked to prevent unauthorized early disbursements.
                </div>
              </div>
            </div>

            {/* Setting 2: Expiring Soon Warning Threshold */}
            <div className="space-y-4 p-4 sm:p-5 rounded-xl border border-border bg-muted/10">
              <FormField
                control={form.control}
                name="expiringThresholdDays"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <FormLabel className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <Warning className="size-4 text-amber-500" />
                        <span>&ldquo;Expiring Soon&rdquo; Warning Threshold (Days)</span>
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md">
                        {watchedDays} Days Alert Trigger
                      </span>
                    </div>

                    <FormDescription className="text-xs text-muted-foreground leading-relaxed">
                      Vehicles whose registration or insurance expires within this many days will display
                      amber &ldquo;Due Soon&rdquo; compliance badges on the dashboard and vehicle lists.
                    </FormDescription>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                      <FormControl>
                        <div className="w-full sm:w-44">
                          <Input
                            name={field.name}
                            type="number"
                            min={7}
                            max={90}
                            step={1}
                            placeholder="30"
                            value={field.value ?? 30}
                            onChange={(e) =>
                              field.onChange(e.target.value === "" ? 0 : Number(e.target.value))
                            }
                            onBlur={field.onBlur}
                            className="h-10 text-sm font-bold font-mono text-center"
                          />
                        </div>
                      </FormControl>
                      <span className="text-xs font-semibold text-muted-foreground self-center">
                        Days remaining
                      </span>
                    </div>

                    {/* Presets */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-semibold text-muted-foreground block">
                        Quick Preset Thresholds:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {THRESHOLD_DAY_PRESETS.map((preset) => {
                          const isSelected = Number(watchedDays) === preset.days;
                          return (
                            <button
                              key={preset.days}
                              type="button"
                              onClick={() => {
                                form.setValue("expiringThresholdDays", preset.days, {
                                  shouldValidate: true,
                                  shouldTouch: true,
                                });
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                                isSelected
                                  ? "bg-amber-600 text-white border-amber-600 shadow-xs ring-1 ring-amber-600/40 font-bold"
                                  : "bg-card text-foreground border-border hover:bg-muted"
                              }`}
                            >
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Setting 3: User Inactivity Threshold */}
            <div className="p-4 sm:p-5 rounded-xl border border-border bg-card space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center border border-border shrink-0">
                    <Clock className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-foreground">
                      Personnel Account Inactivity Policy
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Duration without recorded login before a user account is automatically marked Inactive in the directory
                    </p>
                  </div>
                </div>

                <span
                  className={
                    Number(watchedInactivityDays) === DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS
                      ? "text-xs font-semibold text-emerald-700 dark:text-emerald-400 self-start sm:self-auto"
                      : "text-xs font-semibold text-primary self-start sm:self-auto"
                  }
                >
                  {Number(watchedInactivityDays) === DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS
                    ? "● 1 Week Default Active"
                    : `● ${watchedInactivityDays} Days Policy`}
                </span>
              </div>

              <FormField
                control={form.control}
                name="userInactivityThresholdDays"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <div className="flex items-center gap-3">
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          max={365}
                          {...field}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                          className="w-32 h-10 font-bold text-sm bg-background"
                        />
                      </FormControl>
                      <span className="text-xs font-semibold text-muted-foreground self-center">
                        Days without login
                      </span>
                    </div>

                    {/* Presets */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-semibold text-muted-foreground block">
                        Quick Preset Thresholds:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {INACTIVITY_DAY_PRESETS.map((preset) => {
                          const isSelected = Number(watchedInactivityDays) === preset.days;
                          return (
                            <button
                              key={preset.days}
                              type="button"
                              onClick={() => {
                                form.setValue("userInactivityThresholdDays", preset.days, {
                                  shouldValidate: true,
                                  shouldTouch: true,
                                });
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                                isSelected
                                  ? "bg-primary text-primary-foreground border-primary shadow-xs ring-1 ring-primary/40 font-bold"
                                  : "bg-card text-foreground border-border hover:bg-muted"
                              }`}
                            >
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Setting 4: Convoy Dispatch Vehicle Limit (Per Travel Order) */}
            <div className="p-4 sm:p-6 rounded-xl border border-border bg-card space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center border border-border shrink-0">
                    <Car className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-foreground">
                      Convoy Dispatch Vehicle Limit (Per Travel Order)
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Maximum vehicle units (and paired drivers) permitted under a single Travel Order across Requesting Office and TTP Counter requests
                    </p>
                  </div>
                </div>

                <span
                  className={
                    Number(watchedMaxConvoy) === DEFAULT_MAX_CONVOY_VEHICLES
                      ? "text-xs font-semibold text-emerald-700 dark:text-emerald-400 self-start sm:self-auto shrink-0"
                      : "text-xs font-semibold text-primary self-start sm:self-auto shrink-0"
                  }
                >
                  {Number(watchedMaxConvoy) === DEFAULT_MAX_CONVOY_VEHICLES
                    ? `● ${DEFAULT_MAX_CONVOY_VEHICLES} Units Default Active`
                    : Number(watchedMaxConvoy) === 1
                      ? "● Single-Unit Only (Convoy Disabled)"
                      : `● ${watchedMaxConvoy} Units per TO`}
                </span>
              </div>

              <FormField
                control={form.control}
                name="maxConvoyVehicles"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <FormControl>
                        <div className="w-full sm:w-44">
                          <Input
                            name={field.name}
                            type="number"
                            min={MIN_CONVOY_VEHICLES_LIMIT}
                            max={MAX_CONVOY_VEHICLES_LIMIT}
                            step={1}
                            placeholder={String(DEFAULT_MAX_CONVOY_VEHICLES)}
                            value={
                              field.value === undefined || field.value === 0
                                ? ""
                                : field.value
                            }
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              if (raw === "") {
                                field.onChange(0);
                                return;
                              }
                              const parsed = parseInt(raw, 10);
                              field.onChange(Number.isNaN(parsed) ? 0 : parsed);
                            }}
                            onBlur={field.onBlur}
                            className="h-10 text-sm font-bold font-mono text-center bg-background"
                          />
                        </div>
                      </FormControl>
                      <span className="text-xs font-semibold text-muted-foreground self-center">
                        Vehicle unit(s) maximum per Travel Order ({MIN_CONVOY_VEHICLES_LIMIT}–{MAX_CONVOY_VEHICLES_LIMIT})
                      </span>
                    </div>

                    <div className="space-y-2 pt-1">
                      <span className="text-[11px] font-semibold text-muted-foreground block">
                        Quick Preset Convoy Caps:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {CONVOY_VEHICLE_PRESETS.map((preset) => {
                          const isSelected = Number(watchedMaxConvoy) === preset.units;
                          return (
                            <button
                              key={preset.units}
                              type="button"
                              onClick={() => {
                                form.setValue("maxConvoyVehicles", preset.units, {
                                  shouldValidate: true,
                                  shouldTouch: true,
                                });
                              }}
                              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center gap-2 ${
                                isSelected
                                  ? "bg-primary text-primary-foreground border-primary shadow-xs ring-1 ring-primary/40 font-bold"
                                  : "bg-card text-foreground border-border hover:bg-muted"
                              }`}
                            >
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="p-4 rounded-xl border border-border/80 bg-muted/20 flex items-start gap-3 text-xs leading-relaxed">
                <Info className="size-4 text-primary shrink-0 mt-0.5" />
                <div className="text-muted-foreground">
                  <strong className="text-foreground font-semibold">Active Enforcement Preview: </strong>
                  {Number(watchedMaxConvoy) <= 1 ? (
                    <>
                      Multi-vehicle convoy requests are <strong>disabled</strong>. Each Travel Order is restricted to a{" "}
                      <strong className="text-foreground">single vehicle unit (1 unit max)</strong> across Requesting Offices and TTP Walk-In encoding.
                    </>
                  ) : (
                    <>
                      A Travel Order can authorize up to{" "}
                      <strong className="text-foreground">
                        {watchedMaxConvoy} vehicle units
                      </strong>{" "}
                      (including cumulative <em>&ldquo;Request with Same TO&rdquo;</em> entries). For PGSO Central Pool requests, the wizard dynamically caps selectable units at{" "}
                      <strong className="text-foreground">
                        min({watchedMaxConvoy}, live available pool vehicles, live standby drivers)
                      </strong>{" "}
                      so offices never exceed real-time motorpool capacity.
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsResetModalOpen(true)}
                disabled={isResetting || isSubmitting}
                className="h-10 px-4 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {isResetting ? (
                  <>
                    <CircleNotch className="size-4 animate-spin mr-1.5" />
                    <span>Resetting to Defaults...</span>
                  </>
                ) : (
                  <>
                    <ArrowCounterClockwise className="size-3.5 mr-1.5" />
                    <span>Reset to Defaults</span>
                  </>
                )}
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting || !isFormModified}
                  className="h-10 px-6 text-xs font-bold gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <CircleNotch className="size-4 animate-spin" />
                      <span>Saving Changes...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="size-4" />
                      <span>Save System Settings</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </Form>

        <ConfirmationModal
          isOpen={isResetModalOpen}
          onOpenChange={setIsResetModalOpen}
          variant="destructive"
          title="Reset Compliance Policies?"
          description="Restores Renewal Advance Window to 3 Months, Expiring Soon Alert to 30 Days, Convoy Vehicle Limit to 5 Units per Travel Order, and User Account Inactivity Threshold to 7 Days (1 Week)."
          confirmText="Confirm Reset"
          cancelText="Cancel"
          isLoading={isResetting}
          onConfirm={handleResetToDefaults}
        />

        <ConfirmationModal
          isOpen={pendingSettingsData !== null}
          onOpenChange={(open) => {
            if (!open && !isSubmitting) setPendingSettingsData(null);
          }}
          title="Save System Settings?"
          description={`Apply compliance windows (${pendingSettingsData?.renewalWindowMonths ?? 3} mo renewal window, ${pendingSettingsData?.expiringThresholdDays ?? 30}d warning, max ${pendingSettingsData?.maxConvoyVehicles ?? 5} convoy units) and Daet fuel pricing (Diesel ₱${pendingSettingsData?.fuelPriceDiesel ?? defaultDiesel}/L, Gas ₱${pendingSettingsData?.fuelPriceGasoline ?? defaultGasoline}/L)?`}
          confirmText="Confirm & Save Settings"
          variant="primary"
          isLoading={isSubmitting}
          onConfirm={executeConfirmedSettingsSave}
        />
      </CardContent>
    </Card>
  );
}
