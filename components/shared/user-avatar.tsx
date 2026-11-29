"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const AVATAR_UPDATED_EVENT = "vtirms:own-avatar-updated";

export function notifyOwnAvatarUpdated(
  syncKey: string | undefined,
  avatarUrl: string | null
) {
  if (typeof window === "undefined" || !syncKey) return;
  window.dispatchEvent(
    new CustomEvent(AVATAR_UPDATED_EVENT, {
      detail: { syncKey, avatarUrl },
    })
  );
}

interface UserAvatarProps {
  name: string;
  avatarText?: string;
  avatarUrl?: string | null;
  syncKey?: string;
  className?: string;
  fallbackClassName?: string;
}

/**
 * Displays a user's uploaded profile picture with graceful fallback to initials
 * and instant cross-component sync when the signed-in user updates their photo.
 */
export function UserAvatar({
  name,
  avatarText,
  avatarUrl,
  syncKey,
  className,
  fallbackClassName,
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [syncedState, setSyncedState] = useState<
    { key: string; url: string | null } | undefined
  >(undefined);

  useEffect(() => {
    if (!syncKey) return;
    const handleUpdate = (event: Event) => {
      const custom = event as CustomEvent<{
        syncKey?: string;
        avatarUrl?: string | null;
      }>;
      if (custom.detail?.syncKey === syncKey) {
        setFailedUrl(null);
        setSyncedState({
          key: syncKey,
          url: custom.detail.avatarUrl ?? null,
        });
      }
    };
    window.addEventListener(AVATAR_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(AVATAR_UPDATED_EVENT, handleUpdate);
  }, [syncKey]);

  const effectiveUrl =
    syncKey && syncedState?.key === syncKey
      ? syncedState.url
      : (avatarUrl ?? null);

  const initials = (avatarText || name || "U").slice(0, 2).toUpperCase();
  const showImage = Boolean(effectiveUrl && failedUrl !== effectiveUrl);

  return (
    <div
      className={cn(
        "rounded-full overflow-hidden flex items-center justify-center shrink-0 font-bold select-none",
        !showImage && (fallbackClassName || "bg-primary text-primary-foreground"),
        className
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={effectiveUrl || ""}
          alt={`${name} profile picture`}
          className="size-full object-cover"
          onError={() => setFailedUrl(effectiveUrl || null)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
