"use client";

import { useState } from "react";
import { CalendarPlus } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import { submitAdditionalTravelOrderAction } from "@/actions/trip-ticket.actions";
import { cn } from "@/lib/utils";

interface AdditionalToModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tripRequestId: number;
  currentDepartureDate: string;
  currentReturnDate: string;
  currentDepartureTime?: string | null;
  currentReturnTime?: string | null;
  existingAdditionalTo?: {
    travelOrderNo: string;
    fileId: number | null;
    fileName: string | null;
    fileUrl: string | null;
    reason: string | null;
  } | null;
  onSuccess: () => void;
}

export function AdditionalToModal({
  open,
  onOpenChange,
  tripRequestId,
  currentDepartureDate,
  currentReturnDate,
  currentDepartureTime,
  currentReturnTime,
  existingAdditionalTo,
  onSuccess,
}: AdditionalToModalProps) {
  const [toNumber, setToNumber] = useState(
    existingAdditionalTo?.travelOrderNo || ""
  );
  const [newDepartureDate, setNewDepartureDate] = useState(
    currentDepartureDate ? currentDepartureDate.slice(0, 10) : ""
  );
  const [newReturnDate, setNewReturnDate] = useState(
    currentReturnDate
      ? currentReturnDate.slice(0, 10)
      : currentDepartureDate
        ? currentDepartureDate.slice(0, 10)
        : ""
  );
  const [reason, setReason] = useState(existingAdditionalTo?.reason || "");
  const [uploadedScan, setUploadedScan] = useState<UploadedScanMeta | null>(
    existingAdditionalTo?.fileId && existingAdditionalTo?.fileUrl
      ? {
          fileId: existingAdditionalTo.fileId,
          filename:
            existingAdditionalTo.fileName ||
            `Additional_TO_${existingAdditionalTo.travelOrderNo}`,
          url: existingAdditionalTo.fileUrl,
        }
      : null
  );
  const [fieldError, setFieldError] = useState<{
    field: "toNumber" | "dates" | "reason" | "scan" | "general";
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);

    if (toNumber.trim().length < 2) {
      setFieldError({
        field: "toNumber",
        message: "Enter the 2nd Travel Order number.",
      });
      return;
    }
    if (!newDepartureDate || !newReturnDate) {
      setFieldError({
        field: "dates",
        message: "Select both the new departure and return dates.",
      });
      return;
    }
    if (newReturnDate < newDepartureDate) {
      setFieldError({
        field: "dates",
        message: "Return date cannot be earlier than departure date.",
      });
      return;
    }
    if (reason.trim().length < 5) {
      setFieldError({
        field: "reason",
        message: "Enter a short reason for rescheduling (at least 5 characters).",
      });
      return;
    }
    if (!uploadedScan?.fileId) {
      setFieldError({
        field: "scan",
        message: "Attach a scan or photo of the signed 2nd Travel Order.",
      });
      return;
    }

    try {
      setIsSaving(true);
      const res = await submitAdditionalTravelOrderAction({
        tripRequestId,
        additionalTravelOrderNo: toNumber.trim(),
        additionalTravelOrderFileId: uploadedScan.fileId,
        newDepartureDate,
        newReturnDate,
        newDepartureTime: currentDepartureTime || undefined,
        newReturnTime: currentReturnTime || undefined,
        reason: reason.trim(),
      });

      if (res.success) {
        toast.success("Additional Travel Order Saved", {
          description: res.message,
        });
        onOpenChange(false);
        onSuccess();
      } else {
        setFieldError({
          field: "general",
          message: res.error || "Could not save the additional Travel Order.",
        });
      }
    } catch (err: unknown) {
      setFieldError({
        field: "general",
        message:
          err instanceof Error
            ? err.message
            : "Something went wrong while saving.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isSaving) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <CalendarPlus className="size-5 text-primary" />
            <span>
              {existingAdditionalTo
                ? "Update Additional Travel Order"
                : "Add Additional Travel Order (Reschedule)"}
            </span>
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Attach a 2nd Travel Order to move this trip to new dates. Your existing Trip Ticket and RIS numbers stay the same, and both Travel Orders remain on file.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-1 text-xs">
          {fieldError?.field === "general" && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive font-medium">
              {fieldError.message}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="additional-to-no"
              className={cn(
                "text-xs font-semibold block",
                fieldError?.field === "toNumber"
                  ? "text-destructive"
                  : "text-foreground"
              )}
            >
              2nd Travel Order No. <span className="text-destructive">*</span>
            </label>
            <Input
              id="additional-to-no"
              value={toNumber}
              onChange={(e) => {
                setToNumber(e.target.value);
                if (fieldError?.field === "toNumber") setFieldError(null);
              }}
              placeholder="e.g. TO-2026-0489"
              aria-invalid={fieldError?.field === "toNumber"}
              className={cn(
                "h-10 text-xs font-mono",
                fieldError?.field === "toNumber" &&
                  "border-destructive ring-destructive"
              )}
            />
            {fieldError?.field === "toNumber" && (
              <p className="text-xs text-destructive">{fieldError.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="additional-to-dep-date"
                className={cn(
                  "text-xs font-semibold block",
                  fieldError?.field === "dates"
                    ? "text-destructive"
                    : "text-foreground"
                )}
              >
                New Departure Date <span className="text-destructive">*</span>
              </label>
              <Input
                id="additional-to-dep-date"
                type="date"
                value={newDepartureDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewDepartureDate(val);
                  if (newReturnDate && newReturnDate < val) {
                    setNewReturnDate(val);
                  }
                  if (fieldError?.field === "dates") setFieldError(null);
                }}
                aria-invalid={fieldError?.field === "dates"}
                className="h-10 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="additional-to-ret-date"
                className={cn(
                  "text-xs font-semibold block",
                  fieldError?.field === "dates"
                    ? "text-destructive"
                    : "text-foreground"
                )}
              >
                New Return Date <span className="text-destructive">*</span>
              </label>
              <Input
                id="additional-to-ret-date"
                type="date"
                min={newDepartureDate || undefined}
                value={newReturnDate}
                onChange={(e) => {
                  setNewReturnDate(e.target.value);
                  if (fieldError?.field === "dates") setFieldError(null);
                }}
                aria-invalid={fieldError?.field === "dates"}
                className="h-10 text-xs"
              />
            </div>
          </div>
          {fieldError?.field === "dates" && (
            <p className="text-xs text-destructive -mt-2">{fieldError.message}</p>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="additional-to-reason"
              className={cn(
                "text-xs font-semibold block",
                fieldError?.field === "reason"
                  ? "text-destructive"
                  : "text-foreground"
              )}
            >
              Reason for Rescheduling <span className="text-destructive">*</span>
            </label>
            <Textarea
              id="additional-to-reason"
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (fieldError?.field === "reason") setFieldError(null);
              }}
              placeholder="e.g. Conference moved by organizer to next week"
              aria-invalid={fieldError?.field === "reason"}
              className={cn(
                "text-xs",
                fieldError?.field === "reason" &&
                  "border-destructive ring-destructive"
              )}
            />
            {fieldError?.field === "reason" && (
              <p className="text-xs text-destructive">{fieldError.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <WalkinFileUploadBox
              label="Signed 2nd Travel Order Scan / Photo"
              placeholder="Attach the signed 2nd Travel Order scan or photo (PDF, JPG, or PNG)."
              value={uploadedScan}
              onUploaded={(meta) => {
                setUploadedScan(meta);
                if (fieldError?.field === "scan") setFieldError(null);
              }}
              onClear={() => setUploadedScan(null)}
            />
            {fieldError?.field === "scan" && (
              <p className="text-xs text-destructive">{fieldError.message}</p>
            )}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
              className="h-10 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="h-10 text-xs font-semibold cursor-pointer"
            >
              {isSaving ? "Saving..." : "Save 2nd TO & Update Dates"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
