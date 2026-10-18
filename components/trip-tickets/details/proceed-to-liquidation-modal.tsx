"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import {
  Speedometer,
  Car,
  User,
  GasPump,
  CheckCircle,
  ArrowsClockwise,
  ArrowRight,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { completeTripAction } from "@/actions/trip-ticket.actions";

interface ProceedToLiquidationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tripTicketId: number;
  tripTicketNumber: string;
  businessIdentifier: string;
  vehiclePlateNo?: string | null;
  vehicleModel?: string | null;
  driverName?: string | null;
  allocatedFuelLiters?: string | null;
  itineraryDistanceKm?: number;
  onSuccess?: () => void;
}

export function ProceedToLiquidationModal({
  open,
  onOpenChange,
  tripTicketId,
  tripTicketNumber,
  businessIdentifier,
  vehiclePlateNo,
  vehicleModel,
  driverName,
  allocatedFuelLiters,
  itineraryDistanceKm = 0,
  onSuccess,
}: ProceedToLiquidationModalProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    try {
      setIsSubmitting(true);
      const res = await completeTripAction(tripTicketId);

      if (res.success) {
        toast.success("Mission Concluded", {
          description: res.message || "Mission completed. Proceeding to liquidation audit.",
        });
        onOpenChange(false);
        if (onSuccess) {
          onSuccess();
        }
        // Direct navigation to post-trip liquidation audit page
        const ticketKey = res.ticketNumber || tripTicketNumber || businessIdentifier;
        router.push(`/trip-tickets/liquidate/${encodeURIComponent(ticketKey)}`);
      } else {
        toast.error("Operation Failed", {
          description: res.error || "Failed to proceed to liquidation.",
        });
      }
    } catch (err: unknown) {
      toast.error("Conclude Error", {
        description: err instanceof Error ? err.message : "An unexpected error occurred.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-0 overflow-hidden border-border bg-card">
        {/* Header */}
        <div className="p-5 pb-4 border-b border-border bg-muted/20">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20 shrink-0">
              <Speedometer className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-base font-bold text-foreground">
                Conclude Mission &amp; Proceed to Liquidation
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Confirm vehicle return from field transit to initiate Stage 4 post-trip odometer &amp; fuel liquidation audit.
              </DialogDescription>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-5 space-y-4 text-xs">
          {/* Trip Ticket Identification Card */}
          <div className="p-3.5 rounded-xl bg-muted/30 border border-border space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/60">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Mission Summary
              </span>
              <Badge variant="outline" className="font-mono text-xs font-bold bg-primary/10 text-primary border-primary/25">
                {tripTicketNumber || businessIdentifier}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="text-muted-foreground text-[11px] flex items-center gap-1">
                  <Car className="size-3 text-muted-foreground/70" />
                  <span>Assigned Vehicle:</span>
                </span>
                <span className="font-bold text-foreground block truncate">
                  {vehiclePlateNo || "Central Pool Asset"}
                </span>
                {vehicleModel && (
                  <span className="text-[10px] text-muted-foreground block truncate">
                    {vehicleModel}
                  </span>
                )}
              </div>

              <div className="space-y-0.5">
                <span className="text-muted-foreground text-[11px] flex items-center gap-1">
                  <User className="size-3 text-muted-foreground/70" />
                  <span>Official Chauffeur:</span>
                </span>
                <span className="font-bold text-foreground block truncate">
                  {driverName || "Designated Driver"}
                </span>
                <span className="text-[10px] text-muted-foreground block">
                  Plantilla / Authorized
                </span>
              </div>

              <div className="space-y-0.5 pt-1">
                <span className="text-muted-foreground text-[11px] flex items-center gap-1">
                  <Speedometer className="size-3 text-muted-foreground/70" />
                  <span>Logged Waypoint Distance:</span>
                </span>
                <span className="font-mono font-bold text-foreground text-sm">
                  {itineraryDistanceKm} km
                </span>
              </div>

              <div className="space-y-0.5 pt-1">
                <span className="text-muted-foreground text-[11px] flex items-center gap-1">
                  <GasPump className="size-3 text-muted-foreground/70" />
                  <span>Approved RIS Fuel:</span>
                </span>
                <span className="font-mono font-bold text-primary text-sm">
                  {allocatedFuelLiters ? `${allocatedFuelLiters} Liters` : "Issued"}
                </span>
              </div>
            </div>
          </div>

          {/* Verification Checklist Box */}
          <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-1.5">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-primary" />
              <span>Operational Return Checklist:</span>
            </span>
            <ul className="space-y-1 text-muted-foreground text-[11px] pl-5 list-disc">
              <li>Vehicle has returned safely to the PGSO Provincial Capitol Motorpool.</li>
              <li>Chauffeur has recorded ending odometer reading and fuel receipts.</li>
              <li>Unlocks Stage 4 to reconcile actual fuel consumption and excess depot credits.</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="p-4 bg-muted/20 border-t border-border flex flex-row items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="text-xs font-semibold cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 shadow-xs cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <ArrowsClockwise className="size-3.5 animate-spin" />
                <span>Concluding Mission...</span>
              </>
            ) : (
              <>
                <Speedometer className="size-3.5" />
                <span>Confirm &amp; Proceed to Liquidation</span>
                <ArrowRight className="size-3.5" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
