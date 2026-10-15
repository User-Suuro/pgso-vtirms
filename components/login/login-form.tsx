"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, AlertCircle } from "lucide-react";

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
import { loginSchema, type LoginFormData } from "@/schemas/login.schema";
import { loginAction } from "@/actions/auth.actions";
import {
  useRememberedCredentials,
  saveRememberedCredentials,
} from "@/lib/user-preferences";

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const remembered = useRememberedCredentials();
  const [userToggledRemember, setUserToggledRemember] = useState<boolean | null>(null);

  const rememberMe = userToggledRemember ?? remembered.rememberMe;

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues: {
      username: "",
      password: "",
    },
  });

  // Restore remembered username in form fields safely
  useEffect(() => {
    if (remembered.rememberMe && remembered.username) {
      form.setValue("username", remembered.username);
    }
  }, [form, remembered.rememberMe, remembered.username]);

  const { isSubmitting } = form.formState;

  async function handleSubmit(data: LoginFormData) {
    setServerError(null);

    const result = await loginAction(data);

    if (!result.success) {
      if (result.fieldError) {
        form.setError(result.fieldError.field, {
          type: "server",
          message: result.fieldError.message,
        });
      }
      setServerError(result.error || "Authentication failed. Please verify credentials.");
      toast.error("Sign in failed", {
        description: result.error || "Please verify your username and password.",
      });
      return;
    }

    // Persist or clear credentials preference based on checkbox
    saveRememberedCredentials(data.username, rememberMe);

    toast.success("Welcome back!", {
      description: `Signed in as ${result.user?.fullName} (${result.user?.role.toUpperCase()})`,
    });

    if (result.user?.role === "admin" || result.user?.role === "irp") {
      window.location.href = "/dashboard";
    } else {
      window.location.href = "/unauthorized";
    }
  }

  return (
    <Card className="w-full max-w-sm sm:max-w-md bg-card border-border shadow-md rounded-2xl p-6 sm:p-8">
      <CardContent className="p-0 space-y-6">
        <div className="text-center space-y-2">
          <div className="size-16 rounded-full bg-white border border-border p-1 flex items-center justify-center mx-auto shadow-xs overflow-hidden">
            <Image
              src="/logo.svg"
              alt="PGSO Provincial Seal"
              width={56}
              height={56}
              className="size-full object-contain"
              priority
            />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-bold text-foreground tracking-tight">
              PGSO-VTIRMS
            </h1>
            <p className="text-xs text-muted-foreground font-medium">
              Camarines Norte · Provincial General Services Office
            </p>
          </div>
        </div>

        {serverError && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <Form {...form}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit(
                (data) => {
                  console.log("[LoginForm] Validated, invoking handleSubmit:", data);
                  return handleSubmit(data);
                },
                (errors) => {
                  console.warn("[LoginForm] Form validation failed:", errors);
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
                      autoComplete="username"
                      placeholder="e.g. admin or EMP-ADMIN-0001"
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
                  <FormControl>
                    <div className="relative flex items-center">
                      <Input
                        {...field}
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        aria-invalid={fieldState.invalid}
                        className="h-10 pl-3 pr-10 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-0 h-10 w-10 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex items-center justify-between pt-1 pb-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setUserToggledRemember(e.target.checked)}
                  className="size-4 rounded border-input bg-card text-primary accent-primary focus:ring-primary/30 cursor-pointer"
                />
                <span className="text-xs text-muted-foreground font-medium hover:text-foreground transition-colors">
                  Remember me
                </span>
              </label>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-lg shadow-sm cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {isSubmitting ? "Signing in..." : "Log in"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
