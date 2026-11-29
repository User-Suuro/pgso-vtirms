"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { User, Calendar, CheckCircle, Envelope } from "@phosphor-icons/react/dist/ssr";
import { UserAvatar } from "@/components/shared/user-avatar";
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
      <CardHeader className="px-4 sm:px-6 pt-6 pb-4 border-b border-border bg-card flex flex-row items-center justify-between gap-3 space-y-0">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg bg-muted border border-border flex items-center justify-center text-muted-foreground shrink-0">
            <User className="size-4" />
          </div>
          <CardTitle className="text-sm sm:text-base font-bold text-foreground">
            Driver Personnel Dossier
          </CardTitle>
        </div>
        <span
          className={
            driver.dutyStatus === "on_leave"
              ? "text-xs font-semibold text-amber-700 dark:text-amber-300"
              : driver.dutyStatus === "on_duty"
              ? "text-xs font-semibold text-emerald-700 dark:text-emerald-400"
              : "text-xs font-semibold text-blue-700 dark:text-blue-400"
          }
        >
          {driver.dutyStatus === "on_leave"
            ? "● On Official Leave"
            : driver.dutyStatus === "on_duty"
            ? "● Active Dispatch"
            : "● Central Standby Pool"}
        </span>
      </CardHeader>

      <CardContent className="p-5 space-y-4 flex-1 flex flex-col justify-between">
        {/* Avatar & Driver Identity */}
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <UserAvatar
              name={driver.fullName}
              avatarText={initials}
              avatarUrl={driver.avatarUrl}
              className="size-16 text-lg sm:text-xl border border-border"
              fallbackClassName="bg-muted text-foreground"
            />
            <div
              className={`absolute bottom-0 right-0 size-4 rounded-full border-2 border-background flex items-center justify-center ${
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
            <h2 className="text-lg sm:text-xl font-bold text-foreground truncate">
              {driver.fullName}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 truncate">
              {driver.position || "Driver II"} &bull; {driver.employmentType || "Regular / Plantilla"} (
              {(() => {
                const raw = (driver.yearsOfService || "").trim();
                if (!raw) return "Provincial Driver";
                if (/^\d+$/.test(raw)) {
                  return Number(raw) === 1 ? "1 year" : `${raw} years`;
                }
                return raw;
              })()}
              )
            </p>
            {driver.assignedVehiclePlate && (
              <p className="text-xs text-primary font-medium mt-0.5 truncate">
                Assigned Unit: {driver.assignedVehiclePlate}
                {driver.assignedVehicleModel ? ` (${driver.assignedVehicleModel})` : ""}
              </p>
            )}
            <p className="text-xs font-mono text-muted-foreground font-semibold mt-1">
              ID: {driver.employeeId}
            </p>
            {driver.email && (
              <a
                href={`mailto:${driver.email}`}
                className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary hover:underline mt-0.5 max-w-full truncate transition-colors"
                title={driver.email}
              >
                <Envelope className="size-3.5 shrink-0" />
                <span className="truncate">{driver.email}</span>
              </a>
            )}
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
            {(driver.leaveStartDate || driver.leaveReturnDate) && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-mono">
                {driver.leaveStartDate ? (
                  <>
                    Start: <strong>{driver.leaveStartDate}</strong>
                    {driver.leaveReturnDate ? " • " : ""}
                  </>
                ) : null}
                {driver.leaveReturnDate ? (
                  <>
                    Expected Return: <strong>{driver.leaveReturnDate}</strong>
                  </>
                ) : null}
              </p>
            )}
          </div>
        )}

        {/* Key Specification Attributes Table */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm pt-2 border-t border-border">
          <div className="p-3 rounded-lg bg-muted/20 border border-border">
            <span className="text-muted-foreground block text-xs">Contact Number:</span>
            <span className="font-mono font-semibold text-foreground text-xs sm:text-sm mt-0.5 block truncate">
              {driver.contactNumber || "N/A"}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-muted/20 border border-border">
            <span className="text-muted-foreground block text-xs">Station / Depot:</span>
            <span className="font-semibold text-foreground text-xs sm:text-sm mt-0.5 block truncate" title={driver.capitolOffice}>
              {driver.capitolOffice}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-muted/20 border border-border">
            <span className="text-muted-foreground block text-xs">Pool Assignment:</span>
            <span
              className="font-semibold text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm mt-0.5 block truncate"
              title={driver.dutyStatus === "on_leave" ? "On Leave (Unavailable)" : driver.capitolOffice || "PGSO Central Motorpool"}
            >
              {driver.dutyStatus === "on_leave"
                ? "On Leave (Unavailable)"
                : !driver.capitolOffice ||
                  driver.capitolOffice.includes("PGSO") ||
                  driver.capitolOffice.toLowerCase().includes("general services")
                ? "PGSO Central Motorpool"
                : driver.capitolOffice}
            </span>
          </div>

          <div className="p-3 rounded-lg bg-muted/20 border border-border">
            <span className="text-muted-foreground block text-xs">Medical Status:</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm mt-0.5 flex items-center gap-1 truncate">
              <CheckCircle className="size-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{driver.medicalStatus || "Annual Physical Passed"}</span>
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
