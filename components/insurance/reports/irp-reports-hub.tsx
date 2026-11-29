"use client";

import Link from "next/link";
import {
  CaretRight,
  Table as TableIcon,
  Calendar,
  ShieldCheck,
  XCircle,
  CurrencyDollar,
} from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { VehicleWithDetails } from "@/types/vehicle.types";

export type IrpReportId =
  | "compliance"
  | "monthly-action"
  | "gsis-valuation"
  | "grounding-log";

interface IrpReportsHubProps {
  vehicles: VehicleWithDetails[];
  onOpenReport: (reportId: IrpReportId) => void;
}

interface MonthlyCostRow {
  monthKey: string;
  monthLabel: string;
  unitCount: number;
  ltoEstimate: number;
  gsisEstimate: number;
  plates: string[];
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function IrpReportsHub({ vehicles, onOpenReport }: IrpReportsHubProps) {
  const totalCount = vehicles.length;
  const compliantCount = vehicles.filter((v) => {
    const isExempt = v.status === "exempt_active" || v.ownershipType === "donated";
    const regOk =
      isExempt ||
      (v.latestRegistration?.status === "valid" &&
        (v.latestRegistration.daysRemaining ?? 1) > 0);
    const insOk =
      v.latestInsurance?.status === "valid" ||
      v.latestInsurance?.status === "one_time_initial";
    return (
      regOk &&
      insOk &&
      v.status !== "under_repair" &&
      v.status !== "unserviceable" &&
      v.status !== "condemned"
    );
  }).length;

  const compliancePct =
    totalCount > 0 ? ((compliantCount / totalCount) * 100).toFixed(1) : "0.0";

  // Monthly Renewal Cost Estimation derived from upcoming LTO/GSIS expiry dates (excluding condemned units)
  const monthlyForecast: MonthlyCostRow[] = (() => {
    const map = new Map<string, MonthlyCostRow>();

    for (const v of vehicles) {
      if (v.status === "condemned") continue;
      const regExp = v.latestRegistration?.expiryDate;
      const insExp = v.latestInsurance?.expiryDate;
      const ltoAmt =
        Number(String(v.latestRegistration?.ltoAmount || "3200").replace(/[^0-9.]/g, "")) || 3200;
      const gsisAmt =
        Number(String(v.latestInsurance?.gsisAmount || "7400").replace(/[^0-9.]/g, "")) || 7400;

      const addEntry = (dateStr: string | null | undefined, lto: number, gsis: number) => {
        if (!dateStr) return;
        const d = new Date(dateStr);
        if (Number.isNaN(d.getTime())) return;
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
        const existing = map.get(key) || {
          monthKey: key,
          monthLabel: label,
          unitCount: 0,
          ltoEstimate: 0,
          gsisEstimate: 0,
          plates: [],
        };
        if (!existing.plates.includes(v.plateNo)) {
          existing.plates.push(v.plateNo);
          existing.unitCount += 1;
        }
        existing.ltoEstimate += lto;
        existing.gsisEstimate += gsis;
        map.set(key, existing);
      };

      addEntry(regExp, ltoAmt, 0);
      addEntry(insExp, 0, gsisAmt);
    }

    return Array.from(map.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(0, 6);
  })();

  const reportCards: Array<{
    id: IrpReportId;
    title: string;
    description: string;
    footer: string;
    icon: typeof TableIcon;
  }> = [
    {
      id: "compliance",
      title: "Fleet Registration & Insurance Compliance Report",
      description: `Executive audit report summarizing fleet-wide legal validity, compliance percentage (${compliancePct}%), grounded units list, and COA compliance metrics across ${totalCount} fleet vehicles.`,
      footer: "Official Executive Audit Report",
      icon: TableIcon,
    },
    {
      id: "monthly-action",
      title: "Monthly Fleet Renewal & Action Plan Report",
      description:
        "Detailed operational action schedule of vehicles due for LTO and GSIS renewal, emission testing requirements, and estimated renewal fee allocations.",
      footer: "Monthly Operations Action Schedule",
      icon: Calendar,
    },
    {
      id: "gsis-valuation",
      title: "Annual GSIS Fleet Coverage & Asset Valuation Report",
      description:
        "Complete inventory of provincial vehicles with active GSIS comprehensive insurance policies, policy references, and premium allocations.",
      footer: "Annual Valuation Summary",
      icon: ShieldCheck,
    },
    {
      id: "grounding-log",
      title: "Vehicle Grounding & Non-Compliance Summary",
      description:
        "Detailed audit log of inactive, unserviceable, condemned, or grounded vehicles with overdue registrations and dispatch lockout status.",
      footer: "Grounding & Lockout Log",
      icon: XCircle,
    },
  ];

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
        <Link
          href="/dashboard"
          className="font-semibold text-primary hover:underline transition-colors"
        >
          Dashboard
        </Link>
        <CaretRight className="size-4 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="font-bold text-foreground truncate">Audit Compliance Reports</span>
      </nav>

      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Fleet Reports Directory
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Select a report card below to generate and preview official COA and provincial audit documentation.
        </p>
      </div>

      {/* 4 Report Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {reportCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              onClick={() => onOpenReport(card.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenReport(card.id);
                }
              }}
              tabIndex={0}
              role="button"
              className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-2xs hover:border-primary/40 hover:shadow-xs transition-all flex flex-col justify-between group cursor-pointer text-left"
            >
              <div className="space-y-3">
                <div className="size-10 rounded-lg bg-muted border border-border flex items-center justify-center text-muted-foreground group-hover:text-primary group-hover:border-primary/30 transition-colors">
                  <Icon className="size-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                    {card.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-border/80 flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-semibold">{card.footer}</span>
                <span className="inline-flex items-center gap-1 font-bold text-primary group-hover:underline">
                  <span>Open Printable Report</span>
                  <span>→</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Monthly Renewal Cost Estimation Forecast (Per _suggestions.md) */}
      <Card className="border-border bg-card shadow-2xs overflow-hidden">
        <CardHeader className="px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-muted border border-border flex items-center justify-center text-muted-foreground shrink-0">
              <CurrencyDollar className="size-5" />
            </div>
            <div>
              <CardTitle className="text-base sm:text-lg font-bold text-foreground">
                Monthly Renewal Cost Estimation
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Projected LTO MVUC and GSIS comprehensive premium budget based on upcoming vehicle expiration dates.
              </CardDescription>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenReport("monthly-action")}
            className="text-xs font-bold text-primary hover:underline cursor-pointer shrink-0 self-start sm:self-auto"
          >
            View Full Monthly Schedule →
          </button>
        </CardHeader>

        <CardContent className="p-0">
          {monthlyForecast.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No scheduled LTO or GSIS renewal expirations recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs table-fixed">
                <thead className="bg-muted/40 border-b border-border text-foreground font-semibold">
                  <tr>
                    <th className="h-11 px-4 sm:px-6 w-[28%]">Renewal Window</th>
                    <th className="h-11 px-4 w-[24%]">Units Expiring</th>
                    <th className="h-11 px-4 text-right hidden sm:table-cell w-[16%]">Est. LTO</th>
                    <th className="h-11 px-4 text-right hidden sm:table-cell w-[16%]">Est. GSIS</th>
                    <th className="h-11 px-4 sm:px-6 text-right w-[16%]">Total Projected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {monthlyForecast.map((row) => (
                    <tr key={row.monthKey} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 sm:px-6 py-3.5 font-semibold text-foreground">
                        {row.monthLabel}
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground truncate">
                        <span className="font-semibold text-foreground">{row.unitCount}</span>{" "}
                        {row.unitCount === 1 ? "unit" : "units"} ({row.plates.slice(0, 2).join(", ")}
                        {row.plates.length > 2 ? ` +${row.plates.length - 2}` : ""})
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono hidden sm:table-cell">
                        {formatPeso(row.ltoEstimate)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono hidden sm:table-cell">
                        {formatPeso(row.gsisEstimate)}
                      </td>
                      <td className="px-4 sm:px-6 py-3.5 text-right font-mono font-bold text-primary">
                        {formatPeso(row.ltoEstimate + row.gsisEstimate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
