"use client";

import { useEffect, useState, useRef, useCallback, useMemo, Suspense } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";

const PROGRESS_EVENT_START = "vtirms:progress-start";
const PROGRESS_EVENT_COMPLETE = "vtirms:progress-complete";
const PROGRESS_EVENT_HOLD = "vtirms:progress-hold";
const PROGRESS_EVENT_RELEASE = "vtirms:progress-release";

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

/**
 * Signal that a route loading boundary (e.g. loading.tsx skeleton) has mounted.
 * Keeps the progress bar active until releaseRouteProgress is called.
 */
export function holdRouteProgress() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT_HOLD));
  }
}

/**
 * Signal that a route loading boundary has unmounted (page has loaded).
 */
export function releaseRouteProgress() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT_RELEASE));
  }
}

/**
 * Drop-in replacement for useRouter that automatically triggers the loading progress bar
 * on push and replace navigations.
 */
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
  isHolding: () => boolean;
}

function NavigationWatcher({ onRouteChanged, isHolding }: NavigationWatcherProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // Give loading boundary a short window (100ms) to mount and claim hold
    const checkTimer = setTimeout(() => {
      if (!isHolding()) {
        onRouteChanged();
      }
    }, 100);

    return () => clearTimeout(checkTimer);
  }, [pathname, searchParams, onRouteChanged, isHolding]);

  return null;
}

export function ProgressiveLoadingBar() {
  const [progress, setProgress] = useState(25);
  const [isVisible, setIsVisible] = useState(true);
  const [isFading, setIsFading] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const fadeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);
  const autoTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const finishTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const holdCountRef = useRef(0);
  const startTimeRef = useRef<number>(0);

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
    if (finishTimeoutRef.current) {
      clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
  }, []);

  const isHolding = useCallback(() => holdCountRef.current > 0, []);

  const complete = useCallback(() => {
    if (holdCountRef.current > 0) {
      return;
    }

    if (autoTimeoutRef.current) {
      clearTimeout(autoTimeoutRef.current);
      autoTimeoutRef.current = null;
    }
    if (finishTimeoutRef.current) {
      clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }

    // Guarantee minimum visible duration so fast navigations and reloads are clearly registered
    const minDisplayTime = 500;
    const elapsed = startTimeRef.current > 0 ? Date.now() - startTimeRef.current : minDisplayTime;
    const remainingDelay = Math.max(0, minDisplayTime - elapsed);

    finishTimeoutRef.current = setTimeout(() => {
      // Clear trickle interval only when snapping to 100%
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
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
      }, 250);
    }, remainingDelay);
  }, []);

  const startTrickle = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev < 45) {
          return prev + Math.floor(Math.random() * 8) + 4;
        } else if (prev < 75) {
          return prev + Math.floor(Math.random() * 6) + 3;
        } else if (prev < 90) {
          return prev + Math.floor(Math.random() * 2) + 1;
        } else if (prev < 96) {
          return prev + 0.3;
        }
        return prev;
      });
    }, 150);
  }, []);

  const start = useCallback(() => {
    clearAllTimers();
    startTimeRef.current = Date.now();
    setIsFading(false);
    setIsVisible(true);
    setProgress((prev) => (prev > 0 && prev < 90 ? prev : 25));

    startTrickle();

    // Safety timeout in case navigation stalls or is aborted
    autoTimeoutRef.current = setTimeout(() => {
      holdCountRef.current = 0;
      complete();
    }, 10000);
  }, [clearAllTimers, complete, startTrickle]);

  // Initial page load / full page reload: start trickling immediately and complete smoothly
  useEffect(() => {
    startTimeRef.current = Date.now();
    startTrickle();

    const finishInitialLoad = () => {
      if (holdCountRef.current === 0) {
        complete();
      }
    };

    if (typeof document !== "undefined" && document.readyState === "complete") {
      const timer = setTimeout(finishInitialLoad, 150);
      return () => clearTimeout(timer);
    } else {
      window.addEventListener("load", finishInitialLoad);
      const fallbackTimer = setTimeout(finishInitialLoad, 600);
      return () => {
        window.removeEventListener("load", finishInitialLoad);
        clearTimeout(fallbackTimer);
      };
    }
  }, [startTrickle, complete]);

  useEffect(() => {
    const handleStartEvent = () => start();
    const handleCompleteEvent = () => {
      holdCountRef.current = 0;
      complete();
    };

    const handleHoldEvent = () => {
      holdCountRef.current += 1;
      start();
    };

    const handleReleaseEvent = () => {
      holdCountRef.current = Math.max(0, holdCountRef.current - 1);
      if (holdCountRef.current === 0) {
        complete();
      }
    };

    window.addEventListener(PROGRESS_EVENT_START, handleStartEvent);
    window.addEventListener(PROGRESS_EVENT_COMPLETE, handleCompleteEvent);
    window.addEventListener(PROGRESS_EVENT_HOLD, handleHoldEvent);
    window.addEventListener(PROGRESS_EVENT_RELEASE, handleReleaseEvent);

    // Trigger immediately when user presses Reload (F5/Ctrl+R) or navigates away
    const handleBeforeUnload = () => {
      start();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    // Listen to browser back/forward navigation
    const handlePopState = () => {
      start();
    };
    window.addEventListener("popstate", handlePopState);

    // Intercept clicks on links that perform client-side navigation
    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (!target) return;

      const anchor = target.closest("a") as HTMLAnchorElement | null;
      if (!anchor) return;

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
      window.removeEventListener(PROGRESS_EVENT_HOLD, handleHoldEvent);
      window.removeEventListener(PROGRESS_EVENT_RELEASE, handleReleaseEvent);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("click", handleDocumentClick, { capture: true });
    };
  }, [start, complete, clearAllTimers]);

  return (
    <>
      <Suspense fallback={null}>
        <NavigationWatcher onRouteChanged={complete} isHolding={isHolding} />
      </Suspense>

      <div
        role="progressbar"
        aria-hidden={!isVisible}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        className="fixed top-0 left-0 right-0 z-[99999] h-[3.5px] pointer-events-none overflow-hidden transition-opacity duration-300"
        style={{
          opacity: isVisible && !isFading ? 1 : 0,
        }}
      >
        <div
          className="relative h-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 shadow-[0_0_14px_rgba(245,158,11,1),0_0_8px_rgba(253,224,71,0.9)]"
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
