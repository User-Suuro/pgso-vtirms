"use client";

import { GasPump, Gauge, FileText, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { Card, CardContent } from "@/components/ui/card";
import type { VehicleWithDetails } from "@/types/vehicle.types";

interface VehicleProfileKpisProps {
  vehicle: VehicleWithDetails;
}

export function VehicleProfileKpis({ vehicle }: VehicleProfileKpisProps) {
  const fuelNum = parseFloat(vehicle.fuelBalanceLiters) || 0;
  const reg = vehicle.latestRegistration;
  const ins = vehicle.latestInsurance;

  const regExpiryStr = reg?.expiryDate
    ? new Date(reg.expiryDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "No OR/CR on file";

  const insExpiryStr = ins?.expiryDate
    ? new Date(ins.expiryDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "No policy on file";

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* Fuel Level */}
      <Card className="bg-card border-border shadow-xs">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold">Fuel Balance</span>
            <div className="size-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <GasPump className="size-4" />
            </div>
          </div>
          <div>
            <p className="text-lg sm:text-xl font-bold text-foreground">
              {vehicle.fuelBalanceLiters} L
            </p>
            <p className="text-[11px] text-muted-foreground">
              {fuelNum >= 10 ? "Adequate for deployment" : "Requires refueling before dispatch"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Odometer */}
      <Card className="bg-card border-border shadow-xs">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold">Odometer</span>
            <div className="size-8 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <Gauge className="size-4" />
            </div>
          </div>
          <div>
            <p className="text-lg sm:text-xl font-bold text-foreground">
              {vehicle.odometerKm.toLocaleString()} km
            </p>
            <p className="text-[11px] text-muted-foreground">Recorded fleet mileage</p>
          </div>
        </CardContent>
      </Card>

      {/* LTO Validity */}
      <Card className="bg-card border-border shadow-xs">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold">LTO Registration</span>
            <div
              className={`size-8 rounded-lg flex items-center justify-center ${
                !reg
                  ? "bg-rose-500/10 text-rose-600"
                  : reg.documentStatus === "pending_documents"
                  ? "bg-amber-500/10 text-amber-600"
                  : "bg-emerald-500/10 text-emerald-600"
              }`}
            >
              <FileText className="size-4" />
            </div>
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-foreground truncate">
              {reg
                ? reg.documentStatus === "pending_documents"
                  ? "Pending Documents"
                  : regExpiryStr
                : "LTO Missing"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate" title={reg?.documentStatus === "pending_documents" ? (reg.remarks || "Awaiting required LTO documents") : undefined}>
              {reg?.documentStatus === "pending_documents"
                ? (reg.remarks || "Awaiting required LTO documents")
                : (reg?.registrationOrNo ? `OR: ${reg.registrationOrNo}` : "Awaiting registration")}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* GSIS Validity */}
      <Card className="bg-card border-border shadow-xs">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold">GSIS Insurance</span>
            <div
              className={`size-8 rounded-lg flex items-center justify-center ${
                !ins
                  ? "bg-rose-500/10 text-rose-600"
                  : ins.documentStatus === "pending_documents"
                  ? "bg-amber-500/10 text-amber-600"
                  : "bg-emerald-500/10 text-emerald-600"
              }`}
            >
              <ShieldCheck className="size-4" />
            </div>
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-foreground truncate">
              {ins
                ? ins.documentStatus === "pending_documents"
                  ? "Pending Documents"
                  : insExpiryStr
                : "GSIS Missing"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate" title={ins?.documentStatus === "pending_documents" ? (ins.remarks || "Awaiting required GSIS documents") : undefined}>
              {ins?.documentStatus === "pending_documents"
                ? (ins.remarks || "Awaiting required GSIS documents")
                : (ins?.policyNo ? `Policy: ${ins.policyNo}` : "Awaiting policy")}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
