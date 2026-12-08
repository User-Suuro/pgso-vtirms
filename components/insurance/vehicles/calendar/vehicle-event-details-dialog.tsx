"use client";

import { useRouter } from "next/navigation";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { Calendar, Car, FileText, ShieldCheck, Warning, CheckCircle, XCircle, Buildings, ArrowSquareOut, ArrowsClockwise } from "@phosphor-icons/react/dist/ssr";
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
import type { CalendarExpirationEvent } from "@/types/calendar.types";

interface VehicleEventDetailsDialogProps {
  event: CalendarExpirationEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readOnly?: boolean;
}

export function VehicleEventDetailsDialog({
  event,
  open,
  onOpenChange,
  readOnly = false,
}: VehicleEventDetailsDialogProps) {
  const router = useRouter();

  if (!event) return null;

  const isLto = event.type === "lto";
  const days = event.daysRemaining ?? 0;

  function handleProcessRenewal() {
    if (!event) return;
    onOpenChange(false);
    startRouteProgress();
    router.push(`/vehicles/${encodeURIComponent(event.chassisNo)}/renewal?type=${event.type}`);
  }

  function handleViewProfile() {
    if (!event) return;
    onOpenChange(false);
    startRouteProgress();
    router.push(`/vehicles/${encodeURIComponent(event.chassisNo)}`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6 bg-card border-border">
        <DialogHeader className="space-y-2 pb-3 border-b border-border">
          <div className="flex items-center justify-between gap-2">
            <Badge
              variant="outline"
              className="bg-primary/10 text-primary border-primary/20 font-semibold gap-1.5 px-3 py-1 text-xs"
            >
              {isLto ? <FileText className="size-4" /> : <ShieldCheck className="size-4" />}
              <span>{isLto ? "LTO Registration" : "GSIS Insurance"}</span>
            </Badge>

            {event.status === "expired" && (
              <Badge variant="destructive" className="font-semibold gap-1.5 px-3 py-1 text-xs">
                <XCircle className="size-4" />
                <span>Expired</span>
              </Badge>
            )}
            {event.status === "expiring_soon" && (
              <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 font-semibold gap-1.5 px-3 py-1 text-xs">
                <Warning className="size-4" />
                <span>Expiring Soon</span>
              </Badge>
            )}
            {event.status === "valid" && (
              <Badge className="bg-emerald-600 text-white dark:bg-emerald-700 font-semibold gap-1 px-2.5 py-1 text-xs">
                <CheckCircle className="size-3.5" />
                <span>Active</span>
              </Badge>
            )}
          </div>

          <DialogTitle className="text-lg font-bold text-foreground">
            {event.plateNo}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {event.brand} {event.model} • Chassis: {event.chassisNo}
          </DialogDescription>
        </DialogHeader>

        {/* Expiration Details Grid */}
        <div className="space-y-4 py-2 text-xs">
          {/* Status Alert Banner */}
          <div
            className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
              event.status === "expired"
                ? "bg-destructive/10 border-destructive/20 text-destructive"
                : event.status === "expiring_soon"
                ? "bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400"
                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
            }`}
          >
            <div className="flex items-center gap-2">
              <Calendar className="size-4 shrink-0" />
              <span className="font-medium">
                {event.status === "expired"
                  ? `Expired ${Math.abs(days)} days ago`
                  : days === 0
                  ? "Expires today"
                  : `Expires in ${days} days`}
              </span>
            </div>
            <span className="font-semibold">{event.expiryFormatted}</span>
          </div>

          {/* Vehicle & Assignment Information */}
          <div className="bg-muted/40 rounded-lg p-3 space-y-2 border border-border/50">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Car className="size-3.5" />
                <span>Vehicle Make & Model</span>
              </span>
              <span className="font-semibold text-foreground">
                {event.brand} {event.model}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Buildings className="size-3.5" />
                <span>Assigned Office</span>
              </span>
              <span className="font-semibold text-foreground text-right max-w-[200px] truncate">
                {event.assignedOffice}
              </span>
            </div>
          </div>

          {/* Document Reference Information */}
          <div className="bg-muted/40 rounded-lg p-3 space-y-2 border border-border/50">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pb-1 border-b border-border/40">
              {isLto ? "Registration Credentials" : "Policy Credentials"}
            </div>

            {isLto ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Official Receipt (OR)</span>
                  <span className="font-mono font-medium text-foreground">
                    {event.documentNo || "None recorded"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Certificate of Reg. (CR)</span>
                  <span className="font-mono font-medium text-foreground">
                    {event.secondaryDocNo || "None recorded"}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Insurance Policy No.</span>
                  <span className="font-mono font-medium text-foreground">
                    {event.documentNo || "None recorded"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">COC Number</span>
                  <span className="font-mono font-medium text-foreground">
                    {event.secondaryDocNo || "None recorded"}
                  </span>
                </div>
              </>
            )}

            {event.disbursementVoucherNo && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Disbursement Voucher</span>
                <span className="font-mono font-medium text-foreground">
                  {event.disbursementVoucherNo}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Actions */}
        <DialogFooter className="gap-2 sm:gap-2 pt-2 border-t border-border">
          <Button
            type="button"
            variant="outline"
            className="h-10 text-xs font-semibold gap-1.5 cursor-pointer"
            onClick={handleViewProfile}
          >
            <ArrowSquareOut className="size-3.5" />
            <span>View Profile</span>
          </Button>

          {!readOnly && (
            <Button
              type="button"
              className="h-10 text-xs font-semibold gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
              onClick={handleProcessRenewal}
            >
              <ArrowsClockwise className="size-3.5" />
              <span>Process Renewal</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
