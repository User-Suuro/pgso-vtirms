"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Calendar, CheckCircle2, Clock } from "lucide-react";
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
    <Card className="border-border bg-card shadow-xs overflow-hidden">
      <CardContent className="p-6 space-y-6">
        {/* Avatar & Driver Identity */}
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-3.5">
            <div className="size-24 rounded-full bg-linear-to-br from-primary/20 via-primary/10 to-primary/5 border-2 border-primary/30 flex items-center justify-center text-primary font-extrabold text-2xl shadow-sm">
              {initials}
            </div>
            <div
              className={`absolute bottom-1 right-1 size-5 rounded-full border-2 border-background flex items-center justify-center ${
                driver.dutyStatus === "on_leave"
                  ? "bg-amber-500"
                  : driver.dutyStatus === "on_duty"
                  ? "bg-emerald-500"
                  : "bg-blue-500"
              }`}
              title={`Status: ${driver.dutyStatus}`}
            />
          </div>

          <h2 className="text-lg font-bold text-foreground">
            {driver.fullName}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {driver.position || "Driver II"} • {driver.employmentType || "Regular / Plantilla"} ({driver.yearsOfService || "Provincial Driver"})
          </p>
        </div>

        {/* Leave Status Alert (if on leave) */}
        {driver.dutyStatus === "on_leave" && (
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1.5">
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
        <div className="divide-y divide-border text-xs">
          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Employee ID:</span>
            <span className="font-mono font-bold text-primary">
              {driver.employeeId}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Contact Number:</span>
            <span className="font-mono font-semibold text-foreground">
              {driver.contactNumber || "N/A"}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Station:</span>
            <span className="font-semibold text-foreground truncate max-w-[170px] text-right">
              {driver.capitolOffice}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Pool Roster:</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {driver.dutyStatus === "on_leave" ? "On Leave (Unavailable)" : "Central Pool (Standby)"}
            </span>
          </div>

          <div className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Medical Status:</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="size-3 text-emerald-600" />
              <span>{driver.medicalStatus || "Annual Physical Passed"}</span>
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
