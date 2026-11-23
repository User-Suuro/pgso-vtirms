import {
  GasPump,
  CurrencyDollar,
  Path,
  Gauge,
} from "@phosphor-icons/react/dist/ssr";
import { KpiGrid, type KpiItem } from "@/components/shared/kpi-grid";

interface CoaKpisProps {
  totalLiters: number;
  totalCost: number;
  totalKm: number;
  avgEfficiency: string;
  dieselRate: number;
  monthLabel: string;
  unitCount: number;
}

export function CoaKpis({
  totalLiters,
  totalCost,
  totalKm,
  avgEfficiency,
  dieselRate,
  monthLabel,
  unitCount,
}: CoaKpisProps) {
  const formattedCost = totalCost.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const kpis: KpiItem[] = [
    {
      label: "Certified Fuel Consumed",
      value: `${totalLiters.toFixed(1)} L`,
      description: `${monthLabel} • ${unitCount} active unit${unitCount === 1 ? "" : "s"}`,
      icon: GasPump,
      hasIconBox: true,
    },
    {
      label: "Total Fuel Outlay",
      value: `₱${formattedCost}`,
      description: `Daet PO @ ₱${dieselRate.toFixed(2)}/L Diesel`,
      icon: CurrencyDollar,
      hasIconBox: true,
    },
    {
      label: "Total Fleet Distance",
      value: `${totalKm.toLocaleString()} km`,
      description: "Logged GPS & odometer travel runs",
      icon: Path,
      hasIconBox: true,
    },
    {
      label: "Fleet Fuel Efficiency",
      value: `${avgEfficiency} km/L`,
      description: "Weighted mean across active fleet",
      icon: Gauge,
      hasIconBox: true,
    },
  ];

  return <KpiGrid items={kpis} />;
}
