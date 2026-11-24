"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import { XCircle } from "@phosphor-icons/react/dist/ssr";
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  rejectRequestSchema,
  type RejectRequestInput,
} from "@/schemas/trip-ticket.schema";
import { rejectTripRequestAction } from "@/actions/trip-ticket.actions";
import type { TripRequestWithDetails } from "@/types/trip-ticket.types";

interface RejectRequestModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: TripRequestWithDetails | null;
  onSuccess?: () => void;
}

const POOL_REJECTION_REASONS = [
  "No PGSO Pool Vehicle Available on Requested Date",
  "No PGSO Motorpool Driver Available on Requested Date",
  "Requested Vehicle Under Maintenance / Grounded",
  "Pool Vehicle & Driver Schedule Conflict",
  "Disapproved PGSO Pool / Civilian Lending Request",
];

export function RejectRequestModal({
  open,
  onOpenChange,
  request,
  onSuccess,
}: RejectRequestModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<RejectRequestInput>({
    resolver: zodResolver(rejectRequestSchema),
    mode: "onTouched",
    defaultValues: {
      requestId: request?.id || 0,
      reasonCategory: POOL_REJECTION_REASONS[0],
      rejectionRemarks: "",
    },
  });
  useSingleFormError(form);

  if (!request) return null;

  async function onSubmit(values: RejectRequestInput) {
    try {
      setIsSubmitting(true);
      const res = await rejectTripRequestAction({
        ...values,
        requestId: request!.id,
      });

      if (res.success) {
        toast.success("Pool Request Rejected", {
          description:
            res.message || "Request rejected without consuming an RIS number.",
        });
        form.reset();
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error("Rejection Failed", {
          description: res.error || "Unable to reject request",
        });
      }
    } catch (err: unknown) {
      toast.error("Rejection Error", {
        description:
          err instanceof Error ? err.message : "An unexpected error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
              <XCircle className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-destructive">
                Reject PGSO Pool Request
              </DialogTitle>
              <DialogDescription className="text-xs">
                <span className="font-mono font-semibold text-foreground">
                  {request.requestNumber}
                </span>{" "}
                &bull; {request.requestingOffice}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-3 rounded-lg border border-destructive/20 bg-destructive/5 text-xs text-destructive/90 leading-relaxed">
          Rejecting disapproves PGSO Central Pool vehicle or driver borrowing for
          this mission and archives the request without issuing a sequential RIS #.
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-1">
            <FormField
              control={form.control}
              name="reasonCategory"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Rejection Reason <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onValueChange={(val) => {
                        if (val !== null) field.onChange(val);
                      }}
                    >
                      <SelectTrigger aria-label="Rejection Reason" className="text-xs">
                        <SelectValue placeholder="Select rejection reason" />
                      </SelectTrigger>
                      <SelectContent>
                        {POOL_REJECTION_REASONS.map((reason) => (
                          <SelectItem key={reason} value={reason} className="text-xs">
                            {reason}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="rejectionRemarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Rejection Remarks <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="e.g., All PGSO Coaster and Van units are already committed on Oct 18, 2026."
                      className="text-xs resize-none"
                      rows={4}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-9 text-xs"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isSubmitting}
                className="h-9 text-xs font-semibold gap-1.5 shadow-2xs"
              >
                <XCircle className="size-4" />
                <span>{isSubmitting ? "Rejecting..." : "Confirm Reject Request"}</span>
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
