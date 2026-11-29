"use client";

import Link from "next/link";
import {
  Check,
  CheckCircle,
  Eye,
  Printer,
  ShieldCheck,
  Car,
  User,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format-date";
import { getOfficeShortcut } from "@/lib/format-office";
import type { TripTicketDetailRecord } from "@/types/trip-ticket.types";

interface LiquidationRightRailProps {
  record: TripTicketDetailRecord;
  portalMode: "ttp" | "ro";
  isSinglePass?: boolean;
  listHref: string;
  detailHref: string;
  printHref: string;
  totalDistance: number;
  actualConsumed: number;
  calculatedCredit: string;
  endingTankBalance?: number;
  isOverTank?: boolean;
  stopsCount: number;
  stopsTotalKm: number;
  isOdometerValid: boolean;
  isFuelValid: boolean;
  requiresFuelReceipt?: boolean;
  hasFuelReceiptAttachment?: boolean;
  hasPhysicalTicketAttachment: boolean;
  isSignedCopyReceived: boolean;
  needsFollowUpTo: boolean;
  isSubmitting: boolean;
}

/**
 * Sticky Right 4-Column Sidebar for Post-Trip Liquidation Audit, matching TtpRequestReviewView.
 */
export function LiquidationRightRail({
  record,
  portalMode,
  isSinglePass = false,
  listHref,
  detailHref,
  printHref,
  totalDistance,
  actualConsumed,
  calculatedCredit,
  endingTankBalance,
  isOverTank = false,
  stopsCount,
  stopsTotalKm,
  isOdometerValid,
  isFuelValid,
  requiresFuelReceipt = false,
  hasFuelReceiptAttachment = false,
  hasPhysicalTicketAttachment,
  isSignedCopyReceived,
  needsFollowUpTo,
  isSubmitting,
}: LiquidationRightRailProps) {
  const officeShort = getOfficeShortcut(record.requestingOffice);
  const ticketKey = record.tripTicketNumber || record.businessIdentifier;

  const checklistItems = [
    ...(record.isEmergency
      ? [
          {
            id: "chk-follow-to",
            done: !needsFollowUpTo,
            title: "Follow-Up Travel Order Recorded",
            sub: needsFollowUpTo
              ? "Record signed Follow-Up TO above before closing"
              : `${record.travelOrderNo} verified`,
            badge: needsFollowUpTo ? "REQUIRED" : "VERIFIED",
          },
        ]
      : []),
    {
      id: "chk-stops",
      done: stopsCount > 0,
      title: "Itinerary Waypoint Legs",
      sub:
        stopsCount > 0
          ? `${stopsCount} leg${stopsCount === 1 ? "" : "s"} • ${stopsTotalKm} km total`
          : "Add at least 1 waypoint leg in Section 2",
      badge: stopsCount > 0 ? "LOGGED" : "OPTIONAL",
    },
    {
      id: "chk-odo",
      done: isOdometerValid,
      title: "Odometer & Distance Validated",
      sub: isOdometerValid
        ? `${totalDistance.toLocaleString()} km logged`
        : "Check odometer readings or discrepancy remarks in Section 3",
      badge: isOdometerValid ? "READY" : "CHECK",
    },
    {
      id: "chk-fuel",
      done: isFuelValid && !isOverTank && (!requiresFuelReceipt || hasFuelReceiptAttachment),
      title: "Actual Fuel & Receipt Encoded",
      sub: isOverTank
        ? "Consumed liters exceed available fuel in tank"
        : requiresFuelReceipt && !hasFuelReceiptAttachment
          ? "Attach Fuel Receipt Photo in Section 4"
          : isFuelValid
            ? `${actualConsumed.toFixed(1)} L used • ${(typeof endingTankBalance === "number" ? endingTankBalance : Math.max(0, Number(calculatedCredit))).toFixed(1)} L tank bal.`
            : "Enter actual liters consumed in Section 4",
      badge: isOverTank
        ? "OVER TANK"
        : requiresFuelReceipt && !hasFuelReceiptAttachment
          ? "RECEIPT REQ."
          : isFuelValid
            ? "READY"
            : "REQUIRED",
    },
    {
      id: "chk-physical",
      done:
        portalMode === "ro"
          ? hasPhysicalTicketAttachment
          : !isSignedCopyReceived || hasPhysicalTicketAttachment,
      title: "Signed Physical Trip Ticket",
      sub:
        portalMode === "ro"
          ? hasPhysicalTicketAttachment
            ? "Scan attached — PGSO receives copy automatically"
            : "Attach photo/scan of signed TT in Section 6"
          : isSignedCopyReceived
            ? hasPhysicalTicketAttachment
              ? "Signed scan attached and verified"
              : "Attach signed TT scan in Section 6 (required when toggled on)"
            : "Optional (toggle on in Section 6 to attach scan)",
      badge:
        portalMode === "ro"
          ? hasPhysicalTicketAttachment
            ? "ATTACHED"
            : "REQUIRED"
          : isSignedCopyReceived
            ? hasPhysicalTicketAttachment
              ? "ATTACHED"
              : "REQUIRED"
            : "OPTIONAL",
    },
  ];

  const completedChecklist = checklistItems.filter((item) => item.done).length;

  return (
    <aside className="lg:col-span-4 lg:sticky lg:top-6 space-y-5">
      {/* STICKY CARD 1: COA LIQUIDATION CHECKLIST & PRIMARY ACTIONS */}
      <section className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-border flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary shrink-0" />
              <span>
                {portalMode === "ro"
                  ? "Return & Initial Liquidation"
                  : isSinglePass
                    ? "Single-Pass Liquidation & Close"
                    : "COA Final Audit Action"}
              </span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {portalMode === "ro"
                ? "Record arrival, fuel consumed & driver rating"
                : isSinglePass
                  ? "Mark returned, reconcile fuel & close record"
                  : "Verify reconciliation requirements & close record"}
            </p>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border shrink-0 ${
              completedChecklist === checklistItems.length
                ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                : "bg-muted text-muted-foreground border-border"
            }`}
          >
            {completedChecklist}/{checklistItems.length}
          </span>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Compact Totals Strip */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-lg border border-border bg-muted/20">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                Distance
              </span>
              <span className="text-xs font-mono font-bold text-foreground">
                {totalDistance.toLocaleString()} km
              </span>
            </div>
            <div className="p-2 rounded-lg border border-border bg-muted/20">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block">
                Fuel Used
              </span>
              <span className="text-xs font-mono font-bold text-foreground">
                {actualConsumed > 0 ? `${actualConsumed.toFixed(1)} L` : "—"}
              </span>
            </div>
            <div className="p-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
                {typeof endingTankBalance === "number" ? "Tank Bal." : "Tank Credit"}
              </span>
              <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300">
                {typeof endingTankBalance === "number"
                  ? `${endingTankBalance.toFixed(1)} L`
                  : `+${calculatedCredit} L`}
              </span>
            </div>
          </div>

          {/* Live Checklist Rows */}
          <div className="space-y-2 text-xs">
            {checklistItems.map((chk) => (
              <div
                key={chk.id}
                className={`p-2.5 rounded-lg border flex items-start justify-between gap-2 ${
                  chk.done
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : "border-border bg-muted/20"
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span
                    className={`size-4 rounded flex items-center justify-center shrink-0 mt-0.5 ${
                      chk.done
                        ? "bg-emerald-600 text-white"
                        : "border border-muted-foreground/40 bg-background"
                    }`}
                  >
                    {chk.done && <Check className="size-3" />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-foreground truncate">{chk.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                      {chk.sub}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono font-bold shrink-0 ${
                    chk.done
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-muted-foreground"
                  }`}
                >
                  {chk.badge}
                </span>
              </div>
            ))}
          </div>

          {/* Primary & Utility Action Buttons */}
          <div className="pt-4 border-t border-border space-y-2.5">
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                needsFollowUpTo ||
                isOverTank ||
                (requiresFuelReceipt && !hasFuelReceiptAttachment) ||
                (portalMode !== "ro" &&
                  isSignedCopyReceived &&
                  !hasPhysicalTicketAttachment)
              }
              className="w-full h-10 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs gap-2 cursor-pointer shadow-xs disabled:opacity-50"
            >
              <CheckCircle className="size-4" />
              <span>
                {needsFollowUpTo
                  ? "Follow-Up Travel Order Required"
                  : isOverTank
                    ? "Consumed Exceeds Total in Tank"
                    : requiresFuelReceipt && !hasFuelReceiptAttachment
                      ? "Attach Fuel Receipt Required"
                      : portalMode !== "ro" &&
                          isSignedCopyReceived &&
                          !hasPhysicalTicketAttachment
                        ? "Attach Signed TT Scan Required"
                        : isSubmitting
                          ? portalMode === "ro"
                            ? "Submitting to PGSO..."
                            : isSinglePass
                              ? "Closing Trip..."
                              : "Finalizing Audit..."
                          : portalMode === "ro"
                            ? record.ticketStatus === "in_transit" ||
                              record.ticketStatus === "scheduled"
                              ? "Mark Returned & Submit to PGSO"
                              : "Submit Liquidation & Rating to PGSO"
                            : isSinglePass
                              ? record.ticketStatus === "in_transit" ||
                                record.ticketStatus === "scheduled"
                                ? "Mark Returned & Close Trip"
                                : "Save Liquidation & Close Trip"
                              : "Approve Liquidation & Close Audit"}
              </span>
            </Button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Link
                href={printHref}
                className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Printer className="size-3.5 text-primary shrink-0" />
                <span>Print TT &amp; RIS</span>
              </Link>
              <Link
                href={detailHref}
                className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Eye className="size-3.5 text-muted-foreground shrink-0" />
                <span>{portalMode === "ro" ? "Request Details" : "Full Review"}</span>
              </Link>
            </div>

            <Link
              href={listHref}
              className="block text-center text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
            >
              Cancel and Return to {portalMode === "ro" ? "My Requests" : "Trip Tickets Queue"}
            </Link>
          </div>
        </div>
      </section>

      {/* STICKY CARD 2: ASSIGNED UNIT, CHAUFFEUR & AUDIT CONTROL */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <h3 className="text-sm font-bold text-foreground">
            Assigned Unit &amp; Control
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground">
            {ticketKey}
          </span>
        </div>

        {/* Vehicle Summary */}
        <div className="p-3 rounded-lg bg-muted/30 border border-border flex items-start gap-2.5">
          <div className="size-8 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
            <Car className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            {record.vehicle ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold font-mono text-foreground truncate">
                    {record.vehicle.plateNo}
                  </p>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    {record.vehicle.fuelType}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {record.vehicle.brand} {record.vehicle.model}
                </p>
                <p className="text-[11px] font-mono text-muted-foreground mt-1">
                  Odo: {record.vehicle.odometerKm.toLocaleString()} km &bull; Tank:{" "}
                  {record.vehicle.fuelBalanceLiters} L
                </p>
              </>
            ) : record.borrowedDetails ? (
              <>
                <p className="text-xs font-bold font-mono text-foreground truncate">
                  {record.borrowedDetails.plateNo || "Borrowed Unit"}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {record.borrowedDetails.model || "External Agency Vehicle"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                  {record.borrowedDetails.lendingOffice}
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">No vehicle assigned</p>
            )}
          </div>
        </div>

        {/* Driver Summary */}
        <div className="p-3 rounded-lg bg-muted/30 border border-border flex items-start gap-2.5">
          <div className="size-8 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
            <User className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            {record.driver ? (
              <>
                <p className="text-xs font-bold text-foreground truncate">
                  {record.driver.fullName}
                </p>
                <p className="text-[11px] font-mono text-muted-foreground truncate">
                  License: {record.driver.licenseNo || "Verified"}
                </p>
                {record.driver.contactNumber && (
                  <p className="text-[11px] font-mono text-muted-foreground">
                    {record.driver.contactNumber}
                  </p>
                )}
                {record.relayDriver && (
                  <p className="text-[11px] font-medium text-primary mt-0.5 truncate">
                    Relay: {record.relayDriver.fullName}
                  </p>
                )}
              </>
            ) : record.borrowedDetails?.driverName ? (
              <>
                <p className="text-xs font-bold text-foreground truncate">
                  {record.borrowedDetails.driverName}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Designated / External Driver
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">No driver assigned</p>
            )}
          </div>
        </div>

        <dl className="space-y-1.5 text-xs pt-1">
          <div className="flex justify-between py-1 border-b border-border/60">
            <dt className="text-muted-foreground">Request Ref</dt>
            <dd className="font-mono font-semibold text-foreground">{record.requestNumber}</dd>
          </div>
          <div className="flex justify-between py-1 border-b border-border/60">
            <dt className="text-muted-foreground">Office</dt>
            <dd className="font-semibold text-foreground">{officeShort}</dd>
          </div>
          <div className="flex justify-between py-1">
            <dt className="text-muted-foreground">Date Encoded</dt>
            <dd className="text-foreground">
              {record.createdAt ? formatDate(record.createdAt) : "N/A"}
            </dd>
          </div>
        </dl>
      </section>

      {/* STICKY CARD 3: REQUEST ACTIVITY TIMELINE (Matches TtpRequestReviewView) */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <h3 className="text-sm font-bold text-foreground">
            Request Activity Timeline
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground">
            {ticketKey}
          </span>
        </div>

        <div className="space-y-3.5 text-xs max-h-72 overflow-y-auto minimal-scrollbar pr-1">
          {(!record.activityLogs ||
            !record.activityLogs.some((l) => l.actionType === "submitted")) && (
            <div className="flex gap-2.5">
              <span className="size-2 rounded-full bg-primary mt-1.5 shrink-0" />
              <div>
                <p className="font-semibold text-foreground">Request Recorded</p>
                <p className="text-[11px] text-muted-foreground">
                  {formatDate(record.createdAt)} &bull; {record.requesterName} ({officeShort})
                </p>
              </div>
            </div>
          )}

          {(record.activityLogs || []).map((log) => {
            const dotColor =
              log.actionType === "returned" || log.actionType === "cancelled"
                ? "bg-rose-500"
                : log.actionType === "resubmitted" || log.actionType === "updated"
                  ? "bg-blue-600"
                  : log.actionType === "dispatched" ||
                      log.actionType === "liquidated" ||
                      log.actionType === "endorsed" ||
                      log.actionType === "executive_approved" ||
                      log.actionType === "completed"
                    ? "bg-emerald-500"
                    : "bg-primary";

            return (
              <div key={log.id} className="flex gap-2.5">
                <span className={`size-2 rounded-full ${dotColor} mt-1.5 shrink-0`} />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold text-foreground">{log.summary}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {log.createdAt ? formatDate(log.createdAt) : "Recorded"} &bull;{" "}
                    {log.actorName} ({log.actorRole})
                  </p>
                  {log.note && (
                    <p className="text-[11px] text-foreground/85 leading-relaxed">
                      {log.note}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {record.ris &&
            !(record.activityLogs || []).some((l) => l.actionType === "dispatched") && (
              <div className="flex gap-2.5">
                <span className="size-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">
                    Sequential RIS &amp; Trip Ticket Issued ({record.ris.risNumber})
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatDate(record.ris.issuedAt)} &bull; {record.ris.netIssuedLiters} L{" "}
                    {record.ris.fuelType}
                  </p>
                </div>
              </div>
            )}
        </div>
      </section>
    </aside>
  );
}
