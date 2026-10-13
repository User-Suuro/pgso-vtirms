"use client";

import Link from "next/link";
import { ShieldCheck, ArrowRight, Car, Wrench } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface GsisQuickOverviewCardProps {
  activeCount?: number;
  donatedCount?: number;
  underRepairCount?: number;
  className?: string;
}

export function GsisQuickOverviewCard({
  activeCount = 112,
  donatedCount = 6,
  underRepairCount = 2,
  className = "",
}: GsisQuickOverviewCardProps) {
  return (
    <Card className={`border-border bg-card shadow-2xs ${className}`}>
      {/* Header */}
      <CardHeader className="flex flex-row items-center justify-between p-4 sm:p-6 border-b border-border">
        <div>
          <CardTitle className="text-base font-bold text-foreground">
            GSIS Policy Coverage Breakdown
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Provincial comprehensive insurance and special category allocation
          </CardDescription>
        </div>
        <Badge
          variant="outline"
          className="font-semibold text-xs text-emerald-600 border-emerald-500/20 bg-emerald-500/10"
        >
          Active Fleet Policy
        </Badge>
      </CardHeader>

      {/* Content */}
      <CardContent className="p-4 sm:p-6 space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-foreground">Full Comprehensive Coverage</p>
                <p className="text-xs text-muted-foreground">Active GSIS policy on file</p>
              </div>
            </div>
            <span className="font-mono font-bold text-sm text-foreground">{activeCount} Units</span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
            <div className="flex items-center gap-2.5">
              <Car className="size-4 text-primary shrink-0" />
              <div>
                <p className="text-xs font-semibold text-foreground">Donated Fleet Units</p>
                <p className="text-xs text-muted-foreground">One-time initial provincial registration</p>
              </div>
            </div>
            <span className="font-mono font-bold text-sm text-foreground">{donatedCount} Units</span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
            <div className="flex items-center gap-2.5">
              <Wrench className="size-4 text-amber-600 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-foreground">Under Repair / In Claim</p>
                <p className="text-xs text-muted-foreground">Maintenance or insurance claim in progress</p>
              </div>
            </div>
            <span className="font-mono font-bold text-sm text-amber-600">{underRepairCount} Units</span>
          </div>
        </div>

        {/* Link to Fleet Inventory */}
        <div className="pt-1">
          <Link
            href="/vehicles"
            className="text-xs font-semibold text-primary hover:text-primary/80 inline-flex items-center gap-1.5 transition-colors"
          >
            <span>View all insured units in Vehicle Inventory</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
