"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  EnvelopeSimple,
  Eye,
  EyeSlash,
  FloppyDisk,
  PaperPlaneTilt,
  CheckCircle,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "@/lib/toast";
import {
  emailSettingsSchema,
  type EmailSettingsFormData,
} from "@/schemas/settings.schema";
import {
  sendTestEmailAction,
  updateEmailSettingsAction,
} from "@/actions/settings.actions";
import type { EmailSettingsSummary } from "@/types/settings.types";

interface EmailSettingsCardProps {
  initialSummary: EmailSettingsSummary;
  adminEmail?: string;
}

export function EmailSettingsCard({
  initialSummary,
  adminEmail,
}: EmailSettingsCardProps) {
  const [summary, setSummary] = useState<EmailSettingsSummary>(initialSummary);
  const [showPassword, setShowPassword] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);

  const form = useForm<EmailSettingsFormData>({
    resolver: zodResolver(emailSettingsSchema),
    defaultValues: {
      smtpUser: initialSummary.smtpUser,
      smtpFromName: initialSummary.smtpFromName,
      smtpPass: "",
    },
  });

  const { isSubmitting } = form.formState;

  async function onSubmit(data: EmailSettingsFormData) {
    const toastId = toast.loading("Saving password reset email settings...");
    try {
      const res = await updateEmailSettingsAction(data);
      toast.dismiss(toastId);
      if (!res.success || !res.summary) {
        toast.error("Failed to Save Email Settings", {
          description: res.error || "Please verify the Gmail address and try again.",
        });
        return;
      }

      setSummary(res.summary);
      form.setValue("smtpPass", "");
      toast.success("Password Reset Email Updated", {
        description: `Outgoing password reset emails will now use ${res.summary.smtpUser}.`,
      });
    } catch (err) {
      toast.dismiss(toastId);
      toast.error("Save Error", {
        description:
          err instanceof Error ? err.message : "Unexpected error saving email settings.",
      });
    }
  }

  async function handleSendTest() {
    setIsSendingTest(true);
    const toastId = toast.loading("Sending test email via Gmail SMTP...");
    try {
      const res = await sendTestEmailAction(adminEmail || summary.smtpUser);
      toast.dismiss(toastId);
      if (res.success) {
        toast.success("Test Email Delivered", {
          description: `Verification email sent to ${res.sentTo}.`,
        });
      } else {
        toast.error("Test Email Failed", {
          description:
            res.error ||
            "Make sure the 16-character Google App Password matches the configured Gmail account.",
        });
      }
    } finally {
      setIsSendingTest(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
            <EnvelopeSimple className="size-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Password Reset Sender Email (Gmail SMTP)
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Configure the official PGSO Gmail account used to send Forgot Password reset links.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border shrink-0 self-start sm:self-auto ${
            summary.hasPassword
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
              : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25"
          }`}
        >
          {summary.hasPassword ? (
            <>
              <CheckCircle className="size-3.5" />
              <span>SMTP Ready</span>
            </>
          ) : (
            <>
              <WarningCircle className="size-3.5" />
              <span>App Password Needed</span>
            </>
          )}
        </span>
      </div>

      <div className="px-4 sm:px-6 pt-6 pb-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="smtpUser"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Official Sender Gmail Address <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        placeholder="e.g. pgso.camnorte20@gmail.com"
                        className="h-10 text-xs bg-background"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="smtpFromName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">
                      Sender Display Name <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="text"
                        placeholder="e.g. PGSO-VTIRMS"
                        className="h-10 text-xs bg-background"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="smtpPass"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Gmail App Password (16 Characters)
                  </FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        {...field}
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder={
                          summary.hasPassword
                            ? "Saved on server — leave blank to keep current App Password"
                            : "Enter 16-character Google App Password"
                        }
                        className="h-10 pr-10 text-xs bg-background font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer p-1"
                      >
                        {showPassword ? (
                          <EyeSlash className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                  </FormControl>
                  <p className="text-[11px] text-muted-foreground">
                    Note: When switching to a different Gmail account, enter the 16-character Google App Password generated from that account&apos;s Google Security settings.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSendingTest || isSubmitting || !summary.hasPassword}
                onClick={handleSendTest}
                className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <PaperPlaneTilt className="size-4 text-primary" />
                <span>{isSendingTest ? "Sending Test..." : "Send Test Email"}</span>
              </Button>

              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <FloppyDisk className="size-4" />
                <span>{isSubmitting ? "Saving..." : "Save Email Settings"}</span>
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
