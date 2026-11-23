"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Wrench } from "@phosphor-icons/react/dist/ssr";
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
      {/* Header with Official GSIS Logo */}
      <CardHeader className="flex flex-row items-center justify-between px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative size-8 rounded-lg bg-white p-0.5 border border-border shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
            <Image
              src="/images/logos/gsis-logo.png"
              alt="Government Service Insurance System (GSIS)"
              width={30}
              height={30}
              className="size-full object-contain"
            />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              GSIS Policy Coverage Breakdown
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Provincial comprehensive insurance and special category allocation
            </CardDescription>
          </div>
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
          {/* Row 1: Full Comprehensive Coverage with GSIS Logo */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
            <div className="flex items-center gap-2.5">
              <div className="relative size-6 rounded-md bg-white p-0.5 border border-border/80 shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
                <Image
                  src="/images/logos/gsis-logo.png"
                  alt="GSIS"
                  width={22}
                  height={22}
                  className="size-full object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">Full Comprehensive Coverage</p>
                <p className="text-xs text-muted-foreground">Active GSIS policy on file</p>
              </div>
            </div>
            <span className="font-mono font-bold text-sm text-foreground">{activeCount} Units</span>
          </div>

          {/* Row 2: Donated Fleet Units with LTO Logo */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
            <div className="flex items-center gap-2.5">
              <div className="relative size-6 rounded-md bg-white p-0.5 border border-border/80 shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
                <Image
                  src="/images/logos/lto-logo.png"
                  alt="LTO"
                  width={22}
                  height={22}
                  className="size-full object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">Donated Fleet Units</p>
                <p className="text-xs text-muted-foreground">One-time initial provincial registration (LTO)</p>
              </div>
            </div>
            <span className="font-mono font-bold text-sm text-foreground">{donatedCount} Units</span>
          </div>

          {/* Row 3: Under Repair / In Claim */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
            <div className="flex items-center gap-2.5">
              <div className="size-6 rounded-md bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                <Wrench className="size-3.5 text-amber-600 dark:text-amber-400" />
              </div>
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
