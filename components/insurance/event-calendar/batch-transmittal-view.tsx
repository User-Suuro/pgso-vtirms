"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowSquareOut,
  CheckSquare,
  MagnifyingGlass,
  Printer,
  Square,
} from "@phosphor-icons/react/dist/ssr";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { openTransmittalPrintTab } from "@/lib/export-print";
import type { VehicleWithDetails } from "@/types/vehicle.types";

const LTO_MONTH_BY_LAST_DIGIT: Record<string, string> = {
  "1": "January",
  "2": "February",
  "3": "March",
  "4": "April",
  "5": "May",
  "6": "June",
  "7": "July",
  "8": "August",
  "9": "September",
  "0": "October",
};

function getPlateLastDigit(plateNo: string | null | undefined): string | null {
  const digits = String(plateNo || "").replace(/\D/g, "");
  return digits.length > 0 ? digits.slice(-1) : null;
}

function getLastTwoPlateDigits(plateNo: string | null | undefined): string | null {
  const digits = String(plateNo || "").replace(/\D/g, "");
  return digits.length >= 2 ? digits.slice(-2) : digits.length === 1 ? digits : null;
}

interface BatchTransmittalViewProps {
  vehicles: VehicleWithDetails[];
}

type DigitMode = "last1" | "last2";
type ScopeFilter = "due" | "all";

const DIGIT_OPTIONS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

const VEHICLE_STATUS_LABEL: Record<string, string> = {
  compliant_active: "Compliant & Active",
  expiring_soon: "Expiring Soon",
  under_repair: "Under Repair",
  unserviceable: "Unserviceable",
  condemned: "Condemned",
  exempt_active: "Exempt (Donated)",
  inactive: "Inactive",
};

