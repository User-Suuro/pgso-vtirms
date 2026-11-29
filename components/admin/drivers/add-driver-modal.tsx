"use client";

import { useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { CircleNotch, Plus, UserCheck } from "@phosphor-icons/react/dist/ssr";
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
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { formatPhContactNumber } from "@/lib/format-phone";
import { formatPhLtoLicenseNo } from "@/lib/validation-patterns";
import { DRIVER_RANK_OPTIONS } from "@/types/driver.types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { driverSchema, type DriverFormData } from "@/schemas/driver.schema";
import { createDriverAction } from "@/actions/driver.actions";

interface AddDriverModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function AddDriverModal({
  open,
  onOpenChange,
  onSuccess,
}: AddDriverModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      medicalStatus: "Annual Physical Passed",
      licenseNo: "",
      licenseType: "Codes 1, 2, 3",
      licenseExpiry: "",
      dutyStatus: "standby",
    },
    mode: "onTouched",
  });
  useSingleFormError(form);

  function onInvalid(errors: FieldErrors<DriverFormData>) {
    const errorKeys = Object.keys(errors) as (keyof DriverFormData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please check required fields.";
      toast.warning("Incomplete Driver Form", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  async function onSubmit(data: DriverFormData) {
    setIsSubmitting(true);
    const toastId = toast.loading("Registering driver...", {
      description: `Saving driver profile for ${data.fullName}...`,
    });

    try {
      const res = await createDriverAction(data);
      if (!res.success) {
        toast.dismiss(toastId);
        toast.error("Registration failed", {
          description: res.error || "Please check the driver fields.",
        });
        return;
      }

      toast.dismiss(toastId);
      toast.success("Driver Registered Successfully", {
        description: `${data.fullName} is now registered and available for fleet dispatches.`,
      });
      form.reset();
      onOpenChange(false);
      onSuccess();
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden border border-border shadow-xl">
        <DialogHeader className="p-5 pr-14 pb-4 border-b border-border bg-muted/20 w-full min-w-0">
          <div className="flex items-center gap-3 w-full min-w-0">
            <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
              <UserCheck className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base font-bold text-foreground truncate">
                Register Certified Driver
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate">
                Enter driver credentials, LTO professional license details, and department assignment.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-4 p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="employeeId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Employee ID <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. DRV-2026-005"
                        className="h-9 text-xs sm:text-sm font-mono"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Full Name <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Juan C. dela Cruz"
                        className="h-9 text-xs sm:text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Official Email <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="juan.driver@camarinesnorte.gov.ph"
                        className="h-9 text-xs sm:text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contactNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Contact Number <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="tel"
                        inputMode="tel"
                        maxLength={20}
                        placeholder="e.g. 0917-889-1021"
                        onChange={(e) =>
                          field.onChange(formatPhContactNumber(e.target.value))
                        }
                        className="h-9 text-xs sm:text-sm font-mono"
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="licenseNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      License Number <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={14}
                        placeholder="D02-14-089123"
                        onChange={(e) =>
                          field.onChange(formatPhLtoLicenseNo(e.target.value))
                        }
                        className="h-9 text-xs sm:text-sm font-mono uppercase"
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="licenseType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      License Type / Codes <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Professional (RC 1, 2, 3)"
                        className="h-9 text-xs sm:text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="licenseExpiry"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      License Expiry Date <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <DatePicker
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="MM/DD/YYYY"
                        className="h-10 text-xs sm:text-sm bg-background"
                      />
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="position"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Designation / Official Rank <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={(val) => {
                          if (val !== null) field.onChange(val);
                        }}
                      >
                        <SelectTrigger className="h-9 text-xs sm:text-sm">
                          <SelectValue placeholder="Select official rank" />
                        </SelectTrigger>
                        <SelectContent>
                          {DRIVER_RANK_OPTIONS.map((rank) => (
                            <SelectItem key={rank} value={rank} className="text-xs">
                              {rank}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage className="text-[11px]" />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="capitolOffice"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">Assigned Department</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Provincial General Services Office (PGSO)"
                      className="h-9 text-xs sm:text-sm"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-[11px]" />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-3 border-t border-border flex items-center justify-between sm:justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold cursor-pointer gap-2"
              >
                {isSubmitting ? (
                  <>
                    <CircleNotch className="size-3.5 animate-spin" />
                    <span>Registering...</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-3.5" />
                    <span>Confirm Registration</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
