"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Car,
  CheckCircle,
  Buildings,
  Warning,
  Calendar,
} from "@phosphor-icons/react/dist/ssr";
import { startRouteProgress } from "@/components/layout/progressive-loading-bar";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VehicleScheduleCalendar } from "./vehicle-schedule-calendar";
import { getOfficeShortcut } from "@/lib/format-office";
import { VehicleHeader } from "./vehicle-header";
import { VehicleFilters } from "./vehicle-filters";
import { VehicleTableSection } from "./vehicle-table-section";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import type { TripTicketsPageData } from "@/types/trip-ticket.types";

interface VehicleManagementViewProps {
  initialVehicles: VehicleWithDetails[];
  isLoading?: boolean;
  isReadOnly?: boolean;
  showEventCalendar?: boolean;
  tripData?: TripTicketsPageData;
}

function isPgsoOffice(office: string | null | undefined): boolean {
  const val = (office || "").toLowerCase();
  return val.includes("pgso") || val.includes("general services") || val.includes("pool");
}

export function VehicleManagementView({
  initialVehicles,
  isLoading = false,
  isReadOnly = false,
  showEventCalendar = true,
  tripData,
}: VehicleManagementViewProps) {
  const router = useRouter();

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  // TTP View-Only Sub-tabs & View Scope matching 07-ttp-fleet-vehicles.html
  const [activeTab, setActiveTab] = useState<"directory" | "schedule">("directory");
  const [fleetScope, setFleetScope] = useState<"all" | "pgso" | "other">("all");
  const [selectedOffice, setSelectedOffice] = useState("all");

  const officeSubfilterItems = useMemo(() => {
    const codes = new Set<string>();
    for (const v of initialVehicles) {
      if (!isPgsoOffice(v.assignedOffice)) {
        codes.add(getOfficeShortcut(v.assignedOffice));
      }
    }
    return [
      { value: "all", label: "All Other Offices" },
      ...Array.from(codes)
        .sort()
        .map((c) => ({ value: c, label: c })),
    ];
  }, [initialVehicles]);

  // TTP KPIs matching 07-ttp-fleet-vehicles.html lines 217-261
  const ttpKpis: KpiItem[] = useMemo(() => {
    const total = initialVehicles.length;
    const pgsoPoolCount = initialVehicles.filter((v) => isPgsoOffice(v.assignedOffice)).length;
    const otherOfficeCount = Math.max(0, total - pgsoPoolCount);
    const blockedCount = initialVehicles.filter(
      (v) =>
        v.operationalStatus === "compliance_hold" ||
        v.operationalStatus === "under_repair" ||
        v.status === "under_repair" ||
        v.status === "unserviceable" ||
        v.status === "condemned" ||
        (v.latestRegistration?.status === "expired" &&
          v.status !== "exempt_active" &&
          v.ownershipType !== "donated")
    ).length;

    return [
      {
        label: "Capitol Fleet Registry",
        value: String(total),
        description: "Registered provincial vehicles",
        icon: Car,
        hasIconBox: true,
      },
      {
        label: "PGSO Central Pool (Own)",
        value: String(pgsoPoolCount),
        description: "Assignable for Pool / Civilian",
        icon: CheckCircle,
        hasIconBox: true,
      },
      {
        label: "Other Office Units",
        value: String(otherOfficeCount),
        description: "Department-owned Capitol fleet",
        icon: Buildings,
        hasIconBox: true,
      },
      {
        label: "Grounded / Dispatch Hold",
        value: String(blockedCount),
        description: "Expired LTO/GSIS or under repair",
        icon: Warning,
        hasIconBox: true,
      },
    ];
  }, [initialVehicles]);

  // Filtered Vehicles
  const filteredVehicles = useMemo(() => {
    return initialVehicles.filter((v) => {
      if (isReadOnly) {
        if (fleetScope === "pgso" && !isPgsoOffice(v.assignedOffice)) return false;
        if (fleetScope === "other") {
          if (isPgsoOffice(v.assignedOffice)) return false;
          if (selectedOffice !== "all" && getOfficeShortcut(v.assignedOffice) !== selectedOffice) {
            return false;
          }
        }
      }

      // Search filter
      if (searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase();
        const matchesPlate = v.plateNo.toLowerCase().includes(query);
        const matchesModel = v.model.toLowerCase().includes(query);
        const matchesEngine = v.engineNo.toLowerCase().includes(query);
        const matchesOffice = v.assignedOffice.toLowerCase().includes(query);
        const matchesBrand = v.brand.toLowerCase().includes(query);

        if (
          !matchesPlate &&
          !matchesModel &&
          !matchesEngine &&
          !matchesOffice &&
          !matchesBrand
        ) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory !== "all" && v.ownershipType !== selectedCategory) {
        return false;
      }

      // Status filter
      if (selectedStatus !== "all") {
        const opStatus =
          v.operationalStatus ||
          (v.status === "inactive"
            ? "inactive"
            : v.status === "under_repair"
            ? "under_repair"
            : v.status === "unserviceable" || v.status === "condemned"
            ? "compliance_hold"
            : "standby");
        if (opStatus !== selectedStatus) {
          return false;
        }
      }

      return true;
    });
  }, [
    initialVehicles,
    isReadOnly,
    fleetScope,
    selectedOffice,
    searchQuery,
    selectedCategory,
    selectedStatus,
  ]);

  function handleResetFilters() {
    setSearchQuery("");
    setSelectedCategory("all");
    setSelectedStatus("all");
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Page Header */}
      <VehicleHeader
        totalCount={filteredVehicles.length}
        isReadOnly={isReadOnly}
        showEventCalendar={showEventCalendar}
      />

      {/* TTP KPI Cards + Directory/Schedule Sub-tabs matching 07-ttp-fleet-vehicles.html */}
      {isReadOnly && (
        <>
          <KpiGrid items={ttpKpis} isLoading={isLoading} />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-border pb-3">
            <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 shadow-2xs self-start">
              <button
                type="button"
                onClick={() => setActiveTab("directory")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === "directory"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Car className="size-4" />
                <span>Vehicle Directory</span>
                <span
                  className={`text-[10px] font-mono py-0.5 px-2 rounded-full font-bold ${
                    activeTab === "directory"
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {filteredVehicles.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("schedule")}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === "schedule"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Calendar className="size-4" />
                <span>Vehicle Schedule</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground hidden sm:inline">
                View Scope:
              </span>
              <div className="inline-flex items-center rounded-xl border border-border bg-card p-1 shadow-2xs text-xs font-semibold">
                {(
                  [
                    { id: "all", label: "All Vehicles" },
                    { id: "pgso", label: "PGSO Pool (Own)" },
                    { id: "other", label: "Other Offices" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setFleetScope(s.id);
                      if (s.id !== "other") setSelectedOffice("all");
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      fleetScope === s.id
                        ? "bg-primary text-primary-foreground font-bold shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {fleetScope === "other" && (
                <div className="w-44">
                  <Select
                    value={selectedOffice}
                    items={officeSubfilterItems}
                    onValueChange={(val) => val && setSelectedOffice(val)}
                  >
                    <SelectTrigger className="h-9 text-xs font-semibold bg-card">
                      <SelectValue placeholder="All Other Offices" />
                    </SelectTrigger>
                    <SelectContent>
                      {officeSubfilterItems.map((o) => (
                        <SelectItem key={o.value} value={o.value} className="text-xs">
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {(!isReadOnly || activeTab === "directory") ? (
        <>
          <VehicleFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            selectedStatus={selectedStatus}
            onStatusChange={setSelectedStatus}
            onResetFilters={handleResetFilters}
          />

          <VehicleTableSection
            vehicles={filteredVehicles}
            isLoading={isLoading}
            isReadOnly={isReadOnly}
            canRenew={showEventCalendar && !isReadOnly}
            onViewProfile={(v) => {
              startRouteProgress();
              router.push(`/vehicles/${encodeURIComponent(v.chassisNo)}`);
            }}
            onEditVehicle={
              !isReadOnly
                ? (v) => {
                    startRouteProgress();
                    router.push(`/vehicles/${encodeURIComponent(v.chassisNo)}/edit`);
                  }
                : undefined
            }
            onRenewVehicle={(v) => {
              startRouteProgress();
              router.push(`/vehicles/${encodeURIComponent(v.chassisNo)}/renewal`);
            }}
          />
        </>
      ) : tripData ? (
        <VehicleScheduleCalendar vehicles={filteredVehicles} tripData={tripData} />
      ) : (
        <div className="p-8 rounded-xl border border-border bg-card text-center text-xs text-muted-foreground">
          No scheduled vehicle trips available.
        </div>
      )}
    </div>
  );
}
