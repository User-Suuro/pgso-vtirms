"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import { CaretDown, CaretRight, Eye, Sliders, SealCheck } from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataGrid, type DataGridColumn } from "@/components/shared/data-grid";
import type { VehicleWithDetails } from "@/types/vehicle.types";
import { formatDate } from "@/lib/format-date";

interface LtoCycleMatrixProps {
  vehicles: VehicleWithDetails[];
  onRenewVehicle: (vehicle: VehicleWithDetails) => void;
  onViewProfile: (vehicle: VehicleWithDetails) => void;
  isLoading?: boolean;
}

interface LtoCycleRow {
  key: string;
  label: string;
  month: string;
  digits: number[];
  defaultUnits: number;
  statusText: string;
  badgeStyle: string;
}

const ALL_LTO_CYCLES: LtoCycleRow[] = [
  {
    key: "1",
    label: "Ending in 1",
    month: "January / Q1",
    digits: [1],
    defaultUnits: 14,
    statusText: "Completed",
    badgeStyle: "border-emerald-500/30 text-emerald-600 bg-emerald-500/10",
  },
  {
    key: "2",
    label: "Ending in 2",
    month: "February",
    digits: [2],
    defaultUnits: 11,
    statusText: "Completed",
    badgeStyle: "border-emerald-500/30 text-emerald-600 bg-emerald-500/10",
  },
  {
    key: "3",
    label: "Ending in 3",
    month: "March (Current Target)",
    digits: [3],
    defaultUnits: 12,
    statusText: "In Progress",
    badgeStyle: "border-amber-500/30 text-amber-600 bg-amber-500/10",
  },
  {
    key: "4",
    label: "Ending in 4",
    month: "April (Upcoming)",
    digits: [4],
    defaultUnits: 15,
    statusText: "Scheduled",
    badgeStyle: "border-sky-500/30 text-sky-600 bg-sky-500/10",
  },
  {
    key: "5",
    label: "Ending in 5",
    month: "May",
    digits: [5],
    defaultUnits: 12,
    statusText: "Scheduled",
    badgeStyle: "border-border text-muted-foreground bg-muted/40",
  },
  {
    key: "6",
    label: "Ending in 6",
    month: "June",
    digits: [6],
    defaultUnits: 10,
    statusText: "Scheduled",
    badgeStyle: "border-border text-muted-foreground bg-muted/40",
  },
  {
    key: "7",
    label: "Ending in 7",
    month: "July",
    digits: [7],
    defaultUnits: 14,
    statusText: "Scheduled",
    badgeStyle: "border-border text-muted-foreground bg-muted/40",
  },
  {
    key: "8",
    label: "Ending in 8",
    month: "August",
    digits: [8],
    defaultUnits: 11,
    statusText: "Scheduled",
    badgeStyle: "border-border text-muted-foreground bg-muted/40",
  },
  {
    key: "9",
    label: "Ending in 9",
    month: "September",
    digits: [9],
    defaultUnits: 13,
    statusText: "Scheduled",
    badgeStyle: "border-border text-muted-foreground bg-muted/40",
  },
  {
    key: "0",
    label: "Ending in 0",
    month: "October",
    digits: [0],
    defaultUnits: 16,
    statusText: "Scheduled",
    badgeStyle: "border-border text-muted-foreground bg-muted/40",
  },
];

function getPlateEndingDigit(plateNo: string): number | null {
  const digits = plateNo.replace(/\D/g, "");
  if (!digits) return null;
  return Number(digits.slice(-1));
}

