"use client";

import { useEffect, useState, useRef, useCallback, useMemo, Suspense } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";

const PROGRESS_EVENT_START = "vtirms:progress-start";
const PROGRESS_EVENT_COMPLETE = "vtirms:progress-complete";

/**
 * Triggers the progressive loading bar to start manually.
 */
export function startRouteProgress() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT_START));
  }
}

/**
 * Completes and dismisses the progressive loading bar manually.
 */
export function completeRouteProgress() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT_COMPLETE));
  }
}

export function useProgressRouter() {
  const router = useRouter();
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => {
        startRouteProgress();
        return router.push(href, options);
      },
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => {
        startRouteProgress();
        return router.replace(href, options);
      },
    }),
    [router]
  );
}

interface NavigationWatcherProps {
  onRouteChanged: () => void;
}

function NavigationWatcher({ onRouteChanged }: NavigationWatcherProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    onRouteChanged();
  }, [pathname, searchParams, onRouteChanged]);

  return null;
}

export function ProgressiveLoadingBar() {
  const [progress, setProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isFading, setIsFading] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const fadeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);
  const autoTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const clearAllTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (autoTimeoutRef.current) {
      clearTimeout(autoTimeoutRef.current);
      autoTimeoutRef.current = null;
    }
  }, []);

  const complete = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoTimeoutRef.current) {
      clearTimeout(autoTimeoutRef.current);
      autoTimeoutRef.current = null;
    }

    setProgress(100);

    // Keep visible at 100% briefly so user sees completion
    fadeTimerRef.current = setTimeout(() => {
      setIsFading(true);

      // Fade out and reset
      resetTimerRef.current = setTimeout(() => {
        setIsVisible(false);
        setIsFading(false);
        setProgress(0);
      }, 300);
    }, 200);
  }, []);

  const start = useCallback(() => {
    clearAllTimers();
    setIsFading(false);
    setIsVisible(true);
    setProgress(15);

    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev < 40) {
          return prev + Math.floor(Math.random() * 12) + 6;
        } else if (prev < 75) {
          return prev + Math.floor(Math.random() * 6) + 3;
        } else if (prev < 90) {
          return prev + Math.floor(Math.random() * 2) + 1;
        } else if (prev < 96) {
          return prev + 0.4;
        }
        return prev;
      });
    }, 200);

    // Safety timeout in case navigation stalls or is aborted
    autoTimeoutRef.current = setTimeout(() => {
      complete();
    }, 8000);
  }, [clearAllTimers, complete]);

  useEffect(() => {
    const handleStartEvent = () => start();
    const handleCompleteEvent = () => complete();

    window.addEventListener(PROGRESS_EVENT_START, handleStartEvent);
    window.addEventListener(PROGRESS_EVENT_COMPLETE, handleCompleteEvent);

    // Listen to browser back/forward navigation
    const handlePopState = () => {
      start();
    };
    window.addEventListener("popstate", handlePopState);

    // Intercept clicks on links that perform client-side navigation
    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      let target = event.target as HTMLElement | null;
      while (target && target.tagName !== "A") {
        target = target.parentElement;
      }

      if (!target || target.tagName !== "A") return;

      const anchor = target as HTMLAnchorElement;
      const href = anchor.getAttribute("href");

      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("javascript:") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download")
      ) {
        return;
      }

      try {
        const targetUrl = new URL(anchor.href, window.location.href);
        const currentUrl = new URL(window.location.href);

        // Check if internal origin
        if (targetUrl.origin !== currentUrl.origin) return;

        // Skip if same pathname and search
        if (
          targetUrl.pathname === currentUrl.pathname &&
          targetUrl.search === currentUrl.search
        ) {
          return;
        }

        start();
      } catch {
        // Ignore invalid URL parse
      }
    };

    document.addEventListener("click", handleDocumentClick, { capture: true });

    return () => {
      clearAllTimers();
      window.removeEventListener(PROGRESS_EVENT_START, handleStartEvent);
      window.removeEventListener(PROGRESS_EVENT_COMPLETE, handleCompleteEvent);
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("click", handleDocumentClick, { capture: true });
    };
  }, [start, complete, clearAllTimers]);

  return (
    <>
      <Suspense fallback={null}>
        <NavigationWatcher onRouteChanged={complete} />
      </Suspense>

      <div
        role="progressbar"
        aria-hidden={!isVisible}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        className="fixed top-0 left-0 right-0 z-[9999] h-1 pointer-events-none overflow-hidden transition-opacity duration-300"
        style={{
          opacity: isVisible && !isFading ? 1 : 0,
        }}
      >
        <div
          className="h-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(245,158,11,0.9),0_0_6px_rgba(253,224,71,0.8)]"
          style={{
            width: `${progress}%`,
            transition:
              progress === 0
                ? "none"
                : isFading
                ? "width 200ms ease-out"
                : "width 250ms ease-out",
          }}
        >
          {/* Glowing head lead peg */}
          <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-r from-transparent via-white/80 to-white shadow-[0_0_12px_#ffffff]" />
        </div>
      </div>
    </>
  );
}
