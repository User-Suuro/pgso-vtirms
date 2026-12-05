"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Car,
  CheckCircle,
  Eye,
  NavigationArrow,
  Plus,
  Star,
  Users,
} from "@phosphor-icons/react/dist/ssr";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";
import { UserAvatar } from "@/components/shared/user-avatar";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import {
  RoDriverDetailsModal,
  RoFleetBookingModal,
  RoVehicleDetailsModal,
} from "@/components/ro/fleet/ro-fleet-modals";
import { RoFleetScheduleTab } from "@/components/ro/fleet/ro-fleet-schedule-tab";
import { RoRequestStatusPill } from "@/components/ro/shared/ro-request-badges";
import type {
  RoFleetBookingRecord,
  RoFleetDriverRecord,
  RoFleetVehicleRecord,
  RoMyFleetPageData,
} from "@/types/ro.types";

interface RoMyFleetViewProps {
  data: RoMyFleetPageData;
}

type FleetTabKey = "vehicles" | "drivers" | "schedule";

export function RoMyFleetView({ data }: RoMyFleetViewProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<FleetTabKey>("vehicles");
  const [statusFilter, setStatusFilter] = useState<"all" | "standby" | "on_trip" | "hold">(
    "all"
  );
  const [selectedVehicle, setSelectedVehicle] = useState<RoFleetVehicleRecord | null>(null);
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState<RoFleetDriverRecord | null>(null);
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<RoFleetBookingRecord | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [focusedSchedule, setFocusedSchedule] = useState<{
    type: "vehicle" | "driver";
    id: number;
    label: string;
  } | null>(null);

  const kpis: KpiItem[] = useMemo(
    () => [
      {
        label: "Vehicles",
        value: String(data.kpis.assignedUnitsCount),
        description: `Assigned to ${data.officeShort}`,
        icon: Car,
        active: activeTab === "vehicles" && statusFilter === "all",
        onClick: () => {
          setActiveTab("vehicles");
          setStatusFilter("all");
        },
      },
      {
        label: "Available",
        value: String(data.kpis.standbyCount),
        description: "Ready for trips",
        icon: CheckCircle,
        active: activeTab === "vehicles" && statusFilter === "standby",
        onClick: () => {
          setActiveTab("vehicles");
          setStatusFilter("standby");
        },
      },
      {
        label: "On Trip / Scheduled",
        value: String(data.kpis.onTripCount),
        description: "Currently booked or out",
        icon: NavigationArrow,
        active: activeTab === "vehicles" && statusFilter === "on_trip",
        onClick: () => {
          setActiveTab("vehicles");
          setStatusFilter("on_trip");
        },
      },
      {
        label: "Drivers",
        value: String(data.kpis.driversCount),
        description: `Active drivers in ${data.officeShort}`,
        icon: Users,
        active: activeTab === "drivers",
        onClick: () => setActiveTab("drivers"),
      },
    ],
    [data, activeTab, statusFilter]
  );

  const filteredVehicles = useMemo(() => {
    if (statusFilter === "all") return data.vehicles;
    if (statusFilter === "standby") {
      return data.vehicles.filter((v) => v.operationalStatus === "Standby");
    }
    if (statusFilter === "on_trip") {
      return data.vehicles.filter(
        (v) => v.operationalStatus === "On Trip" || v.operationalStatus === "Scheduled"
      );
    }
    return data.vehicles.filter(
      (v) =>
        v.operationalStatus === "Compliance Hold" ||
        v.operationalStatus === "Under Repair"
    );
  }, [data.vehicles, statusFilter]);

  const vehicleColumns: DataGridColumn<RoFleetVehicleRecord>[] = [
    {
      id: "plateNo",
      header: "Vehicle Unit",
      accessorKey: "plateNo",
      sortable: true,
      className: "w-[44%] sm:w-[28%]",
      cell: (item) => (
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-10 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0 text-muted-foreground">
            <Car className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="font-mono text-sm font-semibold text-primary truncate">
              {item.plateNo}
            </div>
            <div className="text-xs text-muted-foreground truncate">
              {item.brand} {item.model} &bull; {item.vehicleType}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "fuelBalanceLiters",
      header: "Fuel & Tank",
      accessorKey: "fuelBalanceLiters",
      sortable: true,
      className: "hidden md:table-cell md:w-[17%]",
      headerClassName: "hidden md:table-cell",
      cell: (item) => (
        <div>
          <div className="text-xs font-semibold text-foreground">
            {item.fuelType}
          </div>
          <div className="text-[11px] text-muted-foreground">
            Tank: {item.fuelBalanceLiters} L
          </div>
        </div>
      ),
    },
    {
      id: "ltoStatusLabel",
      header: "LTO",
      accessorKey: "ltoStatusLabel",
      sortable: true,
      className: "hidden sm:table-cell sm:w-[17%]",
      headerClassName: "hidden sm:table-cell",
      cell: (item) => {
        const tone =
          item.ltoStatusLabel === "Compliance Hold"
            ? "destructive"
            : item.ltoStatusLabel === "Expiring Soon"
              ? "amber"
              : "emerald";
        return (
          <RoRequestStatusPill
            label={item.ltoStatusLabel}
            tone={tone}
            subtext={
              item.ltoExpiryLabel !== item.ltoStatusLabel ? item.ltoExpiryLabel : undefined
            }
          />
        );
      },
    },
    {
      id: "gsisStatusLabel",
      header: "GSIS",
      accessorKey: "gsisStatusLabel",
      sortable: true,
      className: "hidden lg:table-cell lg:w-[18%]",
      headerClassName: "hidden lg:table-cell",
      cell: (item) => {
        const tone =
          item.gsisStatusLabel === "GSIS Expired" || item.gsisStatusLabel === "No Policy"
            ? "destructive"
            : item.gsisStatusLabel === "Expiring Soon" || item.gsisStatusLabel === "Initial Cover"
              ? "amber"
              : "emerald";
        return (
          <RoRequestStatusPill
            label={item.gsisStatusLabel}
            tone={tone}
            subtext={
              item.gsisExpiryLabel !== item.gsisStatusLabel ? item.gsisExpiryLabel : undefined
            }
          />
        );
      },
    },
    {
      id: "operationalStatus",
      header: "Operational Status",
      accessorKey: "operationalStatus",
      sortable: true,
      align: "right",
      className: "w-[56%] sm:w-[20%] text-right",
      cell: (item) => (
        <RoRequestStatusPill
          label={item.operationalStatus}
          tone={item.operationalTone}
          subtext={item.currentMissionLabel}
          alignRight
        />
      ),
    },
  ];

  const vehicleRowActions: DataGridRowAction<RoFleetVehicleRecord>[] = [
    {
      id: "view-vehicle",
      label: "View Vehicle Profile",
      description: "Inspect LTO status, GSIS insurance, odometer, and registry specs",
      icon: Eye,
      onClick: (row) => {
        setSelectedVehicle(row);
        setVehicleModalOpen(true);
      },
    },
    {
      id: "request-trip",
      label: "Request Trip with this Unit",
      description:
        "Start a new trip ticket pre-selected with this vehicle (disabled while on Hold / Repair)",
      icon: Plus,
      disabled: (row) =>
        row.operationalStatus === "Compliance Hold" ||
        row.operationalStatus === "Under Repair",
      onClick: (row) => {
        router.push(`/ro/requests/new?vehicleId=${row.id}`);
      },
    },
    {
      id: "schedule-vehicle",
      label: "Inspect Vehicle Schedule",
      description: "Open Fleet Schedule filtered to this unit's reservations",
      icon: Calendar,
      onClick: (row) => {
        setFocusedSchedule({ type: "vehicle", id: row.id, label: row.plateNo });
        setActiveTab("schedule");
      },
    },
  ];

  const driverColumns: DataGridColumn<RoFleetDriverRecord>[] = [
    {
      id: "fullName",
      header: "Driver",
      accessorKey: "fullName",
      sortable: true,
      className: "w-[46%] sm:w-[34%]",
      cell: (item) => (
        <div className="flex items-center gap-3 min-w-0">
          <UserAvatar
            name={item.fullName}
            avatarText={item.fullName.slice(0, 2).toUpperCase()}
            avatarUrl={item.avatarUrl}
            className="size-10 text-xs border border-border"
            fallbackClassName="bg-muted text-muted-foreground"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-primary truncate">
              {item.fullName}
            </div>
            <div className="text-xs text-muted-foreground font-mono truncate">
              {item.employeeId} &bull; {item.employmentType}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "licenseNo",
      header: "License & Assignment",
      accessorKey: "licenseNo",
      className: "hidden md:table-cell md:w-[24%]",
      headerClassName: "hidden md:table-cell",
      cell: (item) => (
        <div>
          <div className="font-mono text-xs font-semibold text-foreground">
            {item.licenseNo}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {item.assignedVehiclePlate
              ? `Assigned: ${item.assignedVehiclePlate}`
              : `Exp: ${item.licenseExpiryLabel}`}
          </div>
        </div>
      ),
    },
    {
      id: "avgRating",
      header: "Trip Rating",
      accessorKey: "totalTripsCount",
      sortable: true,
      className: "hidden sm:table-cell sm:w-[20%]",
      headerClassName: "hidden sm:table-cell",
      cell: (item) => (
        <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <Star className="size-4 text-amber-500" />
          <span>{item.avgRating ? item.avgRating.toFixed(1) : "N/A"}</span>
          <span className="text-[11px] text-muted-foreground">
            ({item.totalTripsCount} trips)
          </span>
        </div>
      ),
    },
    {
      id: "dutyLabel",
      header: "Duty Status",
      accessorKey: "dutyLabel",
      sortable: true,
      align: "right",
      className: "w-[54%] sm:w-[22%] text-right",
      cell: (item) => (
        <RoRequestStatusPill
          label={item.dutyLabel}
          tone={item.dutyTone === "amber" ? "amber" : item.dutyTone === "primary" ? "primary" : "emerald"}
          alignRight
        />
      ),
    },
  ];

  const driverRowActions: DataGridRowAction<RoFleetDriverRecord>[] = [
    {
      id: "view-driver",
      label: "View Driver Profile",
      description: "Inspect license credentials, assignment, and post-trip ratings",
      icon: Eye,
      onClick: (row) => {
        setSelectedDriver(row);
        setDriverModalOpen(true);
      },
    },
    {
      id: "schedule-driver",
      label: "Inspect Driver Schedule",
      description: "Open Fleet Schedule filtered to this driver's dispatches",
      icon: Calendar,
      onClick: (row) => {
        setFocusedSchedule({ type: "driver", id: row.id, label: row.fullName });
        setActiveTab("schedule");
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-1 min-w-0 max-w-2xl">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              My Drivers &amp; Vehicles
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
              {data.officeShort}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            View {data.officeName} vehicles, drivers, and trip schedules.
          </p>
        </div>

        <Link
          href="/ro/requests/new"
          prefetch={false}
          className="h-10 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors shrink-0 self-start sm:self-center"
        >
          <Plus className="size-4" />
          <span>New Request</span>
        </Link>
      </div>

      {/* 4 KPI Cards */}
      <KpiGrid items={kpis} />

      {/* Main Fleet Directory Card */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              {data.officeShort} Vehicles, Drivers &amp; Schedule
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Check vehicle and driver availability before creating a Travel Order.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1 shadow-2xs self-start sm:self-center">
            {[
              { key: "vehicles" as const, label: `Vehicles (${data.vehicles.length})` },
              { key: "drivers" as const, label: `Drivers (${data.drivers.length})` },
              { key: "schedule" as const, label: "Schedule" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === tab.key
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === "vehicles" && (
          <DataGrid
            data={filteredVehicles}
            columns={vehicleColumns}
            getRowKey={(item) => item.id}
            searchPlaceholder="Search plate, make, model, or type..."
            searchKey={(item) =>
              `${item.plateNo} ${item.brand} ${item.model} ${item.vehicleType}`
            }
            pageSize={25}
            showPageSizeSelector={false}
            borderless
            rowActions={vehicleRowActions}
            rowActionTitle={(item) => `${item.plateNo} — ${item.brand} ${item.model}`}
            rowActionSubtitle={(item) => `${item.operationalStatus} • ${item.ltoStatusLabel}`}
            emptyMessage={`No dedicated vehicles assigned to ${data.officeShort}`}
            emptySubMessage="Use Request PGSO Central Pool on New Request when your office needs a provincial unit."
            toolbarActions={
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { key: "all" as const, label: "All" },
                  { key: "standby" as const, label: "Standby" },
                  { key: "on_trip" as const, label: "On Trip" },
                  { key: "hold" as const, label: "Hold / Repair" },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setStatusFilter(f.key)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      statusFilter === f.key
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            }
          />
        )}

        {activeTab === "drivers" && (
          <DataGrid
            data={data.drivers}
            columns={driverColumns}
            getRowKey={(item) => item.id}
            searchPlaceholder="Search driver name, ID, or license..."
            searchKey={(item) =>
              `${item.fullName} ${item.employeeId} ${item.licenseNo} ${item.assignedVehiclePlate || ""}`
            }
            pageSize={25}
            showPageSizeSelector={false}
            borderless
            rowActions={driverRowActions}
            rowActionTitle={(item) => item.fullName}
            rowActionSubtitle={(item) => `${item.employeeId} • ${item.dutyLabel}`}
            emptyMessage={`No designated drivers assigned to ${data.officeShort}`}
            emptySubMessage="When submitting a trip on New Request, active Capitol drivers remain selectable or you may request a PGSO pool chauffeur."
          />
        )}

        {activeTab === "schedule" && (
          <div className="px-4 sm:px-6 pt-6 pb-6">
            <RoFleetScheduleTab
              vehicles={data.vehicles}
              drivers={data.drivers}
              bookings={data.bookings}
              focusedFilter={focusedSchedule}
              onClearFocus={() => setFocusedSchedule(null)}
              onSelectBooking={(booking) => {
                setSelectedBooking(booking);
                setBookingModalOpen(true);
              }}
            />
          </div>
        )}
      </div>

      <RoVehicleDetailsModal
        vehicle={selectedVehicle}
        open={vehicleModalOpen}
        onOpenChange={setVehicleModalOpen}
        onInspectSchedule={(v) => {
          setFocusedSchedule({ type: "vehicle", id: v.id, label: v.plateNo });
          setActiveTab("schedule");
        }}
      />

      <RoDriverDetailsModal
        driver={selectedDriver}
        open={driverModalOpen}
        onOpenChange={setDriverModalOpen}
        onInspectSchedule={(d) => {
          setFocusedSchedule({ type: "driver", id: d.id, label: d.fullName });
          setActiveTab("schedule");
        }}
      />

      <RoFleetBookingModal
        booking={selectedBooking}
        open={bookingModalOpen}
        onOpenChange={setBookingModalOpen}
      />
    </div>
  );
}
