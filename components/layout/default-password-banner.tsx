"use client";

import { useState, useSyncExternalStore } from "react";
import { Key, ShieldWarning, X } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { ProfileContactModal } from "@/components/layout/profile-contact-modal";
import type { TopHeaderUser } from "@/types/dashboard.types";

interface DefaultPasswordBannerProps {
  user: TopHeaderUser;
}

const DISMISS_STORAGE_PREFIX = "vtirms_dismiss_default_pw_";

function subscribeDismiss(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

export function DefaultPasswordBanner({ user }: DefaultPasswordBannerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [localDismissed, setLocalDismissed] = useState(false);

  const userKey = user.employeeId || user.email || user.name;
  const storageKey = `${DISMISS_STORAGE_PREFIX}${userKey}`;

  const storedDismissed = useSyncExternalStore(
    subscribeDismiss,
    () => {
      if (typeof window === "undefined") return false;
      try {
        return window.sessionStorage.getItem(storageKey) === "1";
      } catch {
        return false;
      }
    },
    () => false
  );

  if (!user.isUsingDefaultPassword || localDismissed || storedDismissed) {
    return null;
  }

  const handleDismiss = () => {
    setLocalDismissed(true);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        // Ignore private browsing storage restrictions
      }
    }
  };

  const isDriver = user.roleKey === "driver";

  return (
    <>
      {isDriver ? (
        <div className="px-4 sm:px-6 pt-3 print:hidden">
          <div className="max-w-7xl mx-auto rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs shadow-2xs">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="size-8 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <ShieldWarning className="size-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="font-bold text-amber-900 dark:text-amber-200 truncate">
                  Using default password
                </p>
                <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 truncate">
                  Set a personal password for security
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setModalOpen(true)}
                className="h-8 px-3 gap-1.5 text-xs font-bold border-amber-500/40 bg-card hover:bg-amber-500/10 text-amber-900 dark:text-amber-200 cursor-pointer"
              >
                <Key className="size-3.5" />
                <span>Update</span>
              </Button>

              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dismiss password reminder"
                className="size-8 rounded-lg flex items-center justify-center text-amber-800/70 hover:text-amber-900 hover:bg-amber-500/15 dark:text-amber-300 cursor-pointer transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 sm:px-6 py-2 print:hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 min-w-0 flex-1">
              <ShieldWarning className="size-4 shrink-0" />
              <p className="font-medium leading-snug">
                <span className="font-bold">Security Reminder:</span> Your account is still using the default password. Update it to protect your credentials.
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setModalOpen(true)}
                className="h-8 px-3 gap-1.5 text-xs font-bold border-amber-500/40 bg-card hover:bg-amber-500/10 text-amber-900 dark:text-amber-200 cursor-pointer"
              >
                <Key className="size-3.5" />
                <span>Change Password</span>
              </Button>

              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dismiss password reminder"
                className="size-8 rounded-md flex items-center justify-center text-amber-800/70 hover:text-amber-900 hover:bg-amber-500/10 dark:text-amber-300 cursor-pointer transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <ProfileContactModal
        user={user}
        open={modalOpen}
        onOpenChange={setModalOpen}
        defaultTab="password"
      />
    </>
  );
}
