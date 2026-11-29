"use client";

import { useState, useId, DragEvent, ChangeEvent } from "react";
import Image from "next/image";
import { Upload, X, FileText, Image as ImageIcon, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { cn } from "cn";

export interface FileUploadProps {
  id?: string;
  name?: string;
  value?: File | null;
  existingUrl?: string | null;
  onChange: (file: File | null) => void;
  fileType?: "image" | "document" | "any";
  /** Maximum file size in MB. Defaults to 10MB for images, 25MB for documents (per .agents/rules/file-handling.md) */
  maxSizeMb?: number;
  accept?: string;
  label?: string;
  helperText?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function FileUpload({
  id,
  name,
  value,
  existingUrl,
  onChange,
  fileType = "image",
  maxSizeMb,
  accept,
  label,
  helperText,
  placeholder,
  error: externalError,
  disabled = false,
  compact = false,
  className = "",
}: FileUploadProps) {
  const generatedId = useId();
  const inputId = id || generatedId;

  // Rule defaults: Images = 10 MB, Documents = 25 MB
  const effectiveMaxMb = maxSizeMb ?? (fileType === "image" ? 10 : 25);
  const maxSizeBytes = effectiveMaxMb * 1024 * 1024;

  const defaultAccept =
    fileType === "image"
      ? "image/png,image/jpeg,image/webp,image/svg+xml"
      : fileType === "document"
      ? ".pdf,.doc,.docx,.xls,.xlsx,.csv,application/pdf"
      : undefined;

  const effectiveAccept = accept ?? defaultAccept;

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [internalFile, setInternalFile] = useState<File | null>(value ?? null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  // Synchronize when parent explicitly resets value to null/undefined
  const [prevPropValue, setPrevPropValue] = useState(value);
  if (value !== prevPropValue) {
    setPrevPropValue(value);
    if (!value) {
      setInternalFile(null);
      setPreviewUrl(null);
      setImageLoadError(false);
    }
  }

  function validateAndProcessFile(file: File): boolean {
    setLocalError(null);
    setImageLoadError(false);

    // Rule: Reject empty (0-byte) files.
    if (file.size === 0) {
      const msg = `File "${file.name}" is empty (0 bytes). Empty files are rejected.`;
      setLocalError(msg);
      toast.error("File Rejected", { description: msg });
      return false;
    }

    // Rule: Check size BEFORE saving.
    // If a file exceeds its limit, reject it and report file name, size, and limit.
    if (file.size > maxSizeBytes) {
      const msg = `File "${file.name}" (${formatBytes(file.size)}) exceeds the maximum allowed limit of ${effectiveMaxMb} MB.`;
      setLocalError(msg);
      toast.error("File Size Exceeded", { description: msg });
      return false;
    }

    // MIME type validation
    if (fileType === "image" && !file.type.startsWith("image/")) {
      const msg = `File "${file.name}" is not a valid image format. Accepted: PNG, JPG, WebP, SVG.`;
      setLocalError(msg);
      toast.error("Invalid Image Format", { description: msg });
      return false;
    }

    const allowsImages =
      fileType === "image" ||
      fileType === "any" ||
      Boolean(effectiveAccept?.includes("image"));

    if (fileType === "document" && !allowsImages && file.type.startsWith("image/")) {
      const msg = `Please select a document file (.pdf, .docx, .xlsx, .csv).`;
      setLocalError(msg);
      toast.error("Invalid Document Format", { description: msg });
      return false;
    }

    // Valid file
    if (previewUrl && previewUrl !== existingUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }

    setImageLoadError(false);
    setInternalFile(file);
    onChange(file);
    return true;
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  }

  function handleRemove() {
    if (previewUrl && previewUrl !== existingUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setInternalFile(null);
    setLocalError(null);
    setImageLoadError(false);
    setInputKey((k) => k + 1);
    onChange(null);
  }

  const activeError = externalError || localError;
  const hasNewFile = Boolean(internalFile);
  const isPdfLoadFallback =
    (fileType === "any" || fileType === "document") &&
    !hasNewFile &&
    Boolean(existingUrl) &&
    imageLoadError;
  const showMissingWarning =
    imageLoadError &&
    !isPdfLoadFallback &&
    !hasNewFile &&
    fileType === "image";
  const currentFileName =
    internalFile?.name ||
    (existingUrl ? (fileType === "image" ? "Current Attached Asset" : "Current Attached Document") : null);
  const currentFileSize = internalFile ? formatBytes(internalFile.size) : null;
  const shouldRenderImagePreview = hasNewFile
    ? Boolean(internalFile?.type.startsWith("image/") && previewUrl)
    : Boolean(existingUrl && fileType === "image");

  const defaultPlaceholder =
    placeholder ||
    (compact
      ? `Click or drop ${fileType === "image" ? "an image" : "a file"} (Max ${effectiveMaxMb}MB)`
      : `Click to upload ${fileType === "image" ? "an image" : "a file"}, or drag and drop`);

  const defaultHelper =
    helperText ||
    `${fileType === "image" ? "PNG, JPG, WebP, SVG" : "PDF, DOCX, XLSX, CSV"} — Strictly up to ${effectiveMaxMb} MB limit`;

  return (
    <div className={cn("space-y-2 text-left", className)}>
      {label && (
        <div className="flex items-center justify-between">
          <label
            htmlFor={inputId}
            className="text-xs font-semibold text-foreground select-none"
          >
            {label}
          </label>
          <span className="text-[11px] text-muted-foreground font-normal">
            Max {effectiveMaxMb} MB
          </span>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        key={inputKey}
        id={inputId}
        name={name}
        type="file"
        accept={effectiveAccept}
        onChange={handleFileChange}
        disabled={disabled}
        className="hidden"
      />

      {/* File Preview Card */}
      {internalFile || (existingUrl && !internalFile) ? (
        <div
          className={cn(
            "flex items-center gap-3 p-3 rounded-xl border border-border bg-card shadow-xs transition-colors",
            compact ? "p-2.5" : "p-4",
            activeError && "border-destructive/60 bg-destructive/5"
          )}
        >
          {shouldRenderImagePreview ? (
            <div
              className={cn(
                "rounded-lg overflow-hidden border border-border bg-muted/40 flex items-center justify-center shrink-0 shadow-2xs p-0.5",
                compact ? "size-12" : "size-16"
              )}
            >
              {imageLoadError ? (
                <div className="size-full flex flex-col items-center justify-center text-muted-foreground p-1 text-center bg-amber-500/10">
                  <ImageIcon className="size-4 text-amber-600 dark:text-amber-400 mb-0.5" />
                  <span className="text-[8px] font-mono leading-none text-amber-600 dark:text-amber-400">Missing</span>
                </div>
              ) : (
                <Image
                  src={(hasNewFile ? previewUrl : existingUrl) || ""}
                  alt="File preview"
                  width={compact ? 48 : 64}
                  height={compact ? 48 : 64}
                  unoptimized
                  className="size-full object-contain"
                  onError={() => setImageLoadError(true)}
                />
              )}
            </div>
          ) : (
            <div
              className={cn(
                "rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20",
                compact ? "size-12" : "size-16"
              )}
            >
              <FileText className={compact ? "size-6" : "size-8"} />
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-0.5">
            <p
              className={cn(
                "text-xs sm:text-sm font-bold truncate",
                showMissingWarning ? "text-amber-600 dark:text-amber-400" : "text-foreground"
              )}
            >
              {showMissingWarning ? "Uploaded File Missing on Storage" : currentFileName}
            </p>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              {currentFileSize && (
                <span className="font-mono">{currentFileSize}</span>
              )}
              {currentFileSize && <span>•</span>}
              {showMissingWarning ? (
                <span className="text-amber-600 dark:text-amber-400 font-medium">Re-upload to replace</span>
              ) : (
                <span className="text-primary font-medium">Ready</span>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRemove}
            disabled={disabled}
            aria-label="Remove attached file"
            className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0 cursor-pointer rounded-lg"
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        /* Empty Upload Dropzone */
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => {
            if (!disabled) {
              document.getElementById(inputId)?.click();
            }
          }}
          className={cn(
            "border-2 border-dashed rounded-xl text-center cursor-pointer transition-all duration-150 flex flex-col items-center justify-center select-none",
            compact ? "h-16 px-4 py-2 gap-2" : "p-6 gap-2.5",
            isDragging
              ? "border-primary bg-primary/10"
              : activeError
              ? "border-destructive/60 bg-destructive/5"
              : "border-border hover:border-primary/50 hover:bg-muted/30 bg-card/60",
            disabled && "opacity-60 cursor-not-allowed pointer-events-none bg-muted/20"
          )}
        >
          {compact ? (
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground">
              {fileType === "image" ? (
                <ImageIcon className="size-4 text-primary shrink-0" />
              ) : (
                <Upload className="size-4 text-primary shrink-0" />
              )}
              <span className="truncate">{defaultPlaceholder}</span>
            </div>
          ) : (
            <>
              <div className="size-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shadow-xs">
                {isDragging ? (
                  <Upload className="size-5 animate-bounce" />
                ) : fileType === "image" ? (
                  <ImageIcon className="size-5" />
                ) : (
                  <Upload className="size-5" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-bold text-foreground">
                  {defaultPlaceholder}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {defaultHelper}
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {/* Error Message */}
      {activeError && (
        <p className="text-xs text-destructive font-medium flex items-center gap-1.5 pt-0.5">
          <WarningCircle className="size-3.5 shrink-0" />
          <span>{activeError}</span>
        </p>
      )}
    </div>
  );
}
