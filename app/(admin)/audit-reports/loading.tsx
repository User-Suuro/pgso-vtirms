import { PageHeaderSkeleton, DataGridSkeleton } from "@/components/shared/page-skeleton";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";

export default function AuditReportsLoading() {
  return (
    <div className="space-y-6">
      {/* Header Skeleton */}
      <PageHeaderSkeleton hasButton={false} />

      {/* Audit KPIs */}
      <KpiGridSkeleton count={4} />

      {/* Audit Events DataGrid Skeleton */}
      <DataGridSkeleton columns={7} rows={7} />
    </div>
  );
}
