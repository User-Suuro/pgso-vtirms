"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Check, CheckCircle, Warning, XCircle } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { DEFICIENCY_ISSUE_OPTIONS } from "@/lib/deficiency-issues";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";
import {
  approveGoExecutiveAction,
  returnGoExecutiveAction,
} from "@/actions/go.actions";
import { updateSignatureStampAction } from "@/actions/ro.actions";
import {
  returnGoExecutiveSchema,
  type ReturnGoExecutiveInput,
} from "@/schemas/go.schema";
import type { GoPendingConvoyNotice, GoQueueRecord } from "@/types/go.types";

interface ApproveModalProps {
  item: GoQueueRecord | null;
  signerTitleLabel: string;
  userName: string;
  signatureImageUrl?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (pendingConvoyNotice?: GoPendingConvoyNotice | null) => void;
}

export function GoApproveSignModal({
  item,
  signerTitleLabel,
  userName,
  signatureImageUrl,
  open,
  onOpenChange,
  onSuccess,
}: ApproveModalProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!item) return null;

  const missingCivilianMemo = item.isCivilianLending && !item.hasMemoAttachment;

  const handleConfirm = async () => {
    if (missingCivilianMemo) {
      toast.error("GO Memo Required", {
        description:
          "Cannot verify Civilian Lending request without an uploaded GO Endorsement Memo scan.",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await approveGoExecutiveAction({
        requestId: item.requestId,
        signerTitle: signerTitleLabel,
      });
      if (!res.success) {
        toast.error("Sign-Off Failed", {
          description: res.error || "Unable to complete executive approval.",
        });
        return;
      }
      toast.success("Executive Sign-Off Recorded", { description: res.message });
      onOpenChange(false);
      onSuccess?.(res.pendingConvoyNotice ?? null);
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">
            {item.isCivilianLending
              ? "Verify GO Endorsement Memo"
              : item.fuelLiters > 0
                ? "Approve & Sign RIS"
                : "Approve Trip Dispatch"}
          </DialogTitle>
          <DialogDescription className="text-xs font-mono text-primary">
            {item.identifier} &bull; {item.officeShort}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          {missingCivilianMemo && (
            <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 flex items-start gap-2 leading-relaxed">
              <Warning className="size-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Missing GO Endorsement Memo Scan</p>
                <p className="mt-0.5">
                  Return this request so the applicant or encoder attaches the signed Governor&apos;s Office Endorsement Memo before clearing the gate.
                </p>
              </div>
            </div>
          )}

          <p className="text-muted-foreground leading-relaxed">
            {item.isCivilianLending
              ? "Verifying this Governor's Office Endorsement Memo clears the Civilian Lending Gate and releases the request to PGSO TTP for pool scheduling."
              : item.fuelLiters > 0
                ? "Signing approves this request and forwards it to PGSO for RIS issuance."
                : "Approving clears this trip for PGSO dispatch (no fuel RIS requested)."}
          </p>
          <div className="p-4 rounded-lg border border-border bg-muted/20 flex flex-col items-center text-center space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
              Digital Stamp Preview
            </span>
            {signatureImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={signatureImageUrl}
                alt="Executive signature stamp"
                className="h-12 w-auto max-w-full object-contain my-1"
              />
            ) : (
              <p className="text-lg font-semibold italic text-primary">
                {userName}
              </p>
            )}
            <p className="text-[11px] font-semibold text-foreground">{signerTitleLabel}</p>
          </div>
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isSubmitting || missingCivilianMemo}
            onClick={() => void handleConfirm()}
            className="h-10 px-4 text-xs sm:text-sm font-bold gap-1.5 cursor-pointer"
          >
            <CheckCircle className="size-4" />
            <span>{isSubmitting ? "Signing..." : "Confirm & Sign"}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ReturnModalProps {
  item: GoQueueRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function GoReturnRequestModal({
  item,
  open,
  onOpenChange,
  onSuccess,
}: ReturnModalProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<ReturnGoExecutiveInput>({
    resolver: zodResolver(returnGoExecutiveSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    values: {
      requestId: item?.requestId || 0,
      reasonCategory: "",
      reason: "",
    },
  });
  useSingleFormError(form);

  const reasonCategoryRaw = useWatch({
    control: form.control,
    name: "reasonCategory",
  });
  const selectedAreas = useMemo(
    () =>
      (reasonCategoryRaw || "")
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean),
    [reasonCategoryRaw]
  );

  if (!item) return null;

  const toggleArea = (label: string) => {
    const next = selectedAreas.includes(label)
      ? selectedAreas.filter((itemLabel) => itemLabel !== label)
      : [...selectedAreas, label];
    form.setValue("reasonCategory", next.join(" | "), { shouldDirty: true });
  };

  const handleClose = (next: boolean) => {
    if (!next) form.clearErrors();
    onOpenChange(next);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.clearErrors();
    const values = form.getValues();
    const parsed = returnGoExecutiveSchema.safeParse(values);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first.path.join(".") as keyof ReturnGoExecutiveInput;
      form.setError(path, { type: "manual", message: first.message });
      try {
        form.setFocus(path);
      } catch {
        // Non-focusable
      }
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await returnGoExecutiveAction(parsed.data);
      if (!res.success) {
        form.setError("reason", {
          type: "manual",
          message: res.error || "Unable to disapprove request.",
        });
        toast.error("Action Failed", { description: res.error });
        return;
      }
      toast.success("Returned with Notice", { description: res.message });
      handleClose(false);
      onSuccess?.();
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <XCircle className="size-5 text-rose-600" />
            <span>Disapprove / Return Request</span>
          </DialogTitle>
          <DialogDescription className="text-xs font-mono text-rose-600">
            {item.identifier} &bull; {item.officeShort}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-foreground">
                Flagged Section(s){" "}
                <span className="text-muted-foreground font-normal">(Optional)</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEFICIENCY_ISSUE_OPTIONS.map((opt) => {
                  const isChecked = selectedAreas.includes(opt.label);
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => toggleArea(opt.label)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                        isChecked
                          ? "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                          : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/50"
                      }`}
                    >
                      <span
                        className={`size-3.5 rounded flex items-center justify-center border ${
                          isChecked
                            ? "border-rose-600 bg-rose-600 text-white"
                            : "border-border bg-background"
                        }`}
                      >
                        {isChecked && <Check className="size-2.5" weight="bold" />}
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-bold">
                    Required Disapproval / Return Reason{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={3}
                      maxLength={200}
                      onChange={(e) => {
                        field.onChange(e);
                        form.clearErrors("reason");
                      }}
                      placeholder="Specify missing GO Endorsement Memo, itinerary concern, or disapproval note..."
                      className="text-xs"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <p className="text-[11px] text-muted-foreground">
              Preserves the Trip Ticket / Request number and consumes zero sequential RIS numbers.
            </p>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleClose(false)}
                className="text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={isSubmitting}
                className="text-xs font-bold cursor-pointer"
              >
                {isSubmitting ? "Returning..." : "Disapprove / Return"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

interface StampModalProps {
  userName: string;
  signerTitleLabel: string;
  signatureImageUrl: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GoSignatureStampModal({
  userName,
  signerTitleLabel,
  signatureImageUrl,
  open,
  onOpenChange,
}: StampModalProps) {
  const router = useRouter();
  const [uploadedScan, setUploadedScan] = useState<UploadedScanMeta | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (fileId: number | null) => {
    try {
      setIsSaving(true);
      const res = await updateSignatureStampAction({ fileId });
      if (!res.success) {
        toast.error("Update Failed", { description: res.error });
        return;
      }
      toast.success("Signature Stamp Updated", { description: res.message });
      onOpenChange(false);
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">Executive Signature Stamp</DialogTitle>
          <DialogDescription className="text-xs">
            Stamped onto Digital RIS printouts when signed by Governor or Provincial Administrator.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-xl border border-dashed border-border bg-muted/20 text-center space-y-1.5">
            {uploadedScan?.url || signatureImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={uploadedScan?.url || signatureImageUrl || ""}
                alt="Executive digital signature"
                className="h-12 mx-auto object-contain"
              />
            ) : (
              <p className="text-lg font-semibold italic text-primary">{userName}</p>
            )}
            <p className="font-semibold text-foreground">{userName}</p>
            <p className="text-[11px] text-muted-foreground">{signerTitleLabel}</p>
          </div>

          <WalkinFileUploadBox
            compact
            imageOnly
            label="Signature Photo"
            placeholder="Upload photo on paper — crop & auto-clean included"
            value={uploadedScan}
            onUploaded={(meta) => setUploadedScan(meta)}
            onClear={() => setUploadedScan(null)}
          />
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {signatureImageUrl ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => void handleSave(null)}
              className="text-xs font-semibold text-rose-600 cursor-pointer"
            >
              Revert to Text Stamp
            </Button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs font-semibold cursor-pointer"
            >
              Close
            </Button>
            {uploadedScan && (
              <Button
                type="button"
                size="sm"
                disabled={isSaving}
                onClick={() => void handleSave(uploadedScan.fileId)}
                className="text-xs font-bold cursor-pointer"
              >
                {isSaving ? "Saving..." : "Save Stamp"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ConvoyPendingModalProps {
  notice: GoPendingConvoyNotice | null;
  onClose: () => void;
}

export function GoConvoyPendingModal({ notice, onClose }: ConvoyPendingModalProps) {
  const router = useRouter();
  if (!notice || notice.remainingUnits.length === 0) return null;

  const firstNext = notice.remainingUnits[0];
  const remainingCount = notice.remainingUnits.length;

  return (
    <Dialog
      open={Boolean(notice)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">
            Other Convoy Vehicle{remainingCount > 1 ? "s" : ""} Still Pending Sign-Off
          </DialogTitle>
          <DialogDescription className="text-xs">
            Travel Order <span className="font-mono font-bold text-primary">{notice.travelOrderNo}</span>{" "}
            still has {remainingCount} companion convoy unit{remainingCount > 1 ? "s" : ""} awaiting Governor&apos;s Office / PA signature.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 text-xs">
          {notice.remainingUnits.map((unit) => (
            <div
              key={unit.requestId}
              className="p-3 rounded-lg border border-border bg-muted/20 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-mono font-bold text-primary">{unit.identifier}</p>
                <p className="text-[11px] text-muted-foreground truncate">{unit.vehicleLabel}</p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-700 border border-amber-500/20 shrink-0">
                Pending Sign-Off
              </span>
            </div>
          ))}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold cursor-pointer"
          >
            Dismiss / Stay Here
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onClose();
              router.push(firstNext.href);
            }}
            className="text-xs font-bold cursor-pointer"
          >
            Review Next Unit ({firstNext.identifier})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
