"use client";

import { useState } from "react";
import { Users, User, CheckCircle, PenNib, FileText } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

type PassengerSignoff = NonNullable<
  TripTicketDetailRecord["driverFieldLog"]
>["passengerSignoffs"][number];

interface PassengerManifestCardProps {
  requesterName: string;
  requestingOffice: string;
  passengerNames?: string | null;
  passengerCount?: number;
  driverFieldLog?: TripTicketDetailRecord["driverFieldLog"];
  className?: string;
}

export function PassengerManifestCard({
  requesterName,
  requestingOffice,
  passengerNames,
  passengerCount = 1,
  driverFieldLog,
  className,
}: PassengerManifestCardProps) {
  const [previewSignoff, setPreviewSignoff] = useState<PassengerSignoff | null>(null);

  const passengers = passengerNames
    ? passengerNames
        .split(/[,\n;|]+/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const signoffs = driverFieldLog?.passengerSignoffs ?? [];
  const signoffByName = new Map(
    signoffs.map((s) => [s.name.trim().toLowerCase(), s])
  );
  const extraSignoffs = signoffs.filter(
    (s) =>
      s.isExtra ||
      !passengers.some((p) => p.toLowerCase() === s.name.trim().toLowerCase())
  );
  const digitalSignedCount = signoffs.filter(
    (s) => Boolean(s.signatureDataUrl || s.signedAt)
  ).length;

  const displayCount = Math.max(
    passengerCount,
    passengers.length + extraSignoffs.length > 0
      ? passengers.length + extraSignoffs.length
      : 1
  );

  return (
    <>
      <Card className={cn("border-border bg-card shadow-xs", className)}>
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <Users className="size-5 text-primary" />
              <span>Passenger Manifest</span>
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              {digitalSignedCount > 0 ? (
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                >
                  <CheckCircle className="size-3.5 mr-1" />
                  {digitalSignedCount} Signed on Driver App
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="text-[11px] font-medium bg-muted/50 text-muted-foreground border-border"
                >
                  <FileText className="size-3.5 mr-1" />
                  Paper Trip Ticket / No Mobile Sign-Offs
                </Badge>
              )}
              <Badge
                variant="outline"
                className="text-xs font-bold bg-primary/10 text-primary border-primary/20"
              >
                {displayCount} Passenger{displayCount > 1 ? "s" : ""}
              </Badge>
            </div>
          </div>
          <CardDescription className="text-xs">
            Authorized provincial personnel and optional mobile boarding signatures (paper copies remain valid).
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          {/* Requester / Chief of Mission */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Requester / Chief of Mission
            </div>
            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-center gap-3">
              <div className="size-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                {requesterName ? requesterName[0].toUpperCase() : <User className="size-4" />}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-xs text-foreground truncate">{requesterName}</p>
                <p className="text-[11px] text-muted-foreground truncate">{requestingOffice}</p>
              </div>
            </div>
          </div>

          {/* Authorized Passengers on Board */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Authorized Traveling Passengers
            </div>
            {passengers.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {passengers.map((name, i) => {
                  const match = signoffByName.get(name.toLowerCase());
                  const hasSigned = Boolean(match?.signatureDataUrl || match?.signedAt);

                  return (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg bg-muted/20 border border-border flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="size-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-[10px] font-bold shrink-0">
                          {i + 1}
                        </span>
                        <span className="text-foreground font-medium truncate">{name}</span>
                      </div>
                      {hasSigned && match ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPreviewSignoff(match)}
                          className="h-7 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 shrink-0 cursor-pointer gap-1"
                        >
                          <PenNib className="size-3" />
                          <span>Signed</span>
                        </Button>
                      ) : digitalSignedCount > 0 ? (
                        <span className="text-[10px] text-muted-foreground font-medium shrink-0">
                          Paper Copy
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-muted/20 border border-border text-xs text-muted-foreground text-center">
                No additional passengers listed.
              </div>
            )}
          </div>

          {/* Extra Passengers Added by Driver (Optional) */}
          {extraSignoffs.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
                Extra Passengers Added on Driver App
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {extraSignoffs.map((extra, idx) => {
                  const hasSigned = Boolean(extra.signatureDataUrl || extra.signedAt);
                  return (
                    <div
                      key={`${extra.name}-${idx}`}
                      className="p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/25 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{extra.name}</p>
                        <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                          {extra.role || "Extra Passenger"}
                        </p>
                      </div>
                      {hasSigned && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPreviewSignoff(extra)}
                          className="h-7 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 shrink-0 cursor-pointer gap-1"
                        >
                          <PenNib className="size-3" />
                          <span>Signed</span>
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Mobile Field Log Snapshot for PGSO Reference */}
          {driverFieldLog && (driverFieldLog.arrivalOdometer || driverFieldLog.fuelConsumedLiters || driverFieldLog.notes) && (
            <div className="p-3 rounded-lg border border-border bg-muted/20 text-xs space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Driver Mobile Field Log Snapshot
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-foreground">
                {driverFieldLog.arrivalOdometer ? (
                  <span>
                    Arrival Odometer:{" "}
                    <strong className="font-mono">
                      {driverFieldLog.arrivalOdometer.toLocaleString("en-US")} km
                    </strong>
                  </span>
                ) : null}
                {driverFieldLog.fuelConsumedLiters ? (
                  <span>
                    Fuel Logged:{" "}
                    <strong className="font-mono">{driverFieldLog.fuelConsumedLiters} L</strong>
                    {driverFieldLog.fuelReceiptNo ? ` (OR #${driverFieldLog.fuelReceiptNo})` : ""}
                  </span>
                ) : null}
                {driverFieldLog.odometerPhotoUrl && (
                  <a
                    href={driverFieldLog.odometerPhotoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary font-semibold hover:underline"
                  >
                    View Odometer Photo
                  </a>
                )}
                {driverFieldLog.fuelReceiptUrl && (
                  <a
                    href={driverFieldLog.fuelReceiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary font-semibold hover:underline"
                  >
                    View Fuel Receipt
                  </a>
                )}
              </div>
              {driverFieldLog.notes && (
                <p className="text-[11px] text-muted-foreground pt-1">
                  Note: {driverFieldLog.notes}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(previewSignoff)}
        onOpenChange={(open) => {
          if (!open) setPreviewSignoff(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Passenger Digital Signature
            </DialogTitle>
            <DialogDescription className="text-xs">
              {previewSignoff?.name}
              {previewSignoff?.signedAt
                ? ` • Signed ${new Date(previewSignoff.signedAt).toLocaleString("en-US")}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {previewSignoff?.signatureDataUrl ? (
            <div className="rounded-lg border border-border bg-white p-3 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewSignoff.signatureDataUrl}
                alt={`Signature of ${previewSignoff.name}`}
                className="max-h-48 w-auto object-contain"
              />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Confirmed digitally on the Driver Portal without a drawn signature image.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
