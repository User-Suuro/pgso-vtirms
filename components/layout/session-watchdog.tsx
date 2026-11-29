"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { toast } from "@/lib/toast";

/**
 * Monitors active session validity across navigation, tab focus, and background polling.
 * Immediately signs out and redirects to the login screen if an administrator deactivates the account.
 */
export function SessionWatchdog() {
  const pathname = usePathname();
  const isRedirectingRef = useRef(false);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      if (!active || isRedirectingRef.current) return;
      try {
        const res = await fetch("/api/auth/session", {
          method: "GET",
          cache: "no-store",
        });

        if (!active || isRedirectingRef.current) return;

        if (res.status === 401) {
          let reason = "unauthenticated";
          try {
            const payload = (await res.json()) as { reason?: string };
            if (payload?.reason) reason = payload.reason;
          } catch {
            // Ignore malformed response body
          }

          isRedirectingRef.current = true;
          toast.error(
            reason === "deactivated"
              ? "Account Deactivated"
              : "Session Expired",
            {
              description:
                reason === "deactivated"
                  ? "Your account was deactivated by System Administrator."
                  : "Please sign in again to continue.",
            }
          );

          const redirectUrl =
            reason === "deactivated" ? "/?deactivated=1" : "/";
          window.location.assign(redirectUrl);
        }
      } catch {
        // Ignore transient offline errors
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void verifySession();
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    const intervalId = window.setInterval(verifySession, 30_000);

    return () => {
      active = false;
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [pathname]);

  return null;
}
