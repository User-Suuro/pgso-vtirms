"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Check, CheckCircle, XCircle } from "@phosphor-icons/react/dist/ssr";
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
import {
  endorseRoOfficeHeadAction,
  returnRoOfficeHeadAction,
} from "@/actions/ro.actions";
import {
  returnRoRequestSchema,
  type ReturnRoRequestInput,
} from "@/schemas/ro-request.schema";

export interface RoHeadActionTarget {
  requestId: number;
  identifier: string;
  destination: string;
  requesterName: string;
  vehicleLabel: string;
  fuelLabel: string;
}

interface ApproveModalProps {
  item: RoHeadActionTarget | null;
  userName: string;
  userPosition: string;
  officeShort: string;
  signatureImageUrl?: string | null;
  complianceWarning?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function RoHeadApproveModal({
  item,
  userName,
  userPosition,
  officeShort,
  signatureImageUrl,
  complianceWarning,
  open,
  onOpenChange,
  onSuccess,
}: ApproveModalProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!item) return null;

  const handleConfirm = async () => {
    try {
      setIsSubmitting(true);
      const res = await endorseRoOfficeHeadAction({ requestId: item.requestId });
      if (!res.success) {
        toast.error("Endorsement Failed", {
          description: res.error || "Unable to endorse request.",
        });
        return;
      }
      toast.success("Request Endorsed", { description: res.message });
      onOpenChange(false);
      onSuccess?.();
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">
            Approve &amp; Endorse Trip Request
          </DialogTitle>
          <DialogDescription className="text-xs font-mono text-primary">
            {item.identifier} &bull; {item.destination}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          {complianceWarning && (
            <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 leading-relaxed">
              <p className="font-bold">Compliance Warning</p>
              <p className="mt-0.5">
                {complianceWarning} — PGSO TTP will lock dispatch unless the unit or driver is updated.
              </p>
            </div>
          )}

          <p className="text-muted-foreground leading-relaxed">
            Your Office Head signature will be affixed to the{" "}
            <strong className="text-foreground">Trip Ticket (Approved)</strong> and{" "}
            <strong className="text-foreground">RIS (Requested by)</strong>, giving PGSO visibility and advancing this request.
          </p>

          <div className="p-3 rounded-lg border border-border bg-muted/20 space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
              Digital Stamp Preview
            </span>
            {signatureImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={signatureImageUrl}
                alt="Office Head signature"
                className="h-10 object-contain my-1"
              />
            ) : (
              <p className="text-base font-semibold italic text-primary">{userName}</p>
            )}
            <p className="font-semibold text-foreground">
              {userName} &bull; {userPosition} ({officeShort})
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="text-xs font-semibold cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSubmitting}
            onClick={() => void handleConfirm()}
            className="text-xs font-bold gap-1.5 cursor-pointer"
          >
            <CheckCircle className="size-4" />
            <span>{isSubmitting ? "Endorsing..." : "Approve & Endorse"}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ReturnModalProps {
  item: RoHeadActionTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function RoHeadReturnModal({
  item,
  open,
  onOpenChange,
  onSuccess,
}: ReturnModalProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<ReturnRoRequestInput>({
    resolver: zodResolver(returnRoRequestSchema),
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
    const parsed = returnRoRequestSchema.safeParse(values);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first.path.join(".") as keyof ReturnRoRequestInput;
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
      const res = await returnRoOfficeHeadAction(parsed.data);
      if (!res.success) {
        form.setError("reason", {
          type: "manual",
          message: res.error || "Unable to return request.",
        });
        toast.error("Return Failed", { description: res.error });
        return;
      }
      toast.success("Returned to Staff", { description: res.message });
      handleClose(false);
      onSuccess?.();
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <XCircle className="size-5 text-rose-600" />
            <span>Return Request to Staff</span>
          </DialogTitle>
          <DialogDescription className="text-xs font-mono text-rose-600">
            {item.identifier} &bull; {item.requesterName}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-foreground">
                Flagged Section(s) <span className="text-muted-foreground font-normal">(Optional)</span>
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
                    Required Reason / Correction Note{" "}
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
                      placeholder="State why this Trip Ticket is returned to the staff encoder..."
                      className="text-xs"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <p className="text-[11px] text-muted-foreground">
              Preserves the same Request / Trip Ticket number for staff resubmission.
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
                {isSubmitting ? "Returning..." : "Return to Staff"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
