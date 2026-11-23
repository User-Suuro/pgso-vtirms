"use client";

import { useRef, useState } from "react";
import {
  Camera,
  Eye,
  SpinnerGap,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { compressImageToDataUrl } from "@/lib/driver-offline";
import { uploadTripTicketSupportingFileAction } from "@/actions/trip-ticket.actions";

interface DriverOfflinePhotoBoxProps {
  label: string;
  placeholder: string;
  fileUrl?: string | null;
  fileName?: string | null;
  offlineDataUrl?: string | null;
  isOnline: boolean;
  onOnlineUploaded: (meta: { fileId: number; filename: string; url: string }) => void;
  onOfflineCaptured: (meta: { dataUrl: string; filename: string }) => void;
  onClear: () => void;
}

/**
 * Mobile camera/file upload control that uploads immediately online or compresses locally offline.
 */
export function DriverOfflinePhotoBox({
  label,
  placeholder,
  fileUrl,
  fileName,
  offlineDataUrl,
  isOnline,
  onOnlineUploaded,
  onOfflineCaptured,
  onClear,
}: DriverOfflinePhotoBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const hasFile = Boolean(fileName || offlineDataUrl);
  const previewSrc = offlineDataUrl || fileUrl || null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      setIsProcessing(true);

      if (isOnline) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await uploadTripTicketSupportingFileAction(fd);
        if (res.success && res.fileId && res.filename && res.url) {
          onOnlineUploaded({
            fileId: res.fileId,
            filename: res.filename,
            url: res.url,
          });
          toast.success("Photo uploaded", { description: res.filename });
          return;
        }
      }

      // Offline or fallback: compress cleanly on device for deferred sync
      const dataUrl = await compressImageToDataUrl(file);
      onOfflineCaptured({ dataUrl, filename: file.name });
      toast.info("Saved on device", {
        description: `${file.name} will sync automatically when online.`,
      });
    } catch (err) {
      toast.error("Capture failed", {
        description: err instanceof Error ? err.message : "Unable to process file.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className={`rounded-xl border-2 border-dashed p-3.5 space-y-2.5 ${
        hasFile
          ? "border-emerald-500/40 bg-emerald-500/5"
          : "border-primary/25 bg-muted/20"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground truncate">{label}</p>
          <p
            className={`text-[11px] mt-0.5 truncate ${
              hasFile
                ? "font-mono text-primary font-semibold"
                : "text-muted-foreground"
            }`}
          >
            {fileName || placeholder}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*,.pdf"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center gap-1.5 shrink-0">
          {previewSrc && !offlineDataUrl && (
            <a
              href={previewSrc}
              target="_blank"
              rel="noreferrer"
              className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1 text-primary"
            >
              <Eye className="size-3.5" />
              <span>View</span>
            </a>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isProcessing}
            onClick={() => inputRef.current?.click()}
            className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            {isProcessing ? (
              <SpinnerGap className="size-3.5 animate-spin" />
            ) : (
              <Camera className="size-3.5 text-primary" />
            )}
            <span>{hasFile ? "Replace" : "Take / Upload Photo"}</span>
          </Button>
          {hasFile && (
            <button
              type="button"
              aria-label={`Remove ${label}`}
              onClick={onClear}
              className="size-9 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {offlineDataUrl && offlineDataUrl.startsWith("data:image/") && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={offlineDataUrl}
          alt={label}
          className="h-24 w-auto rounded-lg border border-border object-cover"
        />
      )}
    </div>
  );
}
