"use client";

import { useState, type ReactNode } from "react";
import {
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  ArrowsOutSimple,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";

interface DocumentZoomPreviewProps {
  title?: string;
  subtitle?: string;
  initialZoom?: number;
  /** Physical paper width in pixels at 100% zoom (816px = 8.5in US Letter at 96dpi) */
  paperWidthPx?: number;
  children: ReactNode;
}

const MIN_ZOOM = 55;
const MAX_ZOOM = 150;
const ZOOM_STEP = 15;

/**
 * Real-size bond paper document preview canvas with smooth Zoom In / Zoom Out / Reset controls.
 * Used across Travel Order, Trip Ticket, and RIS previews so documents match real paper proportions.
 */
export function DocumentZoomPreview({
  title,
  subtitle,
  initialZoom = 85,
  paperWidthPx = 816,
  children,
}: DocumentZoomPreviewProps) {
  const [zoom, setZoom] = useState(initialZoom);

  const handleZoomOut = () =>
    setZoom((prev) => Math.max(MIN_ZOOM, prev - ZOOM_STEP));
  const handleZoomIn = () =>
    setZoom((prev) => Math.min(MAX_ZOOM, prev + ZOOM_STEP));
  const handleReset = () => setZoom(100);

  const scale = zoom / 100;

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Zoom Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border bg-muted/40">
        <div className="min-w-0">
          {title && (
            <p className="text-xs font-bold text-foreground truncate">{title}</p>
          )}
          {subtitle && (
            <p className="text-[11px] text-muted-foreground truncate">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleZoomOut}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
            className="h-8 w-8 p-0 cursor-pointer"
          >
            <MagnifyingGlassMinus className="size-4" />
          </Button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset to 100% real paper size"
            className="h-8 min-w-14 px-2 rounded-md border border-border bg-card text-xs font-mono font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            {zoom}%
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleZoomIn}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
            className="h-8 w-8 p-0 cursor-pointer"
          >
            <MagnifyingGlassPlus className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="h-8 px-2 text-xs font-semibold gap-1 cursor-pointer hidden sm:inline-flex"
          >
            <ArrowsOutSimple className="size-3.5" />
            <span>Actual Size</span>
          </Button>
        </div>
      </div>

      {/* Scrollable Real-Paper Viewport */}
      <div className="w-full overflow-auto rounded-lg border border-border bg-muted/30 p-4 sm:p-6 max-h-[70vh]">
        <div
          className="mx-auto transition-transform duration-150 origin-top"
          style={{
            width: `${paperWidthPx}px`,
            transform: `scale(${scale})`,
            marginBottom: `${Math.round((scale - 1) * 900)}px`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
