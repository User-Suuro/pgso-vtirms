"use client";

import { useMemo, useState } from "react";
import {
  MagnifyingGlass,
  Eye,
  Car,
  FileXls,
  GasPump,
  ShieldWarning,
  Buildings,
  Users,
  Download,
} from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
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
  CoaTripDetailEntry,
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
  const [activeTab, setActiveTab] = useState<CoaReportTab>("vehicle_travels");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedOffice, setSelectedOffice] = useState<string>("all");
  const [selectedVehiclePlate, setSelectedVehiclePlate] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [inspectedItem, setInspectedItem] = useState<CoaInspectItem | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasDateRange = Boolean(startDate || endDate);

  // Entries strictly filtered by selected Start Date, End Date, and Fiscal Period
  const dateFilteredEntries = useMemo(() => {
    return (data.tripEntries || []).filter((entry) => {
      if (selectedMonth !== "all" && entry.monthKey !== selectedMonth) return false;
      if (startDate && entry.dateIso < startDate) return false;
      if (endDate && entry.dateIso > endDate) return false;
      return true;
    });
  }, [data.tripEntries, selectedMonth, startDate, endDate]);

  // Appendix F: Filtered individual vehicle trip rows
  const vehicleTravelRows = useMemo(() => {
    return dateFilteredEntries
      .filter((entry) => {
        if (selectedOffice !== "all" && entry.officeCode !== selectedOffice) return false;
        if (selectedVehiclePlate !== "all" && entry.plateNo !== selectedVehiclePlate) return false;
        if (
          normalizedQuery &&
          !`${entry.plateNo} ${entry.vehicleLabel} ${entry.tripTicketRef} ${entry.risRef} ${entry.driverNames.join(" ")} ${entry.officeName}`
            .toLowerCase()
            .includes(normalizedQuery)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.plateNo.localeCompare(b.plateNo) || a.dateIso.localeCompare(b.dateIso));
  }, [dateFilteredEntries, selectedOffice, selectedVehiclePlate, normalizedQuery]);

  const availablePlatesInPeriod = useMemo(() => {
    const map = new Map<string, { plateNo: string; vehicleLabel: string; count: number }>();
    for (const e of dateFilteredEntries) {
      if (selectedOffice !== "all" && e.officeCode !== selectedOffice) continue;
      const existing = map.get(e.plateNo);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(e.plateNo, {
          plateNo: e.plateNo,
          vehicleLabel: e.vehicleLabel,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.plateNo.localeCompare(b.plateNo));
  }, [dateFilteredEntries, selectedOffice]);

  const handleExportExcel = (reportType: "appendix_f" | "appendix_g", plateOverride?: string) => {
    const params = new URLSearchParams();
    params.set("report", reportType);
    if (selectedMonth !== "all") params.set("month", selectedMonth);
    if (selectedOffice !== "all") params.set("office", selectedOffice);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (plateOverride) {
      params.set("plate", plateOverride);
    } else if (reportType === "appendix_f" && selectedVehiclePlate !== "all") {
      params.set("plate", selectedVehiclePlate);
    }
    const url = `/api/reports/coa-excel?${params.toString()}`;
    window.location.href = url;
    toast.success(
      reportType === "appendix_f"
        ? "Downloading Monthly Vehicle Travels (.xlsx)"
        : "Downloading Fuel Consumption Report (.xlsx)",
      {
        description:
          "Your editable Excel file with COA formulas and signature lines is downloading.",
      }
    );
  };

  const filteredFuel = useMemo(() => {
    // If custom Start/End date range is active, re-aggregate from granular trip entries for 100% accuracy
    const sourceRows: CoaFuelLedgerRow[] = hasDateRange
      ? (() => {
          const map = new Map<string, CoaFuelLedgerRow>();
          for (const e of dateFilteredEntries) {
            const key = `${e.plateNo}-${e.monthKey}`;
            const existing = map.get(key);
            if (existing) {
              existing.litersConsumed = Number(
                (existing.litersConsumed + e.litersConsumed).toFixed(1)
              );
              existing.distanceKm += e.distanceKm;
              if (e.dateIso < existing.earliestDateIso) existing.earliestDateIso = e.dateIso;
              if (e.dateIso > existing.latestDateIso) existing.latestDateIso = e.dateIso;
              if (!existing.tripTicketRef.includes(e.tripTicketRef)) {
                existing.tripTicketRef = `${existing.tripTicketRef}, ${e.tripTicketRef}`;
              }
              if (!existing.risRef.includes(e.risRef)) {
                existing.risRef = `${existing.risRef}, ${e.risRef}`;
              }
            } else {
              map.set(key, {
                id: `FUEL-${key}`,
                plateNo: e.plateNo,
                vehicleLabel: e.vehicleLabel,
                vehicleType: e.vehicleType,
                fuelType: e.fuelType,
                officeCode: e.officeCode,
                officeName: e.officeName,
                risRef: e.risRef,
                tripTicketRef: e.tripTicketRef,
                monthKey: e.monthKey,
                monthLabel: e.monthLabel,
                earliestDateIso: e.dateIso,
                latestDateIso: e.dateIso,
                beginningOdometer: e.startingOdometer,
                endingOdometer: e.endingOdometer,
                odometerDamaged: e.hasOdometerOverride,
                normalKmPerLiter:
                  data.fuelLedger.find((f) => f.plateNo === e.plateNo)?.normalKmPerLiter || 8,
                litersConsumed: e.litersConsumed,
                distanceKm: e.distanceKm,
                tripCount: 1,
                driverNames: [...e.driverNames],
                routeNote: e.routeNote,
                remarks: e.remarks,
              });
            }
          }
          return Array.from(map.values()).sort(
            (a, b) => b.litersConsumed - a.litersConsumed
          );
        })()
      : data.fuelLedger;

    return sourceRows.filter((row) => {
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
  }, [
    hasDateRange,
    dateFilteredEntries,
    data.fuelLedger,
    selectedMonth,
    selectedOffice,
    normalizedQuery,
  ]);

  const filteredExpiry = useMemo(() => {
    return data.expiryForecast.filter((row) => {
      if (selectedMonth !== "all" && row.monthKey !== selectedMonth) return false;
      if (startDate && row.latestExpiryIso < startDate) return false;
      if (endDate && row.earliestExpiryIso > endDate) return false;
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
  }, [data.expiryForecast, selectedMonth, startDate, endDate, normalizedQuery]);

  const filteredOffices = useMemo(() => {
    const sourceRows: CoaOfficeFrequencyRow[] =
      hasDateRange || selectedMonth !== "all"
        ? (() => {
            const byCode = new Map<string, CoaOfficeFrequencyRow>();
            for (const o of data.officeFrequency) {
              byCode.set(o.officeCode, {
                ...o,
                tripsCount: 0,
                litersConsumed: 0,
                statusLabel: "Within Quota",
                statusTone: "emerald",
                sampleTripTickets: "No dispatches in range",
              });
            }
            for (const e of dateFilteredEntries) {
              const curr = byCode.get(e.officeCode) || {
                id: `OFC-${e.officeCode}`,
                officeCode: e.officeCode,
                officeName: e.officeName,
                description: "Provincial government department",
                tripsCount: 0,
                litersConsumed: 0,
                statusLabel: "Within Quota",
                statusTone: "emerald" as const,
                sampleTripTickets: "",
              };
              curr.tripsCount += 1;
              curr.litersConsumed = Number(
                (curr.litersConsumed + e.litersConsumed).toFixed(1)
              );
              curr.sampleTripTickets =
                curr.sampleTripTickets &&
                curr.sampleTripTickets !== "No dispatches in range"
                  ? `${curr.sampleTripTickets}, ${e.tripTicketRef}`
                  : e.tripTicketRef;
              if (curr.tripsCount >= 5) {
                curr.statusLabel = "High Utilization";
                curr.statusTone = "amber";
              }
              byCode.set(e.officeCode, curr);
            }
            return Array.from(byCode.values())
              .filter((r) => r.tripsCount > 0)
              .sort(
                (a, b) =>
                  b.tripsCount - a.tripsCount ||
                  a.officeName.localeCompare(b.officeName)
              );
          })()
        : data.officeFrequency;

    return sourceRows.filter((row) => {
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
  }, [
    hasDateRange,
    selectedMonth,
    dateFilteredEntries,
    data.officeFrequency,
    selectedOffice,
    normalizedQuery,
  ]);

  const filteredDrivers = useMemo(() => {
    const sourceRows: CoaDriverLogRow[] =
      hasDateRange || selectedMonth !== "all"
        ? (data.driverMeta || []).map((drv) => {
            const drvTrips = dateFilteredEntries.filter((e) =>
              e.driverIds.includes(drv.driverId)
            );
            const kmTotal = drvTrips.reduce((sum, e) => sum + e.distanceKm, 0);
            const rated = drvTrips.filter((e) => e.driverRatingOverall !== null);
            const ratingAvg =
              rated.length > 0
                ? Number(
                    (
                      rated.reduce((sum, e) => sum + (e.driverRatingOverall || 0), 0) /
                      rated.length
                    ).toFixed(1)
                  )
                : null;
            const sampleTts = drvTrips
              .slice(0, 3)
              .map((e) => e.tripTicketRef)
              .join(", ");
            return {
              id: `DRV-LOG-${drv.driverId}`,
              employeeId: drv.employeeId,
              driverName: drv.driverName,
              stationLabel: drv.stationLabel,
              missionsCount: drvTrips.length,
              distanceKm: kmTotal,
              dutyHours: drvTrips.length * 8,
              ratingAverage: ratingAvg,
              ratingCount: rated.length,
              assignedUnit: drv.assignedUnit,
              dutyStatusLabel: drv.dutyStatusLabel,
              notes: sampleTts
                ? `Audited Trip Tickets: ${sampleTts}. LTO License: ${drv.licenseNo || "On File"}.`
                : `Assigned to ${drv.stationLabel}. LTO License: ${drv.licenseNo || "On File"}.`,
            };
          })
        : data.driverLogs;

    return sourceRows.filter((row) => {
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
  }, [
    hasDateRange,
    selectedMonth,
    dateFilteredEntries,
    data.driverMeta,
    data.driverLogs,
    normalizedQuery,
  ]);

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

  const dateRangeLabel = useMemo(() => {
    if (startDate && endDate) return `${startDate} to ${endDate}`;
    if (startDate) return `From ${startDate}`;
    if (endDate) return `Up to ${endDate}`;
    return activeMonthLabel;
  }, [startDate, endDate, activeMonthLabel]);

  const coaSignatureBlock = {
    heading: "Certified Correct / Confirmed By:",
    roleLabel: "PGSO System Administrator / Authorized Signatory",
    showDateLine: true,
  };

  function handleExportCsv() {
    if (startDate && endDate && startDate > endDate) {
      toast.warning("Invalid Date Range", {
        description: "Start Date cannot be later than End Date.",
      });
      return;
    }

    const fileSuffix =
      startDate || endDate
        ? `${startDate || "start"}-to-${endDate || "end"}`
        : selectedMonth;

    if (activeTab === "fuel") {
      if (filteredFuel.length === 0) {
        toast.info("No Fuel Rows to Export", {
          description: "Adjust your date range, filters, or Fiscal Period to include records.",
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
        filename: `coa-fleet-fuel-report-${fileSuffix}.csv`,
        title: "COA Monthly Fuel Consumption & Distance Report",
        subtitle: `Period: ${dateRangeLabel} • COA Circular 75-6`,
        metrics: [
          { label: "Total Fuel", value: `${fuelSummary.totalLiters.toFixed(1)} L` },
          { label: "Est. Outlay", value: formatPeso(fuelSummary.totalCost) },
          { label: "Distance Logged", value: `${fuelSummary.totalKm.toLocaleString()} km` },
          { label: "Fleet Efficiency", value: `${fuelSummary.avgEfficiency} km/L` },
        ],
        headers,
        rows,
        orientation: "landscape",
        signatureBlock: coaSignatureBlock,
      });
      if (openedPrintTab) {
        toast.success("COA Fuel Report Preview Opened", {
          description: "Opened landscape print preview with Download PDF and Download CSV options.",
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
        filename: `coa-lto-gsis-renewal-forecast-${fileSuffix}.csv`,
        title: "COA LTO Registration & GSIS Insurance Budget Forecast",
        subtitle: `Period: ${dateRangeLabel} • Projected statutory fleet renewal outlays`,
        headers,
        rows,
        orientation: "landscape",
        signatureBlock: coaSignatureBlock,
      });
      if (openedPrintTab) {
        toast.success("Renewal Forecast Preview Opened", {
          description: "Opened landscape print preview with Download PDF and Download CSV options.",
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
        filename: `coa-office-utilization-report-${fileSuffix}.csv`,
        title: "Capitol Office Travel Frequency & Fuel Outlay",
        subtitle: `Period: ${dateRangeLabel}`,
        headers,
        rows,
        orientation: "landscape",
        signatureBlock: coaSignatureBlock,
      });
      if (openedPrintTab) {
        toast.success("Office Utilization Preview Opened", {
          description: "Opened landscape print preview with Download PDF and Download CSV options.",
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
      filename: `coa-driver-operational-logs-${fileSuffix}.csv`,
      title: "Driver Operational Hours, Mileage & Ratings",
      subtitle: `Period: ${dateRangeLabel} • COA Circular 75-6 Personnel Utilization Summary`,
      headers,
      rows,
      orientation: "landscape",
      signatureBlock: coaSignatureBlock,
    });
    if (openedPrintTab) {
      toast.success("Driver Log Preview Opened", {
        description: "Opened landscape print preview with Download PDF and Download CSV options.",
      });
    } else {
      toast.info("Pop-ups Blocked", {
        description: "Allow pop-ups for this site to open the report preview tab.",
      });
    }
  }

  // Columns: Tab 1 (COA Appendix F — Monthly Vehicle Travels)
  const vehicleTravelColumns: DataGridColumn<CoaTripDetailEntry>[] = [
    {
      id: "dateIso",
      header: "Date",
      accessorKey: "dateIso",
      sortable: true,
      className: "w-[16%] font-mono text-xs text-foreground",
      cell: (row) => (
        <span>
          {row.dateIso}
          {row.returnDateIso && row.returnDateIso !== row.dateIso
            ? ` – ${row.returnDateIso.slice(5)}`
            : ""}
        </span>
      ),
    },
    {
      id: "plateNo",
      header: "Vehicle & Plate No.",
      accessorKey: "plateNo",
      sortable: true,
      className: "w-[22%]",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-mono font-semibold text-foreground text-xs truncate">
            {row.plateNo}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {row.vehicleLabel} • {row.officeCode}
          </p>
        </div>
      ),
    },
    {
      id: "tripTicketRef",
      header: "Trip Ticket / RIS No.",
      accessorKey: "tripTicketRef",
      sortable: true,
      className: "w-[22%]",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-mono font-semibold text-foreground text-xs truncate">
            {row.tripTicketRef}
          </p>
          <p className="text-[11px] font-mono text-muted-foreground truncate">
            {row.risRef}
          </p>
        </div>
      ),
    },
    {
      id: "driverNames",
      header: "Driver(s)",
      className: "w-[18%] hidden md:table-cell",
      headerClassName: "hidden md:table-cell w-[18%]",
      cell: (row) => (
        <span className="text-xs text-foreground truncate block">
          {row.driverNames.length > 0 ? row.driverNames.join(", ") : "—"}
        </span>
      ),
    },
    {
      id: "distanceKm",
      header: "Distance (km)",
      align: "right",
      sortable: true,
      sortValue: (row) => row.distanceKm,
      headerClassName: "text-right w-[11%]",
      className: "text-right w-[11%] font-mono font-semibold text-xs text-foreground",
      cell: (row) => `${row.distanceKm.toLocaleString()} km`,
    },
    {
      id: "litersConsumed",
      header: "Fuel (L)",
      align: "right",
      sortable: true,
      sortValue: (row) => row.litersConsumed,
      headerClassName: "text-right w-[11%]",
      className: "text-right w-[11%] font-mono font-semibold text-xs text-foreground",
      cell: (row) => `${row.litersConsumed.toFixed(1)} L`,
    },
  ];

  // Columns: Tab 2 (COA Appendix G — Monthly Fuel Consumption matching spreadsheet)
  const fuelColumns: DataGridColumn<CoaFuelLedgerRow>[] = [
    {
      id: "plateNo",
      header: "Vehicle & Plate No.",
      accessorKey: "plateNo",
      sortable: true,
      className: "w-[22%]",
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-mono font-semibold text-foreground text-xs sm:text-sm truncate">
            {row.plateNo}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {row.vehicleLabel} • {row.officeCode}
          </p>
        </div>
      ),
    },
    {
      id: "odometer",
      header: "Odometer (Beg – End)",
      headerClassName: "hidden md:table-cell w-[20%]",
      className: "hidden md:table-cell w-[20%]",
      cell: (row) => (
        <div className="min-w-0 font-mono text-xs">
          {row.odometerDamaged ? (
            <span className="text-amber-700 dark:text-amber-400 font-semibold">
              damage
            </span>
          ) : row.beginningOdometer !== null || row.endingOdometer !== null ? (
            <span className="text-foreground">
              {row.beginningOdometer?.toLocaleString() ?? "—"} &rarr;{" "}
              {row.endingOdometer?.toLocaleString() ?? "—"}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      ),
    },
    {
      id: "distanceAndFuel",
      header: "Distance (A) / Fuel (B)",
      align: "right",
      sortable: true,
      sortValue: (row) => row.litersConsumed,
      headerClassName: "text-right w-[18%]",
      className: "text-right w-[18%]",
      cell: (row) => (
        <div className="text-right font-mono">
          <p className="font-semibold text-foreground text-xs">
            {row.distanceKm.toLocaleString()} km
          </p>
          <p className="text-[11px] text-muted-foreground">
            {row.litersConsumed.toFixed(1)} L ({row.fuelType})
          </p>
        </div>
      ),
    },
    {
      id: "kmPerLiter",
      header: "Km/L (C) / Normal (D)",
      align: "right",
      headerClassName: "text-right hidden sm:table-cell w-[18%]",
      className: "text-right hidden sm:table-cell w-[18%]",
      cell: (row) => {
        const eff = row.litersConsumed > 0 ? row.distanceKm / row.litersConsumed : 0;
        return (
          <div className="text-right font-mono">
            <p className="font-semibold text-foreground text-xs">
              {eff.toFixed(2)} km/L
            </p>
            <p className="text-[11px] text-muted-foreground">
              Normal: {row.normalKmPerLiter} km/L
            </p>
          </div>
        );
      },
    },
    {
      id: "allowanceAndExcess",
      header: "10% Allow (E) / Excess",
      align: "right",
      sortable: true,
      sortValue: (row) => {
        const allow = row.normalKmPerLiter > 0 ? (row.distanceKm / row.normalKmPerLiter) * 1.1 : 0;
        return row.litersConsumed - allow;
      },
      headerClassName: "text-right w-[22%]",
      className: "text-right w-[22%]",
      cell: (row) => {
        const allow =
          row.normalKmPerLiter > 0 ? (row.distanceKm / row.normalKmPerLiter) * 1.1 : 0;
        const excess = row.litersConsumed - allow;
        const isOver = excess > 0.01;
        return (
          <div className="text-right font-mono">
            <p className="text-xs text-muted-foreground">
              Allow: {allow.toFixed(2)} L
            </p>
            <p
              className={`text-xs font-bold ${
                isOver
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {excess >= 0 ? `+${excess.toFixed(2)}` : excess.toFixed(2)} L
            </p>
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
    { id: "vehicle_travels", label: "Vehicle Travels (Appendix F)", icon: Car },
    { id: "fuel", label: "Fuel Summary (Appendix G)", icon: GasPump },
    { id: "expiry", label: "LTO & GSIS Expiry Forecast", icon: ShieldWarning },
    { id: "office", label: "Office Travel Frequency", icon: Buildings },
    { id: "driver", label: "Driver Duty & Shift Log", icon: Users },
  ];

  const vehicleTravelActions: DataGridRowAction<CoaTripDetailEntry>[] = [
    {
      id: "export-vehicle-xlsx",
      label: "Export This Vehicle (Appendix F .xlsx)",
      description: "Download an editable Excel sheet for this vehicle with all its monthly trips and driver signatures.",
      icon: FileXls,
      onClick: (row) => handleExportExcel("appendix_f", row.plateNo),
    },
    {
      id: "inspect-trip-entry",
      label: "Inspect Trip Details",
      description: "View Trip Ticket, RIS reference, odometer readings, and driver details.",
      icon: Eye,
      onClick: (row) => {
        setInspectedItem({
          title: `${row.plateNo} — ${row.tripTicketRef}`,
          subtitle: `${row.officeName} • ${row.dateIso}`,
          metric1Label: "Distance Travelled",
          metric1Value: `${row.distanceKm.toLocaleString()} km`,
          metric2Label: "Fuel Consumed",
          metric2Value: `${row.litersConsumed.toFixed(1)} L (${row.fuelType})`,
          metric3Label: "Driver(s)",
          metric3Value: row.driverNames.length > 0 ? row.driverNames.join(", ") : "—",
          statusLabel: row.hasOdometerOverride ? "● Odometer Damaged" : "● Logged Trip",
          notes: row.remarks || row.routeNote,
          refCode: row.risRef,
        });
      },
    },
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
      <CoaHeader />

      <CoaKpis
        totalLiters={fuelSummary.totalLiters}
        totalCost={fuelSummary.totalCost}
        totalKm={fuelSummary.totalKm}
        avgEfficiency={fuelSummary.avgEfficiency}
        dieselRate={data.dieselRate}
        monthLabel={dateRangeLabel}
        unitCount={filteredFuel.length}
      />

      {/* Row 1: Search, Filters, Date Range & Export Toolbar */}
      <div className="rounded-xl bg-card border border-border shadow-2xs divide-y divide-border/70">
        {/* Top Filter Bar: Search + Fiscal Period + Office */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5">
          <div className="relative flex-1 min-w-[220px] max-w-lg">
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

            <div className="w-56">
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

        {/* Bottom Export & Date Range Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-2.5 bg-muted/15">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground mr-1">
              Date Range:
            </span>
            <div className="w-40">
              <DatePicker
                value={startDate}
                onChange={(val) => setStartDate(val)}
                placeholder="Start Date"
                className="h-9 text-xs bg-background"
              />
            </div>
            <span className="text-xs text-muted-foreground">to</span>
            <div className="w-40">
              <DatePicker
                value={endDate}
                onChange={(val) => setEndDate(val)}
                placeholder="End Date"
                className="h-9 text-xs bg-background"
              />
            </div>

            {(startDate || endDate || selectedMonth !== "all" || selectedOffice !== "all" || selectedVehiclePlate !== "all" || searchQuery) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                  setSelectedMonth("all");
                  setSelectedOffice("all");
                  setSelectedVehiclePlate("all");
                  setSearchQuery("");
                }}
                className="h-9 px-2.5 text-xs font-semibold text-primary cursor-pointer"
              >
                Reset Filters
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
            {(activeTab === "vehicle_travels" || activeTab === "fuel") && (
              <Button
                type="button"
                onClick={() =>
                  handleExportExcel(
                    activeTab === "vehicle_travels" ? "appendix_f" : "appendix_g"
                  )
                }
                className="h-9 px-4 text-xs font-semibold gap-2 cursor-pointer"
              >
                <FileXls className="size-4" />
                <span>
                  {activeTab === "vehicle_travels"
                    ? "Export Appendix F (.xlsx)"
                    : "Export Appendix G (.xlsx)"}
                </span>
              </Button>
            )}
            <Button
              type="button"
              variant={activeTab === "vehicle_travels" || activeTab === "fuel" ? "outline" : "default"}
              onClick={handleExportCsv}
              className="h-9 px-4 text-xs font-semibold gap-2 cursor-pointer"
            >
              <Download className="size-4" />
              <span>Print / CSV</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Row 2: Single-Row Report View Switcher Tabs */}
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

      {/* Tab Content Cards */}
      {activeTab === "vehicle_travels" && (
        <Card className="bg-card border-border shadow-2xs overflow-hidden">
          <div className="px-4 sm:px-6 py-3 border-b border-border bg-muted/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              COA Appendix F — Monthly Report of Official Travels per vehicle. Exported Excel creates one ready-to-print sheet per vehicle with all drivers and signature lines.
            </p>
            {availablePlatesInPeriod.length > 0 && (
              <div className="w-52 shrink-0">
                <Select
                  value={selectedVehiclePlate}
                  onValueChange={(val) => val && setSelectedVehiclePlate(val)}
                >
                  <SelectTrigger size="sm" className="h-8 text-xs bg-background">
                    <SelectValue placeholder="All Vehicles">
                      {selectedVehiclePlate === "all"
                        ? "All Vehicles"
                        : selectedVehiclePlate}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all" className="text-xs">
                      All Vehicles ({availablePlatesInPeriod.length})
                    </SelectItem>
                    {availablePlatesInPeriod.map((v) => (
                      <SelectItem key={v.plateNo} value={v.plateNo} className="text-xs">
                        {v.plateNo} ({v.count} {v.count === 1 ? "trip" : "trips"})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <CardContent className="p-0">
            <DataGrid<CoaTripDetailEntry>
              data={vehicleTravelRows}
              columns={vehicleTravelColumns}
              pageSize={15}
              borderless
              hideToolbar
              preferenceKey="coa_vehicle_travels_f"
              rowActions={vehicleTravelActions}
              rowActionTitle={(r) => `${r.plateNo} — ${r.tripTicketRef}`}
              rowActionSubtitle={(r) => `${r.dateIso} • ${r.officeName}`}
              emptyMessage="No vehicle trips match your filter"
              emptySubMessage="Try switching the month, office, or vehicle filter."
            />
          </CardContent>
        </Card>
      )}

      {activeTab === "fuel" && (
        <Card className="bg-card border-border shadow-2xs overflow-hidden">
          <div className="px-4 sm:px-6 py-3 border-b border-border bg-muted/15">
            <p className="text-xs text-muted-foreground">
              COA Appendix G — Report of Fuel Consumption ({activeOfficeLabel}). Use the Office filter above to view a single office or All Capitol Offices, then click Export Appendix G (.xlsx) for an editable Excel file with formulas.
            </p>
          </div>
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
          <div className="px-4 sm:px-6 py-3 border-b border-border bg-muted/15">
            <p className="text-xs text-muted-foreground">
              Monthly breakdown of upcoming LTO renewals and GSIS insurance coverage.
            </p>
          </div>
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
          <div className="px-4 sm:px-6 py-3 border-b border-border bg-muted/15">
            <p className="text-xs text-muted-foreground">
              Trip counts and fuel usage per Capitol office.
            </p>
          </div>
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
          <div className="px-4 sm:px-6 py-3 border-b border-border bg-muted/15">
            <p className="text-xs text-muted-foreground">
              Trip totals, distance driven, and ratings per driver.
            </p>
          </div>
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
