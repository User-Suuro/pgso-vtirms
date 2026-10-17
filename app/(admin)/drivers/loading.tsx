import { Skeleton } from "@/components/ui/skeleton";
import { PageHeaderSkeleton, DataGridSkeleton } from "@/components/shared/page-skeleton";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";

export default function DriversLoading() {
  return (
    <div className="space-y-6">
      {/* Header Skeleton */}
      <PageHeaderSkeleton hasButton={true} buttonWidth="w-36" />

      {/* Driver KPIs */}
      <KpiGridSkeleton count={4} />

      {/* Tabs Skeleton */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Skeleton className="h-9 w-44 rounded-lg" />
        <Skeleton className="h-9 w-48 rounded-lg" />
      </div>

      {/* Driver Table DataGrid Skeleton */}
      <DataGridSkeleton columns={6} rows={6} />
    </div>
  );
}
