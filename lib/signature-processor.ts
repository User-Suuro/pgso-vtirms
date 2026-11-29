"use client";

const MAX_PROCESSING_DIM = 1400;
const TARGET_MAX_WIDTH = 600;
const TARGET_MAX_HEIGHT = 220;
const CROP_PADDING_PX = 8;
const PAPER_SAMPLE_WIDTH = 100;
const PAPER_WINDOW_RADIUS = 5;

export interface NormalizedCropRect {
  /** Normalized 0..1 coordinates relative to the rotated image */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SignatureProcessOptions {
  crop?: NormalizedCropRect;
  rotationDeg?: 0 | 90 | 180 | 270;
  removeBackground?: boolean;
  /** 10 (keep faint ink) to 90 (remove more shadow), default 50 */
  sensitivity?: number;
}

interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Unable to decode image file."));
    };
    img.src = objectUrl;
  });
}

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }
  return { canvas, ctx };
}

export function hasExistingTransparency(data: Uint8ClampedArray): boolean {
  const totalPixels = data.length / 4;
  let transparentCount = 0;
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] < 245) {
      transparentCount++;
    }
  }
  return transparentCount / Math.max(1, totalPixels / 4) > 0.02;
}

/**
 * Renders the source image rotated by 0/90/180/270 degrees, capped at a
 * comfortable max dimension for fast interactive previewing.
 */
export function renderRotatedSourceCanvas(
  img: HTMLImageElement,
  rotationDeg: 0 | 90 | 180 | 270 = 0
): HTMLCanvasElement {
  const rawW = img.naturalWidth || img.width;
  const rawH = img.naturalHeight || img.height;
  const downscale = Math.min(1, MAX_PROCESSING_DIM / Math.max(rawW, rawH, 1));
  const scaledW = Math.max(1, Math.round(rawW * downscale));
  const scaledH = Math.max(1, Math.round(rawH * downscale));

  const isQuarterTurn = rotationDeg === 90 || rotationDeg === 270;
  const outW = isQuarterTurn ? scaledH : scaledW;
  const outH = isQuarterTurn ? scaledW : scaledH;

  const { canvas, ctx } = createCanvas(outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.drawImage(img, -scaledW / 2, -scaledH / 2, scaledW, scaledH);
  return canvas;
}

function estimateLocalPaperLuminance(
  srcCanvas: HTMLCanvasElement,
  width: number,
  height: number
): Uint8ClampedArray {
  const sampleW = Math.min(PAPER_SAMPLE_WIDTH, Math.max(16, width));
  const sampleH = Math.max(12, Math.round((height / width) * sampleW));

  const { canvas: smallCanvas, ctx: smallCtx } = createCanvas(sampleW, sampleH);
  smallCtx.drawImage(srcCanvas, 0, 0, sampleW, sampleH);
  const smallData = smallCtx.getImageData(0, 0, sampleW, sampleH);
  const src = smallData.data;

  const lumGrid = new Uint8ClampedArray(sampleW * sampleH);
  for (let i = 0; i < lumGrid.length; i++) {
    const p = i * 4;
    lumGrid[i] = Math.round(0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]);
  }

  for (let y = 0; y < sampleH; y++) {
    const y0 = Math.max(0, y - PAPER_WINDOW_RADIUS);
    const y1 = Math.min(sampleH - 1, y + PAPER_WINDOW_RADIUS);
    for (let x = 0; x < sampleW; x++) {
      const x0 = Math.max(0, x - PAPER_WINDOW_RADIUS);
      const x1 = Math.min(sampleW - 1, x + PAPER_WINDOW_RADIUS);
      let maxLum = 0;
      for (let ny = y0; ny <= y1; ny++) {
        const rowOffset = ny * sampleW;
        for (let nx = x0; nx <= x1; nx++) {
          const val = lumGrid[rowOffset + nx];
          if (val > maxLum) maxLum = val;
        }
      }
      const p = (y * sampleW + x) * 4;
      src[p] = maxLum;
      src[p + 1] = maxLum;
      src[p + 2] = maxLum;
      src[p + 3] = 255;
    }
  }

  smallCtx.putImageData(smallData, 0, 0);

  const { ctx: fullCtx } = createCanvas(width, height);
  fullCtx.imageSmoothingEnabled = true;
  fullCtx.imageSmoothingQuality = "high";
  fullCtx.drawImage(smallCanvas, 0, 0, width, height);
  return fullCtx.getImageData(0, 0, width, height).data;
}

