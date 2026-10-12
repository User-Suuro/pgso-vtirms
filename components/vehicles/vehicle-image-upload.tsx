"use client";

import { useState, useRef, ChangeEvent, DragEvent } from "react";
import Image from "next/image";
import { UploadCloud, X, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface VehicleImageUploadProps {
  onFileSelect: (file: File | null) => void;
  error?: string;
}

export function VehicleImageUpload({
  onFileSelect,
  error,
}: VehicleImageUploadProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      return;
    }

    const sizeInMb = (file.size / (1024 * 1024)).toFixed(2);
    setFileName(file.name);
    setFileSize(`${sizeInMb} MB`);

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    onFileSelect(file);
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  }

  function handleRemove() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setFileName(null);
    setFileSize(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onFileSelect(null);
  }

  return (
    <div className="space-y-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/jpg"
        onChange={handleChange}
        className="hidden"
        id="vehicle-image-upload"
      />

      {previewUrl ? (
        <div className="relative rounded-xl border border-border bg-muted/20 p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="relative size-32 sm:size-36 rounded-lg overflow-hidden border border-border bg-card shrink-0">
            <Image
              src={previewUrl}
              alt="Vehicle preview"
              fill
              className="object-cover"
            />
          </div>
          <div className="flex-1 space-y-1 text-center sm:text-left min-w-0">
            <p className="text-xs sm:text-sm font-bold text-foreground truncate">
              {fileName}
            </p>
            <p className="text-xs text-muted-foreground">{fileSize}</p>
            <p className="text-[11px] text-muted-foreground">
              Stored securely under government digital assets directory (%LOCALAPPDATA%).
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRemove}
            className="h-8 px-3 text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 shrink-0 cursor-pointer"
          >
            <X className="size-3.5" />
            <span>Remove</span>
          </Button>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors duration-150 flex flex-col items-center justify-center gap-2 ${
            isDragging
              ? "border-primary bg-primary/5"
              : error
              ? "border-destructive/60 bg-destructive/5"
              : "border-border hover:border-primary/50 hover:bg-muted/30"
          }`}
        >
          <div className="size-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            {isDragging ? (
              <UploadCloud className="size-5" />
            ) : (
              <ImageIcon className="size-5" />
            )}
          </div>
          <div className="space-y-0.5">
            <p className="text-xs sm:text-sm font-bold text-foreground">
              Click to upload vehicle photo, or drag and drop
            </p>
            <p className="text-[11px] text-muted-foreground">
              Supports PNG, JPG, or WebP up to 10MB
            </p>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-destructive font-medium">{error}</p>}
    </div>
  );
}
