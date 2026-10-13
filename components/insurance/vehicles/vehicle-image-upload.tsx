"use client";

import { FileUpload } from "@/components/shared/file-upload";

interface VehicleImageUploadProps {
  onFileSelect: (file: File | null) => void;
  error?: string;
}

export function VehicleImageUpload({
  onFileSelect,
  error,
}: VehicleImageUploadProps) {
  return (
    <FileUpload
      id="vehicle-image-upload"
      fileType="image"
      maxSizeMb={10}
      onChange={onFileSelect}
      error={error}
      placeholder="Click to upload vehicle photo, or drag and drop"
      helperText="Supports PNG, JPG, or WebP up to 10MB"
    />
  );
}