function removePaperBackgroundAndEnhance(
  pixels: Uint8ClampedArray,
  paperMap: Uint8ClampedArray,
  sensitivity: number
): void {
  // sensitivity 10..90 -> lowCutoff 8..34, highCutoff 28..76
  const clampedSens = Math.min(90, Math.max(10, sensitivity));
  const lowCutoff = 8 + ((clampedSens - 10) / 80) * 26;
  const highCutoff = lowCutoff + 26;
  const cutoffSpan = highCutoff - lowCutoff;

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const paperLum = Math.max(paperMap[i], 60);
    const lumDiff = paperLum - lum;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const inkSignal = Math.max(lumDiff, lumDiff * 0.65 + chroma * 0.55);

    if (inkSignal <= lowCutoff) {
      pixels[i + 3] = 0;
      continue;
    }

    const alphaRatio = inkSignal >= highCutoff ? 1 : (inkSignal - lowCutoff) / cutoffSpan;
    pixels[i + 3] = Math.round(alphaRatio * 255);

    const normalizedInk = Math.min(1, inkSignal / paperLum);
    const darknessBoost = Math.pow(normalizedInk, 0.72) * 1.4;
    const scale = Math.max(0.06, 1 - darknessBoost * 0.8);

    pixels[i] = Math.min(255, Math.max(0, Math.round(r * scale)));
    pixels[i + 1] = Math.min(255, Math.max(0, Math.round(g * scale)));
    pixels[i + 2] = Math.min(255, Math.max(0, Math.round(b * scale)));
  }
}

function findSignatureBoundingBox(
  pixels: Uint8ClampedArray,
  width: number,
  height: number
): BoundingBox | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowStart = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (pixels[rowStart + x * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX - minX < 4 || maxY - minY < 4) {
    return null;
  }

  return { minX, minY, maxX, maxY };
}

/**
 * Processes an already-rotated canvas with optional crop, background removal,
 * auto-trimming, and proportional stamp scaling.
 */
export function buildProcessedSignatureCanvas(
  rotatedCanvas: HTMLCanvasElement,
  options: SignatureProcessOptions = {}
): { canvas: HTMLCanvasElement; wasBackgroundRemoved: boolean } {
  const {
    crop,
    removeBackground = true,
    sensitivity = 50,
  } = options;

  const srcW = rotatedCanvas.width;
  const srcH = rotatedCanvas.height;

  const cropX = crop ? Math.max(0, Math.floor(crop.x * srcW)) : 0;
  const cropY = crop ? Math.max(0, Math.floor(crop.y * srcH)) : 0;
  const cropW = crop
    ? Math.max(8, Math.min(srcW - cropX, Math.round(crop.width * srcW)))
    : srcW;
  const cropH = crop
    ? Math.max(8, Math.min(srcH - cropY, Math.round(crop.height * srcH)))
    : srcH;

  const { canvas: workCanvas, ctx: workCtx } = createCanvas(cropW, cropH);
  workCtx.drawImage(rotatedCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  const imageData = workCtx.getImageData(0, 0, cropW, cropH);
  const alreadyTransparent = hasExistingTransparency(imageData.data);
  let wasBackgroundRemoved = false;

  if (removeBackground && !alreadyTransparent) {
    const paperMap = estimateLocalPaperLuminance(workCanvas, cropW, cropH);
    removePaperBackgroundAndEnhance(imageData.data, paperMap, sensitivity);
    workCtx.putImageData(imageData, 0, 0);
    wasBackgroundRemoved = true;
  }

  const bbox =
    wasBackgroundRemoved || alreadyTransparent
      ? findSignatureBoundingBox(imageData.data, cropW, cropH)
      : null;

  const trimX = bbox ? bbox.minX : 0;
  const trimY = bbox ? bbox.minY : 0;
  const trimW = bbox ? bbox.maxX - bbox.minX + 1 : cropW;
  const trimH = bbox ? bbox.maxY - bbox.minY + 1 : cropH;

  const scale = Math.min(TARGET_MAX_WIDTH / trimW, TARGET_MAX_HEIGHT / trimH, 1.5);
  const drawW = Math.max(1, Math.round(trimW * scale));
  const drawH = Math.max(1, Math.round(trimH * scale));

  const outW = drawW + CROP_PADDING_PX * 2;
  const outH = drawH + CROP_PADDING_PX * 2;
  const { canvas: outCanvas, ctx: outCtx } = createCanvas(outW, outH);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(
    workCanvas,
    trimX,
    trimY,
    trimW,
    trimH,
    CROP_PADDING_PX,
    CROP_PADDING_PX,
    drawW,
    drawH
  );

  return { canvas: outCanvas, wasBackgroundRemoved };
}

export function canvasToPngFile(
  canvas: HTMLCanvasElement,
  originalName: string
): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to encode processed signature."));
          return;
        }
        const baseName = originalName.replace(/\.[^.]+$/, "") || "signature";
        resolve(new File([blob], `${baseName}-stamp.png`, { type: "image/png" }));
      },
      "image/png",
      0.95
    );
  });
}
