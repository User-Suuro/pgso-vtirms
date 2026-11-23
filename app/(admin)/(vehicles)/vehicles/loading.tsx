import { Skeleton } from "@/components/ui/skeleton";
import { PageHeaderSkeleton, DataGridSkeleton } from "@/components/shared/page-skeleton";
import { RouteProgressIndicator } from "@/components/shared/route-progress-indicator";

export default function VehiclesLoading() {
  return (
    <div className="space-y-6">
      <RouteProgressIndicator />
      {/* Header Skeleton */}
      <PageHeaderSkeleton hasButton={true} buttonWidth="w-36" />

      {/* Filter Bar Skeleton */}
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <Skeleton className="h-9 w-full sm:w-72 rounded-lg" />
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-32 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
      </div>

      {/* Vehicles DataGrid Skeleton */}
      <DataGridSkeleton columns={7} rows={6} hasSearch={false} />
    </div>
  );
}
