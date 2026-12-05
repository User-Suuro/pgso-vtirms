"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ArrowSquareOut,
  GasPump,
  User,
  Clock,
  ListBullets,
} from "@phosphor-icons/react/dist/ssr";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface VehicleTripHistoryItem {
  tripTicketId: number;
  tripRequestId: number | null;
  tripTicketNo: string;
  risNo: string | null;
  destination: string;
  departureDate: string;
  returnDate: string | null;
  departureTime?: string;
  returnTime?: string;
  startHour?: number;
  endHour?: number;
  driverName: string;
  officeName: string;
  fuelLiters: string | null;
  status: string;
}

interface VehicleTripHistoryCardProps {
  trips: VehicleTripHistoryItem[];
  plateNo: string;
}

const TIMELINE_HOURS = [6, 8, 10, 12, 14, 16, 18, 20];

function formatHourLabel(h: number): string {
  if (h === 12) return "12 PM";
  if (h > 12) return `${h - 12} PM`;
  return `${h} AM`;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "scheduled":
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-700 border-blue-500/20 text-[11px]">
          Scheduled
        </Badge>
      );
    case "in_transit":
      return (
        <Badge variant="outline" className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-[11px]">
          On Trip
        </Badge>
      );
    case "completed_awaiting_liquidation":
      return (
        <Badge variant="outline" className="bg-purple-500/10 text-purple-700 border-purple-500/20 text-[11px]">
          Returned
        </Badge>
      );
    case "liquidated":
    case "liquidated_closed":
    case "completed":
      return (
        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-[11px]">
          Completed
        </Badge>
      );
    case "cancelled":
    case "cancelled_pre_issuance":
    case "voided_post_issuance":
      return (
        <Badge variant="outline" className="bg-muted text-muted-foreground border-border text-[11px]">
          Cancelled
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-[11px]">
          {status.replace(/_/g, " ")}
        </Badge>
      );
  }
}

export function VehicleTripHistoryCard({ trips, plateNo }: VehicleTripHistoryCardProps) {
  const [viewMode, setViewMode] = useState<"agenda" | "hours">("agenda");

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden">
      <CardHeader className="px-4 sm:px-6 pt-6 pb-4 border-b border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-primary shrink-0" />
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              Trip Agenda &amp; Hours ({trips.length})
            </CardTitle>
          </div>
          <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-1">
            All past, active, and upcoming trips for {plateNo} with schedule hours and RIS numbers.
          </CardDescription>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-background p-1 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setViewMode("agenda")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
              viewMode === "agenda"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ListBullets className="size-3.5" />
            <span>Agenda</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("hours")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
              viewMode === "hours"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Clock className="size-3.5" />
            <span>Hours</span>
          </button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {trips.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            No trips recorded for this vehicle yet.
          </div>
        ) : viewMode === "agenda" ? (
          <div className="divide-y divide-border">
            {trips.map((trip) => {
              const targetHref = `/trip-tickets/${encodeURIComponent(trip.tripTicketNo)}`;
              return (
                <div
                  key={trip.tripTicketId}
                  className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/20 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-foreground">
                        {trip.destination || "Official Travel"}
                      </span>
                      {getStatusBadge(trip.status)}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <Calendar className="size-3.5 text-primary" />
                        {trip.departureDate}
                        {trip.returnDate && trip.returnDate !== trip.departureDate
                          ? ` – ${trip.returnDate}`
                          : ""}
                      </span>
                      {(trip.departureTime || trip.returnTime) && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" />
                          {trip.departureTime || "7:30 AM"} – {trip.returnTime || "5:00 PM"}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3.5" />
                        {trip.driverName}
                      </span>
                      {trip.officeName && <span>{trip.officeName}</span>}
                      {trip.risNo && (
                        <span className="italic font-medium text-foreground">
                          RIS: {trip.risNo}
                        </span>
                      )}
                      {trip.fuelLiters && (
                        <span className="inline-flex items-center gap-1">
                          <GasPump className="size-3.5" />
                          {trip.fuelLiters} L
                        </span>
                      )}
                    </div>
                  </div>

                  <Link
                    href={targetHref}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline shrink-0"
                  >
                    <span>View Trip</span>
                    <ArrowSquareOut className="size-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 sm:p-6 space-y-4 overflow-x-auto">
            <div className="min-w-[600px] space-y-3">
              {/* Hour axis */}
              <div className="grid grid-cols-12 items-center text-[11px] text-muted-foreground font-mono border-b border-border pb-2">
                <div className="col-span-3 font-sans font-semibold text-foreground">
                  Date &amp; Destination
                </div>
                <div className="col-span-9 grid grid-cols-8">
                  {TIMELINE_HOURS.map((h) => (
                    <span key={h}>{formatHourLabel(h)}</span>
                  ))}
                </div>
              </div>

              {trips.map((trip) => {
                const startH = Math.max(6, Math.min(20, trip.startHour ?? 8));
                const endH = Math.max(startH + 1, Math.min(21, trip.endHour ?? 17));
                const leftPct = ((startH - 6) / 15) * 100;
                const widthPct = Math.max(8, ((endH - startH) / 15) * 100);
                const targetHref = `/trip-tickets/${encodeURIComponent(trip.tripTicketNo)}`;

                return (
                  <div
                    key={trip.tripTicketId}
                    className="grid grid-cols-12 items-center gap-2 py-2 border-b border-border/50 last:border-b-0"
                  >
                    <div className="col-span-3 min-w-0 pr-2">
                      <Link
                        href={targetHref}
                        className="text-xs font-semibold text-primary hover:underline truncate block"
                      >
                        {trip.destination}
                      </Link>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {trip.departureDate} &bull; {trip.driverName}
                      </p>
                    </div>
                    <div className="col-span-9 relative h-8 rounded-md bg-muted/40 border border-border/60">
                      <Link
                        href={targetHref}
                        style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                        className="absolute top-1 bottom-1 rounded bg-primary/85 hover:bg-primary text-primary-foreground px-2 flex items-center text-[10px] font-semibold truncate transition-colors"
                        title={`${trip.destination} (${trip.departureTime} – ${trip.returnTime})`}
                      >
                        {trip.departureTime} – {trip.returnTime}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
