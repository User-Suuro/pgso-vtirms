"use client";

import { useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import { Receipt, CheckCircle, CircleNotch, X, Certificate } from "@phosphor-icons/react/dist/ssr";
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
  completeRepairSchema,
  type CompleteRepairInput,
} from "@/schemas/incident-report.schema";
import { completeVehicleRepairAction } from "@/actions/incident.actions";
import type {
  InsuredVehicleWithIncident,
  IncidentRecordWithDetails,
} from "@/types/incident.types";

interface CompleteRepairDialogProps {
  isOpen: boolean;
  onClose: () => void;
  target: InsuredVehicleWithIncident | IncidentRecordWithDetails | null;
  onSuccess: () => void;
}

export function CompleteRepairDialog({
  isOpen,
  onClose,
  target,
  onSuccess,
}: CompleteRepairDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [completionDocFile, setCompletionDocFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  // Extract incident ID and vehicle label
  const incidentId =
    target && "incidentNumber" in target
      ? target.id
      : target && "activeIncidentId" in target
      ? target.activeIncidentId || 0
      : 0;

  const vehicleLabel = target ? `${target.plateNo}` : "Vehicle";

  const form = useForm<CompleteRepairInput>({
    resolver: zodResolver(completeRepairSchema),
    mode: "onTouched",
    defaultValues: {
      incidentId: incidentId || 0,
      repairedDate: new Date().toISOString().split("T")[0],
      repairShop: "",
      repairCost: "PHP ",
      repairInvoiceNo: "",
      resolutionRemarks: "Repairs inspected and verified. Unit is roadworthy and restored to active duty.",
    },
  });
  useSingleFormError(form);

  function onInvalid(errors: FieldErrors<CompleteRepairInput>) {
    const errorKeys = Object.keys(errors) as (keyof CompleteRepairInput)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please complete all required repair fields.";
      toast.warning("Incomplete Repair Details", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  async function onSubmit(values: CompleteRepairInput) {
    if (!receiptFile) {
      const msg = "Official Receipt or Sales Invoice document is required as backing proof.";
      setFileError(msg);
      toast.warning("Missing Document", { description: msg });
      return;
    }
    setFileError(null);
    setIsSubmitting(true);

    const toastId = toast.loading("Recording repair completion...", {
      description: `Restoring ${vehicleLabel} to compliant active status...`,
    });

    try {
      const formData = new FormData();
      formData.append("incidentId", String(incidentId || values.incidentId));
      formData.append("repairedDate", values.repairedDate);
      formData.append("repairShop", values.repairShop);
      formData.append("repairCost", values.repairCost);
      formData.append("repairInvoiceNo", values.repairInvoiceNo);
      formData.append("resolutionRemarks", values.resolutionRemarks);

      formData.append("repairReceiptFile", receiptFile);
      if (completionDocFile) {
        formData.append("completionDocFile", completionDocFile);
      }

      const res = await completeVehicleRepairAction(formData);

      if (res.success) {
        toast.dismiss(toastId);
        toast.success("Repair Completion Recorded", {
          description: `Vehicle ${res.plateNo || vehicleLabel} repaired and restored to Compliant Active status.`,
        });
        form.reset();
        setReceiptFile(null);
        setCompletionDocFile(null);
        onClose();
        onSuccess();
      } else {
        toast.dismiss(toastId);
        toast.error("Failed to Complete Repair", {
          description: res.error || "Failed to record repair completion.",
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
            <div className="size-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
              <CheckCircle className="size-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
                Submit Repair Completion & Backing Documents
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Vehicle <span className="font-mono font-bold text-foreground">{vehicleLabel}</span>.
                Provide Official Receipt and inspection documents to mark the vehicle as repaired
                and usable again.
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
              {/* 1. Date Repaired */}
              <FormField
                control={form.control}
                name="repairedDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold text-foreground">
                      Repair Completion Date <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <DatePicker
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Select repair completion date"
                        className="h-9 text-xs bg-background"
                      />
                    </FormControl>
                    <FormMessage className="text-xs text-destructive mt-1" />
                  </FormItem>
                )}
              />

              {/* 2. Repair Facility */}
              <FormField
                control={form.control}
                name="repairShop"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold text-foreground">
                      Repair Shop / Facility <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Toyota Service Center / Central Motorpool"
                        {...field}
                        className="h-9 text-xs"
                      />
                    </FormControl>
                    <FormMessage className="text-xs text-destructive mt-1" />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 3. Official Receipt / Invoice No */}
              <FormField
                control={form.control}
                name="repairInvoiceNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold text-foreground">
                      Official Receipt / Invoice No. <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. OR-2026-88192"
                        {...field}
                        className="h-9 text-xs font-mono"
                      />
                    </FormControl>
                    <FormMessage className="text-xs text-destructive mt-1" />
                  </FormItem>
                )}
              />

              {/* 4. Actual Repair Cost */}
              <FormField
                control={form.control}
                name="repairCost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold text-foreground">
                      Actual Repair Cost <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. PHP 24,500.00"
                        {...field}
                        className="h-9 text-xs font-mono"
                      />
                    </FormControl>
                    <FormMessage className="text-xs text-destructive mt-1" />
                  </FormItem>
                )}
              />
            </div>

            {/* 5. Mandatory Backing Proof File Uploads */}
            <div className="pt-2 border-t border-border space-y-3">
              <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Receipt className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Mandatory Backing Receipts & Certification</span>
              </h4>

              {/* File 1: Official Receipt (Required) */}
              <div className="p-3 rounded-lg border border-border bg-muted/10 space-y-2">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Receipt className="size-3.5 text-primary" />
                  <span>Official Receipt / Sales Invoice</span>
                  <span className="text-destructive">*</span>
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                  className="text-xs w-full file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary file:text-primary-foreground hover:file:opacity-90 cursor-pointer"
                />
                {receiptFile && (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block truncate font-mono">
                    ✓ {receiptFile.name} ({(receiptFile.size / 1024).toFixed(1)} KB)
                  </span>
                )}
              </div>

              {/* File 2: Inspection Acceptance / Pre-release Doc (Optional) */}
              <div className="p-2.5 rounded-lg border border-dashed border-border/80 bg-muted/5 flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-medium text-foreground flex items-center gap-1">
                    <Certificate className="size-3 text-muted-foreground" />
                    <span>Inspection Acceptance Certificate (Optional)</span>
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    Pre-release roadworthiness checklist or motorpool sign-off
                  </span>
                </div>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setCompletionDocFile(e.target.files?.[0] || null)}
                  className="text-xs max-w-[200px] file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:bg-muted file:text-foreground cursor-pointer"
                />
              </div>
            </div>

            {/* 6. Remarks / Certification */}
            <FormField
              control={form.control}
              name="resolutionRemarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold text-foreground">
                    Repair Verification & Acceptance Remarks <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={2}
                      placeholder="Detail repairs completed, replaced components, and roadworthiness certification..."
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
                className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <CircleNotch className="size-3.5 animate-spin" />
                    <span>Verifying & Restoring...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="size-3.5" />
                    <span>Confirm Repair & Restore Vehicle</span>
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
