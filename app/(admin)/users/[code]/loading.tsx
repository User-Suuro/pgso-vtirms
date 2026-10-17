import {
  ProfileHeaderSkeleton,
  TwoColumnCardsSkeleton,
  DataGridSkeleton,
} from "@/components/shared/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function UserDetailsLoading() {
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Breadcrumb Skeleton */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-16" />
        <span className="text-muted-foreground">/</span>
        <Skeleton className="h-4 w-32" />
      </div>

      {/* Profile Header */}
      <ProfileHeaderSkeleton />

      {/* User Info Overview Cards */}
      <TwoColumnCardsSkeleton />

      {/* Logged Actions / Audit Events DGV */}
      <div className="rounded-xl border border-border bg-card shadow-2xs p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div className="space-y-1">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-64" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <DataGridSkeleton columns={5} rows={5} />
      </div>
    </div>
  );
}
