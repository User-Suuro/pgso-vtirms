import { PageHeaderSkeleton, DataGridSkeleton } from "@/components/shared/page-skeleton";

export default function InsuranceLoading() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton hasButton={true} buttonWidth="w-36" />
      <DataGridSkeleton columns={7} rows={6} hasSearch={false} />
    </div>
  );
}
