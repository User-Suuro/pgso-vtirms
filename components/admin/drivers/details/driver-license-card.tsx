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
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>("");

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
              <div className="rounded-lg border border-border p-2 bg-muted/10 flex flex-col items-center justify-center text-center gap-1.5 min-h-[90px]">
                {driver.licenseFrontImageUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewImageUrl(driver.licenseFrontImageUrl);
                      setPreviewTitle(`LTO License Front — ${driver.fullName}`);
                    }}
                    className="size-full flex flex-col items-center justify-center gap-1 cursor-pointer hover:opacity-80 transition-opacity"
                  >
                    <div className="relative w-full h-14 rounded overflow-hidden bg-background">
                      <Image
                        src={driver.licenseFrontImageUrl}
                        alt="License Front"
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-primary flex items-center gap-0.5">
                      <Eye className="size-2.5" />
                      <span>Front Side</span>
                    </span>
                  </button>
                ) : (
                  <div className="flex flex-col items-center text-muted-foreground py-2">
                    <ImageIcon className="size-5 mb-1 opacity-40" />
                    <span className="text-[10px]">No Front Image</span>
                  </div>
                )}
              </div>

              {/* Back Photo */}
              <div className="rounded-lg border border-border p-2 bg-muted/10 flex flex-col items-center justify-center text-center gap-1.5 min-h-[90px]">
                {driver.licenseBackImageUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewImageUrl(driver.licenseBackImageUrl);
                      setPreviewTitle(`LTO License Back — ${driver.fullName}`);
                    }}
                    className="size-full flex flex-col items-center justify-center gap-1 cursor-pointer hover:opacity-80 transition-opacity"
                  >
                    <div className="relative w-full h-14 rounded overflow-hidden bg-background">
                      <Image
                        src={driver.licenseBackImageUrl}
                        alt="License Back"
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-primary flex items-center gap-0.5">
                      <Eye className="size-2.5" />
                      <span>Back Side</span>
                    </span>
                  </button>
                ) : (
                  <div className="flex flex-col items-center text-muted-foreground py-2">
                    <ImageIcon className="size-5 mb-1 opacity-40" />
                    <span className="text-[10px]">No Back Image</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Full Size Image Preview Modal */}
      <Dialog
        open={!!previewImageUrl}
        onOpenChange={(open) => !open && setPreviewImageUrl(null)}
      >
        <DialogContent className="max-w-xl p-0 overflow-hidden border border-border">
          <DialogHeader className="p-4 border-b border-border bg-muted/20">
            <DialogTitle className="text-sm font-bold text-foreground">
              {previewTitle}
            </DialogTitle>
          </DialogHeader>
          <div className="p-4 flex items-center justify-center bg-black/5 dark:bg-black/40 min-h-[300px]">
            {previewImageUrl && (
              <div className="relative w-full max-w-lg aspect-16/10 rounded-lg overflow-hidden border border-border shadow-md">
                <Image
                  src={previewImageUrl}
                  alt={previewTitle}
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
