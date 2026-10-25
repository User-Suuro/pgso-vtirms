import { PageHeaderSkeleton, DataGridSkeleton } from "@/components/shared/page-skeleton";
import { RouteProgressIndicator } from "@/components/shared/route-progress-indicator";

export default function InsuranceLoading() {
  return (
    <div className="space-y-6">
      <RouteProgressIndicator />
      <PageHeaderSkeleton hasButton={true} buttonWidth="w-36" />
      <DataGridSkeleton columns={7} rows={6} hasSearch={false} />
    </div>
  );
}
