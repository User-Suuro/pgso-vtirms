"use client";

import { useState } from "react";
import {
  FileText,
  MapPin,
  Calendar,
  Users,
  Buildings,
  PencilSimple,
  FloppyDisk,
  User,
  ArrowRight,
  Clock,
} from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/toast";
import { DestinationSearchField } from "@/components/trip-tickets/new/destination-search-field";
import { TripScheduleCalendar } from "@/components/trip-tickets/new/trip-schedule-calendar";
import { PassengerManifestField } from "@/components/trip-tickets/new/passenger-manifest-field";
import { updateTripRequestAction } from "@/actions/trip-ticket.actions";
import { formatDate } from "@/lib/format-date";
import { cn } from "cn";

interface MissionPurposeCardProps {
  requestId?: number;
  requesterName: string;
  requestingOffice?: string;
  destination: string;
  purpose: string;
  departureDate: string;
  departureTime?: string | null;
  returnDate: string;
  returnTime?: string | null;
  passengerCount?: number;
  passengerNames?: string | null;
  isEditable?: boolean;
  onMissionUpdated?: (updated: {
    requesterName: string;
    destination: string;
    purpose: string;
    departureDate: string;
    departureTime: string;
    returnDate: string;
    returnTime: string;
    passengerNames: string;
    passengerCount: number;
  }) => void;
  className?: string;
}

