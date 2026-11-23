"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface MonthDayScrollViewportProps {
  children: React.ReactNode;
  hasOverflow?: boolean;
  className?: string;
}

/**
 * Scrollable day-cell list with top and bottom edge fade gradients matching
 * the TTP/Admin HTML monthly calendar specification.
 */
export function MonthDayScrollViewport({
  children,
  hasOverflow = false,
  className,
}: MonthDayScrollViewportProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [showTopFade, setShowTopFade] = useState(false);
  const [showBottomFade, setShowBottomFade] = useState(hasOverflow);

  const updateFades = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 1) {
      setShowTopFade(false);
      setShowBottomFade(false);
      return;
    }
    setShowTopFade(el.scrollTop > 3);
    setShowBottomFade(el.scrollTop < maxScroll - 3);
  }, []);

  useEffect(() => {
    updateFades();
  }, [updateFades, hasOverflow, children]);

  return (
    <div className={cn("relative mt-2 h-[76px] overflow-hidden w-full", className)}>
      <div
        ref={scrollerRef}
        onScroll={updateFades}
        className="h-full overflow-y-auto pr-0.5 minimal-scrollbar"
      >
        <div className="space-y-1">{children}</div>
      </div>

      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-3.5 bg-gradient-to-b from-card via-card/65 to-transparent transition-opacity duration-150",
          showTopFade ? "opacity-100" : "opacity-0"
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-card via-card/65 to-transparent transition-opacity duration-150",
          showBottomFade ? "opacity-100" : "opacity-0"
        )}
      />
    </div>
  );
}
