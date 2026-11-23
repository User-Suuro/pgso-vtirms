import { Check } from "@phosphor-icons/react/dist/ssr";
import type { TripRequestActivityItem } from "@/types/trip-ticket.types";

export interface TimelineStepItem {
  label: string;
  detail: string;
  tone: "done" | "active" | "pending" | "error";
}

interface ApprovalTimelineCardProps {
  identifier: string;
  timeline: TimelineStepItem[];
  activityLogs?: TripRequestActivityItem[];
}

/**
 * Displays the 4-step workflow progress timeline alongside revision and audit history.
 */
export function ApprovalTimelineCard({
  identifier,
  timeline,
  activityLogs = [],
}: ApprovalTimelineCardProps) {
  return (
    <section className="bg-card border border-border rounded-xl shadow-xs p-5 space-y-4 text-xs">
      <div className="flex items-center justify-between pb-3 border-b border-border gap-2">
        <h3 className="text-sm font-bold text-foreground">Approval Timeline</h3>
        <span className="text-[11px] font-mono text-muted-foreground">
          {identifier}
        </span>
      </div>

      <div className="relative space-y-4">
        {timeline.map((step, idx) => {
          const isLast = idx === timeline.length - 1;
          const dotClass =
            step.tone === "done"
              ? "bg-emerald-500 border-emerald-500 text-white"
              : step.tone === "active"
                ? "bg-primary border-primary text-white ring-4 ring-primary/15"
                : step.tone === "error"
                  ? "bg-rose-500 border-rose-500 text-white ring-4 ring-rose-500/15"
                  : "bg-card border-2 border-border text-muted-foreground";

          return (
            <div key={step.label} className="relative flex gap-3">
              {!isLast && (
                <span
                  aria-hidden="true"
                  className="absolute left-[9px] top-5 -bottom-4 w-px bg-border"
                />
              )}
              <span
                className={`relative z-10 mt-0.5 size-[18px] rounded-full border flex items-center justify-center shrink-0 ${dotClass}`}
              >
                {step.tone === "done" ? (
                  <Check className="size-2.5" weight="bold" />
                ) : (
                  <span className="size-1.5 rounded-full bg-current" />
                )}
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-semibold text-foreground leading-tight">
                  {step.label}
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {step.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {activityLogs.length > 0 && (
        <div className="pt-4 border-t border-border space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Activity &amp; Revision History
          </p>
          <div className="space-y-3 max-h-64 overflow-y-auto minimal-scrollbar pr-1">
            {activityLogs.map((log) => {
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
                      {log.actorName} ({log.actorRole})
                    </p>
                    {log.flaggedItems && log.flaggedItems.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {log.flaggedItems.map((tag) => (
                          <span
                            key={`${log.id}-${tag}`}
                            className="inline-flex items-center px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-[10px] font-semibold"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {log.note && (
                      <p className="text-[11px] text-foreground/85 leading-relaxed">
                        {log.note}
                      </p>
                    )}
                    {log.changes && log.changes.length > 0 && (
                      <div className="rounded-lg border border-border bg-muted/40 p-2 space-y-1">
                        {log.changes.map((chg, idx) => (
                          <div
                            key={`${log.id}-${chg.field}-${idx}`}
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
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
