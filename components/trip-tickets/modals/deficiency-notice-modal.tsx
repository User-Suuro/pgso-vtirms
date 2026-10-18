"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "@/lib/toast";
import {
  WarningCircle,
  PaperPlaneRight,
  Info,
  FileText,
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
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  deficiencyNoticeSchema,
  type DeficiencyNoticeInput,
} from "@/schemas/trip-ticket.schema";
import { returnRequestDeficiencyAction } from "@/actions/trip-ticket.actions";
import type { TripRequestWithDetails } from "@/types/trip-ticket.types";

interface DeficiencyNoticeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: TripRequestWithDetails | null;
  onSuccess?: () => void;
}

const DEFICIENCY_CATEGORIES = [
  "Attached Travel Order Scan Unreadable / Cropped / Blurry",
  "Missing Official Signature of Provincial Governor or Head",
  "Requested Passengers Exceed Selected Vehicle Capacity",
  "Schedule Conflict with Pre-existing Provincial Dispatch",
  "Lacking Lending Agency Approval Agreement (Borrowed Unit)",
  "Incomplete Travel Route or Itinerary Specification",
  "Other Compliance Deficiency",
];

export function DeficiencyNoticeModal({
  open,
  onOpenChange,
  request,
  onSuccess,
}: DeficiencyNoticeModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<DeficiencyNoticeInput>({
    resolver: zodResolver(deficiencyNoticeSchema),
    mode: "onTouched",
    defaultValues: {
      requestId: request?.id || 0,
      reasonCategory: DEFICIENCY_CATEGORIES[0],
      feedbackRemarks: "",
    },
  });

  if (!request) return null;

  async function onSubmit(values: DeficiencyNoticeInput) {
    try {
      setIsSubmitting(true);
      const res = await returnRequestDeficiencyAction({
        ...values,
        requestId: request!.id,
      });

      if (res.success) {
        toast.success("Deficiency Notice Issued", {
          description: res.message || "Request returned to office with compliance instructions.",
        });
        form.reset();
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error("Notice Failed", {
          description: res.error || "Failed to flag deficiency",
        });
      }
    } catch (err: unknown) {
      toast.error("Notice Error", {
        description: err instanceof Error ? err.message : "An unexpected error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-md bg-destructive/10 text-destructive">
              <WarningCircle className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-destructive">
                Return Request to Requesting Office (Deficiency Notice)
              </DialogTitle>
              <DialogDescription className="text-xs">
                Target Request: <span className="font-mono font-semibold text-foreground">{request.requestNumber}</span> • {request.requestingOffice}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Scope Note Banner matching Figma */}
        <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-300">
          <Info className="size-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="font-semibold">Technical Scope Note:</strong> Text extraction (OCR) and machine learning content verification from uploaded image/PDF scans is out of system scope. Document authentication relies on manual visual inspection by TTP personnel.
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-1">
            {/* Reason Category Selection */}
            <FormField
              control={form.control}
              name="reasonCategory"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Rejection / Return Reason Category <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <select
                      aria-label="Rejection / Return Reason Category"
                      className="w-full h-10 px-3 text-xs bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-destructive text-foreground"
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                    >
                      {DEFICIENCY_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Rejection Note to Requesting Office */}
            <FormField
              control={form.control}
              name="feedbackRemarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Rejection Note to Requesting Office (Mandatory Feedback) <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Explain the exact physical defect so the designated department encoder knows what corrective action or replacement document must be uploaded..."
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
                className="h-10 text-xs"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isSubmitting}
                className="h-10 text-xs font-semibold gap-1.5 shadow-2xs"
              >
                <PaperPlaneRight className="size-4" />
                <span>{isSubmitting ? "Transmitting..." : "Transmit Deficiency Notice"}</span>
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
