import { Skeleton } from "@/components/ui/skeleton";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";
import { DataGridSkeleton } from "@/components/shared/data-grid";
import { RouteProgressIndicator } from "@/components/shared/route-progress-indicator";

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <RouteProgressIndicator />
      {/* Header Skeleton */}
      <div className="rounded-xl border border-border bg-card/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56 sm:w-80" />
          <Skeleton className="h-4 w-72 sm:w-96" />
        </div>
      </div>

      {/* 4-card KPI Grid Skeleton */}
      <KpiGridSkeleton count={4} />

      {/* Primary DataGrid Skeleton */}
      <DataGridSkeleton columns={6} rows={5} />
    </div>
  );
}
