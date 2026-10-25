import { Skeleton } from "@/components/ui/skeleton";
import { PageHeaderSkeleton, TwoColumnCardsSkeleton } from "@/components/shared/page-skeleton";
import { DataGridSkeleton } from "@/components/shared/data-grid";
import { RouteProgressIndicator } from "@/components/shared/route-progress-indicator";

export default function EventCalendarLoading() {
  return (
    <div className="space-y-6">
      <RouteProgressIndicator />
      {/* Header Skeleton */}
      <PageHeaderSkeleton hasButton={false} />

      {/* Tabs Skeleton */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Skeleton className="h-9 w-36 rounded-lg" />
        <Skeleton className="h-9 w-36 rounded-lg" />
        <Skeleton className="h-9 w-36 rounded-lg" />
      </div>

      {/* Calendar / Matrix Cards */}
      <TwoColumnCardsSkeleton />

      {/* Policy Table Skeleton */}
      <DataGridSkeleton columns={6} rows={5} />
    </div>
  );
}
