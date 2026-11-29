"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, PenNib, Check } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DriverSignatureModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  passengerName: string;
  onSaveSignature: (dataUrl: string) => void;
}

interface OrientationWithLock extends ScreenOrientation {
  lock?: (orientation: "landscape" | "portrait" | "any") => Promise<void>;
}

/**
 * Mobile touchscreen/mouse signature capture modal for authorized passengers.
 * Attempts automatic landscape lock on supported mobile browsers (Android Chrome / PWA)
 * and restores portrait on close, while keeping a blurred backdrop in both orientations.
 */
export function DriverSignatureModal({
  open,
  onOpenChange,
  passengerName,
  onSaveSignature,
}: DriverSignatureModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const enteredFullscreenRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isTouchPhone =
      window.matchMedia?.("(pointer: coarse)").matches &&
      Math.min(window.innerWidth, window.innerHeight) < 768;

    const orientation = window.screen?.orientation as OrientationWithLock | undefined;

    if (open && isTouchPhone) {
      const tryLandscape = async () => {
        try {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            await document.documentElement.requestFullscreen();
            enteredFullscreenRef.current = true;
          }
          if (orientation?.lock) {
            await orientation.lock("landscape");
          }
        } catch {
          // Silently fall back when browser (e.g. iOS Safari) disallows orientation lock
        }
      };
      void tryLandscape();
    }

    return () => {
      if (open && isTouchPhone) {
        try {
          orientation?.unlock?.();
        } catch {
          // ignore
        }
        if (enteredFullscreenRef.current && document.fullscreenElement && document.exitFullscreen) {
          enteredFullscreenRef.current = false;
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
  }, [open]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCoords(e);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStroke) return;
    const dataUrl = canvas.toDataURL("image/png");
    onSaveSignature(dataUrl);
    handleClear();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setHasStroke(false);
        onOpenChange(next);
      }}
    >
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-2xl max-h-[92dvh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <PenNib className="size-5 text-primary shrink-0" />
            <span>Passenger Signature</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Sign with finger or stylus for <strong className="text-foreground">{passengerName}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <div className="rounded-xl border-2 border-dashed border-border bg-white overflow-hidden">
            <canvas
              ref={canvasRef}
              width={720}
              height={260}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-48 sm:h-56 landscape:h-[46dvh] touch-none cursor-crosshair block"
            />
          </div>
          <p className="text-[11px] text-muted-foreground text-center">
            Sign inside the box above (rotate phone sideways for extra room if needed)
          </p>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClear}
            className="h-10 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Eraser className="size-4" />
            <span>Clear</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!hasStroke}
            onClick={handleSave}
            className="h-10 text-xs font-bold gap-1.5 cursor-pointer"
          >
            <Check className="size-4" />
            <span>Save Signature</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
