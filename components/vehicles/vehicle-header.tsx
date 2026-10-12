import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function VehicleHeader() {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Vehicle Management
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Manage fleet inventory, acquisition categories, maintenance statuses, and registration records.
        </p>
      </div>

      <Link href="/vehicles/new">
        <Button
          className="h-10 px-5 text-xs sm:text-sm font-semibold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 shrink-0 shadow-xs cursor-pointer"
        >
          <Plus className="size-4" />
          <span>Add Vehicle</span>
        </Button>
      </Link>
    </div>
  );
}
