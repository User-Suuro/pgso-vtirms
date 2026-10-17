"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  FloppyDisk,
  PaperPlaneTilt,
  FileText,
  Buildings,
  Car,
  Siren,
  CheckCircle,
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "cn";
import {
  walkInRequestSchema,
  type WalkInRequestInput,
} from "@/schemas/trip-ticket.schema";
import { createWalkInRequestAction } from "@/actions/trip-ticket.actions";
import { OfficeComboboxField } from "./office-combobox-field";
import { VehicleComboboxField } from "./vehicle-combobox-field";
import { DriverComboboxField } from "./driver-combobox-field";
import { PassengerManifestField } from "./passenger-manifest-field";
import { TripLifecycleStepper } from "@/components/trip-tickets/shared/trip-lifecycle-stepper";
import type { CreateTripTicketOptions } from "@/types/trip-ticket.types";

interface CreateTripTicketFormProps {
  options: CreateTripTicketOptions;
}

export function CreateTripTicketForm({ options }: CreateTripTicketFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<WalkInRequestInput>({
    resolver: zodResolver(walkInRequestSchema),
    defaultValues: {
      isWalkIn: false,
      officeId: options.offices[0]?.id || 1,
      requesterName: "",
      travelOrderNo: "",
      purpose: "",
      destination: "",
      departureDate: new Date().toISOString().split("T")[0],
      departureTime: "08:00",
      returnDate: new Date().toISOString().split("T")[0],
      returnTime: "17:00",
      passengerCount: 1,
      passengerNames: "",
      requestType: "pgso_pool",
      assignedVehicleId: undefined,
      assignedDriverId: undefined,
      relayDriverId: undefined,
      borrowedLendingOffice: "",
      borrowedPlateNo: "",
      borrowedModel: "",
      borrowedDriverName: "",
      estimatedFuelLiters: "",
      fuelType: "Diesel",
      isEmergency: false,
      immediateDispatch: false,
      tripTicketNumber: "",
      allocatedFuelLiters: "",
    },
    mode: "onTouched",
  });

  const requestType = form.watch("requestType");
  const isEmergency = form.watch("isEmergency");
  const selectedVehicleId = form.watch("assignedVehicleId");

  const onSubmit = async (values: WalkInRequestInput) => {
    setIsSubmitting(true);
    try {
      const res = await createWalkInRequestAction(values);
      if (res.success) {
        toast.success(res.message);
        // If tagged as emergency, take officer straight to dedicated dispatch page!
        if (values.isEmergency && res.requestNumber) {
          router.push(`/trip-tickets/dispatch/${encodeURIComponent(res.requestNumber)}`);
        } else {
          router.push("/trip-tickets");
        }
      } else {
        toast.error(res.error || "Failed to process trip ticket");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/trip-tickets"
              className="inline-flex items-center justify-center size-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              aria-label="Back to trip tickets"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              New Trip Ticket &amp; Travel Request
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 ml-10">
            Encode provincial travel orders, assign pool assets, select certified drivers, and submit for dispatch.
          </p>
        </div>
      </div>

      {/* Progressive Lifecycle Indicator (Trip Request -> Necessary Documents -> Audit/Liquidation) */}
      <TripLifecycleStepper currentStep={1} />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* 1. Request Category & Travel Order Authorization */}
          <Card className="border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <FileText className="size-5 text-primary" />
                <span>Mission Authorization &amp; Fleet Category</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Specify official fleet allocation category and travel order authorization details.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {/* Redesigned Single Emergency Dispatch Priority Card */}
              <div
                className={cn(
                  "p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3",
                  isEmergency
                    ? "border-destructive/40 bg-destructive/5 text-destructive ring-1 ring-destructive/20 shadow-2xs"
                    : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/30"
                )}
              >
                <div className="flex items-start sm:items-center gap-3">
                  <span
                    className={cn(
                      "p-2 rounded-lg shrink-0 mt-0.5 sm:mt-0 transition-colors",
                      isEmergency
                        ? "bg-destructive text-destructive-foreground shadow-xs"
                        : "bg-background border border-border text-muted-foreground"
                    )}
                  >
                    <Siren className="size-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-foreground">
                        Emergency / Urgent Dispatch Mode (&quot;Utang&quot;)
                      </span>
                      {isEmergency && (
                        <Badge variant="destructive" className="text-[10px] font-bold px-2 py-0.5 animate-pulse">
                          HIGH PRIORITY
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                      {isEmergency
                        ? "Emergency dispatch active: Request will be fast-tracked to the dedicated dispatch page for immediate numbering."
                        : "Enable for immediate disaster response, life-safety emergencies, or urgent medical transport missions."}
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold shrink-0 cursor-pointer select-none bg-background/80 px-3 py-1.5 rounded-lg border border-border">
                  <input
                    type="checkbox"
                    checked={isEmergency}
                    onChange={(e) => form.setValue("isEmergency", e.target.checked)}
                    className="size-4 rounded border-input text-destructive focus:ring-destructive cursor-pointer"
                  />
                  <span className={isEmergency ? "text-destructive font-bold" : "text-muted-foreground"}>
                    {isEmergency ? "Emergency ON" : "Standard Mission"}
                  </span>
                </label>
              </div>

              {/* Grid: Fleet Category & Travel Order No. */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Physical Fleet Category Dropdown (Emergency removed to eliminate duplication) */}
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1 block">
                    Fleet Request Category <span className="text-destructive">*</span>
                  </label>
                  <select
                    {...form.register("requestType")}
                    className="w-full text-xs h-9 px-3 rounded-md border border-input bg-background text-foreground shadow-2xs focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
                  >
                    <option value="pgso_pool">PGSO Central Pool Asset</option>
                    <option value="borrowed_unit">Borrowed Agency Vehicle</option>
                    <option value="own_vehicle">Office Dedicated Unit</option>
                    <option value="convoy">Multi-Vehicle Convoy</option>
                  </select>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Select the physical vehicle ownership/allocation classification.
                  </p>
                </div>

                {/* Travel Order Number */}
                <FormField
                  control={form.control}
                  name="travelOrderNo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">
                        Travel Order / Special Order No.
                        {isEmergency && (
                          <span className="text-[11px] text-amber-600 font-normal ml-1">
                            (Enter memo # or update at dispatch)
                          </span>
                        )}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={isEmergency ? "e.g. TO-2026-03-0145 (or Memo No.)" : "e.g. TO-2026-03-0145"}
                          {...field}
                          value={field.value || ""}
                          className="text-xs h-9 font-mono"
                        />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* 2. Requester & Destination Itinerary */}
          <Card className="border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Buildings className="size-5 text-primary" />
                <span>Requester &amp; Destination Itinerary</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Official government office, purpose of official business, and passenger manifest.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {/* Searchable Requesting Office */}
                <FormField
                  control={form.control}
                  name="officeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">
                        Requesting Office <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <OfficeComboboxField
                          offices={options.offices}
                          value={field.value}
                          onChange={(offId) => field.onChange(offId)}
                        />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />

                {/* Requester Name */}
                <FormField
                  control={form.control}
                  name="requesterName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">
                        Requesting Official / Head <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Dr. Arlene R. Garcia" {...field} className="text-xs h-9" />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />

                {/* Destination */}
                <FormField
                  control={form.control}
                  name="destination"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">
                        Destination <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Capalonga RHU, Camarines Norte" {...field} className="text-xs h-9" />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Purpose */}
              <FormField
                control={form.control}
                name="purpose"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Specific Purpose of Travel <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={
                          isEmergency
                            ? "Describe the urgent emergency situation and specific mission authorization..."
                            : "State official business purpose as authorized in Travel Order..."
                        }
                        rows={3}
                        {...field}
                        className="text-xs"
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              {/* Travel Dates & Times */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <FormField
                  control={form.control}
                  name="departureDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">
                        Departure Date <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} className="text-xs h-9 font-mono" />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="departureTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Departure Time</FormLabel>
                      <FormControl>
                        <Input type="time" {...field} className="text-xs h-9 font-mono" />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="returnDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">
                        Return Date <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} className="text-xs h-9 font-mono" />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="returnTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Return Time</FormLabel>
                      <FormControl>
                        <Input type="time" {...field} className="text-xs h-9 font-mono" />
                      </FormControl>
                      <FormMessage className="text-[11px]" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Intuitive Passenger Manifest Field */}
              <FormField
                control={form.control}
                name="passengerNames"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <PassengerManifestField
                        value={field.value || ""}
                        onChange={(manifestString, count) => {
                          field.onChange(manifestString);
                          form.setValue("passengerCount", count);
                        }}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* 3. Vehicle Fleet & Driver Assignment */}
          <Card className="border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border">
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Car className="size-5 text-primary" />
                <span>Vehicle Fleet &amp; Driver Assignment</span>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Assign pool assets, specify external borrowed vehicle details, and designate certified on-duty drivers.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {requestType === "pgso_pool" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Searchable Pool Vehicle */}
                  <div>
                    <label className="text-xs font-semibold text-foreground mb-1.5 block">
                      Assign PGSO Central Pool Vehicle
                    </label>
                    <VehicleComboboxField
                      vehicles={options.vehicles}
                      value={selectedVehicleId}
                      onChange={(vehId, veh) => {
                        form.setValue("assignedVehicleId", vehId);
                        form.setValue("fuelType", veh.fuelType || "Diesel");
                      }}
                    />
                  </div>

                  {/* Searchable Available Driver with Schedule View */}
                  <FormField
                    control={form.control}
                    name="assignedDriverId"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <DriverComboboxField
                            drivers={options.drivers}
                            value={field.value}
                            onChange={(driverId) => field.onChange(driverId)}
                            label="Assign Motorpool Chauffeur"
                          />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                </div>
              )}

              {requestType === "borrowed_unit" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-lg bg-muted/20 border border-border">
                  <FormField
                    control={form.control}
                    name="borrowedLendingOffice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Lending Agency / Office</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. DPWH 1st DEO" {...field} value={field.value || ""} className="text-xs h-9" />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="borrowedPlateNo"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Borrowed Plate No.</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. SGE-5510" {...field} value={field.value || ""} className="text-xs h-9 font-mono" />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="borrowedModel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Vehicle Make &amp; Model</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Toyota Coaster 29-Seater" {...field} value={field.value || ""} className="text-xs h-9" />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="borrowedDriverName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Designated External Driver</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Mario Alano" {...field} value={field.value || ""} className="text-xs h-9" />
                        </FormControl>
                        <FormMessage className="text-[11px]" />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <Link
              href="/trip-tickets"
              className="inline-flex items-center justify-center h-10 px-5 text-xs font-semibold rounded-md border border-input bg-background hover:bg-muted/50 text-foreground transition-colors shadow-2xs"
            >
              Cancel
            </Link>
            <Button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                "text-xs h-10 px-6 gap-2 cursor-pointer shadow-xs font-bold transition-colors",
                isEmergency
                  ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-destructive/20"
                  : "bg-primary hover:bg-primary/90 text-primary-foreground"
              )}
            >
              {isEmergency ? (
                <>
                  <Siren className="size-4 animate-bounce" />
                  <span>{isSubmitting ? "Processing Emergency..." : "Save & Proceed to Emergency Dispatch →"}</span>
                </>
              ) : (
                <>
                  <FloppyDisk className="size-4" />
                  <span>{isSubmitting ? "Saving..." : "Save Trip Request"}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
