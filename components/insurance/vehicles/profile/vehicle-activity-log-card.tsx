"use client";

import { useState } from "react";
import { ClockCounterClockwise } from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import type { VehicleActivityItem } from "@/types/vehicle.types";

interface VehicleActivityLogCardProps {
  logs: VehicleActivityItem[];
}

const ACTION_LABEL: Record<VehicleActivityItem["actionType"], string> = {
  created: "Registered",
  edited: "Edited",
  status_changed: "Status Updated",
  renewal_logged: "Renewal Logged",
};

function formatTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function VehicleActivityLogCard({ logs }: VehicleActivityLogCardProps) {
  const [expanded, setExpanded] = useState(false);
  const visibleLogs = expanded ? logs : logs.slice(0, 5);

  return (
    <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden p-0">
      <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
            <ClockCounterClockwise className="size-5 text-muted-foreground shrink-0" />
            <span>Edit &amp; Compliance History</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Chronological log of vehicle profile updates by PGSO Admin and renewal actions by IRP Personnel.
          </p>
        </div>

        {logs.length > 5 && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-xs font-semibold text-primary hover:underline shrink-0 cursor-pointer"
          >
            {expanded ? "Show fewer" : `View all ${logs.length}`}
          </button>
        )}
      </div>

      <div className="px-4 sm:px-6 pt-6 pb-6 space-y-4">
        {logs.length === 0 ? (
          <p className="text-xs sm:text-sm text-muted-foreground py-2">
            No edits or compliance updates recorded yet since activity tracking began.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {visibleLogs.map((entry) => (
              <div key={entry.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-foreground">
                      {entry.actorName}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md border border-border bg-muted text-muted-foreground">
                      {entry.actorRole}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      • {ACTION_LABEL[entry.actionType] || entry.actionType}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {formatTimestamp(entry.createdAt)}
                  </span>
                </div>

                <p className="text-xs text-foreground">{entry.summary}</p>

                {entry.changes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {entry.changes.map((change, idx) => (
                      <span
                        key={`${entry.id}-${idx}-${change.field}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/50 border border-border text-[11px] text-muted-foreground"
                      >
                        <strong className="font-semibold text-foreground">{change.field}:</strong>
                        <span>{change.before}</span>
                        <span>→</span>
                        <span className="text-foreground font-medium">{change.after}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
