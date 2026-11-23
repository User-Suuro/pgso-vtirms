"use client";

import Image from "next/image";
import Link from "next/link";
import { Warning, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface LtoMonthlyScheduleCardProps {
  currentMonthName?: string;
  currentEndingDigit?: string;
  nextMonthName?: string;
  nextEndingDigit?: string;
  className?: string;
}

export function LtoMonthlyScheduleCard({
  currentMonthName = "March",
  currentEndingDigit = "3",
  nextMonthName = "April",
  nextEndingDigit = "4",
  className = "",
}: LtoMonthlyScheduleCardProps) {
  return (
    <Card className={`border-border bg-card shadow-2xs ${className}`}>
      {/* Header */}
      <CardHeader className="flex flex-row items-center justify-between px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative size-8 rounded-lg bg-white p-0.5 border border-border shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
            <Image
              src="/images/logos/lto-logo.png"
              alt="Land Transportation Office (LTO)"
              width={30}
              height={30}
              className="size-full object-contain"
            />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              LTO Monthly Renewal Schedule
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Philippine Land Transportation Office plate ending system
            </CardDescription>
          </div>
        </div>
        <Badge variant="outline" className="font-semibold text-xs border-primary/20 text-primary bg-primary/5">
          LTO Schedule
        </Badge>
      </CardHeader>

      {/* Content */}
      <CardContent className="p-4 sm:p-6 space-y-4">
        {/* Schedule Rows */}
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/10">
            <div>
              <p className="text-xs font-semibold text-primary">
                Current Active Month ({currentMonthName})
              </p>
              <p className="text-xs text-muted-foreground">Mandatory renewal deadline</p>
            </div>
            <Badge className="bg-primary text-primary-foreground font-mono font-bold text-xs">
              Plate Ending in {currentEndingDigit}
            </Badge>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/60 border border-border">
            <div>
              <p className="text-xs font-semibold text-foreground">
                Upcoming Target Month ({nextMonthName})
              </p>
              <p className="text-xs text-muted-foreground">Prepare renewal documents</p>
            </div>
            <Badge variant="secondary" className="font-mono font-bold text-xs">
              Plate Ending in {nextEndingDigit}
            </Badge>
          </div>
        </div>

        {/* System Dispatch Lockout Alert Box */}
        <div className="p-3 sm:p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 flex gap-3 items-start">
          <Warning className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            <span className="font-bold text-foreground">Dispatch Lockout Policy: </span>
            Vehicles with expired LTO registration or unrenewed GSIS insurance are automatically locked from dispatch queues until a renewed Official Receipt is recorded.
          </div>
        </div>

        {/* Link to Fleet Inventory */}
        <div className="pt-1">
          <Link
            href="/vehicles"
            className="text-xs font-semibold text-primary hover:text-primary/80 inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Check fleet compliance in Vehicle Inventory</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
