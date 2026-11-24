"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Key, CheckCircle } from "@phosphor-icons/react/dist/ssr";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormData,
} from "@/schemas/login.schema";

interface ForgotPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultIdentifier?: string;
}

/**
 * Password recovery request dialog triggered from LoginForm.
 * Back-end reset delivery / Admin reset approval queue is assigned to classmate handoff (see classmate-todo.md).
 */
export function ForgotPasswordDialog({
  open,
  onOpenChange,
  defaultIdentifier = "",
}: ForgotPasswordDialogProps) {
  const [isSubmitted, setIsSubmitted] = useState(false);

  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onTouched",
    values: {
      identifier: defaultIdentifier,
      remarks: "",
    },
  });
  useSingleFormError(form);

  const { isSubmitting } = form.formState;

  async function onSubmit(data: ForgotPasswordFormData) {
    // TODO (Classmate): Wire to password reset request server action (Admin reset queue or local SMTP token).
    await new Promise((resolve) => setTimeout(resolve, 250));
    setIsSubmitted(true);
    toast.success("Recovery request logged", {
      description: `Verification queued for ${data.identifier}. Contact PGSO System Admin if urgent.`,
    });
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setIsSubmitted(false);
      form.reset({ identifier: defaultIdentifier, remarks: "" });
    }
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-full sm:max-w-md p-0 overflow-hidden border border-border shadow-xl gap-0">
        <DialogHeader className="p-5 pr-12 pb-4 border-b border-border bg-muted/20">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-lg bg-muted border border-border text-muted-foreground flex items-center justify-center shrink-0">
              <Key className="size-4" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                Reset Account Password
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Submit your Employee ID or official email for password recovery.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {isSubmitted ? (
          <div className="p-6 space-y-4 text-xs">
            <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-800 flex items-start gap-3">
              <CheckCircle className="size-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-foreground">
                  Password Reset Request Submitted
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  For on-premise PGSO workstation accounts, your System Administrator or IT Helpdesk will verify your identity and issue a temporary password.
                </p>
              </div>
            </div>
            <DialogFooter className="pt-1">
              <Button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="w-full sm:w-auto h-9 px-4 text-xs font-semibold cursor-pointer"
              >
                Return to Sign In
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="p-5 space-y-4"
              noValidate
            >
              <FormField
                control={form.control}
                name="identifier"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Employee ID or Provincial Email{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={80}
                        placeholder="e.g. EMP-PSWDO-0001 or name@camarinesnorte.gov.ph"
                        className="h-10 text-xs sm:text-sm bg-card border-input"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="remarks"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Department / Contact Note (Optional)
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={2}
                        maxLength={160}
                        placeholder="e.g. PSWDO • Local extension 104"
                        className="text-xs bg-card border-input resize-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  className="h-9 px-4 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 px-4 text-xs font-semibold cursor-pointer"
                >
                  {isSubmitting ? "Submitting..." : "Request Password Reset"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
