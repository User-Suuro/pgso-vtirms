"use client";

import { useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Power, CircleNotch, Calendar, FileText, CheckCircle, Clock, Warning } from "@phosphor-icons/react/dist/ssr";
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
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/toast";
import {
  updateDutyStatusSchema,
  type UpdateDutyStatusData,
} from "@/schemas/driver.schema";
import { updateDriverDutyStatusAction } from "@/actions/driver.actions";
import type { DriverItem, DriverDutyStatus } from "@/types/driver.types";

interface UpdateDutyModalProps {
  driver: DriverItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function UpdateDutyModal({
  driver,
  open,
  onOpenChange,
  onSuccess,
}: UpdateDutyModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<UpdateDutyStatusData>({
    resolver: zodResolver(updateDutyStatusSchema),
    values: driver
      ? {
          driverId: driver.id,
          dutyStatus: driver.dutyStatus,
          leavePurpose: driver.leavePurpose || "",
          leaveStartDate: driver.leaveStartDate || "",
          leaveReturnDate: driver.leaveReturnDate || "",
        }
      : undefined,
    mode: "onTouched",
  });
  useSingleFormError(form);

  const selectedStatus = form.watch("dutyStatus");

  function onInvalid(errors: FieldErrors<UpdateDutyStatusData>) {
    const errorKeys = Object.keys(errors) as (keyof UpdateDutyStatusData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please check the required status fields.";
      toast.warning("Incomplete Status Details", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  async function onSubmit(data: UpdateDutyStatusData) {
    setIsSubmitting(true);
    const toastId = toast.loading("Updating driver status...", {
      description: `Updating duty status for ${driver?.fullName}...`,
    });

    try {
      const res = await updateDriverDutyStatusAction(data);
      if (!res.success) {
        toast.dismiss(toastId);
        toast.error("Status update failed", {
          description: res.error || "Could not update duty readiness status.",
        });
        return;
      }

      const statusLabels: Record<DriverDutyStatus, string> = {
        on_duty: "Active On-Duty",
        standby: "Standby Ready Pool",
        on_leave: "On Official Leave",
      };

      toast.dismiss(toastId);
      toast.success("Driver Status Updated", {
        description: `${driver?.fullName} is now set to ${statusLabels[data.dutyStatus]}.`,
      });
      onOpenChange(false);
      onSuccess();
    } catch {
      toast.dismiss(toastId);
      toast.error("Network or server error", {
        description: "Failed to record driver status change.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!driver) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border border-border shadow-xl">
        <DialogHeader className="p-5 pr-14 pb-4 border-b border-border bg-muted/20 w-full min-w-0">
          <div className="flex items-center gap-3 w-full min-w-0">
            <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
              <Power className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base font-bold text-foreground truncate">
                Update Duty & Leave Status
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate">
                {driver.fullName} • {driver.employeeId}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="p-5 space-y-4">
            {/* Duty Status Selector Buttons */}
            <FormField
              control={form.control}
              name="dutyStatus"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel className="text-xs font-bold text-foreground">
                    Operational Status <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => field.onChange("on_duty")}
                        className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                          field.value === "on_duty"
                            ? "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold shadow-xs"
                            : "bg-card border-border hover:bg-muted/40 text-muted-foreground"
                        }`}
                      >
                        <CheckCircle className="size-4 text-emerald-600" />
                        <span className="text-xs">Active On-Duty</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => field.onChange("standby")}
                        className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                          field.value === "standby"
                            ? "bg-blue-500/10 border-blue-500 text-blue-700 dark:text-blue-300 font-bold shadow-xs"
                            : "bg-card border-border hover:bg-muted/40 text-muted-foreground"
                        }`}
                      >
                        <Clock className="size-4 text-blue-600" />
                        <span className="text-xs">Standby Ready</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => field.onChange("on_leave")}
                        className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                          field.value === "on_leave"
                            ? "bg-amber-500/10 border-amber-500 text-amber-700 dark:text-amber-300 font-bold shadow-xs"
                            : "bg-card border-border hover:bg-muted/40 text-muted-foreground"
                        }`}
                      >
                        <Warning className="size-4 text-amber-600" />
                        <span className="text-xs">On Leave</span>
                      </button>
                    </div>
                  </FormControl>
                  <FormMessage className="text-xs text-destructive" />
                </FormItem>
              )}
            />

            {/* Leave Details Conditional Fields */}
            {selectedStatus === "on_leave" && (
              <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-3.5 animate-in fade-in-50 duration-200">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                  <Calendar className="size-3.5" />
                  <span>Leave Authorization & Return Schedule</span>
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
                          placeholder="e.g. Medical Leave, Vacation Leave, Family Emergency..."
                          className="h-9 text-xs bg-background border-border"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="text-xs text-destructive" />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="leaveStartDate"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-medium text-foreground">
                          Start Date
                        </FormLabel>
                        <FormControl>
                          <DatePicker
                            value={field.value}
                            onChange={field.onChange}
                            placeholder="Select start date"
                            className="h-9 text-xs bg-background"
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
                          Date of Return <span className="text-destructive">*</span>
                        </FormLabel>
                        <FormControl>
                          <DatePicker
                            value={field.value}
                            onChange={field.onChange}
                            placeholder="Select date of return"
                            className="h-9 text-xs bg-background"
                          />
                        </FormControl>
                        <FormMessage className="text-xs text-destructive" />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            )}

            <DialogFooter className="pt-2 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="h-9 text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-9 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-sm"
              >
                {isSubmitting ? (
                  <>
                    <CircleNotch className="size-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Duty Status</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
