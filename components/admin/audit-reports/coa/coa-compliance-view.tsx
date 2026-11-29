"use client";

import { useMemo, useState } from "react";
import {
  MagnifyingGlass,
  Eye,
  GasPump,
  ShieldWarning,
  Buildings,
  Users,
} from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DataGrid,
  type DataGridColumn,
  type DataGridRowAction,
} from "@/components/shared/data-grid";
import { CoaHeader } from "@/components/admin/audit-reports/coa/coa-header";
import { CoaKpis } from "@/components/admin/audit-reports/coa/coa-kpis";
import { CoaReportDetailDialog } from "@/components/admin/audit-reports/coa/coa-report-detail-dialog";
import { exportCsvAndOpenPrintTab } from "@/lib/export-print";
import { toast } from "@/lib/toast";
import type {
  CoaDriverLogRow,
  CoaExpiryForecastRow,
  CoaFuelLedgerRow,
  CoaInspectItem,
  CoaOfficeFrequencyRow,
  CoaReportData,
  CoaReportTab,
} from "@/types/coa-report.types";

interface CoaComplianceViewProps {
  data: CoaReportData;
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function CoaComplianceView({ data }: CoaComplianceViewProps) {
  const [activeTab, setActiveTab] = useState<CoaReportTab>("fuel");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedOffice, setSelectedOffice] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [inspectedItem, setInspectedItem] = useState<CoaInspectItem | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredFuel = useMemo(() => {
    return data.fuelLedger.filter((row) => {
      if (selectedMonth !== "all" && row.monthKey !== selectedMonth) return false;
      if (selectedOffice !== "all" && row.officeCode !== selectedOffice) return false;
      if (
        normalizedQuery &&
        !`${row.plateNo} ${row.vehicleLabel} ${row.officeName} ${row.tripTicketRef} ${row.risRef}`
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [data.fuelLedger, selectedMonth, selectedOffice, normalizedQuery]);

  const filteredExpiry = useMemo(() => {
    return data.expiryForecast.filter((row) => {
      if (
        normalizedQuery &&
        !`${row.windowLabel} ${row.platesSummary} ${row.refCode}`
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [data.expiryForecast, normalizedQuery]);

  const filteredOffices = useMemo(() => {
    return data.officeFrequency.filter((row) => {
      if (selectedOffice !== "all" && row.officeCode !== selectedOffice) return false;
      if (
        normalizedQuery &&
        !`${row.officeCode} ${row.officeName} ${row.sampleTripTickets}`
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [data.officeFrequency, selectedOffice, normalizedQuery]);

  const filteredDrivers = useMemo(() => {
    return data.driverLogs.filter((row) => {
      if (
        normalizedQuery &&
        !`${row.employeeId} ${row.driverName} ${row.stationLabel} ${row.assignedUnit}`
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [data.driverLogs, normalizedQuery]);

  const fuelSummary = useMemo(() => {
    let totalLiters = 0;
    let totalCost = 0;
    let totalKm = 0;
    for (const row of filteredFuel) {
      const rate = row.fuelType.toLowerCase().includes("gas")
        ? data.gasolineRate
        : data.dieselRate;
      totalLiters += row.litersConsumed;
      totalCost += row.litersConsumed * rate;
      totalKm += row.distanceKm;
    }
    const avgEfficiency = totalLiters > 0 ? (totalKm / totalLiters).toFixed(2) : "0.00";
    return { totalLiters, totalCost, totalKm, avgEfficiency };
  }, [filteredFuel, data.dieselRate, data.gasolineRate]);

  const activeMonthLabel =
    selectedMonth === "all"
      ? "All Fiscal Periods"
      : data.availableMonths.find((m) => m.value === selectedMonth)?.label || selectedMonth;

  function handleExportCsv() {
    if (activeTab === "fuel") {
      if (filteredFuel.length === 0) {
        toast.info("No Fuel Rows to Export", {
          description: "Adjust your filters or Fiscal Period to include records.",
        });
        return;
      }
      const headers = [
        "Plate No",
        "Vehicle",
        "Office",
        "Fiscal Month",
        "Fuel (L)",
        "Est Outlay (PHP)",
        "Distance (km)",
        "Efficiency (km/L)",
        "Trip Tickets / RIS",
      ];
      const rows = filteredFuel.map((row) => {
        const rate = row.fuelType.toLowerCase().includes("gas")
          ? data.gasolineRate
          : data.dieselRate;
        const cost = (row.litersConsumed * rate).toFixed(2);
        const eff = row.litersConsumed > 0 ? (row.distanceKm / row.litersConsumed).toFixed(2) : "0.00";
        return [
          row.plateNo,
          row.vehicleLabel,
          row.officeName,
          row.monthLabel,
          row.litersConsumed.toFixed(1),
          cost,
          String(row.distanceKm),
          eff,
          `${row.tripTicketRef} (${row.risRef})`,
        ];
      });
      const { openedPrintTab } = exportCsvAndOpenPrintTab({
        filename: `coa-fleet-fuel-report-${selectedMonth}.csv`,
        title: "COA Monthly Fuel Consumption & Distance Report",
        subtitle: `Period: ${activeMonthLabel} • COA Circular 75-6`,
        metrics: [
          { label: "Total Fuel", value: `${fuelSummary.totalLiters.toFixed(1)} L` },
          { label: "Est. Outlay", value: formatPeso(fuelSummary.totalCost) },
          { label: "Distance Logged", value: `${fuelSummary.totalKm.toLocaleString()} km` },
          { label: "Fleet Efficiency", value: `${fuelSummary.avgEfficiency} km/L` },
        ],
        headers,
        rows,
        orientation: "landscape",
      });
      if (openedPrintTab) {
        toast.success("COA Fuel Report Preview Opened", {
          description: "Opened preview in a new tab with Download PDF and Download CSV options.",
        });
      } else {
        toast.info("Pop-ups Blocked", {
          description: "Allow pop-ups for this site to open the report preview tab.",
        });
      }
      return;
    }

    if (activeTab === "expiry") {
      if (filteredExpiry.length === 0) {
        toast.info("No Renewal Forecast Rows to Export");
        return;
      }
      const headers = [
        "Renewal Window",
        "Scheduled Units",
        "Plate Numbers",
        "Est. LTO MVUC (PHP)",
        "Est. GSIS Premium (PHP)",
        "Projected Total (PHP)",
        "Status",
      ];
      const rows = filteredExpiry.map((row) => [
        row.windowLabel,
        `${row.vehicleCount} Units`,
        row.platesSummary,
        row.estimatedLtoCost.toFixed(2),
        row.estimatedGsisCost.toFixed(2),
        (row.estimatedLtoCost + row.estimatedGsisCost).toFixed(2),
        row.statusLabel,
      ]);
      const { openedPrintTab } = exportCsvAndOpenPrintTab({
        filename: `coa-lto-gsis-renewal-forecast.csv`,
        title: "COA LTO Registration & GSIS Insurance Budget Forecast",
        subtitle: "Projected statutory fleet renewal outlays",
        headers,
        rows,
        orientation: "landscape",
      });
      if (openedPrintTab) {
        toast.success("Renewal Forecast Preview Opened", {
          description: "Opened preview in a new tab with Download PDF and Download CSV options.",
        });
      } else {
        toast.info("Pop-ups Blocked", {
          description: "Allow pop-ups for this site to open the report preview tab.",
        });
      }
      return;
    }

    if (activeTab === "office") {
      if (filteredOffices.length === 0) {
        toast.info("No Office Utilization Rows to Export");
        return;
      }
      const headers = [
        "Office Code",
        "Capitol Requesting Office",
        "Missions",
        "Fuel (L)",
        "Est. Outlay (PHP)",
        "Utilization",
        "Sample Trip Tickets",
      ];
      const rows = filteredOffices.map((row) => [
        row.officeCode,
        row.officeName,
        String(row.tripsCount),
        row.litersConsumed.toFixed(1),
        (row.litersConsumed * data.dieselRate).toFixed(2),
        row.statusLabel,
        row.sampleTripTickets,
      ]);
      const { openedPrintTab } = exportCsvAndOpenPrintTab({
        filename: `coa-office-utilization-report.csv`,
        title: "Capitol Office Travel Frequency & Fuel Outlay",
        subtitle: `Period: ${activeMonthLabel}`,
        headers,
        rows,
        orientation: "landscape",
      });
      if (openedPrintTab) {
        toast.success("Office Utilization Preview Opened", {
          description: "Opened preview in a new tab with Download PDF and Download CSV options.",
        });
      } else {
        toast.info("Pop-ups Blocked", {
          description: "Allow pop-ups for this site to open the report preview tab.",
        });
      }
      return;
    }

    if (filteredDrivers.length === 0) {
      toast.info("No Driver Logs to Export");
      return;
    }
    const headers = [
      "Employee ID",
      "Driver Name",
      "Station",
      "Assigned Unit",
      "Missions",
      "Duty Hours",
      "Distance (km)",
      "Rating",
      "Duty Status",
    ];
    const rows = filteredDrivers.map((row) => [
      row.employeeId,
      row.driverName,
      row.stationLabel,
      row.assignedUnit,
      String(row.missionsCount),
      String(row.dutyHours),
      String(row.distanceKm),
      row.ratingAverage !== null ? `${row.ratingAverage.toFixed(1)} (${row.ratingCount})` : "No ratings",
      row.dutyStatusLabel,
    ]);
    const { openedPrintTab } = exportCsvAndOpenPrintTab({
      filename: `coa-driver-operational-logs.csv`,
      title: "Driver Operational Hours, Mileage & Ratings",
      subtitle: "COA Circular 75-6 Personnel Utilization Summary",
      headers,
      rows,
      orientation: "landscape",
    });
    if (openedPrintTab) {
      toast.success("Driver Log Preview Opened", {
        description: "Opened preview in a new tab with Download PDF and Download CSV options.",
      });
    } else {
      toast.info("Pop-ups Blocked", {
        description: "Allow pop-ups for this site to open the report preview tab.",
      });
    }
  }

  // Columns: Tab 1 (COA Monthly Fuel & Distance)
  const fuelColumns: DataGridColumn<CoaFuelLedgerRow>[] = [
    {
      id: "plateNo",
      header: "Vehicle Plate & Model",
      accessorKey: "plateNo",
      sortable: true,
      className: "w-[24%]",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-mono font-semibold text-foreground text-xs sm:text-sm truncate">
            {row.plateNo}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">{row.vehicleLabel}</p>
        </div>
      ),
    },
    {
      id: "officeName",
      header: "Station & RIS / Trip Ticket",
      accessorKey: "officeName",
      sortable: true,
      className: "w-[32%]",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-foreground text-xs truncate">{row.officeName}</p>
          <p className="text-[11px] font-mono text-muted-foreground truncate">
            {row.risRef} • {row.tripTicketRef}
          </p>
        </div>
      ),
    },
    {
      id: "litersConsumed",
      header: "Fuel (L)",
      align: "right",
      sortable: true,
      sortValue: (row) => row.litersConsumed,
      headerClassName: "text-right w-[12%]",
      className: "text-right w-[12%] font-mono font-semibold text-foreground text-xs",
      cell: (row) => `${row.litersConsumed.toFixed(1)} L`,
    },
    {
      id: "outlay",
      header: "Daet Outlay",
      align: "right",
      headerClassName: "text-right hidden md:table-cell w-[14%]",
      className: "text-right hidden md:table-cell w-[14%] font-mono font-semibold text-foreground text-xs",
      cell: (row) => {
        const rate = row.fuelType.toLowerCase().includes("gas")
          ? data.gasolineRate
          : data.dieselRate;
        return formatPeso(row.litersConsumed * rate);
      },
    },
    {
      id: "distanceKm",
      header: "Distance / Avg",
      align: "right",
      sortable: true,
      sortValue: (row) => row.distanceKm,
      headerClassName: "text-right w-[18%]",
      className: "text-right w-[18%]",
      cell: (row) => {
        const eff = row.litersConsumed > 0 ? (row.distanceKm / row.litersConsumed).toFixed(2) : "0.00";
        const effCls =
          Number(eff) >= 4.5
            ? "text-emerald-700 dark:text-emerald-400"
            : "text-amber-700 dark:text-amber-400";
        return (
          <div className="text-right">
            <p className="font-mono font-semibold text-foreground text-xs">
              {row.distanceKm.toLocaleString()} km
            </p>
            <p className={`text-[11px] font-mono font-semibold ${effCls}`}>{eff} km/L</p>
          </div>
        );
      },
    },
  ];

  // Columns: Tab 2 (LTO & GSIS Expiry Forecast)
  const expiryColumns: DataGridColumn<CoaExpiryForecastRow>[] = [
    {
      id: "windowLabel",
      header: "Renewal Month Window",
      accessorKey: "windowLabel",
      sortable: true,
      className: "w-[26%] font-semibold text-foreground text-xs sm:text-sm",
    },
    {
      id: "vehicleCount",
      header: "Scheduled Units",
      className: "w-[30%]",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-foreground text-xs">
            {row.vehicleCount} {row.vehicleCount === 1 ? "Vehicle" : "Vehicles"}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">{row.platesSummary}</p>
        </div>
      ),
    },
    {
      id: "estimatedLtoCost",
      header: "Est. LTO MVUC",
      align: "right",
      headerClassName: "text-right hidden md:table-cell w-[14%]",
      className: "text-right hidden md:table-cell w-[14%] font-mono text-xs text-foreground",
      cell: (row) => formatPeso(row.estimatedLtoCost),
    },
    {
      id: "estimatedGsisCost",
      header: "Est. GSIS Premium",
      align: "right",
      headerClassName: "text-right hidden md:table-cell w-[15%]",
      className: "text-right hidden md:table-cell w-[15%] font-mono text-xs text-foreground",
      cell: (row) => formatPeso(row.estimatedGsisCost),
    },
    {
      id: "total",
      header: "Projected Budget",
      align: "right",
      headerClassName: "text-right w-[15%]",
      className: "text-right w-[15%] font-mono font-bold text-primary text-xs",
      cell: (row) => formatPeso(row.estimatedLtoCost + row.estimatedGsisCost),
    },
  ];

  // Columns: Tab 3 (Capitol Office Travel Frequency)
  const officeColumns: DataGridColumn<CoaOfficeFrequencyRow>[] = [
    {
      id: "officeName",
      header: "Capitol Requesting Office",
      accessorKey: "officeName",
      sortable: true,
      className: "w-[44%]",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-foreground text-xs sm:text-sm truncate">
            {row.officeName}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">{row.description}</p>
        </div>
      ),
    },
    {
      id: "tripsCount",
      header: "Missions",
      align: "center",
      sortable: true,
      sortValue: (row) => row.tripsCount,
      headerClassName: "text-center w-[12%]",
      className: "text-center w-[12%] font-mono font-semibold text-xs text-foreground",
      cell: (row) => `${row.tripsCount} Trips`,
    },
    {
      id: "litersConsumed",
      header: "Fuel (L)",
      align: "right",
      headerClassName: "text-right hidden md:table-cell w-[14%]",
      className: "text-right hidden md:table-cell w-[14%] font-mono font-semibold text-xs text-foreground",
      cell: (row) => `${row.litersConsumed.toFixed(1)} L`,
    },
    {
      id: "outlay",
      header: "Est. Outlay",
      align: "right",
      headerClassName: "text-right w-[16%]",
      className: "text-right w-[16%] font-mono font-bold text-primary text-xs",
      cell: (row) => formatPeso(row.litersConsumed * data.dieselRate),
    },
    {
      id: "statusLabel",
      header: "Utilization",
      align: "right",
      headerClassName: "text-right hidden sm:table-cell w-[14%]",
      className: "text-right hidden sm:table-cell w-[14%]",
      cell: (row) => (
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap ${
            row.statusTone === "amber"
              ? "text-amber-700 dark:text-amber-300"
              : "text-emerald-700 dark:text-emerald-400"
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${
              row.statusTone === "amber" ? "bg-amber-500" : "bg-emerald-500"
            }`}
          />
          <span>{row.statusLabel}</span>
        </span>
      ),
    },
  ];

  // Columns: Tab 4 (Driver Duty & Shift Log)
  const driverColumns: DataGridColumn<CoaDriverLogRow>[] = [
    {
      id: "driverName",
      header: "Driver Name & ID",
      accessorKey: "driverName",
      sortable: true,
      className: "w-[28%]",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-foreground text-xs sm:text-sm truncate">
            {row.driverName}
          </p>
          <p className="text-[11px] font-mono text-muted-foreground truncate">{row.employeeId}</p>
        </div>
      ),
    },
    {
      id: "stationLabel",
      header: "Assigned Station",
      className: "hidden md:table-cell w-[28%] text-xs text-muted-foreground",
      headerClassName: "hidden md:table-cell",
      cell: (row) => <span className="truncate block">{row.stationLabel}</span>,
    },
    {
      id: "missionsCount",
      header: "Missions",
      align: "center",
      sortable: true,
      sortValue: (row) => row.missionsCount,
      headerClassName: "text-center w-[12%]",
      className: "text-center w-[12%] font-mono font-semibold text-xs text-foreground",
      cell: (row) => row.missionsCount,
    },
    {
      id: "mileage",
      header: "Distance / Hrs",
      align: "right",
      headerClassName: "text-right w-[18%]",
      className: "text-right w-[18%] font-mono text-xs text-foreground",
      cell: (row) => `${row.distanceKm.toLocaleString()} km • ${row.dutyHours} hrs`,
    },
    {
      id: "ratingAverage",
      header: "Rating",
      align: "right",
      headerClassName: "text-right w-[14%]",
      className: "text-right w-[14%] font-mono font-semibold text-xs text-amber-600",
      cell: (row) =>
        row.ratingAverage !== null
          ? `★ ${row.ratingAverage.toFixed(1)} (${row.ratingCount})`
          : "No ratings yet",
    },
  ];

  const tabs: Array<{ id: CoaReportTab; label: string; icon: typeof GasPump }> = [
    { id: "fuel", label: "COA Monthly Fuel & Distance", icon: GasPump },
    { id: "expiry", label: "LTO & GSIS Expiry Forecast", icon: ShieldWarning },
    { id: "office", label: "Capitol Office Travel Frequency", icon: Buildings },
    { id: "driver", label: "Driver Duty & Shift Log", icon: Users },
  ];

  const fuelActions: DataGridRowAction<CoaFuelLedgerRow>[] = [
    {
      id: "inspect-fuel",
      label: "Inspect COA Fuel Ledger Details",
      description: "View certified fuel consumption, Daet PO outlay, and Trip Ticket references.",
      icon: Eye,
      onClick: (row) => {
        const rate = row.fuelType.toLowerCase().includes("gas")
          ? data.gasolineRate
          : data.dieselRate;
        const cost = row.litersConsumed * rate;
        const eff = row.litersConsumed > 0 ? (row.distanceKm / row.litersConsumed).toFixed(2) : "0.00";
        setInspectedItem({
          title: `${row.plateNo} — ${row.vehicleLabel}`,
          subtitle: `${row.officeName} • ${row.monthLabel}`,
          metric1Label: "Fuel Consumed",
          metric1Value: `${row.litersConsumed.toFixed(1)} L (${row.fuelType})`,
          metric2Label: "Daet PO Outlay",
          metric2Value: `${formatPeso(cost)} (@ ₱${rate.toFixed(2)}/L)`,
          metric3Label: "Distance & Efficiency",
          metric3Value: `${row.distanceKm.toLocaleString()} km (${eff} km/L)`,
          statusLabel: "● COA Form 48 Certified",
          notes: `${row.routeNote} Audited Trip Tickets: ${row.tripTicketRef}.`,
          refCode: row.risRef,
        });
      },
    },
  ];

  const expiryActions: DataGridRowAction<CoaExpiryForecastRow>[] = [
    {
      id: "inspect-expiry",
      label: "Inspect Renewal Projection",
      description: "View affected fleet plates and estimated LTO MVUC + GSIS premium budget.",
      icon: Eye,
      onClick: (row) => {
        setInspectedItem({
          title: `${row.windowLabel} Renewal Projection`,
          subtitle: `${row.vehicleCount} Fleet Units Scheduled for Statutory Renewal`,
          metric1Label: "Est. LTO MVUC",
          metric1Value: formatPeso(row.estimatedLtoCost),
          metric2Label: "Est. GSIS Insurance",
          metric2Value: formatPeso(row.estimatedGsisCost),
          metric3Label: "Total Projected",
          metric3Value: formatPeso(row.estimatedLtoCost + row.estimatedGsisCost),
          statusLabel: `● ${row.statusLabel}`,
          notes: `Scheduled units: ${row.platesSummary}. Basis: ${row.basisNote}`,
          refCode: row.refCode,
        });
      },
    },
  ];

  const officeActions: DataGridRowAction<CoaOfficeFrequencyRow>[] = [
    {
      id: "inspect-office",
      label: "Inspect Office Utilization Summary",
      description: "Review dispatch volume, fuel outlay, and sample Trip Ticket identifiers.",
      icon: Eye,
      onClick: (row) => {
        setInspectedItem({
          title: row.officeName,
          subtitle: `${activeMonthLabel} Office Utilization Summary`,
          metric1Label: "Dispatches Logged",
          metric1Value: `${row.tripsCount} Trips`,
          metric2Label: "Fuel Consumed",
          metric2Value: `${row.litersConsumed.toFixed(1)} L`,
          metric3Label: "Daet Fuel Outlay",
          metric3Value: formatPeso(row.litersConsumed * data.dieselRate),
          statusLabel: `● ${row.statusLabel}`,
          notes: `${row.description}. Sample audited Trip Tickets: ${row.sampleTripTickets}.`,
          refCode: `OFFICE-${row.officeCode}-2026`,
        });
      },
    },
  ];

  const driverActions: DataGridRowAction<CoaDriverLogRow>[] = [
    {
      id: "inspect-driver",
      label: "Inspect Driver Duty & Rating Summary",
      description: "Review mission count, logged odometer distance, and post-trip rating average.",
      icon: Eye,
      onClick: (row) => {
        setInspectedItem({
          title: `${row.driverName} (${row.employeeId})`,
          subtitle: `${row.stationLabel} • ${row.assignedUnit}`,
          metric1Label: "Completed Missions",
          metric1Value: `${row.missionsCount} Trips (${row.dutyHours} hrs)`,
          metric2Label: "Distance Driven",
          metric2Value: `${row.distanceKm.toLocaleString()} km`,
          metric3Label: "Passenger Rating",
          metric3Value:
            row.ratingAverage !== null
              ? `★ ${row.ratingAverage.toFixed(1)} (${row.ratingCount})`
              : "No ratings yet",
          statusLabel: `● ${row.dutyStatusLabel}`,
          notes: row.notes,
          refCode: row.employeeId,
        });
      },
    },
  ];

  const activeOfficeLabel =
    selectedOffice === "all"
      ? "All Capitol Offices"
      : data.availableOffices.find((o) => o.code === selectedOffice)?.code || selectedOffice;

  return (
    <div className="space-y-6">
      <CoaHeader onExportCsv={handleExportCsv} />

      <CoaKpis
        totalLiters={fuelSummary.totalLiters}
        totalCost={fuelSummary.totalCost}
        totalKm={fuelSummary.totalKm}
        avgEfficiency={fuelSummary.avgEfficiency}
        dieselRate={data.dieselRate}
        monthLabel={activeMonthLabel}
        unitCount={filteredFuel.length}
      />

      {/* Row 1: Single-Row Report View Switcher Tabs */}
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-card border border-border shadow-2xs overflow-x-auto max-w-full">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                }`}
              >
                <Icon className="size-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Dedicated Search & Dropdown Filters Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-card border border-border shadow-2xs">
        <div className="relative flex-1 max-w-lg">
          <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search plate, office, trip ticket, or driver..."
            className="h-9 pl-9 text-xs bg-background border-input rounded-lg"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="w-44">
            <Select
              value={selectedMonth}
              onValueChange={(val) => val && setSelectedMonth(val)}
            >
              <SelectTrigger size="sm" className="h-9 text-xs bg-background">
                <SelectValue placeholder="All Fiscal Periods">
                  {activeMonthLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Fiscal Periods
                </SelectItem>
                {data.availableMonths.map((m) => (
                  <SelectItem key={m.value} value={m.value} className="text-xs">
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-48">
            <Select
              value={selectedOffice}
              onValueChange={(val) => val && setSelectedOffice(val)}
            >
              <SelectTrigger size="sm" className="h-9 text-xs bg-background">
                <SelectValue placeholder="All Capitol Offices">
                  {activeOfficeLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  All Capitol Offices
                </SelectItem>
                {data.availableOffices.map((o) => (
                  <SelectItem key={o.code} value={o.code} className="text-xs">
                    {o.code} — {o.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Tab Content Cards */}
      {activeTab === "fuel" && (
        <Card className="bg-card border-border shadow-2xs overflow-hidden">
          <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              COA Monthly Fuel Consumption &amp; Distance Report
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-1">
              Audited per-unit fuel outlay calculated at active Daet fuel prices. Click any row to inspect COA Form 48 breakdown.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <DataGrid<CoaFuelLedgerRow>
              data={filteredFuel}
              columns={fuelColumns}
              pageSize={10}
              borderless
              hideToolbar
              preferenceKey="coa_fuel_ledger"
              rowActions={fuelActions}
              rowActionTitle={(r) => `${r.plateNo} — ${r.vehicleLabel}`}
              rowActionSubtitle={(r) => `${r.officeName} • ${r.monthLabel}`}
              emptyMessage="No fuel liquidation records match your filter"
              emptySubMessage="Try switching the fiscal period or clearing the office filter."
            />
          </CardContent>
        </Card>
      )}

      {activeTab === "expiry" && (
        <Card className="bg-card border-border shadow-2xs overflow-hidden">
          <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              LTO Registration &amp; GSIS Insurance Budget Forecast
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-1">
              Monthly breakdown of upcoming statutory fleet renewals and projected MVUC / GSIS disbursements.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <DataGrid<CoaExpiryForecastRow>
              data={filteredExpiry}
              columns={expiryColumns}
              pageSize={10}
              borderless
              hideToolbar
              preferenceKey="coa_expiry_forecast"
              rowActions={expiryActions}
              rowActionTitle={(r) => `${r.windowLabel} Renewal Window`}
              rowActionSubtitle={(r) => `${r.vehicleCount} Fleet Units • ${r.statusLabel}`}
              emptyMessage="No upcoming renewal forecast rows found"
              emptySubMessage="LTO registration and GSIS policy expiry dates will populate here as fleet records are added."
            />
          </CardContent>
        </Card>
      )}

      {activeTab === "office" && (
        <Card className="bg-card border-border shadow-2xs overflow-hidden">
          <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              Capitol Office Travel Frequency &amp; Fuel Outlay
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-1">
              Comparative utilization across provincial requesting offices to support annual motorpool allocation reviews.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <DataGrid<CoaOfficeFrequencyRow>
              data={filteredOffices}
              columns={officeColumns}
              pageSize={10}
              borderless
              hideToolbar
              preferenceKey="coa_office_frequency"
              rowActions={officeActions}
              rowActionTitle={(r) => r.officeName}
              rowActionSubtitle={(r) => `${r.tripsCount} Logged Trips • ${r.litersConsumed.toFixed(1)} L`}
              emptyMessage="No requesting offices match your filter"
              emptySubMessage="Adjust the department filter or search keyword to view office travel metrics."
            />
          </CardContent>
        </Card>
      )}

      {activeTab === "driver" && (
        <Card className="bg-card border-border shadow-2xs overflow-hidden">
          <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              Driver Operational Hours, Mileage &amp; Ratings
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-1">
              Certified mission totals, logged road mileage, and post-trip passenger ratings per provincial chauffeur.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <DataGrid<CoaDriverLogRow>
              data={filteredDrivers}
              columns={driverColumns}
              pageSize={10}
              borderless
              hideToolbar
              preferenceKey="coa_driver_logs"
              rowActions={driverActions}
              rowActionTitle={(r) => `${r.driverName} (${r.employeeId})`}
              rowActionSubtitle={(r) => `${r.stationLabel} • ${r.dutyStatusLabel}`}
              emptyMessage="No driver duty logs match your search"
              emptySubMessage="Try clearing your search filter to inspect all provincial motorpool drivers."
            />
          </CardContent>
        </Card>
      )}

      <CoaReportDetailDialog
        item={inspectedItem}
        onClose={() => setInspectedItem(null)}
      />
    </div>
  );
}
