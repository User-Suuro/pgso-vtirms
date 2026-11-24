"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import {
  Car,
  User,
  GasPump,
  PaperPlaneRight,
  ShieldCheck,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  dispatchTripTicketSchema,
  type DispatchTripTicketInput,
} from "@/schemas/trip-ticket.schema";
import { dispatchTripTicketAction } from "@/actions/trip-ticket.actions";
import {
  TripRequestWithDetails,
  AvailableVehicleOption,
  AvailableDriverOption,
} from "@/types/trip-ticket.types";
import { VehicleComboboxField } from "../new/vehicle-combobox-field";
import { DriverComboboxField } from "../new/driver-combobox-field";

interface DispatchNumberingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: TripRequestWithDetails | null;
  vehicles: AvailableVehicleOption[];
  drivers: AvailableDriverOption[];
  onSuccess?: () => void;
  onOpenDeficiency?: (request: TripRequestWithDetails) => void;
}

export function DispatchNumberingModal({
  open,
  onOpenChange,
  request,
  vehicles,
  drivers,
  onSuccess,
  onOpenDeficiency,
}: DispatchNumberingModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<DispatchTripTicketInput>({
    resolver: zodResolver(dispatchTripTicketSchema),
    mode: "onTouched",
    defaultValues: {
      requestId: request?.id || 0,
      tripTicketNumber: "",
      vehicleId: vehicles[0]?.id || 0,
      driverId: drivers[0]?.id || 0,
      allocatedLiters: "",
      fuelType: "Diesel",
      depotSource: "Motorpool Fuel Depot",
      tankDeductionLiters: "0.0",
      remarks: "",
    },
  });
  useSingleFormError(form);

  // Keep form updated when request changes
  useEffect(() => {
    if (request && open) {
      const generatedTt = request.requestNumber
        ? request.requestNumber.replace("REQ-", "TT-")
        : `TT-${new Date().getFullYear()}-${String(request.id).padStart(4, "0")}`;
      form.reset({
        requestId: request.id,
        tripTicketNumber: generatedTt,
        vehicleId: request.requestedVehicleId || vehicles[0]?.id || 0,
        driverId: request.requestedDriverId || drivers[0]?.id || 0,
        allocatedLiters: request.estimatedFuelLiters || "",
        fuelType: request.fuelType || "Diesel",
        depotSource: "Motorpool Fuel Depot",
        tankDeductionLiters: "0.0",
        remarks: "",
      });
    }
  }, [request, open, form, vehicles, drivers]);

  if (!request) return null;

  async function onSubmit(values: DispatchTripTicketInput) {
    try {
      setIsSubmitting(true);
      const res = await dispatchTripTicketAction(values);

      if (res.success) {
        toast.success("Trip Ticket Dispatched", {
          description: res.message || "Assigned vehicle and driver authorized for travel.",
        });
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error("Dispatch Failed", {
          description: res.error || "Failed to dispatch trip ticket",
        });
      }
    } catch (err: unknown) {
      toast.error("Dispatch Error", {
        description: err instanceof Error ? err.message : "An unexpected error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-md bg-primary/10 text-primary">
                <PaperPlaneRight className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold">
                  PGSO Pool Asset Assignment & Numbering
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Request: <span className="font-mono font-semibold text-foreground">{request.requestNumber}</span> • {request.requestingOffice}
                </DialogDescription>
              </div>
            </div>
            <Badge variant="outline" className="text-xs uppercase bg-primary/10 text-primary border-primary/30">
              {request.requestType.replace("_", " ")}
            </Badge>
          </div>
        </DialogHeader>

        {/* Mission Brief Card */}
        <div className="p-3 bg-muted/40 rounded-lg border border-border grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-muted-foreground block text-[11px] font-medium">Passengers Requested</span>
            <span className="font-semibold text-foreground block truncate">
              {request.passengerCount} Persons ({request.passengerNames || "Staff"})
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[11px] font-medium">Travel Dates</span>
            <span className="font-semibold text-foreground block">
              {request.departureDate} ({request.departureTime || "08:00 AM"})
            </span>
          </div>
          <div>
            <span className="text-muted-foreground block text-[11px] font-medium">Destination Route</span>
            <span className="font-semibold text-foreground block truncate" title={request.destination}>
              {request.destination}
            </span>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-1">
            {/* 1. Vehicle Selection */}
            <FormField
              control={form.control}
              name="vehicleId"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Assign PGSO Central Pool Vehicle <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <VehicleComboboxField
                      vehicles={vehicles}
                      value={field.value}
                      onChange={(id) => field.onChange(id)}
                      error={!!fieldState.error}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />

            {/* 2. Driver Selection */}
            <FormField
              control={form.control}
              name="driverId"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Assign PGSO Plantilla Pool Driver <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <DriverComboboxField
                      drivers={drivers}
                      value={field.value}
                      onChange={(id) => field.onChange(id)}
                      error={!!fieldState.error}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />

            {/* 3. Official Numbering & Fuel Box */}
            <div className="p-3.5 bg-muted/30 rounded-lg border border-border space-y-3">
              <span className="text-xs font-semibold text-foreground block">
                Generated Official Numbers & Fuel Issuance
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="tripTicketNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-medium">Assigned Official Trip Ticket #</FormLabel>
                      <FormControl>
                        <Input
                          className="h-9 text-xs font-mono font-bold bg-background"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="allocatedLiters"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-medium">Approved RIS Fuel Quantity (Liters)</FormLabel>
                      <FormControl>
                        <Input
                          className="h-9 text-xs font-mono font-bold bg-background"
                          placeholder="e.g. 35.0"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <FormField
                  control={form.control}
                  name="fuelType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-medium">Fuel Type</FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={(val) => {
                            if (val !== null) field.onChange(val);
                          }}
                        >
                          <SelectTrigger size="sm" aria-label="Fuel Type" className="h-8 text-xs">
                            <SelectValue placeholder="Select fuel" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Diesel" className="text-xs">Diesel</SelectItem>
                            <SelectItem value="Unleaded Gasoline" className="text-xs">Unleaded Gasoline</SelectItem>
                            <SelectItem value="Premium Gasoline" className="text-xs">Premium Gasoline</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tankDeductionLiters"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] font-medium">Tank Balance Deduction (Liters)</FormLabel>
                      <FormControl>
                        <Input
                          className="h-8 text-xs font-mono bg-background"
                          placeholder="0.0"
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <DialogFooter className="flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-10 text-xs text-destructive hover:bg-destructive/10 border-destructive/30 gap-1.5"
                onClick={() => {
                  onOpenChange(false);
                  onOpenDeficiency?.(request);
                }}
              >
                <XCircle className="size-4" />
                <span>Return with Deficiency</span>
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 text-xs"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 shadow-2xs"
                >
                  <PaperPlaneRight className="size-4" />
                  <span>{isSubmitting ? "Issuing..." : "Confirm Dispatch & Issue Documents"}</span>
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
