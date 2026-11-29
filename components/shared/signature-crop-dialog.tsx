"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowClockwise, Crop, Sparkle, Check } from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  buildProcessedSignatureCanvas,
  canvasToPngFile,
  loadImageFromFile,
  renderRotatedSourceCanvas,
  type NormalizedCropRect,
} from "@/lib/signature-processor";

interface SignatureCropDialogProps {
  file: File | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (processedFile: File, wasBackgroundRemoved: boolean) => void;
}

type DragMode =
  | "move"
  | "nw"
  | "ne"
  | "sw"
  | "se"
  | null;

const DEFAULT_CROP: NormalizedCropRect = {
  x: 0.2,
  y: 0.3,
  width: 0.6,
  height: 0.35,
};

const MIN_CROP_SIZE = 0.08;

export function SignatureCropDialog({
  file,
  open,
  onOpenChange,
  onConfirm,
}: SignatureCropDialogProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [rotationDeg, setRotationDeg] = useState<0 | 90 | 180 | 270>(0);
  const [crop, setCrop] = useState<NormalizedCropRect>(DEFAULT_CROP);
  const [removeBg, setRemoveBg] = useState(true);
  const [sensitivity, setSensitivity] = useState(50);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);

  const dragStateRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startCrop: NormalizedCropRect;
  }>({
    mode: null,
    startX: 0,
    startY: 0,
    startCrop: DEFAULT_CROP,
  });

  useEffect(() => {
    if (!file || !open) return;
    let cancelled = false;

    loadImageFromFile(file)
      .then((img) => {
        if (cancelled) return;
        setRotationDeg(0);
        setCrop(DEFAULT_CROP);
        setRemoveBg(true);
        setSensitivity(50);
        setSourceImg(img);
      })
      .catch(() => {
        if (!cancelled) setSourceImg(null);
      });

    return () => {
      cancelled = true;
    };
  }, [file, open]);

  const rotatedCanvas = useMemo(() => {
    if (!sourceImg) return null;
    return renderRotatedSourceCanvas(sourceImg, rotationDeg);
  }, [sourceImg, rotationDeg]);

  const rotatedPreviewUrl = useMemo(() => {
    if (!rotatedCanvas) return "";
    return rotatedCanvas.toDataURL("image/jpeg", 0.85);
  }, [rotatedCanvas]);

  useEffect(() => {
    if (!rotatedCanvas) return;
    const timer = window.setTimeout(() => {
      const { canvas } = buildProcessedSignatureCanvas(rotatedCanvas, {
        crop,
        removeBackground: removeBg,
        sensitivity,
      });
      setPreviewDataUrl(canvas.toDataURL("image/png"));
    }, 50);
    return () => window.clearTimeout(timer);
  }, [rotatedCanvas, crop, removeBg, sensitivity]);

  const startDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const { mode, startX, startY, startCrop } = dragStateRef.current;
    if (!mode || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - startX) / rect.width;
    const dy = (e.clientY - startY) / rect.height;

    if (mode === "move") {
      const nextX = Math.min(1 - startCrop.width, Math.max(0, startCrop.x + dx));
      const nextY = Math.min(1 - startCrop.height, Math.max(0, startCrop.y + dy));
      setCrop({ ...startCrop, x: nextX, y: nextY });
      return;
    }

    let left = startCrop.x;
    let top = startCrop.y;
    let right = startCrop.x + startCrop.width;
    let bottom = startCrop.y + startCrop.height;

    if (mode.includes("w")) {
      left = Math.min(right - MIN_CROP_SIZE, Math.max(0, startCrop.x + dx));
    }
    if (mode.includes("e")) {
      right = Math.max(left + MIN_CROP_SIZE, Math.min(1, right + dx));
    }
    if (mode.includes("n")) {
      top = Math.min(bottom - MIN_CROP_SIZE, Math.max(0, startCrop.y + dy));
    }
    if (mode.includes("s")) {
      bottom = Math.max(top + MIN_CROP_SIZE, Math.min(1, bottom + dy));
    }

    setCrop({
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    });
  };

  const stopDrag = () => {
    dragStateRef.current.mode = null;
  };

  const handleRotate = () => {
    setRotationDeg((prev) => ((prev + 90) % 360) as 0 | 90 | 180 | 270);
  };

  const handleConfirm = async () => {
    if (!file || !rotatedCanvas) return;
    try {
      setIsProcessing(true);
      const { canvas, wasBackgroundRemoved } = buildProcessedSignatureCanvas(
        rotatedCanvas,
        {
          crop,
          removeBackground: removeBg,
          sensitivity,
        }
      );
      const processedFile = await canvasToPngFile(canvas, file.name);
      onConfirm(processedFile, wasBackgroundRemoved);
      onOpenChange(false);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <Crop className="size-4 text-primary" />
            <span>Crop &amp; Clean Signature Photo</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Drag and resize the blue box around your signature only so desks, edges, or printed text are excluded.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Interactive Crop Stage */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-muted/30 p-3">
            {rotatedPreviewUrl ? (
              <div
                ref={stageRef}
                onPointerMove={handlePointerMove}
                onPointerUp={stopDrag}
                onPointerCancel={stopDrag}
                className="relative inline-block select-none touch-none overflow-hidden rounded-lg border border-border bg-black/5"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={rotatedPreviewUrl}
                  alt="Crop signature"
                  draggable={false}
                  className="max-h-64 w-auto block object-contain pointer-events-none"
                />

                {/* Crop Frame */}
                <div
                  onPointerDown={(e) => startDrag("move", e)}
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.width * 100}%`,
                    height: `${crop.height * 100}%`,
                  }}
                  className="absolute border-2 border-primary bg-primary/10 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)] cursor-move"
                >
                  {(["nw", "ne", "sw", "se"] as const).map((corner) => {
                    const posClass =
                      corner === "nw"
                        ? "-top-1.5 -left-1.5 cursor-nwse-resize"
                        : corner === "ne"
                          ? "-top-1.5 -right-1.5 cursor-nesw-resize"
                          : corner === "sw"
                            ? "-bottom-1.5 -left-1.5 cursor-nesw-resize"
                            : "-bottom-1.5 -right-1.5 cursor-nwse-resize";
                    return (
                      <div
                        key={corner}
                        onPointerDown={(e) => startDrag(corner, e)}
                        className={`absolute size-3.5 rounded-full bg-primary border-2 border-white shadow ${posClass}`}
                      />
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-xs text-muted-foreground">
                Loading photo...
              </div>
            )}

            <div className="mt-2.5 flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRotate}
                className="h-8 text-xs gap-1.5 cursor-pointer"
              >
                <ArrowClockwise className="size-3.5" />
                <span>Rotate 90°</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCrop({ x: 0.05, y: 0.05, width: 0.9, height: 0.9 })}
                className="h-8 text-xs cursor-pointer"
              >
                Select Full Image
              </Button>
            </div>
          </div>

          {/* Cleanup Controls + Live Stamp Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-card p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkle className="size-4 text-primary" />
                  <span className="text-xs font-semibold text-foreground">
                    Remove Paper Background
                  </span>
                </div>
                <Switch checked={removeBg} onCheckedChange={setRemoveBg} />
              </div>

              {removeBg && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Keep Faint Ink</span>
                    <span>Clean Shadows</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    step={2}
                    value={sensitivity}
                    onChange={(e) => setSensitivity(Number(e.target.value))}
                    className="w-full accent-primary h-1.5 cursor-pointer"
                  />
                </div>
              )}
            </div>

            <div className="rounded-xl border border-dashed border-border bg-white p-3.5 flex flex-col items-center justify-center text-center min-h-[104px]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Live Stamp Preview
              </p>
              {previewDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewDataUrl}
                  alt="Cleaned signature preview"
                  className="h-12 max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">Generating preview...</span>
              )}
              <div className="w-40 border-b border-slate-300 mt-1" />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs font-semibold cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isProcessing || !rotatedCanvas}
            onClick={() => void handleConfirm()}
            className="text-xs font-bold gap-1.5 cursor-pointer"
          >
            <Check className="size-3.5" />
            <span>{isProcessing ? "Uploading..." : "Apply & Upload Signature"}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
