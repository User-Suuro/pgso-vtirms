"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle,
  Clock,
  FileText,
  ShieldCheck,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import {
  irpBorrowedDecisionSchema,
  type IrpBorrowedDecisionInput,
} from "@/schemas/irp-borrowed.schema";
import {
  reviewBorrowedVehicleAction,
  type IrpBorrowedVerificationItem,
} from "@/actions/irp-borrowed.actions";

const REJECT_PRESETS = [
  "Borrowed vehicle OR/CR is expired or invalid.",
  "Driver's license is expired or unreadable.",
  "Lending agreement is missing or unsigned.",
  "Uploaded OR/CR or license scan is blurry or unreadable.",
];

interface IrpBorrowedVerificationCardProps {
  items: IrpBorrowedVerificationItem[];
}

export function IrpBorrowedVerificationCard({
  items,
}: IrpBorrowedVerificationCardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    subtitle?: string;
    url: string;
  } | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<{
    item: IrpBorrowedVerificationItem;
    decision: "cleared" | "rejected";
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<IrpBorrowedDecisionInput>({
    resolver: zodResolver(irpBorrowedDecisionSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    defaultValues: {
      requestId: 0,
      decision: "cleared",
      remarks: "",
    },
  });
  useSingleFormError(form);

  const pendingItems = items.filter((i) => i.irpVerificationStatus === "pending");
  const historyItems = items.filter((i) => i.irpVerificationStatus !== "pending");
  const activeList = tab === "pending" ? pendingItems : historyItems;

  if (items.length === 0) return null;

  const openDecisionModal = (
    item: IrpBorrowedVerificationItem,
    decision: "cleared" | "rejected"
  ) => {
    form.reset({
      requestId: item.requestId,
      decision,
      remarks: "",
    });
    form.clearErrors();
    setDecisionTarget({ item, decision });
  };

  const handleDecisionSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.clearErrors();
    const values = form.getValues();
    const parsed = irpBorrowedDecisionSchema.safeParse(values);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first.path.join(".") as keyof IrpBorrowedDecisionInput;
      form.setError(path, { type: "manual", message: first.message });
      try {
        form.setFocus(path);
      } catch {
        // Non-focusable field
      }
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await reviewBorrowedVehicleAction(parsed.data);
      if (!res.success) {
        toast.error("Action Failed", {
          description: res.error || "Unable to save IRP verification decision.",
        });
        return;
      }

      toast.success(
        parsed.data.decision === "cleared"
          ? "Borrowed Vehicle Cleared"
          : "Borrowed Vehicle Rejected",
        { description: res.message }
      );
      setDecisionTarget(null);
      router.refresh();
    } catch (err: unknown) {
      toast.error("Action Failed", {
        description:
          err instanceof Error ? err.message : "Unable to save IRP verification decision.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Card
        id="borrowed-verification"
        className="border border-border bg-card shadow-2xs overflow-hidden"
      >
        <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                <ShieldCheck className="size-5 text-primary shrink-0" />
                <span>Borrowed Vehicle Compliance Checks</span>
                {pendingItems.length > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 border border-amber-500/20">
                    {pendingItems.length} pending
                  </span>
                )}
              </CardTitle>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Verify OR/CR, lending agreement, and driver&apos;s license for borrowed units before PGSO dispatch.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-1 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => setTab("pending")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  tab === "pending"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Pending ({pendingItems.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("history")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  tab === "history"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                History ({historyItems.length})
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-4 sm:px-6 pt-6 pb-6 space-y-4">
          {activeList.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-8 px-4 text-center">
              <CheckCircle className="size-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-foreground">
                {tab === "pending"
                  ? "No borrowed vehicles awaiting compliance check"
                  : "No reviewed borrowed vehicles yet"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {tab === "pending"
                  ? "All submitted borrowed vehicle requests have been reviewed."
                  : "Cleared and rejected borrowed units will appear here for audit."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
              {activeList.map((item) => {
                const isPending = item.irpVerificationStatus === "pending";
                const isCleared = item.irpVerificationStatus === "cleared";
                return (
                  <div
                    key={item.requestId}
                    className="p-4 bg-card flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-foreground">
                          {item.plateNo}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {item.vehicleModel}
                        </span>
                        <span className="text-xs font-mono text-muted-foreground">
                          &bull; {item.tripTicketNumber || item.requestNumber}
                        </span>
                        {item.isEmergency && (
                          <span className="text-xs font-semibold text-rose-600">
                            &bull; Emergency
                          </span>
                        )}
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                            <Clock className="size-3.5" />
                            <span>Pending IRP Check</span>
                          </span>
                        ) : isCleared ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                            <CheckCircle className="size-3.5" />
                            <span>Cleared</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                            <XCircle className="size-3.5" />
                            <span>Rejected</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {item.officeShort}
                        </span>{" "}
                        borrowing from{" "}
                        <span className="font-semibold text-foreground">
                          {item.lendingOffice}
                        </span>{" "}
                        &bull; Driver: {item.driverName} &bull; {item.destination} (
                        {item.departureDateLabel})
                      </p>

                      {item.irpVerificationRemarks && (
                        <p
                          className={`text-xs ${
                            isCleared ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          Note: {item.irpVerificationRemarks}
                          {item.irpVerifiedByName && item.irpVerifiedAtLabel
                            ? ` — ${item.irpVerifiedByName} (${item.irpVerifiedAtLabel})`
                            : ""}
                        </p>
                      )}

                      {/* 1-Click Document Preview Pills */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {[
                          {
                            label: "OR/CR",
                            url: item.orcrUrl,
                            name: item.orcrFileName,
                          },
                          {
                            label: "Loan Agreement",
                            url: item.agreementUrl,
                            name: item.agreementFileName,
                          },
                          {
                            label: "Driver's License",
                            url: item.driverLicenseUrl,
                            name: item.driverLicenseFileName,
                          },
                        ].map((doc) =>
                          doc.url ? (
                            <button
                              key={doc.label}
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  title: `${doc.label} — ${item.plateNo}`,
                                  subtitle: `${item.lendingOffice} (${item.officeShort})`,
                                  url: doc.url!,
                                })
                              }
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition-colors cursor-pointer"
                            >
                              <FileText className="size-3.5 text-primary" />
                              <span>{doc.label}</span>
                            </button>
                          ) : (
                            <span
                              key={doc.label}
                              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-dashed border-border text-xs text-muted-foreground"
                            >
                              <FileText className="size-3.5" />
                              <span>{doc.label}: Missing</span>
                            </span>
                          )
                        )}
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => openDecisionModal(item, "rejected")}
                          className="h-10 px-4 text-xs font-semibold text-rose-700 border-rose-200 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
                        >
                          <XCircle className="size-4 mr-1.5" />
                          Reject
                        </Button>
                        <Button
                          type="button"
                          onClick={() => openDecisionModal(item, "cleared")}
                          className="h-10 px-4 text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle className="size-4 mr-1.5" />
                          Verify &amp; Clear
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
        title={previewDoc?.title || "Document Preview"}
        subtitle={previewDoc?.subtitle}
        url={previewDoc?.url || null}
      />

      <Dialog
        open={Boolean(decisionTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDecisionTarget(null);
            form.clearErrors();
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              {decisionTarget?.decision === "cleared" ? (
                <>
                  <CheckCircle className="size-5 text-emerald-600" />
                  <span>Verify &amp; Clear Borrowed Vehicle</span>
                </>
              ) : (
                <>
                  <XCircle className="size-5 text-rose-600" />
                  <span>Reject Borrowed Vehicle</span>
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {decisionTarget?.item.plateNo} ({decisionTarget?.item.vehicleModel}) &bull;{" "}
              {decisionTarget?.item.officeShort} borrowing from{" "}
              {decisionTarget?.item.lendingOffice}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={handleDecisionSubmit} className="space-y-4">
              {decisionTarget?.decision === "rejected" && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-muted-foreground block">
                    Quick Reasons
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {REJECT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          form.setValue("remarks", preset);
                          form.clearErrors("remarks");
                        }}
                        className="text-left text-[11px] px-2.5 py-1 rounded-md border border-border bg-muted/40 hover:bg-muted text-foreground transition-colors cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <FormField
                control={form.control}
                name="remarks"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      {decisionTarget?.decision === "cleared"
                        ? "Compliance Note (Optional)"
                        : "Reason for Rejection"}
                      {decisionTarget?.decision === "rejected" && (
                        <span className="text-destructive ml-0.5">*</span>
                      )}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={3}
                        onChange={(e) => {
                          field.onChange(e);
                          form.clearErrors("remarks");
                        }}
                        placeholder={
                          decisionTarget?.decision === "cleared"
                            ? "e.g. OR/CR and driver's license verified valid."
                            : "Explain why this borrowed unit cannot be cleared for dispatch..."
                        }
                        className="text-xs"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => setDecisionTarget(null)}
                  className="h-10 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={
                    decisionTarget?.decision === "rejected"
                      ? "destructive"
                      : "default"
                  }
                  disabled={isSubmitting}
                  className="h-10 text-xs font-semibold cursor-pointer"
                >
                  {isSubmitting
                    ? "Saving..."
                    : decisionTarget?.decision === "cleared"
                      ? "Confirm Clearance"
                      : "Confirm Rejection"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
