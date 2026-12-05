"use client";

import { useRef, useState } from "react";
import { FileArrowUp, Eye, X, SpinnerGap } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { DocumentPreviewModal } from "@/components/shared/document-preview-modal";
import { SignatureCropDialog } from "@/components/shared/signature-crop-dialog";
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
  tall?: boolean;
  uploadButtonLabel?: string;
  accept?: string;
  imageOnly?: boolean;
}

const IMAGE_STAMP_ACCEPT = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
const DEFAULT_SCAN_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";

export function WalkinFileUploadBox({
  label,
  placeholder,
  required = false,
  value,
  onUploaded,
  onClear,
  compact = false,
  tall = false,
  uploadButtonLabel,
  accept,
  imageOnly = false,
}: WalkinFileUploadBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pendingSignatureFile, setPendingSignatureFile] = useState<File | null>(null);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);

  const effectiveAccept = accept || (imageOnly ? IMAGE_STAMP_ACCEPT : DEFAULT_SCAN_ACCEPT);

  const uploadProcessedFile = async (
    fileToUpload: File,
    wasCleaned = false
  ) => {
    try {
      setIsUploading(true);
      const fd = new FormData();
      fd.append("file", fileToUpload);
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
      toast.success(
        imageOnly
          ? wasCleaned
            ? "Signature cropped, cleaned & uploaded"
            : "Signature cropped & uploaded"
          : "Scan uploaded",
        { description: res.filename }
      );
    } catch (err: unknown) {
      toast.error("Upload Error", {
        description:
          err instanceof Error ? err.message : "Failed to upload file.",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (imageOnly) {
      const lowerName = file.name.toLowerCase();
      const validExt = /\.(png|jpe?g|webp)$/.test(lowerName);
      const validMime =
        file.type === "image/png" ||
        file.type === "image/jpeg" ||
        file.type === "image/jpg" ||
        file.type === "image/webp";
      if (!validExt || !validMime) {
        toast.error("Image File Required", {
          description:
            "Signature stamps only accept PNG, JPG, or WEBP image files (PDF files are not supported).",
        });
        return;
      }
      setPendingSignatureFile(file);
      setCropDialogOpen(true);
      return;
    }

    await uploadProcessedFile(file, false);
  };

  return (
    <div
      style={tall ? { minHeight: "116px", padding: "24px 20px" } : undefined}
      className={`rounded-xl border-2 border-dashed ${
        value
          ? "border-emerald-500/40 bg-emerald-500/5"
          : "border-primary/30 bg-blue-50/20 dark:bg-primary/5"
      } ${tall ? "" : compact ? "p-3.5" : "p-4"} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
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
        accept={effectiveAccept}
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center gap-2 shrink-0">
        {value?.url && (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="h-8 px-3 rounded-lg border border-border bg-card hover:bg-muted text-[11px] font-semibold inline-flex items-center gap-1 text-primary cursor-pointer"
          >
            <Eye className="size-4" />
            <span>View</span>
          </button>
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
          <span>
            {value
              ? "Replace"
              : uploadButtonLabel ?? (compact ? "Attach" : "Attach / Replace File")}
          </span>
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
            <X className="size-4" />
          </Button>
        )}
      </div>

      {value?.url && (
        <DocumentPreviewModal
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          title={label}
          url={value.url}
          fileName={value.filename}
        />
      )}

      {imageOnly && (
        <SignatureCropDialog
          file={pendingSignatureFile}
          open={cropDialogOpen}
          onOpenChange={(nextOpen) => {
            setCropDialogOpen(nextOpen);
            if (!nextOpen) {
              setPendingSignatureFile(null);
            }
          }}
          onConfirm={(processedFile, wasCleaned) => {
            void uploadProcessedFile(processedFile, wasCleaned);
          }}
        />
      )}
    </div>
  );
}