export function LtoCycleMatrix({
  vehicles,
  onRenewVehicle,
  onViewProfile,
  isLoading = false,
}: LtoCycleMatrixProps) {
  // Default to expanded row "3" as shown in Figma
  const [expandedRow, setExpandedRow] = useState<string | null>("3");
  const [actionVehicle, setActionVehicle] = useState<VehicleWithDetails | null>(null);

  const toggleRow = (key: string) => {
    setExpandedRow((prev) => (prev === key ? null : key));
  };

  const columns: DataGridColumn<LtoCycleRow>[] = useMemo(
    () => [
      {
        id: "label",
        header: "Plate Ending",
        headerClassName: "w-[36%] sm:w-[26%]",
        className: "w-[36%] sm:w-[26%]",
        cell: (cycle) => {
          const isExpanded = expandedRow === cycle.key;
          return (
            <div className="flex items-center gap-2">
              {isExpanded ? (
                <CaretDown className="size-4 text-primary shrink-0 transition-transform" />
              ) : (
                <CaretRight className="size-4 text-muted-foreground shrink-0 transition-transform" />
              )}
              <span
                className={`font-semibold text-xs sm:text-sm ${
                  isExpanded ? "text-primary" : "text-foreground"
                }`}
              >
                {cycle.label}
              </span>
            </div>
          );
        },
      },
      {
        id: "month",
        header: "Renewal Month",
        headerClassName: "w-[38%] sm:w-[32%]",
        className: "w-[38%] sm:w-[32%]",
        cell: (cycle) => (
          <span
            className={`text-xs sm:text-sm ${
              cycle.key === "3"
                ? "text-primary font-bold"
                : "text-muted-foreground font-medium"
            }`}
          >
            {cycle.month}
          </span>
        ),
      },
      {
        id: "fleetUnits",
        header: "Fleet Units",
        headerClassName: "hidden sm:table-cell w-[20%]",
        className: "hidden sm:table-cell w-[20%]",
        cell: (cycle) => {
          const matchedVehicles = vehicles.filter((v) => {
            const ending = getPlateEndingDigit(v.plateNo);
            return ending !== null && cycle.digits.includes(ending);
          });
          const unitsCount =
            matchedVehicles.length > 0 ? matchedVehicles.length : cycle.defaultUnits;
          return (
            <span className="text-xs sm:text-sm font-medium text-foreground">
              {unitsCount} Units
            </span>
          );
        },
      },
      {
        id: "status",
        header: "Status",
        align: "right",
        headerClassName: "w-[26%] sm:w-[22%] text-right pr-4",
        className: "w-[26%] sm:w-[22%] text-right pr-4",
        cell: (cycle) => (
          <Badge
            variant="outline"
            className={`text-[10px] sm:text-xs font-bold ${cycle.badgeStyle}`}
          >
            {cycle.statusText}
          </Badge>
        ),
      },
    ],
    [vehicles, expandedRow]
  );

  return (
    <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden p-0">
      {/* Card Header */}
      <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="relative size-8 rounded-lg bg-white p-0.5 border border-border shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
            <Image
              src="/images/logos/lto-logo.png"
              alt="Land Transportation Office (LTO)"
              width={28}
              height={28}
              className="size-full object-contain"
            />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-foreground">
              LTO Annual Renewal Cycle Matrix
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Philippine Land Transportation Office plate schedule by last digit
            </p>
          </div>
        </div>

        <Badge variant="outline" className="text-[10px] font-semibold text-muted-foreground">
          Annual Cycles
        </Badge>
      </div>

      {/* Reusable DataGrid (DGV) with Paging Mechanism */}
      <DataGrid<LtoCycleRow>
        data={ALL_LTO_CYCLES}
        columns={columns}
        isLoading={isLoading}
        pageSize={5}
        tableClassName="table-fixed w-full"
        borderless
        hideToolbar
        getRowKey={(row) => row.key}
        expandedRowKey={expandedRow}
        onToggleExpandRow={(key) => toggleRow(String(key))}
        renderExpandedRow={(cycle) => {
          const matchedVehicles = vehicles.filter((v) => {
            const ending = getPlateEndingDigit(v.plateNo);
            return ending !== null && cycle.digits.includes(ending);
          });

          return (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
                  Vehicles Ending in &apos;{cycle.key}&apos; Due for Renewal ({cycle.month.split(" ")[0]}):
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {matchedVehicles.length} Registered Units
                </span>
              </div>

              {matchedVehicles.length === 0 ? (
                <div className="p-3 bg-card border border-border rounded-lg text-xs text-muted-foreground">
                  No active fleet units ending in digit &apos;{cycle.key}&apos; found.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {matchedVehicles.map((v) => (
                    <div
                      key={v.id}
                      onClick={() => setActionVehicle(v)}
                      className="p-3 bg-card border border-border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-primary/50 hover:bg-muted/30 transition-all shadow-2xs cursor-pointer group"
                    >
                      <div className="flex items-start sm:items-center gap-3">
                        <Badge
                          variant="secondary"
                          className="font-mono text-xs font-bold text-primary bg-primary/10 border-primary/20 shrink-0"
                        >
                          {v.plateNo}
                        </Badge>
                        <div>
                          <p className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                            {v.brand} {v.model}{" "}
                            <span className="font-normal text-muted-foreground">
                              ({v.assignedOffice || "Provincial Fleet"})
                            </span>
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                            <span>Created: {formatDate(v.createdAt)}</span>
                            <span>•</span>
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              {v.latestRegistration?.remarks ||
                                "Scheduled for annual registration inspection"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewProfile(v);
                          }}
                          className="h-8 px-2.5 text-xs font-semibold cursor-pointer"
                        >
                          Profile
                        </Button>
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRenewVehicle(v);
                          }}
                          className="h-8 px-3 text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
                        >
                          Renew Now
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }}
      />

      {/* Action Options Dialog for Matched Vehicle */}
      {actionVehicle && (
        <Dialog
          open={Boolean(actionVehicle)}
          onOpenChange={(open) => {
            if (!open) setActionVehicle(null);
          }}
        >
          <DialogContent className="w-full sm:max-w-md p-0 overflow-hidden border border-border shadow-xl flex flex-col gap-0 max-h-[85vh]">
            <DialogHeader className="p-5 pr-14 pb-4 border-b border-border bg-muted/20 w-full min-w-0 shrink-0">
              <div className="flex items-center gap-3 w-full min-w-0">
                <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                  <Sliders className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <DialogTitle className="text-base font-bold text-foreground truncate">
                    {actionVehicle.plateNo} — Renewal Actions
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5 truncate">
                    {actionVehicle.brand} {actionVehicle.model} • {actionVehicle.assignedOffice || "Provincial Fleet"}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="p-4 space-y-2 overflow-y-auto flex-1 min-w-0">
              <button
                type="button"
                onClick={() => {
                  const target = actionVehicle;
                  setActionVehicle(null);
                  onViewProfile(target);
                }}
                className="w-full group text-left p-3 rounded-xl border border-border bg-card hover:bg-muted/50 hover:border-primary/40 text-foreground transition-all flex items-center justify-between gap-3 cursor-pointer min-w-0"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="size-9 rounded-lg bg-muted border border-border text-foreground flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary transition-colors">
                    <Eye className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-foreground group-hover:text-primary truncate leading-tight">
                      View Vehicle Profile
                    </p>
                    <p className="text-[11px] text-muted-foreground line-clamp-1 leading-tight">
                      Inspect full specifications, current odometer, and registration credentials.
                    </p>
                  </div>
                </div>
                <CaretRight className="size-4 text-muted-foreground group-hover:text-primary shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = actionVehicle;
                  setActionVehicle(null);
                  onRenewVehicle(target);
                }}
                className="w-full group text-left p-3 rounded-xl border border-border bg-card hover:bg-muted/50 hover:border-primary/40 text-foreground transition-all flex items-center justify-between gap-3 cursor-pointer min-w-0"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="size-9 rounded-lg bg-muted border border-border text-foreground flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary transition-colors">
                    <SealCheck className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-foreground group-hover:text-primary truncate leading-tight">
                      Renew LTO Registration Now
                    </p>
                    <p className="text-[11px] text-muted-foreground line-clamp-1 leading-tight">
                      Record official receipt, certificate of registration, or disbursement voucher.
                    </p>
                  </div>
                </div>
                <CaretRight className="size-4 text-muted-foreground group-hover:text-primary shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>

            <DialogFooter className="p-4 pt-3 border-t border-border bg-muted/10 shrink-0 w-full flex items-center justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActionVehicle(null)}
                className="w-full sm:w-auto h-8 px-4 text-xs font-semibold cursor-pointer shrink-0"
              >
                Cancel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
