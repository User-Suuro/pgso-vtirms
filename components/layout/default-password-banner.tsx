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

  return (
    <>
      <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 sm:px-6 py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 min-w-0">
            <ShieldWarning className="size-4 shrink-0" />
            <p className="font-medium">
              <span className="font-bold">Security Reminder:</span> Your account is still using the default provisioned password. Update it in Profile Settings to protect your provincial credentials.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setModalOpen(true)}
              className="h-8 px-3 gap-2 text-xs font-bold border-amber-500/40 bg-card hover:bg-amber-500/10 text-amber-900 dark:text-amber-200 cursor-pointer"
            >
              <Key className="size-4" />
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

      <ProfileContactModal
        user={user}
        open={modalOpen}
        onOpenChange={setModalOpen}
        defaultTab="password"
      />
    </>
  );
}
