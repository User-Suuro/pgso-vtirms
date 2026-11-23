"use client";

import { useState } from "react";
import Image from "next/image";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CreditCard, CheckCircle, WarningCircle, Eye, Image as ImageIcon } from "@phosphor-icons/react/dist/ssr";
import type { DriverItem } from "@/types/driver.types";

interface DriverLicenseCardProps {
  driver: DriverItem;
}

export function DriverLicenseCard({ driver }: DriverLicenseCardProps) {
  const [previewSide, setPreviewSide] = useState<"front" | "back" | null>(null);

  const previewImageUrl =
    previewSide === "front"
      ? driver.licenseFrontImageUrl || null
      : previewSide === "back"
      ? driver.licenseBackImageUrl || null
      : null;

  const previewTitle =
    previewSide === "front"
      ? `LTO License Front — ${driver.fullName}`
      : previewSide === "back"
      ? `LTO License Back — ${driver.fullName}`
      : "";

  const statusBadge =
    driver.licenseStatus === "valid" ? (
      <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px] font-bold">
        <CheckCircle className="size-3 mr-1" />
        Valid
      </Badge>
    ) : driver.licenseStatus === "expiring_soon" ? (
      <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[11px] font-bold">
        <WarningCircle className="size-3 mr-1" />
        Expiring Soon ({driver.daysUntilExpiry}d)
      </Badge>
    ) : driver.licenseStatus === "expired" ? (
      <Badge className="bg-destructive/10 text-destructive border-destructive/30 text-[11px] font-bold">
        <WarningCircle className="size-3 mr-1" />
        Expired
      </Badge>
    ) : (
      <Badge variant="outline" className="text-[11px]">
        Missing
      </Badge>
    );

  return (
    <>
      <Card className="border-border bg-card shadow-xs overflow-hidden">
        <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10 flex flex-row items-center justify-between gap-3 space-y-0">
          <div className="flex items-center gap-2">
            <CreditCard className="size-4 text-primary" />
            <CardTitle className="text-sm font-bold text-foreground">
              LTO Professional License
            </CardTitle>
          </div>
          {statusBadge}
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          {/* Highlighted License Number Box (matching Screenshot 1) */}
          <div className="p-4 rounded-xl bg-muted/30 border border-border/80">
            <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
              License Number
            </p>
            <p className="text-lg sm:text-xl font-mono font-extrabold text-primary tracking-wide mt-0.5">
              {driver.licenseNo || "No license number recorded"}
            </p>
          </div>

          {/* License Metadata */}
          <div className="space-y-2 text-xs">
            <div>
              <p className="text-muted-foreground font-medium">Restriction / DL Codes:</p>
              <p className="font-semibold text-foreground mt-0.5">
                {driver.licenseType || "Codes 1, 2, 3 (Heavy Vehicles)"}
              </p>
            </div>

            <div className="pt-2 border-t border-border flex items-center justify-between">
              <span className="text-muted-foreground">License Validity:</span>
              <span className="font-mono font-medium text-foreground">
                {driver.licenseExpiry || "N/A"}
              </span>
            </div>
          </div>

          {/* Optional License Front and Back Photos */}
          <div className="pt-3 border-t border-border space-y-2">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              License Photo Records
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Front Photo */}
              <button
                type="button"
                onClick={() => setPreviewSide("front")}
                className="rounded-lg border border-border p-2 bg-muted/10 hover:bg-muted/30 hover:border-primary/40 flex flex-col items-center justify-center text-center gap-1.5 min-h-[96px] cursor-pointer transition-colors"
                title="Click to inspect LTO License Front record"
              >
                {driver.licenseFrontImageUrl ? (
                  <>
                    <div className="relative w-full h-14 rounded overflow-hidden bg-background">
                      <Image
                        src={driver.licenseFrontImageUrl}
                        alt="License Front"
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-primary flex items-center gap-1">
                      <Eye className="size-3" />
                      <span>Inspect Front</span>
                    </span>
                  </>
                ) : (
                  <div className="flex flex-col items-center text-muted-foreground py-1.5 gap-1">
                    <ImageIcon className="size-5 opacity-50" />
                    <span className="text-[11px] font-medium">No Front Photo</span>
                    <span className="text-[10px] font-semibold text-primary flex items-center gap-1">
                      <Eye className="size-2.5" />
                      <span>Inspect Record</span>
                    </span>
                  </div>
                )}
              </button>

              {/* Back Photo */}
              <button
                type="button"
                onClick={() => setPreviewSide("back")}
                className="rounded-lg border border-border p-2 bg-muted/10 hover:bg-muted/30 hover:border-primary/40 flex flex-col items-center justify-center text-center gap-1.5 min-h-[96px] cursor-pointer transition-colors"
                title="Click to inspect LTO License Back record"
              >
                {driver.licenseBackImageUrl ? (
                  <>
                    <div className="relative w-full h-14 rounded overflow-hidden bg-background">
                      <Image
                        src={driver.licenseBackImageUrl}
                        alt="License Back"
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-primary flex items-center gap-1">
                      <Eye className="size-3" />
                      <span>Inspect Back</span>
                    </span>
                  </>
                ) : (
                  <div className="flex flex-col items-center text-muted-foreground py-1.5 gap-1">
                    <ImageIcon className="size-5 opacity-50" />
                    <span className="text-[11px] font-medium">No Back Photo</span>
                    <span className="text-[10px] font-semibold text-primary flex items-center gap-1">
                      <Eye className="size-2.5" />
                      <span>Inspect Record</span>
                    </span>
                  </div>
                )}
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* License Record / Image Inspection Modal */}
      <Dialog
        open={previewSide !== null}
        onOpenChange={(open) => !open && setPreviewSide(null)}
      >
        <DialogContent className="max-w-xl p-0 overflow-hidden border border-border">
          <DialogHeader className="p-4 sm:p-5 border-b border-border bg-muted/20">
            <DialogTitle className="text-sm font-bold text-foreground break-words">
              {previewTitle}
            </DialogTitle>
          </DialogHeader>
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-center rounded-xl border border-border bg-muted/20 min-h-[260px] p-4">
              {previewImageUrl ? (
                <div className="relative w-full max-w-lg aspect-16/10 rounded-lg overflow-hidden border border-border shadow-md bg-background">
                  <Image
                    src={previewImageUrl}
                    alt={previewTitle}
                    fill
                    className="object-contain"
                    unoptimized
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center text-center max-w-sm space-y-2 py-6">
                  <div className="size-12 rounded-xl bg-muted border border-border flex items-center justify-center text-muted-foreground">
                    <ImageIcon className="size-6" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    No {previewSide === "front" ? "Front" : "Back"} License Scan Uploaded
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Digital scan for the {previewSide === "front" ? "front LTO photo card" : "back restriction codes"} is not yet attached. Physical verification reference is shown below.
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-muted/20 border border-border text-xs">
              <div>
                <span className="text-[11px] text-muted-foreground block">License Number</span>
                <span className="font-mono font-semibold text-foreground">{driver.licenseNo || "N/A"}</span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">Restriction / DL Codes</span>
                <span className="font-semibold text-foreground">{driver.licenseType || "Codes 1, 2, 3"}</span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">Expiration Date</span>
                <span className="font-mono font-semibold text-foreground">{driver.licenseExpiry || "N/A"}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              {previewSide && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant={previewSide === "front" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setPreviewSide("front")}
                    className="h-8 px-3 text-xs font-semibold cursor-pointer"
                  >
                    Front Side
                  </Button>
                  <Button
                    type="button"
                    variant={previewSide === "back" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setPreviewSide("back")}
                    className="h-8 px-3 text-xs font-semibold cursor-pointer"
                  >
                    Back Side
                  </Button>
                </div>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewSide(null)}
                className="h-8 px-4 text-xs font-semibold cursor-pointer ml-auto"
              >
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
