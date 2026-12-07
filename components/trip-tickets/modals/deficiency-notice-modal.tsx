"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { toast } from "@/lib/toast";
import { Check, PaperPlaneRight, WarningCircle } from "@phosphor-icons/react/dist/ssr";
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
import { Button } from "@/components/ui/button";
import {
  deficiencyNoticeSchema,
  type DeficiencyNoticeInput,
} from "@/schemas/trip-ticket.schema";
import { returnRequestDeficiencyAction } from "@/actions/trip-ticket.actions";
import { DEFICIENCY_ISSUE_OPTIONS } from "@/lib/deficiency-issues";
import type { TripRequestWithDetails } from "@/types/trip-ticket.types";

interface DeficiencyNoticeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: TripRequestWithDetails | null;
  onSuccess?: () => void;
}

export function DeficiencyNoticeModal({
  open,
  onOpenChange,
  request,
  onSuccess,
}: DeficiencyNoticeModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);

  const form = useForm<DeficiencyNoticeInput>({
    resolver: zodResolver(deficiencyNoticeSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    defaultValues: {
      requestId: request?.id || 0,
      reasonCategory: "",
      feedbackRemarks: "",
    },
  });
  useSingleFormError(form);

  if (!request) return null;

  const isBorrowedRequest =
    request.requestType === "borrowed_unit" ||
    Boolean(request.borrowedPlateNo || request.borrowedLendingOffice);
  const hasFuelRequest = parseFloat(request.estimatedFuelLiters || "0") > 0;
  const visibleIssueOptions = DEFICIENCY_ISSUE_OPTIONS.filter((opt) => {
    if (opt.requiresBorrowed && !isBorrowedRequest) return false;
    if (opt.requiresFuelRis && !hasFuelRequest) return false;
    return true;
  });

  const toggleIssue = (label: string) => {
    const exists = selectedIssues.includes(label);
    const next = exists
      ? selectedIssues.filter((item) => item !== label)
      : [...selectedIssues, label];
    setSelectedIssues(next);
    form.clearErrors("reasonCategory");
    form.setValue("reasonCategory", next.join(" | "), { shouldValidate: false });
  };

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.clearErrors();

    const payload: DeficiencyNoticeInput = {
      requestId: request!.id,
      reasonCategory: selectedIssues.join(" | "),
      feedbackRemarks: form.getValues("feedbackRemarks"),
    };

    const parsed = deficiencyNoticeSchema.safeParse(payload);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first.path.join(".") as keyof DeficiencyNoticeInput;
      form.setError(path, { type: "manual", message: first.message });
      try {
        form.setFocus(path);
      } catch {
        // Non-focusable checkbox grid still shows border + error message
      }
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await returnRequestDeficiencyAction(parsed.data);

      if (res.success) {
        toast.success("Deficiency Notice Issued", {
          description:
            res.message || "Request returned to office with compliance instructions.",
        });
        setSelectedIssues([]);
        form.reset({ requestId: request!.id, reasonCategory: "", feedbackRemarks: "" });
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error("Notice Failed", {
          description: res.error || "Failed to flag deficiency",
        });
      }
    } catch (err: unknown) {
      toast.error("Notice Error", {
        description:
          err instanceof Error ? err.message : "An unexpected error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setSelectedIssues([]);
          form.reset({ requestId: request.id, reasonCategory: "", feedbackRemarks: "" });
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
              <WarningCircle className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-destructive">
                Return Request to Requesting Office
              </DialogTitle>
              <DialogDescription className="text-xs">
                <span className="font-mono font-semibold text-foreground">
                  {request.requestNumber}
                </span>{" "}
                &bull; {request.requestingOffice.replace(/\s*\([^)]+\)\s*$/, "")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={handleFormSubmit} className="space-y-4 pt-1">
            <FormField
              control={form.control}
              name="reasonCategory"
              render={() => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Select All Areas with Issues{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {visibleIssueOptions.map((opt) => {
                        const checked = selectedIssues.includes(opt.label);
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => toggleIssue(opt.label)}
                            aria-pressed={checked}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                              checked
                                ? "border-destructive bg-destructive/10 text-foreground"
                                : form.formState.errors.reasonCategory
                                  ? "border-destructive/50 bg-card hover:bg-muted/40"
                                  : "border-border bg-card hover:bg-muted/40"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`size-4 rounded border flex items-center justify-center shrink-0 ${
                                  checked
                                    ? "bg-destructive border-destructive text-white"
                                    : "border-muted-foreground/40 bg-background"
                                }`}
                              >
                                {checked && <Check className="size-3" />}
                              </span>
                              <span className="text-xs font-medium truncate">
                                {opt.label}
                              </span>
                            </div>
                            {opt.step !== null && (
                              <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                                Step {opt.step}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="feedbackRemarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    What is Wrong &amp; How to Fix{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Explain what needs to be fixed..."
                      className="text-xs resize-none"
                      rows={4}
                      {...field}
                      onChange={(ev) => {
                        form.clearErrors("feedbackRemarks");
                        field.onChange(ev);
                      }}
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
                <PaperPlaneRight className="size-4" />
                <span>
                  {isSubmitting ? "Returning..." : "Return with Deficiency Notice"}
                </span>
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
