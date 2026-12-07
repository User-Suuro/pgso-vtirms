"use client";

import { useMemo, useState } from "react";
import { ArrowsDownUp } from "@phosphor-icons/react/dist/ssr";
import { formatDate } from "@/lib/format-date";
import type { TripRequestActivityItem } from "@/types/trip-ticket.types";

interface TimelineEntry {
  id: string;
  dotColor: string;
  summary: string;
  subtitle: string;
  note?: string | null;
  flaggedItems?: string[];
  changes?: { field: string; before: string; after: string }[];
  sortMs: number;
}

interface TripActivityTimelineCardProps {
  ticketKey: string;
  activityLogs?: TripRequestActivityItem[];
  createdAt?: string | null;
  createdAtLabel?: string | null;
  requesterName?: string | null;
  officeShort?: string | null;
  ris?: {
    risNumber: string;
    issuedAt?: string | null;
    netIssuedLiters?: string | null;
    fuelType?: string | null;
  } | null;
  isClosed?: boolean;
  liquidation?: {
    liquidatedAt?: string | null;
    totalDistanceKm: number;
    liquidatedBy?: string | null;
  } | null;
}

function toMs(val: string | null | undefined): number {
  if (!val) return 0;
  const t = new Date(val).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export function TripActivityTimelineCard({
  ticketKey,
  activityLogs = [],
  createdAt,
  createdAtLabel,
  requesterName,
  officeShort,
  ris,
  isClosed = false,
  liquidation,
}: TripActivityTimelineCardProps) {
  const [newestFirst, setNewestFirst] = useState(true);

  const entries = useMemo<TimelineEntry[]>(() => {
    const list: TimelineEntry[] = [];

    const hasSubmittedLog = activityLogs.some((l) => l.actionType === "submitted");
    if (!hasSubmittedLog && (createdAt || createdAtLabel)) {
      list.push({
        id: "synthetic-submitted",
        dotColor: "bg-primary",
        summary: "Request Recorded",
        subtitle: `${createdAtLabel || formatDate(createdAt)} • ${requesterName || "Requestor"}${officeShort ? ` (${officeShort})` : ""}`,
        sortMs: toMs(createdAt) || 1,
      });
    }

    for (const log of activityLogs) {
      const dotColor =
        log.actionType === "returned" || log.actionType === "cancelled"
          ? "bg-rose-500"
          : log.actionType === "resubmitted" ||
              log.actionType === "updated" ||
              log.actionType.endsWith("_scan_uploaded")
            ? "bg-blue-600"
            : log.actionType === "dispatched" ||
                log.actionType === "liquidated" ||
                log.actionType === "endorsed" ||
                log.actionType === "executive_approved" ||
                log.actionType === "completed"
              ? "bg-emerald-500"
              : "bg-primary";

      list.push({
        id: `log-${log.id}`,
        dotColor,
        summary: log.summary,
        subtitle: `${log.createdAt ? formatDate(log.createdAt) : createdAtLabel || "Recorded"} • ${log.actorName} (${log.actorRole})`,
        note: log.note,
        flaggedItems: log.flaggedItems,
        changes: log.changes,
        sortMs: toMs(log.createdAt) || 10,
      });
    }

    if (ris && !activityLogs.some((l) => l.actionType === "dispatched")) {
      list.push({
        id: "synthetic-ris",
        dotColor: "bg-emerald-500",
        summary: `Sequential RIS & Trip Ticket Issued (${ris.risNumber})`,
        subtitle: `${formatDate(ris.issuedAt)} • ${ris.netIssuedLiters || "0"} L ${ris.fuelType || "Fuel"}`,
        sortMs: toMs(ris.issuedAt) || (toMs(createdAt) + 1000),
      });
    }

    // Only show "COA Liquidation Audit Closed" when the ticket is ACTUALLY closed!
    if (
      isClosed &&
      liquidation &&
      !activityLogs.some((l) => l.actionType === "liquidated")
    ) {
      list.push({
        id: "synthetic-closed",
        dotColor: "bg-emerald-600",
        summary: "COA Liquidation Audit Closed",
        subtitle: `${formatDate(liquidation.liquidatedAt)} • ${liquidation.totalDistanceKm} km • Audited by ${liquidation.liquidatedBy || "PGSO"}`,
        sortMs: toMs(liquidation.liquidatedAt) || Date.now(),
      });
    }

    list.sort((a, b) =>
      newestFirst ? b.sortMs - a.sortMs : a.sortMs - b.sortMs
    );
    return list;
  }, [
    activityLogs,
    createdAt,
    createdAtLabel,
    requesterName,
    officeShort,
    ris,
    isClosed,
    liquidation,
    newestFirst,
  ]);

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-foreground">
            Trip Activity Timeline
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground block">
            {ticketKey}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setNewestFirst((prev) => !prev)}
          title={newestFirst ? "Showing newest first — click to reverse" : "Showing oldest first — click to reverse"}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-border bg-card hover:bg-muted text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
        >
          <ArrowsDownUp className="size-3.5" />
          <span>{newestFirst ? "Newest" : "Oldest"}</span>
        </button>
      </div>

      <div className="divide-y divide-border/60 text-xs max-h-80 overflow-y-auto minimal-scrollbar pr-1">
        {entries.map((entry) => (
          <div key={entry.id} className="py-3.5 first:pt-1 last:pb-1 flex gap-3">
            <span
              className={`size-2 rounded-full ${entry.dotColor} mt-1.5 shrink-0`}
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-semibold text-foreground leading-snug">
                {entry.summary}
              </p>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {entry.subtitle}
              </p>

              {entry.flaggedItems && entry.flaggedItems.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {entry.flaggedItems.map((tag) => (
                    <span
                      key={`${entry.id}-${tag}`}
                      className="inline-flex items-center px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-[10px] font-semibold"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {entry.note && (
                <p className="text-[11px] text-foreground/85 leading-relaxed pt-0.5">
                  {entry.note}
                </p>
              )}

              {entry.changes && entry.changes.length > 0 && (
                <div className="mt-1.5 rounded-lg border border-border bg-muted/40 p-2 space-y-1">
                  {entry.changes.map((chg, idx) => (
                    <div
                      key={`${entry.id}-${chg.field}-${idx}`}
                      className="text-[11px] leading-snug wrap-break-word"
                    >
                      <span className="font-semibold text-foreground">
                        {chg.field}:{" "}
                      </span>
                      <span className="line-through text-muted-foreground">
                        {chg.before}
                      </span>
                      <span className="mx-1 text-muted-foreground">&rarr;</span>
                      <span className="font-medium text-emerald-700 dark:text-emerald-300">
                        {chg.after}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
