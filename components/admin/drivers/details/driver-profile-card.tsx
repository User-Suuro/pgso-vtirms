"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { User, Calendar, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import type { DriverItem } from "@/types/driver.types";

interface DriverProfileCardProps {
  driver: DriverItem;
}

export function DriverProfileCard({ driver }: DriverProfileCardProps) {
  const initials = driver.fullName
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <Card className="border-border bg-card shadow-xs overflow-hidden flex flex-col justify-between">
      <CardHeader className="p-5 pb-3 border-b border-border bg-muted/10 flex flex-row items-center justify-between gap-3 space-y-0">
        <div className="flex items-center gap-2">
          <User className="size-4 text-primary" />
          <CardTitle className="text-sm font-bold text-foreground">
            Driver Personnel Dossier
          </CardTitle>
        </div>
        <Badge
          className={
            driver.dutyStatus === "on_leave"
              ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[11px] font-bold"
              : driver.dutyStatus === "on_duty"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px] font-bold"
              : "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30 text-[11px] font-bold"
          }
        >
          {driver.dutyStatus === "on_leave"
            ? "On Official Leave"
            : driver.dutyStatus === "on_duty"
            ? "Active Dispatch"
            : "Central Standby Pool"}
        </Badge>
      </CardHeader>

      <CardContent className="p-5 space-y-4 flex-1 flex flex-col justify-between">
        {/* Avatar & Driver Identity */}
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <div className="size-16 sm:size-18 rounded-full bg-linear-to-br from-primary/20 via-primary/10 to-primary/5 border-2 border-primary/30 flex items-center justify-center text-primary font-extrabold text-xl sm:text-2xl shadow-sm">
              {initials}
            </div>
            <div
              className={`absolute bottom-0 right-0 size-4.5 rounded-full border-2 border-background flex items-center justify-center ${
                driver.dutyStatus === "on_leave"
                  ? "bg-amber-500"
                  : driver.dutyStatus === "on_duty"
                  ? "bg-emerald-500"
                  : "bg-blue-500"
              }`}
              title={`Status: ${driver.dutyStatus}`}
            />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-base sm:text-lg font-bold text-foreground truncate">
              {driver.fullName}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {driver.position || "Driver II"} • {driver.employmentType || "Regular / Plantilla"} ({driver.yearsOfService || "Provincial Driver"})
            </p>
            <p className="text-[11px] font-mono text-primary font-bold mt-1">
              ID: {driver.employeeId}
            </p>
          </div>
        </div>

        {/* Leave Status Alert (if on leave) */}
        {driver.dutyStatus === "on_leave" && (
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
              <Calendar className="size-3.5" />
              <span>Official Leave Active</span>
            </div>
            <p className="text-xs text-foreground font-medium">
              Purpose: <span className="font-normal text-muted-foreground">{driver.leavePurpose || "Official Leave"}</span>
            </p>
            {driver.leaveReturnDate && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-mono">
                Expected Return: <strong>{driver.leaveReturnDate}</strong>
              </p>
            )}
          </div>
        )}

        {/* Key Specification Attributes Table */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-2 border-t border-border">
          <div className="p-2.5 rounded-lg bg-muted/20 border border-border">
            <span className="text-muted-foreground block text-[11px]">Contact Number:</span>
            <span className="font-mono font-semibold text-foreground text-xs mt-0.5 block truncate">
              {driver.contactNumber || "N/A"}
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-muted/20 border border-border">
            <span className="text-muted-foreground block text-[11px]">Station / Depot:</span>
            <span className="font-semibold text-foreground text-xs mt-0.5 block truncate" title={driver.capitolOffice}>
              {driver.capitolOffice}
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-muted/20 border border-border">
            <span className="text-muted-foreground block text-[11px]">Pool Assignment:</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-xs mt-0.5 block truncate">
              {driver.dutyStatus === "on_leave" ? "On Leave (Unavailable)" : "PGSO Central Motorpool"}
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-muted/20 border border-border">
            <span className="text-muted-foreground block text-[11px]">Medical Status:</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-xs mt-0.5 flex items-center gap-1 truncate">
              <CheckCircle className="size-3 text-emerald-600 shrink-0" />
              <span className="truncate">{driver.medicalStatus || "Annual Physical Passed"}</span>
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
