import { Skeleton } from "@/components/ui/skeleton";
import { PageHeaderSkeleton, DataGridSkeleton } from "@/components/shared/page-skeleton";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";
import { RouteProgressIndicator } from "@/components/shared/route-progress-indicator";

export default function IncidentReportsLoading() {
  return (
    <div className="space-y-6">
      <RouteProgressIndicator />
      {/* Header Skeleton */}
      <PageHeaderSkeleton hasButton={true} buttonWidth="w-36" />

      {/* 3 KPI Cards Skeleton */}
      <KpiGridSkeleton count={3} />

      {/* Tab Switcher Skeleton */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Skeleton className="h-9 w-44 rounded-lg" />
        <Skeleton className="h-9 w-48 rounded-lg" />
      </div>

      {/* Incidents DataGrid Skeleton */}
      <DataGridSkeleton columns={6} rows={5} />
    </div>
  );
}
