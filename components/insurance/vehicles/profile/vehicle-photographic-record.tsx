"use client";

import { useState } from "react";
import Image from "next/image";
import { Camera, CheckCircle, WarningCircle, ImageBroken, ArrowsOut, FileX } from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehiclePhotographicRecordProps {
  vehicle: VehicleWithDetails;
}

interface PhotoAngle {
  id: string;
  label: string;
  src: string | null;
  description: string;
}

export function VehiclePhotographicRecord({ vehicle }: VehiclePhotographicRecordProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoAngle | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // 4 Standard Inspection Angles referenced strictly from database records
  const photos: PhotoAngle[] = [
    {
      id: "front",
      label: "Front View",
      src: vehicle.frontImageUrl || vehicle.imageUrl || null,
      description: "Front fascia, headlights, radiator grille, and front registration plate",
    },
    {
      id: "angle",
      label: "Front 3/4 Angle",
      src: vehicle.angleImageUrl || null,
      description: "Three-quarter perspective view showing front bumper and driver side cabin",
    },
    {
      id: "side",
      label: "Side Profile",
      src: vehicle.sideImageUrl || null,
      description: "Complete lateral wheelbase, passenger doors, side mirrors, and cargo bed",
    },
    {
      id: "rear",
      label: "Rear / Cargo Bed",
      src: vehicle.rearImageUrl || null,
      description: "Rear tailgate, cargo tub, tail lamps, and rear bumper assembly",
    },
  ];

  function handleImageError(photoId: string) {
    setFailedImages((prev) => ({ ...prev, [photoId]: true }));
  }

  const recordedCount = photos.filter(
    (p) => Boolean(p.src) && !failedImages[p.id]
  ).length;

  return (
    <>
      <Card className="border-border bg-card shadow-xs overflow-hidden">
        {/* Card Header */}
        <CardHeader className="p-4 sm:p-6 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="size-4 text-primary shrink-0" />
            <CardTitle className="text-sm sm:text-base font-bold text-foreground">
              Vehicle Photographic Record (4 Exterior Angles)
            </CardTitle>
          </div>

          {/* Dynamic Status Badge matching actual database records */}
          {recordedCount === 4 ? (
            <Badge
              variant="outline"
              className="text-xs font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1.5"
            >
              <CheckCircle className="size-3.5" />
              <span>4/4 Angles on File</span>
            </Badge>
          ) : recordedCount > 0 ? (
            <Badge
              variant="outline"
              className="text-xs font-semibold border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 gap-1.5"
            >
              <WarningCircle className="size-3.5" />
              <span>{recordedCount}/4 Angles on File</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-xs font-semibold border-border bg-muted/30 text-muted-foreground gap-1.5"
            >
              <FileX className="size-3.5 text-rose-500 dark:text-rose-400" />
              <span>No Photographic Records on File</span>
            </Badge>
          )}
        </CardHeader>

        {/* 4 Photos Grid */}
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {photos.map((photo) => {
              const isAvailable = Boolean(photo.src) && !failedImages[photo.id];

              if (!isAvailable) {
                // Missing record placeholder state
                return (
                  <div
                    key={photo.id}
                    className="flex flex-col rounded-xl overflow-hidden border border-dashed border-border/80 bg-muted/10 shadow-2xs select-none"
                  >
                    <div className="flex flex-col items-center justify-center w-full h-40 sm:h-44 p-4 text-center">
                      <div className="size-10 rounded-full bg-muted/50 flex items-center justify-center mb-2.5">
                        <ImageBroken className="size-5 text-muted-foreground/60" />
                      </div>
                      <span className="text-xs font-semibold text-foreground/80">
                        Photograph Missing
                      </span>
                      <span className="text-[11px] text-muted-foreground mt-0.5 max-w-[140px] leading-tight">
                        No image file referenced in database
                      </span>
                    </div>

                    {/* Bottom Label Bar */}
                    <div className="p-3 bg-muted/20 border-t border-border/60 text-center space-y-0.5">
                      <span className="text-xs font-medium text-muted-foreground block">
                        {photo.label}
                      </span>
                      <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 block">
                        Record Not Found
                      </span>
                    </div>
                  </div>
                );
              }

              // Verified Photo State
              return (
                <div
                  key={photo.id}
                  onClick={() => setSelectedPhoto(photo)}
                  className="group relative flex flex-col rounded-xl overflow-hidden border border-border bg-card hover:border-primary/50 transition-all cursor-pointer shadow-2xs hover:shadow-xs"
                >
                  {/* Photo Container */}
                  <div className="relative w-full h-40 sm:h-44 bg-muted/30 overflow-hidden">
                    <Image
                      src={photo.src!}
                      alt={`${vehicle.plateNo} - ${photo.label}`}
                      fill
                      unoptimized
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      onError={() => handleImageError(photo.id)}
                    />
                    {/* Hover Overlay */}
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                      <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-black/60 backdrop-blur-xs text-xs font-semibold">
                        <ArrowsOut className="size-4" />
                        <span>Expand</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Label Bar */}
                  <div className="p-3 bg-card border-t border-border text-center space-y-0.5">
                    <span className="text-xs font-semibold text-foreground block">
                      {photo.label}
                    </span>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center justify-center gap-1">
                      <CheckCircle className="size-3" />
                      <span>On File</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Full Size Image Preview Lightbox */}
      <Dialog
        open={Boolean(selectedPhoto && selectedPhoto.src && !failedImages[selectedPhoto.id])}
        onOpenChange={(open) => !open && setSelectedPhoto(null)}
      >
        <DialogContent className="max-w-3xl p-0 overflow-hidden bg-card border-border">
          {selectedPhoto && selectedPhoto.src && (
            <div>
              <DialogHeader className="p-4 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
                <div>
                  <DialogTitle className="text-base font-bold text-foreground">
                    {vehicle.plateNo} — {selectedPhoto.label}
                  </DialogTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {selectedPhoto.description}
                  </p>
                </div>
              </DialogHeader>

              <div className="relative w-full h-[450px] sm:h-[500px] bg-black/90 flex items-center justify-center">
                <Image
                  src={selectedPhoto.src}
                  alt={selectedPhoto.label}
                  fill
                  unoptimized
                  sizes="(max-width: 768px) 100vw, 768px"
                  className="object-contain"
                  priority
                  onError={() => handleImageError(selectedPhoto.id)}
                />
              </div>

              <div className="p-3 bg-muted/30 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                <span>Exterior Photographic Record</span>
                <span className="font-mono">{vehicle.chassisNo}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
