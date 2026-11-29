"use client";

import { useState } from "react";
import { Users, User, CheckCircle, PenNib, FileText } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
  editableBoarding?: boolean;
  boardedPassengers?: Record<string, boolean>;
  onToggleBoarded?: (passengerName: string, boarded: boolean) => void;
  cardTitle?: string;
  cardDescription?: string;
  maxColumns?: 2 | 3;
  embedded?: boolean;
  className?: string;
}

export function PassengerManifestCard({
  requesterName,
  requestingOffice,
  passengerNames,
  passengerCount = 1,
  driverFieldLog,
  editableBoarding = false,
  boardedPassengers,
  onToggleBoarded,
  cardTitle = "Passenger Manifest",
  cardDescription = "Authorized provincial personnel and optional mobile boarding signatures (paper copies remain valid).",
  maxColumns = 3,
  embedded = false,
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

  const getResponsiveGridClass = (count: number) => {
    if (count <= 1) return "grid grid-cols-1 gap-2";
    if (count === 2) return "grid grid-cols-1 sm:grid-cols-2 gap-2";
    return maxColumns === 3
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
      : "grid grid-cols-1 sm:grid-cols-2 gap-2";
  };

  const passengerGridClass = getResponsiveGridClass(passengers.length);
  const extraGridClass = getResponsiveGridClass(extraSignoffs.length);

  const bodyContent = (
    <div className="space-y-4">
      {/* Requester / Chief of Mission */}
      <div className="space-y-2">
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

      {/* Authorized Passengers on Board (2 columns full-width for 2 passengers, 3 columns for 3+) */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
          Authorized Traveling Passengers
        </div>
        {passengers.length > 0 ? (
          <div className={passengerGridClass}>
            {passengers.map((name, i) => {
              const match = signoffByName.get(name.toLowerCase());
              const hasSigned = Boolean(match?.signatureDataUrl || match?.signedAt);
              const isBoarded = boardedPassengers?.[name] ?? true;

              return (
                <div
                  key={`${name}-${i}`}
                  role={hasSigned && match ? "button" : undefined}
                  tabIndex={hasSigned && match ? 0 : undefined}
                  onClick={() => {
                    if (hasSigned && match) {
                      setPreviewSignoff(match);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (hasSigned && match && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      setPreviewSignoff(match);
                    }
                  }}
                  title={
                    hasSigned
                      ? "Click to preview passenger touchscreen signature"
                      : undefined
                  }
                  className={cn(
                    "p-3 rounded-lg border flex items-center justify-between gap-2 text-xs transition-colors",
                    isBoarded
                      ? "bg-muted/20 border-border"
                      : "bg-muted/40 border-dashed border-border opacity-75",
                    hasSigned &&
                      match &&
                      "cursor-pointer hover:border-primary/40 hover:bg-primary/5"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {editableBoarding && (
                      <input
                        type="checkbox"
                        checked={isBoarded}
                        aria-label={`Confirm ${name} boarded`}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          e.stopPropagation();
                          onToggleBoarded?.(name, e.target.checked);
                        }}
                        className="size-4 rounded border-border accent-primary cursor-pointer shrink-0"
                      />
                    )}
                    <span className="size-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-[10px] font-bold shrink-0">
                      {i + 1}
                    </span>
                    <span
                      className={cn(
                        "font-medium truncate",
                        isBoarded
                          ? "text-foreground"
                          : "text-muted-foreground line-through"
                      )}
                    >
                      {name}
                    </span>
                  </div>
                  {hasSigned && match ? (
                    <Badge
                      variant="outline"
                      className="h-6 px-2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10 shrink-0 gap-1"
                    >
                      <PenNib className="size-3" />
                      <span>Signed</span>
                    </Badge>
                  ) : editableBoarding ? (
                    <span className="text-[10px] font-medium text-muted-foreground shrink-0">
                      {isBoarded ? "Boarded" : "Absent"}
                    </span>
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
          <div className="p-3 rounded-lg border border-dashed border-border text-xs text-muted-foreground">
            Passenger names were not itemized; headcount recorded as {passengerCount}.
          </div>
        )}
      </div>

      {/* Extra Passengers Added by Driver (Optional) */}
      {extraSignoffs.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
            Extra Passengers Added on Driver App
          </div>
          <div className={extraGridClass}>
            {extraSignoffs.map((extra, idx) => {
              const hasSigned = Boolean(extra.signatureDataUrl || extra.signedAt);
              const isBoarded = boardedPassengers?.[extra.name] ?? true;

              return (
                <div
                  key={`${extra.name}-${idx}`}
                  role={hasSigned ? "button" : undefined}
                  tabIndex={hasSigned ? 0 : undefined}
                  onClick={() => {
                    if (hasSigned) setPreviewSignoff(extra);
                  }}
                  onKeyDown={(e) => {
                    if (hasSigned && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      setPreviewSignoff(extra);
                    }
                  }}
                  className={cn(
                    "p-3 rounded-lg bg-amber-500/5 border border-amber-500/25 flex items-center justify-between gap-2 text-xs transition-colors",
                    hasSigned && "cursor-pointer hover:border-amber-500/50"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {editableBoarding && (
                      <input
                        type="checkbox"
                        checked={isBoarded}
                        aria-label={`Confirm ${extra.name} boarded`}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          e.stopPropagation();
                          onToggleBoarded?.(extra.name, e.target.checked);
                        }}
                        className="size-4 rounded border-border accent-primary cursor-pointer shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{extra.name}</p>
                      <p className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                        {extra.role || "Extra Passenger"}
                      </p>
                    </div>
                  </div>
                  {hasSigned && (
                    <Badge
                      variant="outline"
                      className="h-6 px-2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10 shrink-0 gap-1"
                    >
                      <PenNib className="size-3" />
                      <span>Signed</span>
                    </Badge>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );

  return (
    <>
      {embedded ? (
        <div className={cn("space-y-3", className)}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-primary" />
              <span className="text-xs font-bold text-foreground">
                Passenger Manifest &amp; Signatures
              </span>
            </div>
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
          {bodyContent}
        </div>
      ) : (
        <Card className={cn("border-border bg-card shadow-xs", className)}>
          <CardHeader className="pb-3 border-b border-border">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Users className="size-5 text-primary" />
                <span>{cardTitle}</span>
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
              {cardDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">{bodyContent}</CardContent>
        </Card>
      )}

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
