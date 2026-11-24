"use client";

import { useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import { ShieldCheck, Receipt, Wrench, CircleNotch, X } from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import {
  approveGsisFundSchema,
  type ApproveGsisFundInput,
} from "@/schemas/incident-report.schema";
import { approveGsisFundAction } from "@/actions/incident.actions";
import type {
  InsuredVehicleWithIncident,
  IncidentRecordWithDetails,
} from "@/types/incident.types";

interface ApproveGsisFundDialogProps {
  isOpen: boolean;
  onClose: () => void;
  target: InsuredVehicleWithIncident | IncidentRecordWithDetails | null;
  onSuccess: () => void;
}

export function ApproveGsisFundDialog({
  isOpen,
  onClose,
  target,
  onSuccess,
}: ApproveGsisFundDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [gsisReceiptFile, setGsisReceiptFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const incidentId =
    target && "incidentNumber" in target
      ? target.id
      : target && "activeIncidentId" in target
      ? target.activeIncidentId || 0
      : 0;

  const vehicleLabel = target ? target.plateNo : "Vehicle";

  const form = useForm<ApproveGsisFundInput>({
    resolver: zodResolver(approveGsisFundSchema),
    mode: "onTouched",
    defaultValues: {
      incidentId: incidentId || 0,
      gsisApprovalDate: new Date().toISOString().split("T")[0],
      gsisFundAmount: "PHP ",
      gsisCheckOrNo: "",
      gsisRemarks: "GSIS insurance claim audited and approved. Repair funds released.",
    },
  });
  useSingleFormError(form);

  function onInvalid(errors: FieldErrors<ApproveGsisFundInput>) {
    const errorKeys = Object.keys(errors) as (keyof ApproveGsisFundInput)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please complete all required GSIS approval details.";
      toast.warning("Incomplete Approval Details", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  async function onSubmit(values: ApproveGsisFundInput) {
    if (!gsisReceiptFile) {
      const msg = "GSIS Official Receipt (OR) or Disbursement Voucher document is required.";
      setFileError(msg);
      toast.warning("Missing Document", { description: msg });
      return;
    }
    setFileError(null);
    setIsSubmitting(true);

    const toastId = toast.loading("Processing GSIS approval...", {
      description: `Recording repair fund release for ${vehicleLabel}...`,
    });

    try {
      const formData = new FormData();
      formData.append("incidentId", String(incidentId || values.incidentId));
      formData.append("gsisApprovalDate", values.gsisApprovalDate);
      formData.append("gsisFundAmount", values.gsisFundAmount);
      formData.append("gsisCheckOrNo", values.gsisCheckOrNo);
      if (values.gsisRemarks) {
        formData.append("gsisRemarks", values.gsisRemarks);
      }
      formData.append("gsisReceiptFile", gsisReceiptFile);

      const res = await approveGsisFundAction(formData);

      if (res.success) {
        toast.dismiss(toastId);
        toast.success("GSIS Fund Release Approved", {
          description: `GSIS fund approved for ${res.incidentNumber || vehicleLabel}. Vehicle is now marked Under Repair.`,
        });
        form.reset();
        setGsisReceiptFile(null);
        onClose();
        onSuccess();
      } else {
        toast.dismiss(toastId);
        toast.error("Failed to Approve Fund", {
          description: res.error || "Failed to record GSIS fund approval.",
        });
      }
    } catch (err: unknown) {
      toast.dismiss(toastId);
      toast.error("Submission Error", {
        description: err instanceof Error ? err.message : "An unexpected server or network error occurred.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto p-0 bg-card border-border">
        <DialogHeader className="p-4 sm:p-6 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
              <ShieldCheck className="size-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
                GSIS Fund Release & Transition to Under Repair
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Vehicle <span className="font-mono font-bold text-foreground">{vehicleLabel}</span>.
                Input approved GSIS repair amount and attach the official receipt (OR) document.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="p-4 sm:p-6 space-y-4">
            {fileError && (
              <div className="p-3 text-xs rounded-lg border border-destructive/30 bg-destructive/10 text-destructive flex items-center justify-between">
                <span>{fileError}</span>
                <button
                  type="button"
                  onClick={() => setFileError(null)}
                  className="text-destructive hover:opacity-80"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. Approval Date */}
              <FormField
                control={form.control}
                name="gsisApprovalDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold text-foreground">
                      GSIS Fund Release Date <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <DatePicker
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Select GSIS fund release date"
                        className="h-9 text-xs bg-background"
                      />
                    </FormControl>
                    <FormMessage className="text-xs text-destructive mt-1" />
                  </FormItem>
                )}
              />

              {/* 2. Check / OR No */}
              <FormField
                control={form.control}
                name="gsisCheckOrNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold text-foreground">
                      GSIS Official Receipt (OR) / Check No. <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. GSIS-OR-2026-9921 / CHK-8812"
                        {...field}
                        className="h-9 text-xs font-mono"
                      />
                    </FormControl>
                    <FormMessage className="text-xs text-destructive mt-1" />
                  </FormItem>
                )}
              />
            </div>

            {/* 3. Approved Fund Amount */}
            <FormField
              control={form.control}
              name="gsisFundAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-foreground">
                    Approved Repair Fund Amount <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. PHP 38,500.00"
                      {...field}
                      className="h-9 text-xs font-mono font-semibold"
                    />
                  </FormControl>
                  <FormMessage className="text-xs text-destructive mt-1" />
                </FormItem>
              )}
            />

            {/* 4. Mandatory GSIS Official Receipt Upload */}
            <div className="p-3.5 rounded-lg border border-border bg-muted/10 space-y-2">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Receipt className="size-3.5 text-primary" />
                <span>GSIS Official Receipt (OR) / Disbursement Voucher Document</span>
                <span className="text-destructive">*</span>
              </label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setGsisReceiptFile(e.target.files?.[0] || null)}
                className="text-xs w-full file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-primary-foreground hover:file:opacity-90 cursor-pointer"
              />
              {gsisReceiptFile && (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block truncate font-mono">
                  ✓ {gsisReceiptFile.name} ({(gsisReceiptFile.size / 1024).toFixed(1)} KB)
                </span>
              )}
            </div>

            {/* 5. Remarks */}
            <FormField
              control={form.control}
              name="gsisRemarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-foreground">
                    GSIS Auditing & Disbursement Notes
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={2}
                      placeholder="Enter GSIS claims examiner details, check number, or audit notes..."
                      {...field}
                      className="text-xs"
                    />
                  </FormControl>
                  <FormMessage className="text-xs text-destructive mt-1" />
                </FormItem>
              )}
            />

            {/* Footer */}
            <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSubmitting}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <CircleNotch className="size-3.5 animate-spin" />
                    <span>Processing Fund...</span>
                  </>
                ) : (
                  <>
                    <Wrench className="size-3.5" />
                    <span>Record Fund & Set Under Repair</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
