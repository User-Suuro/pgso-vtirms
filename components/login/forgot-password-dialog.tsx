"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Key, CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";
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
import { requestPasswordResetAction } from "@/actions/auth.actions";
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
 * Password recovery dialog triggered from LoginForm.
 * Sends a time-limited reset link via Gmail SMTP to the account's registered email.
 */
export function ForgotPasswordDialog({
  open,
  onOpenChange,
  defaultIdentifier = "",
}: ForgotPasswordDialogProps) {
  const [submittedDetails, setSubmittedDetails] = useState<{
    maskedEmail: string;
    expiresMinutes: number;
  } | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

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
    setServerError(null);
    const result = await requestPasswordResetAction(data);

    if (!result.success) {
      if (result.fieldError) {
        form.setError(result.fieldError.field, {
          type: "server",
          message: result.fieldError.message,
        });
        form.setFocus(result.fieldError.field);
      }
      setServerError(
        result.error || "Unable to send the password reset email right now."
      );
      toast.error("Reset request failed", {
        description:
          result.error || "Check your Employee ID or server email settings.",
      });
      return;
    }

    setSubmittedDetails({
      maskedEmail: result.maskedEmail || "your registered email",
      expiresMinutes: result.expiresMinutes || 30,
    });
    toast.success("Reset link sent", {
      description: `Check ${result.maskedEmail || "your email inbox"} within ${result.expiresMinutes || 30} minutes.`,
    });
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSubmittedDetails(null);
      setServerError(null);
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
                We&apos;ll email a one-time reset link to your registered address.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {submittedDetails ? (
          <div className="p-6 space-y-4 text-xs">
            <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-800 flex items-start gap-3">
              <CheckCircle className="size-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-foreground">
                  Reset Link Sent
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  We emailed a password reset link to{" "}
                  <span className="font-semibold text-foreground">
                    {submittedDetails.maskedEmail}
                  </span>
                  . Open it within {submittedDetails.expiresMinutes} minutes to
                  choose a new password. If it isn&apos;t in your inbox, check
                  Spam or Junk.
                </p>
              </div>
            </div>
            <DialogFooter className="pt-1">
              <Button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="w-full sm:w-auto h-10 px-4 text-xs font-semibold cursor-pointer"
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
              {serverError && (
                <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive flex items-start gap-2">
                  <WarningCircle className="size-4 shrink-0 mt-0.5" />
                  <span>{serverError}</span>
                </div>
              )}

              <FormField
                control={form.control}
                name="identifier"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Employee ID or Account Email{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={80}
                        onChange={(e) => {
                          if (serverError) setServerError(null);
                          field.onChange(e.target.value);
                        }}
                        placeholder="e.g. EMP-PSWDO-0001 or yourname@gmail.com"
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
                      Department / Note (Optional)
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
                  className="h-10 px-4 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 px-4 text-xs font-semibold cursor-pointer"
                >
                  {isSubmitting ? "Sending email..." : "Send Reset Link"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
