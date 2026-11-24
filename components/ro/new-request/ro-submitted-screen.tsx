"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Eye,
  Info,
  PaperPlaneTilt,
  Plus,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { RoSubmittedBatchSummary } from "@/types/ro.types";

interface RoSubmittedScreenProps {
  summary: RoSubmittedBatchSummary;
  batchCount: number;
  maxConvoyUnitsCap?: number;
  isFinalizing: boolean;
  onRequestWithSameTo: () => void;
  onBackToMyRequests: () => void;
}

export function RoSubmittedScreen({
  summary,
  batchCount,
  maxConvoyUnitsCap = 5,
  isFinalizing,
  onRequestWithSameTo,
  onBackToMyRequests,
}: RoSubmittedScreenProps) {
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const isConvoyCapReached = batchCount >= maxConvoyUnitsCap;

  return (
    <div className="space-y-4 max-w-lg mx-auto py-2 sm:py-6">
      {/* Above Card Navigation & Status Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Button
          type="button"
          variant="outline"
          disabled={isFinalizing}
          onClick={onBackToMyRequests}
          className="inline-flex items-center gap-2 h-9 px-3.5 text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="size-3.5" />
          <span>{isFinalizing ? "Finalizing..." : "Back to My Requests"}</span>
        </Button>

        <div
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
            summary.approvalMode === "digital"
              ? "bg-primary/10 text-primary border-primary/20"
              : "bg-amber-500/10 text-amber-800 border-amber-500/25"
          }`}
        >
          <span
            className={`size-2 rounded-full ${
              summary.approvalMode === "digital" ? "bg-primary" : "bg-amber-500"
            }`}
          />
          <span>
            {summary.approvalMode === "digital"
              ? "Queued for Digital Approval"
              : "Pending Paper Signatures & Dispatch"}
          </span>
        </div>
      </div>

      {/* Main Confirmation Card */}
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 pt-8 sm:pt-9 shadow-xs space-y-5 text-center">
        <div className="size-12 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-xs shrink-0">
          <Check className="size-6" />
        </div>

        <div className="space-y-1 max-w-sm mx-auto">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Request Submitted
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Your travel requisition has been saved under{" "}
            <strong className="text-primary font-mono font-bold">
              {summary.requestNumbers.join(", ")}
            </strong>{" "}
            linked to{" "}
            <strong className="text-foreground font-mono">
              {summary.travelOrderNo}
            </strong>
            .{" "}
            {batchCount > 1
              ? `${batchCount} requests under this TO will reach PGSO together when you return to My Requests.`
              : "Add another vehicle under this TO or click Back to My Requests to release it to PGSO."}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted/30 p-4 text-left text-xs divide-y divide-border/60">
          <div className="flex items-center justify-between py-2 first:pt-0 gap-3">
            <span className="text-muted-foreground font-medium">Request No.</span>
            <span className="font-mono font-bold text-primary text-right">
              {summary.requestNumbers.join(", ")}
            </span>
          </div>

          <div className="flex items-center justify-between py-2 gap-3">
            <span className="text-muted-foreground font-medium">Travel Order Ref</span>
            <span className="font-mono font-bold text-foreground text-right">
              {summary.travelOrderNo}
            </span>
          </div>

          <div className="flex items-start justify-between py-2 gap-3">
            <span className="text-muted-foreground font-medium shrink-0">
              {summary.vehicleSource === "pool" && summary.poolProvision !== "driver"
                ? "Requested Pool Specs"
                : "Vehicle Unit/s"}
            </span>
            <span className="font-semibold text-foreground text-right">
              {summary.vehicleSummary.join(" + ")}
            </span>
          </div>

          <div className="flex items-start justify-between py-2 gap-3">
            <span className="text-muted-foreground font-medium shrink-0">
              {summary.vehicleSource === "pool" && summary.poolProvision !== "vehicle"
                ? "Pool Driver Status"
                : "Designated Driver/s"}
            </span>
            <span className="font-semibold text-foreground text-right">
              {summary.driverSummary.join(", ")}
            </span>
          </div>

          <div className="flex items-center justify-between py-2 last:pb-0 gap-3">
            <span className="text-muted-foreground font-medium">
              Fuel Request Amount
            </span>
            <span className="font-bold font-mono text-foreground text-right">
              {summary.fuelLabel}
            </span>
          </div>
        </div>

        {/* Clear Next-Step Guidance */}
        <div
          className={`rounded-xl border p-3.5 text-left text-xs flex items-start gap-2.5 ${
            summary.approvalMode === "paper"
              ? "bg-amber-500/10 border-amber-500/20 text-amber-900 dark:text-amber-200"
              : "bg-primary/5 border-primary/20 text-foreground"
          }`}
        >
          <Info
            className={`size-4 shrink-0 mt-0.5 ${
              summary.approvalMode === "paper" ? "text-amber-600" : "text-primary"
            }`}
          />
          <div className="space-y-1 leading-relaxed">
            <p className="font-bold">
              {summary.approvalMode === "paper"
                ? "Next Steps — Paper-Based Approval"
                : "Next Steps — Digital Approval"}
            </p>
            <p className="text-[11px] opacity-90">
              {summary.approvalMode === "paper"
                ? summary.vehicleSource === "pool"
                  ? "Click Send & Go to My Requests to release this request to PGSO, then bring your signed Travel Order to the PGSO Dispatch Counter so TTP can assign an available Pool vehicle and driver before printing your Trip Ticket & RIS."
                  : "Click Send & Go to My Requests to forward this request to PGSO, then route your physical documents for Office Head and Governor / PA signatures so TTP can stamp and release your printable Trip Ticket & RIS."
                : "Your request enters the digital endorsement queue (Office Head then Governor / PA). Once approved and stamped by PGSO TTP, printable Trip Ticket and RIS slips unlock in My Requests."}
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-0.5">
          <Button
            type="button"
            onClick={() => setIsDetailsOpen(true)}
            className="w-full h-10 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-2 cursor-pointer"
          >
            <Eye className="size-4" />
            <span>View Request Details</span>
          </Button>

          <div className="relative flex items-center justify-center py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative bg-card px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Quick Options
            </div>
          </div>

          <div
            className={`grid grid-cols-1 ${
              maxConvoyUnitsCap > 1 ? "sm:grid-cols-2" : ""
            } gap-3`}
          >
            {maxConvoyUnitsCap > 1 && (
              <Button
                type="button"
                variant="outline"
                disabled={isFinalizing || isConvoyCapReached}
                onClick={onRequestWithSameTo}
                className="h-10 text-xs font-bold gap-2 cursor-pointer"
              >
                <Plus className="size-4 text-primary" />
                <span>
                  {isConvoyCapReached
                    ? `Convoy Cap Reached (${batchCount}/${maxConvoyUnitsCap})`
                    : `Request with Same TO (${batchCount}/${maxConvoyUnitsCap})`}
                </span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              disabled={isFinalizing}
              onClick={onBackToMyRequests}
              className="h-10 text-xs font-bold gap-2 cursor-pointer"
            >
              <PaperPlaneTilt className="size-4 text-primary" />
              <span>
                {isFinalizing ? "Sending..." : "Send & Open My Requests"}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Request Summary Preview Dialog */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Requisition Batch Summary
            </DialogTitle>
            <DialogDescription className="text-xs">
              Tracking Reference: {summary.requestNumbers.join(", ")} &bull;{" "}
              {summary.travelOrderNo}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg border border-border bg-muted/20 space-y-1">
              <p className="font-bold text-foreground">Destination &amp; Schedule</p>
              <p className="text-muted-foreground">
                {summary.destination} &bull; {summary.departureDate}
              </p>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20 space-y-1">
              <p className="font-bold text-foreground">Vehicles &amp; Drivers</p>
              {summary.vehicleSummary.map((v, i) => (
                <p key={v + i} className="text-muted-foreground">
                  Unit #{i + 1}: {v} — Driver: {summary.driverSummary[i] || "TBD"}
                </p>
              ))}
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/20 space-y-1">
              <p className="font-bold text-foreground">Fuel Requisition</p>
              <p className="text-muted-foreground">
                Total Allocation: <strong className="text-foreground">{summary.fuelLabel}</strong> (
                {summary.approvalMode === "paper" ? "Paper-Based Routing" : "Digital Approval"})
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsDetailsOpen(false)}
              className="text-xs font-bold cursor-pointer"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
