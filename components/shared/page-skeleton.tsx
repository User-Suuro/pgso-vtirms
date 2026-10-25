import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";
import { DataGridSkeleton } from "@/components/shared/data-grid";
import { RouteProgressIndicator } from "@/components/shared/route-progress-indicator";

export function PageHeaderSkeleton({
  hasButton = true,
  buttonWidth = "w-32",
}: {
  hasButton?: boolean;
  buttonWidth?: string;
}) {
  return (
    <>
      <RouteProgressIndicator />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48 sm:w-64" />
          <Skeleton className="h-4 w-64 sm:w-96" />
        </div>
        {hasButton && <Skeleton className={`h-9 ${buttonWidth} rounded-lg shrink-0`} />}
      </div>
    </>
  );
}

export function TwoColumnCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
      <Card className="border-border bg-card shadow-2xs p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="size-5 rounded-full" />
        </div>
        <Skeleton className="h-20 w-full rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </Card>
      <Card className="border-border bg-card shadow-2xs p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="size-5 rounded-full" />
        </div>
        <Skeleton className="h-20 w-full rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </Card>
    </div>
  );
}

export function ProfileHeaderSkeleton() {
  return (
    <>
      <RouteProgressIndicator />
      <div className="rounded-xl border border-border bg-card shadow-2xs p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Skeleton className="size-12 rounded-xl" />
            <div className="space-y-1.5">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-lg" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
        </div>
      </div>
    </>
  );
}

export function CalendarViewSkeleton() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton hasButton={false} />
      <div className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex justify-between items-center">
          <Skeleton className="h-6 w-36" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20 rounded-lg" />
            <Skeleton className="h-8 w-20 rounded-lg" />
          </div>
        </div>
        <div className="p-4 grid grid-cols-7 gap-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
          {Array.from({ length: 28 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function FormPageSkeleton({
  sections = 2,
}: {
  sections?: number;
}) {
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="space-y-2">
        <Skeleton className="h-4 w-48" />
        <PageHeaderSkeleton hasButton={false} />
      </div>

      <div className="space-y-6">
        {Array.from({ length: sections }).map((_, sIdx) => (
          <Card key={sIdx} className="border-border bg-card shadow-2xs p-4 sm:p-6 space-y-4">
            <div className="space-y-1.5 pb-2 border-b border-border">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-64" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-9 w-full rounded-lg" />
              </div>
            </div>
          </Card>
        ))}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export { KpiGridSkeleton, DataGridSkeleton };

