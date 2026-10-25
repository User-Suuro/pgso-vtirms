import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { RouteProgressIndicator } from "@/components/shared/route-progress-indicator";

export default function VehicleRenewalLoading() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <RouteProgressIndicator />
      {/* Top Navigation / Breadcrumb */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Skeleton className="size-8 rounded-lg" />
          <Skeleton className="h-4 w-40" />
        </div>
        <Skeleton className="h-9 w-48 rounded-lg" />
      </div>

      {/* Header Banner */}
      <div className="rounded-xl border border-border bg-card shadow-2xs p-4 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
            <Skeleton className="h-4 w-56" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </div>
      </div>

      {/* 2-Step Tabs */}
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>

      {/* Renewal Wizard Body */}
      <Card className="border-border bg-card shadow-2xs p-4 sm:p-6 space-y-6">
        <div className="space-y-2 pb-4 border-b border-border">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-80" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-44 w-full rounded-xl border border-dashed border-border" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-36 rounded-lg" />
        </div>
      </Card>
    </div>
  );
}
