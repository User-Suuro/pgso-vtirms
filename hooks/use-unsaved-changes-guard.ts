"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

interface UseUnsavedChangesGuardOptions {
  hasUnsavedChanges: boolean;
  currentPath: string;
  onDiscard: () => void;
}

/**
 * Intercepts browser unloads and in-app link clicks when a form has unsaved edits,
 * prompting with a consistent "Discard & Leave" modal and resetting bypass flags reliably.
 */
export function useUnsavedChangesGuard({
  hasUnsavedChanges,
  currentPath,
  onDiscard,
}: UseUnsavedChangesGuardOptions) {
  const router = useRouter();
  const pathname = usePathname();
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);
  const allowLeaveRef = useRef(false);

  // Re-arm the guard whenever the route is active or the user starts editing again
  useEffect(() => {
    allowLeaveRef.current = false;
  }, [pathname]);

  useEffect(() => {
    if (hasUnsavedChanges) {
      allowLeaveRef.current = false;
    }
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (allowLeaveRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    const handleCaptureClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute("download") || anchor.target === "_blank") return;

      const hrefAttr = anchor.getAttribute("href") || "";
      if (
        !hrefAttr ||
        hrefAttr.startsWith("#") ||
        hrefAttr.startsWith("mailto:") ||
        hrefAttr.startsWith("tel:")
      ) {
        return;
      }

      let destPath = hrefAttr;
      try {
        const parsedUrl = new URL(anchor.href, window.location.origin);
        if (parsedUrl.origin !== window.location.origin) return;
        destPath = `${parsedUrl.pathname}${parsedUrl.search}`;
      } catch {
        // Fallback to hrefAttr
      }

      if (hasUnsavedChanges && !allowLeaveRef.current) {
        e.preventDefault();
        e.stopPropagation();
        setPendingNavHref(destPath);
        setDiscardDialogOpen(true);
        return;
      }

      if (destPath === currentPath && window.location.pathname === currentPath) {
        e.preventDefault();
        e.stopPropagation();
        onDiscard();
      }
    };

    window.addEventListener("click", handleCaptureClick, true);
    return () => window.removeEventListener("click", handleCaptureClick, true);
  }, [hasUnsavedChanges, currentPath, onDiscard]);

  const attemptNavigation = useCallback(
    (destPath: string) => {
      if (hasUnsavedChanges && !allowLeaveRef.current) {
        setPendingNavHref(destPath);
        setDiscardDialogOpen(true);
        return;
      }
      onDiscard();
      allowLeaveRef.current = true;
      router.push(destPath);
      setTimeout(() => {
        allowLeaveRef.current = false;
      }, 300);
    },
    [hasUnsavedChanges, onDiscard, router]
  );

  const confirmDiscardAndLeave = useCallback(
    (fallbackPath: string) => {
      const target = pendingNavHref || fallbackPath;
      setDiscardDialogOpen(false);
      setPendingNavHref(null);
      onDiscard();
      if (target === currentPath) {
        return;
      }
      allowLeaveRef.current = true;
      router.push(target);
      setTimeout(() => {
        allowLeaveRef.current = false;
      }, 300);
    },
    [pendingNavHref, currentPath, onDiscard, router]
  );

  const cancelLeave = useCallback(() => {
    setDiscardDialogOpen(false);
    setPendingNavHref(null);
  }, []);

  const allowNextNavigation = useCallback(() => {
    allowLeaveRef.current = true;
  }, []);

  return {
    discardDialogOpen,
    setDiscardDialogOpen,
    attemptNavigation,
    confirmDiscardAndLeave,
    cancelLeave,
    allowNextNavigation,
  };
}
