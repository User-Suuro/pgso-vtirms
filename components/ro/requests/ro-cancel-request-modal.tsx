"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Warning, XCircle } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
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
import { cancelRoRequestAction } from "@/actions/ro.actions";
import {
  cancelRoRequestSchema,
  type CancelRoRequestInput,
} from "@/schemas/ro-request.schema";

interface RoCancelRequestTarget {
  requestId: number;
  identifier: string;
  requestNumber: string;
  destination: string;
  travelOrderNo: string;
  risNumber?: string | null;
  hasFuelIssued: boolean;
  convoyPeersCount: number;
}

interface RoCancelRequestModalProps {
  request: RoCancelRequestTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RoCancelRequestModal({
  request,
  open,
  onOpenChange,
}: RoCancelRequestModalProps) {
  const router = useRouter();
  const [letterScan, setLetterScan] = useState<UploadedScanMeta | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<CancelRoRequestInput>({
    resolver: zodResolver(cancelRoRequestSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    values: {
      requestId: request?.requestId || 0,
      scope: "single",
      reason: "",
      signedLetterFileId: null,
    },
  });
  useSingleFormError(form);

  const scopeValue = useWatch({ control: form.control, name: "scope" });

  if (!request) return null;

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      form.clearErrors();
      setLetterScan(null);
    }
    onOpenChange(nextOpen);
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.clearErrors();

    const values = form.getValues();
    const parsed = cancelRoRequestSchema.safeParse(values);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first.path.join(".") as keyof CancelRoRequestInput;
      form.setError(path, { type: "manual", message: first.message });
      try {
        form.setFocus(path);
      } catch {
        // Non-focusable field
      }
      return;
    }

    if (request.hasFuelIssued && !parsed.data.signedLetterFileId) {
      form.setError("signedLetterFileId", {
        type: "manual",
        message: "Upload signed Office Head cancellation letter before cancelling.",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await cancelRoRequestAction(parsed.data);
      if (!res.success) {
        form.setError("reason", {
          type: "manual",
          message: res.error || "Unable to cancel request.",
        });
        toast.error("Cancellation Blocked", {
          description: res.error || "Unable to cancel request.",
        });
        return;
      }

      toast.success("Request Cancelled", { description: res.message });
      handleClose(false);
      router.refresh();
    } catch (err: unknown) {
      toast.error("Cancellation Failed", {
        description: err instanceof Error ? err.message : "Unable to cancel request.",
      });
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
            <span>Cancel Trip Request</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {request.identifier} &bull; {request.destination}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={handleFormSubmit} className="space-y-4">
            {request.hasFuelIssued && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 text-xs flex items-start gap-2">
                <Warning className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">RIS Voucher Already Issued ({request.risNumber})</p>
                  <p className="mt-0.5">
                    Attach a signed Office Head cancellation letter so COA and PGSO can reconcile depot records.
                  </p>
                </div>
              </div>
            )}

            {request.convoyPeersCount > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-foreground block">
                  Linked Convoy Cancellation Scope
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      key: "single" as const,
                      title: "This Unit Only",
                      desc: `Cancel ${request.requestNumber} only.`,
                    },
                    {
                      key: "convoy" as const,
                      title: `Entire TO Convoy (${request.convoyPeersCount + 1})`,
                      desc: `Cancel all units under ${request.travelOrderNo}.`,
                    },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => form.setValue("scope", opt.key)}
                      className={`text-left p-3 rounded-lg border text-xs transition-colors cursor-pointer ${
                        scopeValue === opt.key
                          ? "border-rose-500 bg-rose-500/10 text-foreground font-semibold"
                          : "border-border bg-card text-muted-foreground hover:bg-muted/40"
                      }`}
                    >
                      <span className="font-bold text-foreground block">{opt.title}</span>
                      <span className="text-[11px] block mt-0.5">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-bold">
                    Reason for Cancellation <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={3}
                      onChange={(e) => {
                        field.onChange(e);
                        form.clearErrors("reason");
                      }}
                      placeholder="e.g. Official event postponed or field schedule rescheduled by Governor's Office."
                      className="text-xs"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {request.hasFuelIssued && (
              <FormField
                control={form.control}
                name="signedLetterFileId"
                render={() => (
                  <FormItem>
                    <WalkinFileUploadBox
                      compact
                      required
                      label="Signed Office Head Cancellation Letter"
                      placeholder="Attach signed cancellation memo (PDF, JPG, PNG)"
                      value={letterScan}
                      onUploaded={(meta) => {
                        setLetterScan(meta);
                        form.setValue("signedLetterFileId", meta.fileId);
                        form.clearErrors("signedLetterFileId");
                      }}
                      onClear={() => {
                        setLetterScan(null);
                        form.setValue("signedLetterFileId", null);
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => handleClose(false)}
                className="text-xs font-semibold cursor-pointer"
              >
                Keep Request
              </Button>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={isSubmitting}
                className="text-xs font-bold cursor-pointer"
              >
                {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
