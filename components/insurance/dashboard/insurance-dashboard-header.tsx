"use client";

import { useRouter } from "next/navigation";
import { Plus, Car } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";

interface InsuranceDashboardHeaderProps {
  totalUnits?: number;
  className?: string;
}

export function InsuranceDashboardHeader({
  totalUnits = 120,
  className = "",
}: InsuranceDashboardHeaderProps) {
  const router = useRouter();

  return (
    <div
      className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${className}`}
    >
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Provincial Fleet Insurance & Registration Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          Comprehensive compliance monitoring and renewal tracking for all {totalUnits} provincial fleet units.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 shrink-0">
        <Button
          onClick={() => router.push("/vehicles/new")}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-10 px-4 rounded-lg shadow-xs flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <Plus className="size-4" />
          Add Vehicle
        </Button>
        <Button
          variant="outline"
          onClick={() => router.push("/vehicles")}
          className="border-input bg-card text-foreground hover:bg-muted font-semibold h-10 px-4 rounded-lg shadow-2xs flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <Car className="size-4 text-muted-foreground" />
          Manage Vehicles
        </Button>
      </div>
    </div>
  );
}