function toISODate(val: string | null | undefined): string {
  if (!val) return new Date().toISOString().split("T")[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const d = new Date(val);
  if (isNaN(d.getTime())) return new Date().toISOString().split("T")[0];
  return d.toISOString().split("T")[0];
}

function format12HourTime(time24?: string | null): string {
  if (!time24) return "";
  const [h, m] = time24.split(":").map(Number);
  const hour = h || 0;
  const minute = String(m || 0).padStart(2, "0");
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minute} ${period}`;
}

export function MissionPurposeCard({
  requestId,
  requesterName,
  requestingOffice = "Government Office",
  destination,
  purpose,
  departureDate,
  departureTime = "08:00",
  returnDate,
  returnTime = "17:00",
  passengerCount = 1,
  passengerNames = "",
  isEditable = false,
  onMissionUpdated,
  className,
}: MissionPurposeCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState({
    requesterName,
    destination,
    purpose,
    departureDate: toISODate(departureDate),
    departureTime: departureTime || "08:00",
    returnDate: toISODate(returnDate),
    returnTime: returnTime || "17:00",
    passengerNames: passengerNames || "",
    passengerCount: passengerCount || 1,
  });

  const handleStartEdit = () => {
    setEditForm({
      requesterName,
      destination,
      purpose,
      departureDate: toISODate(departureDate),
      departureTime: departureTime || "08:00",
      returnDate: toISODate(returnDate),
      returnTime: returnTime || "17:00",
      passengerNames: passengerNames || "",
      passengerCount: passengerCount || 1,
    });
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!editForm.requesterName.trim() || !editForm.destination.trim() || !editForm.purpose.trim()) {
      toast.warning("Incomplete Mission Details", {
        description: "Please fill in official requester, destination, and mission purpose.",
      });
      return;
    }

    if (requestId) {
      try {
        setIsSaving(true);
        const res = await updateTripRequestAction({
          requestId,
          requesterName: editForm.requesterName,
          destination: editForm.destination,
          purpose: editForm.purpose,
          departureDate: editForm.departureDate,
          departureTime: editForm.departureTime,
          returnDate: editForm.returnDate,
          returnTime: editForm.returnTime,
          passengerNames: editForm.passengerNames,
          passengerCount: editForm.passengerCount,
        });

        if (res.success) {
          toast.success("Mission Details Updated", {
            description: res.message || "Updated official travel purpose and passenger itinerary.",
          });
          setIsEditing(false);
          if (onMissionUpdated) {
            onMissionUpdated(editForm);
          }
        } else {
          toast.error("Update Failed", {
            description: res.error || "Failed to update mission details",
          });
        }
      } catch (err: unknown) {
        toast.error("Update Error", {
          description: err instanceof Error ? err.message : "Failed to update mission details",
        });
      } finally {
        setIsSaving(false);
      }
    } else {
      setIsEditing(false);
      if (onMissionUpdated) {
        onMissionUpdated(editForm);
      }
    }
  };

  const passengersList = (isEditing ? editForm.passengerNames : passengerNames)
    ? (isEditing ? editForm.passengerNames : passengerNames)!
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  return (
    <Card className={cn("border-border bg-card shadow-xs", className)} id="request-details-section">
      <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <FileText className="size-5 text-primary" />
            <span>Mission Purpose &amp; Travel Specifications</span>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Official mission authorization, designated itinerary route, and passenger manifest.
          </CardDescription>
        </div>

        {isEditable &&
          (!isEditing ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleStartEdit}
              className="h-8 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs hover:bg-primary/10 hover:text-primary hover:border-primary/40 transition-colors shrink-0"
            >
              <PencilSimple className="size-3.5" />
              <span>Edit Mission Details</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(false)}
              className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Cancel
            </Button>
          ))}
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {isEditing ? (
          /* ======================================================== */
          /* EDIT MODE: Exact Same Components as Creation Form        */
          /* ======================================================== */
          <div className="space-y-4 pt-1 animate-in fade-in duration-150">
            <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/20 text-xs text-primary font-medium flex items-center justify-between">
              <span>✏️ Editing Mission In-Page — Updates will reflect across all stages</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Requesting Office
                </label>
                <div className="p-2 rounded-md bg-muted/40 border border-border text-xs font-medium text-foreground flex items-center gap-2">
                  <Buildings className="size-4 text-muted-foreground shrink-0" />
                  <span className="truncate">{requestingOffice}</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Official Requester / Head <span className="text-destructive">*</span>
                </label>
                <Input
                  value={editForm.requesterName}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, requesterName: e.target.value }))
                  }
                  placeholder="e.g. Dr. Arlene R. Garcia"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Geolocation Destination Search Field */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Destination Route &amp; Travel Waypoints <span className="text-destructive">*</span>
              </label>
              <DestinationSearchField
                value={editForm.destination}
                onChange={(dest) => setEditForm((prev) => ({ ...prev, destination: dest }))}
              />
            </div>

            {/* Purpose */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Specific Purpose of Travel <span className="text-destructive">*</span>
              </label>
              <Textarea
                value={editForm.purpose}
                onChange={(e) => setEditForm((prev) => ({ ...prev, purpose: e.target.value }))}
                placeholder="State official business purpose as authorized in Travel Order..."
                rows={3}
                className="text-xs"
              />
            </div>

            {/* Intuitive Calendar Scheduler (Day From/To, Time From/To) */}
            <TripScheduleCalendar
              departureDate={editForm.departureDate}
              departureTime={editForm.departureTime}
              returnDate={editForm.returnDate}
              returnTime={editForm.returnTime}
              onDepartureDateChange={(date) =>
                setEditForm((prev) => ({ ...prev, departureDate: date }))
              }
              onDepartureTimeChange={(time) =>
                setEditForm((prev) => ({ ...prev, departureTime: time }))
              }
              onReturnDateChange={(date) =>
                setEditForm((prev) => ({ ...prev, returnDate: date }))
              }
              onReturnTimeChange={(time) =>
                setEditForm((prev) => ({ ...prev, returnTime: time }))
              }
            />

            {/* Passenger Manifest Field */}
            <PassengerManifestField
              value={editForm.passengerNames}
              onChange={(manifestString, count) => {
                setEditForm((prev) => ({
                  ...prev,
                  passengerNames: manifestString,
                  passengerCount: count,
                }));
              }}
            />

            {/* Edit Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(false)}
                className="h-8 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving}
                onClick={handleSave}
                className="h-8 text-xs font-bold bg-primary text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
              >
                <FloppyDisk className="size-3.5" />
                <span>{isSaving ? "Saving Changes..." : "Save Mission Changes"}</span>
              </Button>
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* VIEW MODE: Clean, Unified, Scannable Presentation        */
          /* ======================================================== */
          <>
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">
                Specific Purpose of Travel
              </p>
              <div className="p-3 rounded-lg bg-muted/20 border border-border text-xs sm:text-sm text-foreground font-medium">
                {purpose}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground font-medium">Destination Route</p>
                <p className="text-xs sm:text-sm text-foreground font-semibold mt-0.5 flex items-center gap-1.5">
                  <MapPin className="size-4 text-primary shrink-0" />
                  <span className="truncate">{destination}</span>
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground font-medium">Official Requester / Head</p>
                <p className="text-xs sm:text-sm text-foreground font-semibold mt-0.5 flex items-center gap-1.5">
                  <User className="size-4 text-primary shrink-0" />
                  <span>{requesterName}</span>
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 ml-5">{requestingOffice}</p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground font-medium">Departure Schedule</p>
                <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5 flex items-center gap-1.5">
                  <Calendar className="size-4 text-muted-foreground shrink-0" />
                  <span>
                    {formatDate(departureDate)}{" "}
                    {departureTime ? `@ ${format12HourTime(departureTime)}` : ""}
                  </span>
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground font-medium">Expected Return Schedule</p>
                <p className="text-xs sm:text-sm text-foreground font-medium mt-0.5 flex items-center gap-1.5">
                  <Calendar className="size-4 text-muted-foreground shrink-0" />
                  <span>
                    {formatDate(returnDate)}{" "}
                    {returnTime ? `@ ${format12HourTime(returnTime)}` : ""}
                  </span>
                </p>
              </div>
            </div>

            {/* Passenger Manifest */}
            <div className="pt-2 border-t border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                  <Users className="size-4 text-primary" />
                  <span>Passenger Manifest ({passengerCount} Persons)</span>
                </span>
                <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
                  {passengerCount} on Manifest
                </Badge>
              </div>

              {passengersList.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {passengersList.map((name, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-muted/40 border border-border text-xs text-foreground font-medium"
                    >
                      <span className="size-4 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">
                        {i + 1}
                      </span>
                      <span>{name}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-muted/20 border border-border text-xs text-muted-foreground">
                  No additional passengers specified (Driver / Official only)
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
