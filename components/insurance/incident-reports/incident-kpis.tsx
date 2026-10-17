"use client";

import Image from "next/image";
import { ShieldCheck, Wrench, CheckCircle, FileText } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent } from "@/components/ui/card";
import { KpiGridSkeleton } from "@/components/shared/kpi-grid";
import type { IncidentKpiStats } from "@/types/incident.types";

interface IncidentKpisProps {
  stats: IncidentKpiStats;
  isLoading?: boolean;
}

export function IncidentKpis({ stats, isLoading = false }: IncidentKpisProps) {
  if (isLoading) {
    return <KpiGridSkeleton count={4} />;
  }
  const cards = [
    {
      label: "Insured Fleet Units",
      value: String(stats?.totalInsuredVehicles ?? 0),
      description: "Active GSIS policy coverage",
      logoSrc: "/images/logos/gsis-logo.png",
      icon: ShieldCheck,
      color: "text-primary",
      bg: "bg-primary/10",
      border: "border-border",
    },
    {
      label: "In GSIS Auditing",
      value: String(stats?.forGsisApprovalCount ?? 0),
      description: "Insurance review & claim processing",
      icon: FileText,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-500/10",
      border: "border-blue-500/30",
    },
    {
      label: "Units Under Repair",
      value: String(stats?.underRepairCount ?? 0),
      description: "Documented incident reports on file",
      icon: Wrench,
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/10",
      border: "border-amber-500/30",
    },
    {
      label: "Repaired & Restored",
      value: String(stats?.repairedVehicles ?? 0),
      description: "Cleared with official receipts",
      icon: CheckCircle,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/30",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label} className={`border ${card.border} bg-card shadow-xs`}>
            <CardContent className="p-4 sm:p-5 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {card.label}
                </p>
                <div className="text-2xl font-bold text-foreground tracking-tight">
                  {card.value}
                </div>
                <p className="text-xs text-muted-foreground">{card.description}</p>
              </div>
              <div
                className={`size-12 rounded-xl ${card.bg} flex items-center justify-center shrink-0 overflow-hidden`}
              >
                {card.logoSrc ? (
                  <div className="relative size-7 rounded bg-white p-0.5 border border-border/80 shadow-2xs flex items-center justify-center overflow-hidden">
                    <Image
                      src={card.logoSrc}
                      alt={card.label}
                      width={28}
                      height={28}
                      className="size-full object-contain"
                    />
                  </div>
                ) : (
                  <Icon className={`size-6 ${card.color}`} />
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
