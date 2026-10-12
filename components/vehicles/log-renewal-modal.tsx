"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileCheck, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "@/lib/toast";
import { renewalSchema, type RenewalFormData } from "@/schemas/renewal.schema";
import { logRenewalAction } from "@/actions/vehicle.actions";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface LogRenewalModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicles: VehicleWithDetails[];
  preselectedVehicle?: VehicleWithDetails | null;
  onSuccess?: () => void;
}

const DEFAULT_RENEWAL_VALUES: RenewalFormData = {
  vehicleId: 1,
  renewalType: "lto",
  referenceNumber: "",
  amount: "",
  effectiveDate: "",
  expiryDate: "",
  checkNo: "",
  remarks: "",
};

export function LogRenewalModal({
  open,
  onOpenChange,
  vehicles,
  preselectedVehicle,
  onSuccess,
}: LogRenewalModalProps) {
  const form = useForm<RenewalFormData>({
    resolver: zodResolver(renewalSchema),
    mode: "onTouched",
    defaultValues: DEFAULT_RENEWAL_VALUES,
  });

  useEffect(() => {
    if (open) {
      const today = new Date().toISOString().split("T")[0];
      const nextYear = new Date(new Date().setFullYear(new Date().getFullYear() + 1))
        .toISOString()
        .split("T")[0];

      form.reset({
        vehicleId: preselectedVehicle ? preselectedVehicle.id : vehicles[0]?.id || 1,
        renewalType: "lto",
        referenceNumber: "",
        amount: "",
        effectiveDate: today,
        expiryDate: nextYear,
        checkNo: "",
        remarks: "",
      });
    }
  }, [open, preselectedVehicle, vehicles, form]);

  const { isSubmitting } = form.formState;

  async function handleSubmit(data: RenewalFormData) {
    const result = await logRenewalAction(data);

    if (!result.success) {
      toast.error("Renewal Failed", {
        description: result.error || "Could not record the renewal transaction.",
      });
      return;
    }

    toast.success("Renewal Logged", {
      description: result.message || "The vehicle record has been updated successfully.",
    });

    form.reset();
    onOpenChange(false);
    onSuccess?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
              <FileCheck className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
                Log Vehicle Renewal
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Record official LTO registration renewal or GSIS insurance policy cover.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4 pt-2"
            noValidate
          >
            {/* Vehicle Selection */}
            <FormField
              control={form.control}
              name="vehicleId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Select Fleet Vehicle <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select
                      value={field.value}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                      className="w-full h-10 px-3 text-xs sm:text-sm font-medium rounded-lg border border-input bg-card text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-2xs cursor-pointer"
                    >
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.plateNo} — {v.model} ({v.assignedOffice})
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            {/* Renewal Type */}
            <FormField
              control={form.control}
              name="renewalType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Renewal Category <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select
                      value={field.value}
                      onChange={field.onChange}
                      className="w-full h-10 px-3 text-xs sm:text-sm font-medium rounded-lg border border-input bg-card text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-2xs cursor-pointer"
                    >
                      <option value="lto">LTO Annual Registration</option>
                      <option value="gsis">GSIS Comprehensive Insurance</option>
                      <option value="both">Both (LTO Registration & GSIS Insurance)</option>
                    </select>
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* OR / Policy Reference */}
              <FormField
                control={form.control}
                name="referenceNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      OR or Policy Number <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. OR-2026-994812"
                        className="h-10 text-xs sm:text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              {/* Amount */}
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Fee / Premium (₱) <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        placeholder="e.g. 8487.18"
                        className="h-10 text-xs sm:text-sm font-mono"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Issue / Effective Date */}
              <FormField
                control={form.control}
                name="effectiveDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Issue / Effective Date <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        className="h-10 text-xs sm:text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              {/* Expiry Date */}
              <FormField
                control={form.control}
                name="expiryDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Expiration Date <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        className="h-10 text-xs sm:text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
            </div>

            {/* Check Number */}
            <FormField
              control={form.control}
              name="checkNo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Disbursement Check No. (Optional)
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. CK-1693583"
                      className="h-10 text-xs sm:text-sm"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            {/* Remarks */}
            <FormField
              control={form.control}
              name="remarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Remarks / Notes (Optional)
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Renewed via LTO Daet District Office"
                      className="h-10 text-xs sm:text-sm"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Cancel
              </Button>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-10 px-5 gap-2 text-xs sm:text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs"
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <FileCheck className="size-4" />
                )}
                <span>{isSubmitting ? "Recording..." : "Save Renewal"}</span>
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
