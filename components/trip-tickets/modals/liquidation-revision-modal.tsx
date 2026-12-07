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
  returnLiquidationRevisionSchema,
  type ReturnLiquidationRevisionInput,
} from "@/schemas/trip-ticket.schema";
import { returnLiquidationRevisionAction } from "@/actions/trip-ticket.actions";
import { LIQUIDATION_REVISION_OPTIONS } from "@/lib/deficiency-issues";

interface LiquidationRevisionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tripTicketId: number;
  tripTicketNumber: string;
  requestingOffice: string;
  hasFuelRis: boolean;
  onSuccess?: () => void;
}

export function LiquidationRevisionModal({
  open,
  onOpenChange,
  tripTicketId,
  tripTicketNumber,
  requestingOffice,
  hasFuelRis,
  onSuccess,
}: LiquidationRevisionModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedIssues, setSelectedIssues] = useState<string[]>([]);

  const visibleOptions = LIQUIDATION_REVISION_OPTIONS.filter(
    (opt) => !opt.requiresFuelRis || hasFuelRis
  );

  const form = useForm<ReturnLiquidationRevisionInput>({
    resolver: zodResolver(returnLiquidationRevisionSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    defaultValues: {
      tripTicketId,
      reasonCategory: "",
      feedbackRemarks: "",
    },
  });
  useSingleFormError(form);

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

    const payload: ReturnLiquidationRevisionInput = {
      tripTicketId,
      reasonCategory: selectedIssues.join(" | "),
      feedbackRemarks: form.getValues("feedbackRemarks"),
    };

    const parsed = returnLiquidationRevisionSchema.safeParse(payload);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first.path.join(".") as keyof ReturnLiquidationRevisionInput;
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
      const res = await returnLiquidationRevisionAction(parsed.data);
      if (res.success) {
        toast.success("Liquidation Returned to RO", {
          description:
            res.message || "Requesting Office has been notified to revise and resubmit.",
        });
        setSelectedIssues([]);
        form.reset({ tripTicketId, reasonCategory: "", feedbackRemarks: "" });
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error("Return Failed", {
          description: res.error || "Could not return liquidation for revision.",
        });
      }
    } catch (err: unknown) {
      toast.error("Return Error", {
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
          form.reset({ tripTicketId, reasonCategory: "", feedbackRemarks: "" });
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
              <WarningCircle className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-destructive">
                Return Liquidation to Requesting Office
              </DialogTitle>
              <DialogDescription className="text-xs">
                <span className="font-mono font-semibold text-foreground">
                  {tripTicketNumber}
                </span>{" "}
                &bull; {requestingOffice}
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
                    Which part needs correction?{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {visibleOptions.map((opt) => {
                        const checked = selectedIssues.includes(opt.label);
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => toggleIssue(opt.label)}
                            aria-pressed={checked}
                            className={`flex items-center gap-2 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                              checked
                                ? "border-destructive bg-destructive/10 text-foreground"
                                : form.formState.errors.reasonCategory
                                  ? "border-destructive/50 bg-card hover:bg-muted/40"
                                  : "border-border bg-card hover:bg-muted/40"
                            }`}
                          >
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
                    Revision Instructions for RO{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Explain clearly what RO needs to correct or re-attach before resubmitting..."
                      className="text-xs"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        form.clearErrors("feedbackRemarks");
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
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="h-9 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={isSubmitting}
                className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <PaperPlaneRight className="size-4" />
                <span>{isSubmitting ? "Returning..." : "Send Revision Notice"}</span>
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
