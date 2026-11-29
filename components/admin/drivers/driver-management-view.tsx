"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Users, Calendar } from "@phosphor-icons/react/dist/ssr";
import { OfficeCombobox } from "@/components/shared/office-combobox";
import { CAPITOL_OFFICES } from "@/types/user.types";
import { DriverHeader } from "./driver-header";
import { DriverKpis } from "./driver-kpis";
import { DriverTable } from "./driver-table";
import { DispatchEventCalendar } from "./schedule/dispatch-event-calendar";
import type {
  DriverItem,
  DriverScheduleTimelineItem,
  MonthOverviewDay,
} from "@/types/driver.types";

interface DriverManagementViewProps {
  initialDrivers: DriverItem[];
  scheduleData: {
    timelineItems: DriverScheduleTimelineItem[];
    monthOverview: MonthOverviewDay[];
  };
  isLoading?: boolean;
  isReadOnly?: boolean;
}

function isPgsoOffice(office: string | undefined): boolean {
  const val = (office || "").toLowerCase();
  return val.includes("pgso") || val.includes("general services");
}

export function DriverManagementView({
  initialDrivers,
  scheduleData,
  isLoading = false,
  isReadOnly = false,
}: DriverManagementViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<"directory" | "schedule">(
    tabParam === "schedule" ? "schedule" : "directory"
  );
  const [prevTabParam, setPrevTabParam] = useState(tabParam);
  const [scope, setScope] = useState<"all" | "pgso" | "other">("all");
  const [selectedOffice, setSelectedOffice] = useState<string>("");

  if (prevTabParam !== tabParam) {
    setPrevTabParam(tabParam);
    if (tabParam === "schedule" || tabParam === "directory") {
      setActiveTab(tabParam);
    }
  }

  const otherOfficeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const office of CAPITOL_OFFICES) {
      if (!isPgsoOffice(office)) set.add(office);
    }
    for (const d of initialDrivers) {
      if (d.capitolOffice && !isPgsoOffice(d.capitolOffice)) {
        set.add(d.capitolOffice);
      }
    }
    return Array.from(set).sort();
  }, [initialDrivers]);

  const scopedDrivers = useMemo(() => {
    return initialDrivers.filter((d) => {
      if (scope === "pgso") return isPgsoOffice(d.capitolOffice);
      if (scope === "other") {
        if (isPgsoOffice(d.capitolOffice)) return false;
        if (selectedOffice && d.capitolOffice !== selectedOffice) return false;
      }
      return true;
    });
  }, [initialDrivers, scope, selectedOffice]);

  const scopedDriverIds = useMemo(
    () => new Set(scopedDrivers.map((d) => d.employeeId)),
    [scopedDrivers]
  );

  const scopedTimelineItems = useMemo(() => {
    if (scope === "all") return scheduleData.timelineItems;
    return scheduleData.timelineItems.filter((item) =>
      scopedDriverIds.has(item.driverEmployeeId)
    );
  }, [scheduleData.timelineItems, scope, scopedDriverIds]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Header */}
      <DriverHeader isReadOnly={isReadOnly} totalDrivers={scopedDrivers.length} />

      {/* 2. KPIs */}
      <DriverKpis drivers={scopedDrivers} isLoading={isLoading} />

      {/* 3. Solid-Blue Sub-Tab Switcher & Scope Filter matching 09-admin-driver-management.html */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="inline-flex items-center rounded-xl border border-border bg-card p-1 shadow-2xs self-start">
          <button
            type="button"
            aria-label="View Driver Directory"
            onClick={() => setActiveTab("directory")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "directory"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users
              className={`size-4 ${
                activeTab === "directory" ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            />
            <span>Driver Directory</span>
            <span
              className={`ml-0.5 inline-flex items-center justify-center leading-none h-5 min-w-[22px] px-1.5 text-[10px] font-mono tabular-nums rounded-full shrink-0 ${
                activeTab === "directory"
                  ? "bg-white/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {scopedDrivers.length}
            </span>
          </button>

          <button
            type="button"
            aria-label="View Dispatch Schedule"
            onClick={() => setActiveTab("schedule")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "schedule"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Calendar
              className={`size-4 ${
                activeTab === "schedule" ? "text-primary-foreground" : "text-muted-foreground"
              }`}
            />
            <span>Driver Schedule</span>
          </button>
        </div>

        {/* View Scope Switcher (All | PGSO Pool | Other Offices) */}
        <div className="flex flex-wrap items-center gap-2">
          {scope === "other" && (
            <div className="w-full sm:w-72">
              <OfficeCombobox
                value={selectedOffice}
                onChange={(val) => setSelectedOffice(val)}
                offices={otherOfficeOptions}
                placeholder="Search Capitol office..."
              />
            </div>
          )}

          <div className="inline-flex items-center rounded-xl border border-border bg-card p-1 shadow-2xs text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setScope("all");
                setSelectedOffice("");
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                scope === "all"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Drivers
            </button>
            <button
              type="button"
              onClick={() => {
                setScope("pgso");
                setSelectedOffice("");
              }}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                scope === "pgso"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              PGSO Pool (Own)
            </button>
            <button
              type="button"
              onClick={() => setScope("other")}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                scope === "other"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Other Offices
            </button>
          </div>
        </div>
      </div>

      {/* 4. Main Content Area */}
      {activeTab === "directory" ? (
        <DriverTable
          drivers={scopedDrivers}
          isLoading={isLoading}
          isReadOnly={isReadOnly}
          onRefresh={() => router.refresh()}
          onViewDetails={(driver) =>
            router.push(`/drivers/${encodeURIComponent(driver.employeeId)}`)
          }
          onEditDriver={
            !isReadOnly
              ? (driver) =>
                  router.push(`/drivers/${encodeURIComponent(driver.employeeId)}/edit`)
              : undefined
          }
        />
      ) : (
        <DispatchEventCalendar
          timelineItems={scopedTimelineItems}
          monthOverview={scheduleData.monthOverview}
        />
      )}
    </div>
  );
}
