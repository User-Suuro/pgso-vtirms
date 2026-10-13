"use client";

import { useState } from "react";
import Image from "next/image";
import { Camera, CheckCircle2, Maximize2 } from "lucide-react";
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
  src: string;
  description: string;
}

export function VehiclePhotographicRecord({ vehicle }: VehiclePhotographicRecordProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoAngle | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const defaultFallbacks: Record<string, string> = {
    front: "/images/vehicles/hilux/front.jpg",
    angle: "/images/vehicles/hilux/angle.jpg",
    side: "/images/vehicles/hilux/side.jpg",
    rear: "/images/vehicles/hilux/rear.jpg",
  };

  // 4 Standard Inspection Angles matching the Figma design
  const photos: PhotoAngle[] = [
    {
      id: "front",
      label: "Front View",
      src: vehicle.frontImageUrl || vehicle.imageUrl || defaultFallbacks.front,
      description: "Front fascia, headlights, radiator grille, and front registration plate",
    },
    {
      id: "angle",
      label: "Front 3/4 Angle",
      src: vehicle.angleImageUrl || defaultFallbacks.angle,
      description: "Three-quarter perspective view showing front bumper and driver side cabin",
    },
    {
      id: "side",
      label: "Side Profile",
      src: vehicle.sideImageUrl || defaultFallbacks.side,
      description: "Complete lateral wheelbase, passenger doors, side mirrors, and cargo bed",
    },
    {
      id: "rear",
      label: "Rear / Cargo Bed",
      src: vehicle.rearImageUrl || defaultFallbacks.rear,
      description: "Rear tailgate, cargo tub, tail lamps, and rear bumper assembly",
    },
  ];

  function getEffectiveSrc(photo: PhotoAngle): string {
    if (failedImages[photo.id]) {
      return defaultFallbacks[photo.id] || "/images/vehicles/hilux/front.jpg";
    }
    return photo.src;
  }

  function handleImageError(photoId: string) {
    setFailedImages((prev) => ({ ...prev, [photoId]: true }));
  }

  return (
    <>
      <Card className="border-border bg-card shadow-xs overflow-hidden">
        {/* Card Header */}
        <CardHeader className="p-4 sm:p-5 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Camera className="size-4 text-primary shrink-0" />
            <CardTitle className="text-sm sm:text-base font-bold text-foreground">
              Vehicle Photographic Record (4 Exterior Angles)
            </CardTitle>
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-semibold border-border bg-background text-muted-foreground gap-1"
          >
            <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
            <span>Verified File</span>
          </Badge>
        </CardHeader>

        {/* 4 Photos Grid */}
        <CardContent className="p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {photos.map((photo) => {
              const effectiveSrc = getEffectiveSrc(photo);
              const isFallback = failedImages[photo.id];

              return (
                <div
                  key={photo.id}
                  onClick={() => setSelectedPhoto(photo)}
                  className="group relative flex flex-col rounded-xl overflow-hidden border border-border bg-card hover:border-primary/50 transition-all cursor-pointer shadow-2xs hover:shadow-xs"
                >
                  {/* Photo Container */}
                  <div className="relative w-full h-40 sm:h-44 bg-muted/30 overflow-hidden">
                    <Image
                      src={effectiveSrc}
                      alt={`${vehicle.plateNo} - ${photo.label}`}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      onError={() => handleImageError(photo.id)}
                    />
                    {/* Hover Overlay */}
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-xs text-xs font-semibold">
                        <Maximize2 className="size-3.5" />
                        <span>Expand</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Label Bar */}
                  <div className="p-2.5 bg-card border-t border-border text-center space-y-0.5">
                    <span className="text-xs font-semibold text-foreground block">
                      {photo.label}
                    </span>
                    {isFallback && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium block">
                        Standard Model (File Missing)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Full Size Image Preview Lightbox */}
      <Dialog open={!!selectedPhoto} onOpenChange={(open) => !open && setSelectedPhoto(null)}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden bg-card border-border">
          {selectedPhoto && (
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
                  src={getEffectiveSrc(selectedPhoto)}
                  alt={selectedPhoto.label}
                  fill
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
