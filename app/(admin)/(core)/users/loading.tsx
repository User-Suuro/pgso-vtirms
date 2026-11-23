import { PageHeaderSkeleton, DataGridSkeleton } from "@/components/shared/page-skeleton";

export default function UsersLoading() {
  return (
    <div className="space-y-6">
      {/* Header Skeleton */}
      <PageHeaderSkeleton hasButton={true} buttonWidth="w-40" />

      {/* Users DataGrid Skeleton */}
      <DataGridSkeleton columns={7} rows={6} />
    </div>
  );
}
