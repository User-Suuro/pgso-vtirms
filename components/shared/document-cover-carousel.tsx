"use client";

import { type ReactNode, useEffect, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";

export interface DocumentCarouselSlide {
  id: string;
  badgeLabel: string;
  content: ReactNode;
}

interface DocumentCoverCarouselProps {
  slides: DocumentCarouselSlide[];
  activeIndex?: number;
  onIndexChange?: (index: number) => void;
  slideWidthPx?: number;
}

/**
 * Cover-flow carousel with side-peeking slides and transparent-to-background edge gradients.
 * Measures the exact viewport width via ResizeObserver so Slide #1 (index 0) is always centered first.
 */
export function DocumentCoverCarousel({
  slides,
  activeIndex: controlledIndex,
  onIndexChange,
  slideWidthPx = 860,
}: DocumentCoverCarouselProps) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [viewportEl, setViewportEl] = useState<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);

  const currentIdx = Math.min(
    controlledIndex ?? internalIndex,
    Math.max(0, slides.length - 1)
  );

  useEffect(() => {
    if (!viewportEl) return;
    const measure = () => {
      const w = viewportEl.clientWidth;
      setViewportWidth((prev) => (prev === w ? prev : w));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewportEl);
    measure();
    return () => observer.disconnect();
  }, [viewportEl]);

  const setIndex = (next: number) => {
    const clamped = (next + slides.length) % slides.length;
    setInternalIndex(clamped);
    onIndexChange?.(clamped);
  };

  if (slides.length === 0) return null;

  const isMulti = slides.length > 1;
  const gapPx = 32;
  const centerOffset =
    viewportWidth > 0 ? Math.round((viewportWidth - slideWidthPx) / 2) : 0;
  const translateXPx = centerOffset - currentIdx * (slideWidthPx + gapPx);

  return (
    <div className="space-y-3">
      {isMulti && (
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(idx)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                idx === currentIdx
                  ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                  : "bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted/50"
              }`}
            >
              {s.badgeLabel}
            </button>
          ))}
        </div>
      )}

      <div className="relative w-full max-w-[1180px] mx-auto py-2">
        {isMulti && (
          <>
            <button
              type="button"
              onClick={() => setIndex(currentIdx - 1)}
              aria-label="Previous document"
              className="absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-30 size-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md flex items-center justify-center cursor-pointer transition-all active:scale-95"
            >
              <CaretLeft className="size-5" weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => setIndex(currentIdx + 1)}
              aria-label="Next document"
              className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-30 size-11 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-md flex items-center justify-center cursor-pointer transition-all active:scale-95"
            >
              <CaretRight className="size-5" weight="bold" />
            </button>
          </>
        )}

        <div ref={setViewportEl} className="overflow-hidden relative w-full py-2">
          <div
            className={`flex items-start transition-transform duration-500 ease-out ${
              isMulti ? "" : "justify-center"
            }`}
            style={
              isMulti
                ? {
                    transform: `translateX(${translateXPx}px)`,
                    gap: `${gapPx}px`,
                  }
                : undefined
            }
          >
            {slides.map((slide, idx) => {
              const isActive = idx === currentIdx;
              return (
                <div
                  key={slide.id}
                  onClick={() => {
                    if (isMulti && !isActive) setIndex(idx);
                  }}
                  style={
                    isMulti
                      ? {
                          transform: isActive ? "scale(1)" : "scale(0.92)",
                          opacity: isActive ? 1 : 0.55,
                          zIndex: isActive ? 20 : 10,
                        }
                      : undefined
                  }
                  className={`shrink-0 transition-all duration-500 ease-out ${
                    isMulti && !isActive ? "cursor-pointer hover:opacity-80" : ""
                  }`}
                >
                  {slide.content}
                </div>
              );
            })}
          </div>

          {/* Light side gradients so adjacent convoy sheets stay clearly visible */}
          {isMulti && currentIdx > 0 && (
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 sm:w-14 bg-gradient-to-r from-background/45 via-background/15 to-transparent z-20" />
          )}
          {isMulti && currentIdx < slides.length - 1 && (
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 sm:w-14 bg-gradient-to-l from-background/45 via-background/15 to-transparent z-20" />
          )}
        </div>
      </div>
    </div>
  );
}
