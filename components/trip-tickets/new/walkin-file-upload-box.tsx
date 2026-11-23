"use client";

import { useRef, useState } from "react";
import { FileArrowUp, Eye, X, SpinnerGap } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { uploadTripTicketSupportingFileAction } from "@/actions/trip-ticket.actions";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";

interface WalkinFileUploadBoxProps {
  label: string;
  placeholder: string;
  required?: boolean;
  value?: UploadedScanMeta | null;
  onUploaded: (meta: UploadedScanMeta) => void;
  onClear?: () => void;
  compact?: boolean;
}

export function WalkinFileUploadBox({
  label,
  placeholder,
  required = false,
  value,
  onUploaded,
  onClear,
  compact = false,
}: WalkinFileUploadBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      setIsUploading(true);
      const fd = new FormData();
      fd.append("file", file);
      const res = await uploadTripTicketSupportingFileAction(fd);
      if (!res.success || !res.fileId || !res.filename || !res.url) {
        toast.error("Upload Failed", {
          description: res.error || "Unable to upload scan.",
        });
        return;
      }
      onUploaded({
        fileId: res.fileId,
        filename: res.filename,
        url: res.url,
      });
      toast.success("Scan uploaded", { description: res.filename });
    } catch (err: unknown) {
      toast.error("Upload Error", {
        description:
          err instanceof Error ? err.message : "Failed to upload file.",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      className={`rounded-xl border-2 border-dashed ${
        value
          ? "border-emerald-500/40 bg-emerald-500/5"
          : "border-primary/30 bg-blue-50/20 dark:bg-primary/5"
      } ${compact ? "p-3.5" : "p-4"} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-foreground truncate">
          {label} {required && <span className="text-destructive">*</span>}
        </p>
        <p
          className={`text-[11px] mt-0.5 truncate ${
            value
              ? "font-mono text-primary font-semibold"
              : "text-muted-foreground"
          }`}
        >
          {value ? value.filename : placeholder}
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center gap-1.5 shrink-0">
        {value?.url && (
          <a
            href={value.url}
            target="_blank"
            rel="noreferrer"
            className="h-8 px-2.5 rounded-lg border border-border bg-card hover:bg-muted text-[11px] font-semibold inline-flex items-center gap-1 text-primary"
          >
            <Eye className="size-3.5" />
            <span>View</span>
          </a>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="h-8 px-3 rounded-lg border-border bg-card hover:bg-muted text-xs font-semibold cursor-pointer gap-1.5"
        >
          {isUploading ? (
            <SpinnerGap className="size-3.5 animate-spin" />
          ) : (
            <FileArrowUp className="size-3.5 text-primary" />
          )}
          <span>{value ? "Replace" : compact ? "Attach" : "Attach / Replace File"}</span>
        </Button>
        {value && onClear && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClear}
            title="Remove uploaded scan"
            className="h-8 px-2 text-muted-foreground hover:text-destructive cursor-pointer"
          >
            <X className="size-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
