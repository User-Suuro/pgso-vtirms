import { PageHeaderSkeleton, DataGridSkeleton } from "@/components/shared/page-skeleton";

export default function OfficesLoading() {
  return (
    <div className="space-y-6">
      {/* Header Skeleton */}
      <PageHeaderSkeleton hasButton={true} buttonWidth="w-36" />

      {/* Offices DataGrid Skeleton */}
      <DataGridSkeleton columns={6} rows={6} />
    </div>
  );
}
