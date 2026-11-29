"use client";

import { Info } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/badge";
import { FileUpload } from "@/components/shared/file-upload";

export interface VehiclePhotoUploadGridProps {
  frontImage: File | null;
  onFrontImageChange: (file: File | null) => void;
  existingFrontUrl?: string | null;
  frontImageError?: string;

  angleImage: File | null;
  onAngleImageChange: (file: File | null) => void;
  existingAngleUrl?: string | null;
  angleImageError?: string;

  sideImage: File | null;
  onSideImageChange: (file: File | null) => void;
  existingSideUrl?: string | null;
  sideImageError?: string;

  rearImage: File | null;
  onRearImageChange: (file: File | null) => void;
  existingRearUrl?: string | null;
  rearImageError?: string;

  disabled?: boolean;
}

interface PhotoSlotConfig {
  id: "frontImage" | "angleImage" | "sideImage" | "rearImage";
  index: number;
  title: string;
  badge: string;
  subtitle: string;
  placeholder: string;
  helperText: string;
}

const PHOTO_SLOTS: PhotoSlotConfig[] = [
  {
    id: "frontImage",
    index: 1,
    title: "Front View",
    badge: "Primary Clearance",
    subtitle: "Front fascia, headlights, radiator grille, and front registration plate.",
    placeholder: "Upload Front View photo, or drag & drop",
    helperText: "PNG, JPG, or WebP (Head-on perspective, max 10MB)",
  },
  {
    id: "angleImage",
    index: 2,
    title: "Front 3/4 Angle",
    badge: "Perspective",
    subtitle: "Three-quarter perspective showing front bumper and driver side cabin.",
    placeholder: "Upload Front 3/4 Angle photo, or drag & drop",
    helperText: "PNG, JPG, or WebP (Corner perspective, max 10MB)",
  },
  {
    id: "sideImage",
    index: 3,
    title: "Side Profile",
    badge: "Lateral Wheelbase",
    subtitle: "Complete lateral wheelbase, passenger doors, side mirrors, and cargo bed.",
    placeholder: "Upload Side Profile photo, or drag & drop",
    helperText: "PNG, JPG, or WebP (Lateral profile, max 10MB)",
  },
  {
    id: "rearImage",
    index: 4,
    title: "Rear / Cargo Bed",
    badge: "Tailgate & Bed",
    subtitle: "Rear tailgate, cargo tub, tail lamps, and rear bumper assembly.",
    placeholder: "Upload Rear / Cargo Bed photo, or drag & drop",
    helperText: "PNG, JPG, or WebP (Rear fascia & bed, max 10MB)",
  },
];

export function VehiclePhotoUploadGrid({
  frontImage,
  onFrontImageChange,
  existingFrontUrl,
  frontImageError,
  angleImage,
  onAngleImageChange,
  existingAngleUrl,
  angleImageError,
  sideImage,
  onSideImageChange,
  existingSideUrl,
  sideImageError,
  rearImage,
  onRearImageChange,
  existingRearUrl,
  rearImageError,
  disabled = false,
}: VehiclePhotoUploadGridProps) {
  function getValue(slotId: PhotoSlotConfig["id"]): File | null {
    switch (slotId) {
      case "frontImage":
        return frontImage;
      case "angleImage":
        return angleImage;
      case "sideImage":
        return sideImage;
      case "rearImage":
        return rearImage;
    }
  }

  function getExistingUrl(slotId: PhotoSlotConfig["id"]): string | null | undefined {
    switch (slotId) {
      case "frontImage":
        return frontImageError ? null : existingFrontUrl;
      case "angleImage":
        return angleImageError ? null : existingAngleUrl;
      case "sideImage":
        return sideImageError ? null : existingSideUrl;
      case "rearImage":
        return rearImageError ? null : existingRearUrl;
    }
  }

  function getHandler(slotId: PhotoSlotConfig["id"]): (file: File | null) => void {
    switch (slotId) {
      case "frontImage":
        return onFrontImageChange;
      case "angleImage":
        return onAngleImageChange;
      case "sideImage":
        return onSideImageChange;
      case "rearImage":
        return onRearImageChange;
    }
  }

  function getError(slotId: PhotoSlotConfig["id"]): string | undefined {
    switch (slotId) {
      case "frontImage":
        return frontImageError;
      case "angleImage":
        return angleImageError;
      case "sideImage":
        return sideImageError;
      case "rearImage":
        return rearImageError;
    }
  }

  return (
    <div className="space-y-4">
      {/* Informational Guidance Banner */}
      <div className="flex items-center gap-2.5 p-3 rounded-xl bg-primary/5 border border-primary/15 text-xs text-muted-foreground">
        <Info className="size-4 text-primary shrink-0" />
        <span className="leading-relaxed">
          Standard fleet protocols capture 4 exterior inspection angles matching the vehicle photographic record. Front View acts as the primary identification asset.
        </span>
      </div>

      {/* 4 Angle Upload Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PHOTO_SLOTS.map((slot) => {
          const value = getValue(slot.id);
          const onChange = getHandler(slot.id);
          const error = getError(slot.id);

          return (
            <div
              key={slot.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 space-y-3 shadow-2xs hover:border-border/80 transition-all"
            >
              {/* Slot Header */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center justify-center size-5 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                      {slot.index}
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-foreground truncate">
                      {slot.title}
                    </h4>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-normal line-clamp-2">
                    {slot.subtitle}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold border-border bg-muted/30 text-muted-foreground shrink-0 whitespace-nowrap"
                >
                  {slot.badge}
                </Badge>
              </div>

              {/* Individual File Dropzone & Preview */}
              <FileUpload
                id={`vehicle-${slot.id}`}
                name={slot.id}
                fileType="image"
                maxSizeMb={10}
                value={value}
                existingUrl={getExistingUrl(slot.id)}
                onChange={onChange}
                error={error}
                disabled={disabled}
                placeholder={slot.placeholder}
                helperText={slot.helperText}
                compact={false}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
