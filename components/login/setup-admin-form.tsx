"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { Eye, EyeSlash, ShieldCheck, WarningCircle } from "@phosphor-icons/react/dist/ssr";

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
import {
  setupAdminSchema,
  type SetupAdminFormData,
} from "@/schemas/setup-admin.schema";
import { setupInitialAdminAction } from "@/actions/auth.actions";

function saveSetupAdminFlashToast(fullName: string) {
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(
        "vtirms_flash_toast",
        JSON.stringify({
          type: "success",
          message: "System Initialized!",
          description: `Super Administrator ${fullName} has been configured.`,
          id: "setup-admin-toast",
          timestamp: Date.now(),
        })
      );
    } catch {}
  }
}

export function SetupAdminForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<SetupAdminFormData>({
    resolver: zodResolver(setupAdminSchema),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      employeeId: "",
      email: "",
      contactNumber: "",
      capitolOffice: "Provincial General Services Office (PGSO)",
      password: "",
      confirmPassword: "",
    },
  });
  useSingleFormError(form);

  const { isSubmitting } = form.formState;

  function onInvalid(errors: FieldErrors<SetupAdminFormData>) {
    const errorKeys = Object.keys(errors) as (keyof SetupAdminFormData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please complete all required setup fields.";
      toast.warning("Incomplete Setup Form", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  async function handleSubmit(data: SetupAdminFormData) {
    setServerError(null);

    const toastId = toast.loading("Initializing system...", {
      description: "Setting up Super Administrator account...",
    });

    try {
      const result = await setupInitialAdminAction(data);

      if (!result.success) {
        toast.dismiss(toastId);
        if (result.fieldError) {
          form.setError(result.fieldError.field, {
            type: "server",
            message: result.fieldError.message,
          });
          form.setFocus(result.fieldError.field);
        }
        setServerError(
          result.error || "Failed to initialize Super Admin account."
        );
        toast.error("Initialization Failed", {
          description:
            result.error || "Please verify all required setup fields.",
        });
        return;
      }

      toast.dismiss(toastId);
      saveSetupAdminFlashToast(result.user?.fullName || "Administrator");
      toast.success("System Initialized!", {
        id: "setup-admin-toast",
        description: `Super Administrator ${result.user?.fullName} has been configured.`,
      });

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toast.dismiss(toastId);
      toast.error("Initialization Error", {
        description:
          err instanceof Error
            ? err.message
            : "An unexpected error occurred during system setup.",
      });
    }
  }

  return (
    <Card className="w-full max-w-md sm:max-w-lg bg-card border border-border shadow-xs rounded-2xl p-6 sm:p-8">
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
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
              <ShieldCheck className="size-3.5" />
              <span>Initial System Setup</span>
            </div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">
              Create Super Administrator
            </h1>
            <p className="text-xs text-muted-foreground">
              No administrator account exists yet. Configure the initial PGSO Super Admin account.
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
              form.handleSubmit(handleSubmit, onInvalid)(e);
            }}
            className="space-y-4"
            noValidate
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Full Name <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="text"
                        maxLength={60}
                        placeholder="e.g. Juan D. Dela Cruz"
                        className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="employeeId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Employee ID <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="text"
                        maxLength={30}
                        placeholder="EMP-ADMIN-0001"
                        className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Official Email <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        maxLength={80}
                        autoComplete="email"
                        placeholder="admin@camarinesnorte.gov.ph"
                        className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contactNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Contact Number <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="tel"
                        maxLength={20}
                        placeholder="0919-552-0001"
                        className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="capitolOffice"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Provincial Office <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="text"
                      readOnly
                      className="h-10 px-3 text-xs sm:text-sm bg-muted text-muted-foreground border-input rounded-lg"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                          autoComplete="new-password"
                          placeholder="Min. 8 chars"
                          aria-invalid={fieldState.invalid}
                          className="h-10 pl-3 pr-12 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                        />
                      </FormControl>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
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

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormLabel>
                      Confirm Password <span className="text-destructive">*</span>
                    </FormLabel>
                    <div className="relative flex items-center">
                      <FormControl>
                        <Input
                          {...field}
                          type={showConfirmPassword ? "text" : "password"}
                          maxLength={128}
                          autoComplete="new-password"
                          placeholder="Repeat password"
                          aria-invalid={fieldState.invalid}
                          className="h-10 pl-3 pr-12 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                        />
                      </FormControl>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() =>
                          setShowConfirmPassword((prev) => !prev)
                        }
                        aria-label={
                          showConfirmPassword
                            ? "Hide password"
                            : "Show password"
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
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg shadow-2xs cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {isSubmitting
                ? "Creating Administrator Account..."
                : "Initialize System & Set as Super Admin"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
