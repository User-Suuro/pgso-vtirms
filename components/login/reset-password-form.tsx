"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import {
  CheckCircle,
  Eye,
  EyeSlash,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "@/lib/toast";
import { resetPasswordWithTokenAction } from "@/actions/auth.actions";
import {
  resetPasswordSchema,
  type ResetPasswordFormData,
} from "@/schemas/login.schema";

interface ResetPasswordFormProps {
  token: string;
  isValid: boolean;
  fullName?: string;
  employeeId?: string;
  invalidReason?: string;
}

/**
 * Self-service password reset form rendered from an emailed reset link.
 */
export function ResetPasswordForm({
  token,
  isValid,
  fullName,
  employeeId,
  invalidReason,
}: ResetPasswordFormProps) {
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);

  const form = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onTouched",
    defaultValues: {
      token,
      newPassword: "",
      confirmPassword: "",
    },
  });
  useSingleFormError(form);

  const { isSubmitting } = form.formState;

  async function onSubmit(data: ResetPasswordFormData) {
    setServerError(null);
    const result = await resetPasswordWithTokenAction(data);

    if (!result.success) {
      if (result.fieldError) {
        form.setError(result.fieldError.field, {
          type: "server",
          message: result.fieldError.message,
        });
        form.setFocus(result.fieldError.field);
      }
      setServerError(result.error || "Unable to reset your password.");
      toast.error("Password reset failed", {
        description: result.error || "Please verify your new password.",
      });
      return;
    }

    setIsCompleted(true);
    toast.success("Password updated", {
      description: "You can now sign in using your new password.",
    });
  }

  return (
    <Card className="w-full max-w-sm sm:max-w-md bg-card border border-border shadow-xs rounded-2xl p-6 sm:p-8">
      <CardContent className="p-0 space-y-6">
        <div className="text-center space-y-3">
          <div className="size-14 rounded-full bg-card border border-border p-1.5 flex items-center justify-center mx-auto shadow-2xs overflow-hidden">
            <Image
              src="/logo.svg"
              alt="PGSO Provincial Seal"
              width={52}
              height={52}
              className="size-full object-contain"
              priority
            />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-bold text-foreground tracking-tight">
              {isCompleted ? "Password Updated" : "Set a New Password"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {(isCompleted || isValid) && fullName
                ? `${fullName} · ${employeeId}`
                : "Camarines Norte · Provincial General Services Office"}
            </p>
          </div>
        </div>

        {isCompleted ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs text-emerald-800 flex items-start gap-3">
              <CheckCircle className="size-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-foreground">
                  Password Updated Successfully
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  Your PGSO-VTIRMS password has been changed. Return to the sign
                  in page to access your account.
                </p>
              </div>
            </div>
            <Link href="/" className="block">
              <Button
                type="button"
                className="w-full h-10 font-semibold rounded-lg cursor-pointer"
              >
                Sign In with New Password
              </Button>
            </Link>
          </div>
        ) : !isValid ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-xs text-destructive flex items-start gap-3">
              <WarningCircle className="size-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Reset Link Unavailable</p>
                <p className="leading-relaxed">
                  {invalidReason ||
                    "This password reset link is invalid or has expired."}
                </p>
              </div>
            </div>
            <Link href="/" className="block">
              <Button
                type="button"
                className="w-full h-10 font-semibold rounded-lg cursor-pointer"
              >
                Back to Sign In
              </Button>
            </Link>
          </div>
        ) : (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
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
                name="newPassword"
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormLabel>
                      New Password <span className="text-destructive">*</span>
                    </FormLabel>
                    <div className="relative flex items-center">
                      <FormControl>
                        <Input
                          {...field}
                          type={showNewPassword ? "text" : "password"}
                          maxLength={128}
                          autoComplete="new-password"
                          placeholder="At least 8 characters"
                          aria-invalid={fieldState.invalid}
                          className="h-10 pl-3 pr-12 text-xs sm:text-sm bg-card border-input rounded-lg"
                        />
                      </FormControl>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={
                          showNewPassword ? "Hide password" : "Show password"
                        }
                        aria-pressed={showNewPassword}
                        className="absolute right-0 top-0 z-20 h-10 w-10 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors touch-manipulation rounded-r-lg"
                      >
                        {showNewPassword ? (
                          <EyeSlash className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormLabel>
                      Confirm New Password{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <div className="relative flex items-center">
                      <FormControl>
                        <Input
                          {...field}
                          type={showConfirmPassword ? "text" : "password"}
                          maxLength={128}
                          autoComplete="new-password"
                          placeholder="Re-enter your new password"
                          aria-invalid={fieldState.invalid}
                          className="h-10 pl-3 pr-12 text-xs sm:text-sm bg-card border-input rounded-lg"
                        />
                      </FormControl>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword ? "Hide password" : "Show password"
                        }
                        aria-pressed={showConfirmPassword}
                        className="absolute right-0 top-0 z-20 h-10 w-10 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors touch-manipulation rounded-r-lg"
                      >
                        {showConfirmPassword ? (
                          <EyeSlash className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg shadow-2xs cursor-pointer transition-colors"
              >
                {isSubmitting ? "Saving password..." : "Update Password"}
              </Button>

              <div className="text-center pt-1">
                <Link
                  href="/"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Back to Sign In
                </Link>
              </div>
            </form>
          </Form>
        )}
      </CardContent>
    </Card>
  );
}
