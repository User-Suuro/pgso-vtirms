"use client";

import {
  ArrowLeft,
  Check,
  Eye,
  Info,
  ListBullets,
  Plus,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import type { RoSubmittedBatchSummary } from "@/types/ro.types";

interface RoSubmittedScreenProps {
  summary: RoSubmittedBatchSummary;
  batchCount: number;
  maxConvoyUnitsCap?: number;
  isOfficeHead?: boolean;
  isFinalizing: boolean;
  onRequestWithSameTo: () => void;
  onViewRequestDetails: () => void;
  onBackToMyRequests: () => void;
}

export function RoSubmittedScreen({
  summary,
  batchCount,
  maxConvoyUnitsCap = 5,
  isOfficeHead = false,
  isFinalizing,
  onRequestWithSameTo,
  onViewRequestDetails,
  onBackToMyRequests,
}: RoSubmittedScreenProps) {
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
            Saved under{" "}
            <strong className="text-primary font-mono font-bold">
              {summary.requestNumbers.join(", ")}
            </strong>
            .{" "}
            {batchCount > 1
              ? `All ${batchCount} requests are grouped together under this trip.`
              : "Add another vehicle or open My Requests to track your submission."}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-muted/30 p-4 text-left text-xs divide-y divide-border/60">
          <div className="flex items-center justify-between py-2 first:pt-0 gap-3">
            <span className="text-muted-foreground font-medium">Request No.</span>
            <span className="font-mono font-bold text-primary text-right">
              {summary.requestNumbers.join(", ")}
            </span>
          </div>

          <div className="flex items-start justify-between py-2 gap-3">
            <span className="text-muted-foreground font-medium shrink-0">
              {summary.vehicleSource === "pool" && summary.poolProvision !== "driver"
                ? "Requested Pool Specs"
                : "Vehicle Unit/s"}
            </span>
            <div className="font-semibold text-foreground text-right space-y-0.5">
              {summary.vehicleSummary.map((veh, idx) => (
                <div key={`${veh}-${idx}`}>{veh}</div>
              ))}
            </div>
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
                  ? "Bring your signed Travel Order to the PGSO Dispatch Counter so TTP can confirm your Pool vehicle and driver before printing your Trip Ticket & RIS."
                  : "Route your printed documents for Office Head and Governor / PA signatures, then bring them to PGSO TTP for stamping and RIS issuance."
                : isOfficeHead
                  ? "Endorsed by your office and routed directly to Governor / PA. Printable Trip Ticket and RIS unlock once approved by PGSO."
                  : "Routed digitally to your Office Head, then Governor / PA. Printable Trip Ticket and RIS unlock once approved by PGSO."}
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-0.5">
          <Button
            type="button"
            disabled={isFinalizing}
            onClick={onViewRequestDetails}
            className="w-full h-10 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold gap-2 cursor-pointer"
          >
            <Eye className="size-4" />
            <span>{isFinalizing ? "Opening..." : "View Request Details"}</span>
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
              <ListBullets className="size-4 text-primary" />
              <span>
                {isFinalizing ? "Opening..." : "Done — Go to My Requests"}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
