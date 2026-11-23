import { Skeleton } from "@/components/ui/skeleton";
import { ProfileHeaderSkeleton, KpiGridSkeleton } from "@/components/shared/page-skeleton";
import { Card } from "@/components/ui/card";

export default function DriverProfileLoading() {
  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-20" />
        <span className="text-muted-foreground/40">/</span>
        <Skeleton className="h-4 w-32" />
      </div>

      {/* Driver Profile Header */}
      <ProfileHeaderSkeleton />

      {/* KPIs */}
      <KpiGridSkeleton count={4} />

      {/* Driver License & Credentials 2-Col Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-border bg-card p-5 space-y-3">
          <Skeleton className="h-5 w-44" />
          <div className="space-y-2.5 pt-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex justify-between">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-36" />
              </div>
            ))}
          </div>
        </Card>
        <Card className="border-border bg-card p-5 space-y-3">
          <Skeleton className="h-5 w-44" />
          <div className="space-y-2.5 pt-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex justify-between">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-36" />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
