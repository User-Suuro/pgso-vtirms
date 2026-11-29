import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { RouteProgressIndicator } from "@/components/shared/route-progress-indicator";

export default function EditVehicleLoading() {
  return (
    <div className="space-y-4 sm:space-y-6 max-w-5xl mx-auto">
      <RouteProgressIndicator />
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-14 w-full rounded-xl" />
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i} className="border-border bg-card p-6 space-y-4">
          <Skeleton className="h-5 w-48" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </Card>
      ))}
    </div>
  );
}
