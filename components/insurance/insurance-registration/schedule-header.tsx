"use client";

import { SealCheck, CalendarCheck } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";

interface ScheduleHeaderProps {
  onLogRenewal: () => void;
}

export function ScheduleHeader({ onLogRenewal }: ScheduleHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
          <CalendarCheck className="size-6 text-primary shrink-0" />
          <span>Registration & Insurance Validity Schedules</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
          LTO renewal cycles organized by plate ending digits (1–0). Click any row to expand the specific vehicles due for renewal.
        </p>
      </div>

      <Button
        onClick={onLogRenewal}
        className="h-10 px-4 gap-2 text-xs sm:text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 cursor-pointer shadow-xs"
      >
        <SealCheck className="size-4" />
        <span>Log Renewal Progress</span>
      </Button>
    </div>
  );
}
