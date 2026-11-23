"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { ShieldWarning, SignIn, ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { logoutAction } from "@/actions/auth.actions";
import { cn } from "cn";

interface UnauthorizedViewProps {
  isAuthenticated?: boolean;
  userRole?: string;
}

export function UnauthorizedView({
  isAuthenticated = false,
  userRole,
}: UnauthorizedViewProps) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const isDashboardRole =
    userRole === "admin" ||
    userRole === "irp" ||
    userRole === "ro" ||
    userRole === "go";
  const targetUrl = !isAuthenticated
    ? "/"
    : isDashboardRole
      ? "/dashboard"
      : userRole === "ttp"
        ? "/trip-tickets"
        : "/";

  const buttonLabel = !isAuthenticated
    ? "Go back to login"
    : isDashboardRole
      ? "Return to Dashboard"
      : userRole === "ttp"
        ? "Return to Trip Tickets"
        : isSigningOut
          ? "Signing out..."
          : "Sign out & return to login";

  async function handleSignOutAndReturn() {
    setIsSigningOut(true);
    try {
      await logoutAction();
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="w-full max-w-lg mx-auto space-y-6 text-center">
      {/* Provincial Seal & Header */}
      <div className="flex items-center justify-center gap-3">
        <div className="size-10 rounded-full bg-white flex items-center justify-center p-1 shadow-xs border border-border">
          <Image
            src="/logo.svg"
            alt="PGSO Provincial Seal"
            width={32}
            height={32}
            className="size-full object-contain"
          />
        </div>
        <div className="text-left">
          <p className="text-xs font-bold tracking-wider uppercase text-primary">
            Provincial Government of Camarines Norte
          </p>
          <p className="text-xs text-muted-foreground font-medium">
            Provincial General Services Office (PGSO)
          </p>
        </div>
      </div>

      <Card className="border-border bg-card shadow-sm p-6 sm:p-8">
        <CardContent className="p-0 flex flex-col items-center gap-4">
          <Badge
            variant="outline"
            className="font-mono text-xs px-3 py-1 font-bold text-destructive border-destructive/30 bg-destructive/5"
          >
            {isAuthenticated ? "Access Restricted" : "Authentication Required"}
          </Badge>

          <div className="size-16 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center border border-destructive/20 shadow-xs">
            <ShieldWarning className="size-8" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {isAuthenticated ? "Unauthorized Access" : "Session Expired"}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
              {isAuthenticated
                ? "You do not have the required permissions to view or interact with this section of the provincial portal."
                : "You are not currently signed in or your session has ended. Please log in with your provincial credentials to access the portal."}
            </p>
          </div>

          <div className="flex items-center justify-center w-full pt-2">
            {isAuthenticated && targetUrl === "/" ? (
              <Button
                type="button"
                onClick={handleSignOutAndReturn}
                disabled={isSigningOut}
                className="w-full sm:w-auto h-10 px-6 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm shadow-sm cursor-pointer"
              >
                <SignIn className="size-4" />
                <span>{buttonLabel}</span>
              </Button>
            ) : (
              <Link
                href={targetUrl}
                className={cn(
                  buttonVariants({ variant: "default", size: "default" }),
                  "w-full sm:w-auto h-10 px-6 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs sm:text-sm shadow-sm cursor-pointer"
                )}
              >
                {!isAuthenticated ? (
                  <SignIn className="size-4" />
                ) : (
                  <ArrowLeft className="size-4" />
                )}
                <span>{buttonLabel}</span>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
