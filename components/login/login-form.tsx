"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Eye, EyeSlash, WarningCircle } from "@phosphor-icons/react/dist/ssr";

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
import { ForgotPasswordDialog } from "@/components/login/forgot-password-dialog";
import { loginSchema, type LoginFormData } from "@/schemas/login.schema";
import { loginAction } from "@/actions/auth.actions";
import {
  useRememberedCredentials,
  saveRememberedCredentials,
} from "@/lib/user-preferences";
import {
  startRouteProgress,
  completeRouteProgress,
} from "@/components/layout/progressive-loading-bar";

interface LoginFormProps {
  initialRememberedUsername?: string;
  deactivatedNotice?: boolean;
}

export function LoginForm({
  initialRememberedUsername = "",
  deactivatedNotice = false,
}: LoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [forgotDefaultId, setForgotDefaultId] = useState("");
  const [serverError, setServerError] = useState<string | null>(
    deactivatedNotice
      ? "Your session ended because this account was deactivated by System Administrator."
      : null
  );
  const [isRedirecting, setIsRedirecting] = useState(false);
  const remembered = useRememberedCredentials();
  const [userToggledRemember, setUserToggledRemember] = useState<boolean | null>(null);

  const effectiveRememberedUsername =
    remembered.username || initialRememberedUsername;
  const hasServerOrLocalRemember =
    remembered.rememberMe || Boolean(initialRememberedUsername);
  const rememberMe = userToggledRemember ?? hasServerOrLocalRemember;

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      username: initialRememberedUsername,
      password: "",
    },
  });
  useSingleFormError(form);

  // Ensure route progress and bfcache navigation are cleanly handled
  useEffect(() => {
    completeRouteProgress();

    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setIsRedirecting(false);
        completeRouteProgress();
        form.setValue("password", "");
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [form]);

  // Safety timeout: Re-enable the login button if redirect takes longer than 8 seconds
  useEffect(() => {
    if (!isRedirecting) return;
    const timer = setTimeout(() => {
      setIsRedirecting(false);
      completeRouteProgress();
    }, 8000);
    return () => clearTimeout(timer);
  }, [isRedirecting]);

  // Restore remembered username in form fields safely without overwriting user edits
  useEffect(() => {
    if (
      hasServerOrLocalRemember &&
      effectiveRememberedUsername &&
      !form.getFieldState("username").isDirty &&
      !form.getValues("username")
    ) {
      form.setValue("username", effectiveRememberedUsername, {
        shouldDirty: false,
        shouldValidate: false,
      });
    }
  }, [form, hasServerOrLocalRemember, effectiveRememberedUsername]);

  const { isSubmitting } = form.formState;

  async function handleSubmit(data: LoginFormData) {
    setServerError(null);

    const toastId = toast.loading("Signing in...", {
      description: "Authenticating credentials...",
    });

    try {
      const result = await loginAction(data, { rememberMe });

      if (!result.success) {
        toast.dismiss(toastId);
        completeRouteProgress();
        if (result.fieldError) {
          form.setError(result.fieldError.field, {
            type: "server",
            message: result.fieldError.message,
          });
          form.setFocus(result.fieldError.field);
        }
        setServerError(result.error || "Authentication failed. Please verify credentials.");
        toast.error("Sign in failed", {
          description: result.error || "Please verify your username and password.",
        });
        return;
      }

      // Persist or clear credentials preference based on checkbox
      saveRememberedCredentials(data.username, rememberMe);

      setIsRedirecting(true);
      startRouteProgress();
      toast.dismiss(toastId);

      const destination =
        result.user?.role === "ttp"
          ? "/trip-tickets"
          : result.user?.role === "driver"
            ? "/driver"
            : result.user?.role === "admin" ||
                result.user?.role === "irp" ||
                result.user?.role === "ro" ||
                result.user?.role === "go"
              ? "/dashboard"
              : "/unauthorized";

      // Store flash toast in sessionStorage with timestamp so if the page unloads or reloads,
      // the welcome toast will always be displayed on the destination page
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(
            "vtirms_flash_toast",
            JSON.stringify({
              type: "success",
              message: "Welcome back!",
              description: `Signed in as ${result.user?.fullName} (${result.user?.role.toUpperCase()})`,
              id: "welcome-back-toast",
              timestamp: Date.now(),
            })
          );
        } catch {}
      }

      toast.success("Welcome back!", {
        id: "welcome-back-toast",
        description: `Signed in as ${result.user?.fullName} (${result.user?.role.toUpperCase()})`,
        duration: 5000,
      });

      window.location.assign(destination);
    } catch (err) {
      setIsRedirecting(false);
      completeRouteProgress();
      toast.dismiss(toastId);
      toast.error("Sign In Error", {
        description:
          err instanceof Error
            ? err.message
            : "An unexpected network or server error occurred.",
      });
    }
  }

  return (
    <>
      <Card className="w-full max-w-sm sm:max-w-md bg-card border border-border shadow-xs rounded-2xl p-6 sm:p-8">
        <CardContent className="p-0 space-y-6">
          <div className="text-center space-y-2.5">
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
                Sign in to PGSO-VTIRMS
              </h1>
              <p className="text-xs text-muted-foreground">
                Camarines Norte · Provincial General Services Office
              </p>
            </div>
          </div>

        {serverError && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive flex items-center gap-2">
            <WarningCircle className="size-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <Form {...form}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit(
                (data) => handleSubmit(data),
                (errors) => {
                  const errorKeys = Object.keys(errors) as (keyof LoginFormData)[];
                  if (errorKeys.length > 0) {
                    const firstKey = errorKeys[0];
                    const firstError = errors[firstKey]?.message || "Please check login fields.";
                    toast.warning("Incomplete Credentials", {
                      description: String(firstError),
                    });
                    form.setFocus(firstKey);
                  }
                }
              )(e);
            }}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Username or Employee ID <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="text"
                      inputMode="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={120}
                      autoComplete="username"
                      placeholder="e.g. admin or EMP-ADMIN-0001"
                      onKeyDown={(e) => {
                        if (e.key === " ") {
                          e.preventDefault();
                        }
                      }}
                      onChange={(e) => {
                        field.onChange(e.target.value.replace(/\s+/g, ""));
                      }}
                      className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel>
                    Password <span className="text-destructive">*</span>
                  </FormLabel>
                  <div className="relative flex items-center">
                    <FormControl>
                      <Input
                        {...field}
                        type={showPassword ? "text" : "password"}
                        maxLength={128}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        aria-invalid={fieldState.invalid}
                        className="h-10 pl-3 pr-12 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                      />
                    </FormControl>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="absolute right-0 top-0 z-20 h-10 w-10 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors touch-manipulation rounded-r-lg"
                    >
                      {showPassword ? (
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

            <div className="flex items-center justify-between pt-1 pb-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => {
                    const nextChecked = e.target.checked;
                    setUserToggledRemember(nextChecked);
                    if (!nextChecked) {
                      saveRememberedCredentials("", false);
                    } else {
                      const currentUsername = form.getValues("username").trim();
                      if (currentUsername) {
                        saveRememberedCredentials(currentUsername, true);
                      }
                    }
                  }}
                  className="size-4 rounded border-input bg-card text-primary accent-primary focus:ring-primary/30 cursor-pointer"
                />
                <span className="text-xs text-muted-foreground font-medium hover:text-foreground transition-colors">
                  Remember me
                </span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setForgotDefaultId(form.getValues("username") || "");
                  setIsForgotOpen(true);
                }}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting || isRedirecting}
              className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg shadow-2xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {isRedirecting
                ? "Entering System..."
                : isSubmitting
                ? "Signing in..."
                : "Sign in"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>

    <ForgotPasswordDialog
      open={isForgotOpen}
      onOpenChange={setIsForgotOpen}
      defaultIdentifier={forgotDefaultId}
    />
    </>
  );
}