function formatDateShort(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function BatchTransmittalView({ vehicles }: BatchTransmittalViewProps) {
  const [digitMode, setDigitMode] = useState<DigitMode>("last1");
  const [selectedLast1, setSelectedLast1] = useState<string>("all");
  const [last2Query, setLast2Query] = useState<string>("");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("due");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const activeFleet = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          v.status !== "unserviceable" &&
          v.status !== "condemned" &&
          v.status !== "inactive"
      ),
    [vehicles]
  );

  const availableLast2Endings = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of activeFleet) {
      const ending = getLastTwoPlateDigits(v.plateNo);
      if (ending) {
        counts.set(ending, (counts.get(ending) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 12);
  }, [activeFleet]);

  const filteredVehicles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const cleanLast2 = last2Query.replace(/\D/g, "").slice(-2);

    return activeFleet.filter((v) => {
      if (scopeFilter === "due") {
        const gsisStatus = v.latestInsurance?.status;
        const isExempt = v.ownershipType === "donated" || v.status === "exempt_active";
        if (isExempt) return false;
        const needsGsis =
          !v.latestInsurance ||
          gsisStatus === "expired" ||
          gsisStatus === "expiring_soon" ||
          v.latestInsurance.documentStatus === "pending_documents";
        if (!needsGsis) return false;
      }

      if (digitMode === "last1" && selectedLast1 !== "all") {
        if (getPlateLastDigit(v.plateNo) !== selectedLast1) return false;
      }

      if (digitMode === "last2" && cleanLast2.length > 0) {
        const plateLast2 = getLastTwoPlateDigits(v.plateNo);
        if (!plateLast2 || !plateLast2.endsWith(cleanLast2)) return false;
      }

      if (query) {
        const hay = `${v.plateNo} ${v.brand} ${v.model} ${v.engineNo} ${v.chassisNo} ${v.assignedOffice}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      return true;
    });
  }, [activeFleet, scopeFilter, digitMode, selectedLast1, last2Query, searchQuery]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedRows = useMemo(
    () => filteredVehicles.filter((v) => selectedSet.has(v.id)),
    [filteredVehicles, selectedSet]
  );

  const allFilteredSelected =
    filteredVehicles.length > 0 && selectedRows.length === filteredVehicles.length;

  const toggleVehicle = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredIdSet = new Set(filteredVehicles.map((v) => v.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filteredVehicles.map((v) => v.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const batchLabel = useMemo(() => {
    if (digitMode === "last1") {
      if (selectedLast1 === "all") return "All Plate Endings";
      const month = LTO_MONTH_BY_LAST_DIGIT[selectedLast1] || "";
      return `Plate Ending in ${selectedLast1}${month ? ` (${month})` : ""}`;
    }
    const cleanLast2 = last2Query.replace(/\D/g, "").slice(-2);
    return cleanLast2 ? `Plate Ending in "${cleanLast2}"` : "All Plate Endings";
  }, [digitMode, selectedLast1, last2Query]);

  const handlePrintTransmittal = () => {
    if (selectedRows.length === 0) {
      toast.error("Select at least one vehicle to print the GSIS Transmittal Form.");
      return;
    }

    const opened = openTransmittalPrintTab({
      batchLabel,
      targetMethod: "SM Daet / GSIS Naga / Digital Email",
      rows: selectedRows.map((v) => ({
        plateNo: v.plateNo,
        engineNo: v.engineNo,
        chassisNo: v.chassisNo,
        makeModel: `${v.brand} ${v.model} (${v.yearModel})`,
        vehicleStatus: VEHICLE_STATUS_LABEL[v.status] || v.status.replace(/_/g, " "),
        gsisExpiry: formatDateShort(v.latestInsurance?.expiryDate),
      })),
    });

    if (!opened) {
      toast.error("Popup was blocked by your browser. Allow popups to preview the printable form.");
    } else {
      toast.success(`Opened GSIS Transmittal Form for ${selectedRows.length} vehicle${selectedRows.length === 1 ? "" : "s"}.`);
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
      <div className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-foreground">
            GSIS Quotation Transmittal Batch Builder
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Group vehicles by plate ending digit to generate the official GSIS quotation request list.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrintTransmittal}
          disabled={selectedRows.length === 0}
          className="h-10 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer shrink-0 self-start lg:self-auto"
        >
          <Printer className="size-4" />
          <span>
            Print Transmittal Form{selectedRows.length > 0 ? ` (${selectedRows.length})` : ""}
          </span>
        </button>
      </div>

      <div className="px-4 sm:px-6 pt-6 pb-6 space-y-4">
        {/* Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-lg bg-muted border border-border">
              <button
                type="button"
                onClick={() => setDigitMode("last1")}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  digitMode === "last1"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Last 1 Digit
              </button>
              <button
                type="button"
                onClick={() => setDigitMode("last2")}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  digitMode === "last2"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Last 2 Digits
              </button>
            </div>

            <div className="inline-flex items-center p-1 rounded-lg bg-muted border border-border">
              <button
                type="button"
                onClick={() => setScopeFilter("due")}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  scopeFilter === "due"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Due / Missing GSIS
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("all")}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  scopeFilter === "all"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All Active Fleet
              </button>
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <MagnifyingGlass className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plate, make, engine..."
              className="pl-9 h-9 text-xs"
            />
          </div>
        </div>

        {/* Digit Selector */}
        {digitMode === "last1" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedLast1("all")}
              className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                selectedLast1 === "all"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              All
            </button>
            {DIGIT_OPTIONS.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => setSelectedLast1(digit)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  selectedLast1 === digit
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border hover:text-foreground"
                }`}
                title={`Ending ${digit} — ${LTO_MONTH_BY_LAST_DIGIT[digit]}`}
              >
                {digit} · {LTO_MONTH_BY_LAST_DIGIT[digit].slice(0, 3)}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={last2Query}
              onChange={(e) => setLast2Query(e.target.value.replace(/\D/g, "").slice(0, 2))}
              placeholder="Enter last 2 digits (e.g. 03)"
              className="w-56 h-9 text-xs font-mono"
            />
            {availableLast2Endings.map(([ending, count]) => (
              <button
                key={ending}
                type="button"
                onClick={() => setLast2Query(ending)}
                className={`h-8 px-3 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                  last2Query === ending
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {ending} ({count})
              </button>
            ))}
          </div>
        )}

        {/* Table */}
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-muted/40 border-b border-border flex items-center justify-between text-xs text-muted-foreground">
            <button
              type="button"
              onClick={handleToggleAllFiltered}
              className="inline-flex items-center gap-2 font-semibold text-foreground hover:text-primary cursor-pointer"
            >
              {allFilteredSelected ? (
                <CheckSquare className="size-4 text-primary" />
              ) : (
                <Square className="size-4 text-muted-foreground" />
              )}
              <span>
                {allFilteredSelected ? "Deselect all shown" : `Select all shown (${filteredVehicles.length})`}
              </span>
            </button>
            <span>
              {selectedRows.length} selected for {batchLabel}
            </span>
          </div>

          {filteredVehicles.length === 0 ? (
            <div className="py-10 px-4 text-center text-sm text-muted-foreground">
              No vehicles matched the selected plate ending and GSIS filter.
            </div>
          ) : (
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/20 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="w-10 px-3 py-2.5"></th>
                  <th className="w-28 px-3 py-2.5 font-semibold">Plate No.</th>
                  <th className="px-3 py-2.5 font-semibold">Make / Model</th>
                  <th className="hidden md:table-cell px-3 py-2.5 font-semibold">Engine &amp; Chassis No.</th>
                  <th className="w-40 px-3 py-2.5 font-semibold">Vehicle Status</th>
                  <th className="w-28 px-3 py-2.5 font-semibold text-right">Renewal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredVehicles.map((vehicle) => {
                  const isChecked = selectedSet.has(vehicle.id);
                  const insStatus = vehicle.latestInsurance?.status;
                  return (
                    <tr
                      key={vehicle.id}
                      onClick={() => toggleVehicle(vehicle.id)}
                      className={`cursor-pointer transition-colors ${
                        isChecked ? "bg-primary/5" : "hover:bg-muted/30"
                      }`}
                    >
                      <td className="px-3 py-3 text-center">
                        {isChecked ? (
                          <CheckSquare className="size-4 text-primary inline-block" />
                        ) : (
                          <Square className="size-4 text-muted-foreground inline-block" />
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono font-bold text-foreground truncate">
                        {vehicle.plateNo}
                      </td>
                      <td className="px-3 py-3 min-w-0">
                        <div className="font-semibold text-foreground truncate">
                          {vehicle.brand} {vehicle.model}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {vehicle.yearModel} • {vehicle.assignedOffice}
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-3 py-3 min-w-0 font-mono text-[11px]">
                        <div className="text-foreground truncate">E: {vehicle.engineNo}</div>
                        <div className="text-muted-foreground truncate">C: {vehicle.chassisNo}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-foreground truncate">
                          {VEHICLE_STATUS_LABEL[vehicle.status] || vehicle.status.replace(/_/g, " ")}
                        </div>
                        <div
                          className={`text-[11px] truncate ${
                            insStatus === "expired"
                              ? "text-rose-600"
                              : insStatus === "expiring_soon"
                              ? "text-amber-600"
                              : "text-emerald-600"
                          }`}
                        >
                          ● {vehicle.latestInsurance?.expiryDate
                            ? `GSIS ${formatDateShort(vehicle.latestInsurance.expiryDate)}`
                            : "No GSIS record"}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link
                          href={`/vehicles/${encodeURIComponent(vehicle.chassisNo)}/renewal?type=gsis`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-[11px] font-semibold text-foreground transition-colors"
                        >
                          <span>Step 1</span>
                          <ArrowSquareOut className="size-3 text-muted-foreground" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
