"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Plus,
  ShieldCheck,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { IncidentKpis } from "./incident-kpis";
import { InsuredVehiclesTable } from "./insured-vehicles-table";
import { IncidentRecordsTable } from "./incident-records-table";
import { ApproveGsisFundDialog } from "./approve-gsis-fund-dialog";
import { CompleteRepairDialog } from "./complete-repair-dialog";
import type {
  InsuredVehicleWithIncident,
  IncidentRecordWithDetails,
  IncidentKpiStats,
} from "@/types/incident.types";

interface IncidentReportsPageViewProps {
  vehicles: InsuredVehicleWithIncident[];
  records: IncidentRecordWithDetails[];
  stats: IncidentKpiStats;
  drivers: Array<{ id: number; fullName: string; licenseNo: string | null }>;
  currentUserName: string;
  isLoading?: boolean;
}

export function IncidentReportsPageView({
  vehicles,
  records,
  stats,
  isLoading = false,
}: IncidentReportsPageViewProps) {
  const router = useRouter();
  // DGV of incident reports is primary and lists active under repair & GSIS auditing
  const [activeTab, setActiveTab] = useState<"incidents" | "insured">("incidents");

  // Stage 2: GSIS Fund & Official Receipt Dialog (quick action from table)
  const [isGsisFundDialogOpen, setIsGsisFundDialogOpen] = useState(false);
  const [targetForGsisFund, setTargetForGsisFund] = useState<
    InsuredVehicleWithIncident | IncidentRecordWithDetails | null
  >(null);

  // Stage 3: Shop Repair & Shop Official Receipt Dialog (quick action from table)
  const [isRepairDialogOpen, setIsRepairDialogOpen] = useState(false);
  const [targetForRepair, setTargetForRepair] = useState<
    InsuredVehicleWithIncident | IncidentRecordWithDetails | null
  >(null);

  function handleOpenGsisFundDialog(
    target: InsuredVehicleWithIncident | IncidentRecordWithDetails
  ) {
    setTargetForGsisFund(target);
    setIsGsisFundDialogOpen(true);
  }

  function handleOpenRepairDialog(
    target: InsuredVehicleWithIncident | IncidentRecordWithDetails
  ) {
    setTargetForRepair(target);
    setIsRepairDialogOpen(true);
  }

  function handleViewIncidentDetails(record: IncidentRecordWithDetails) {
    router.push(`/incident-reports/${record.id}`);
  }

  function handleFileIncidentForVehicle(vehicle: InsuredVehicleWithIncident) {
    router.push(`/incident-reports/new?vehicleId=${vehicle.id}`);
  }

  function handleViewIncidentHistory(vehicle: InsuredVehicleWithIncident) {
    if (vehicle.activeIncidentId) {
      router.push(`/incident-reports/${vehicle.activeIncidentId}`);
    } else {
      setActiveTab("incidents");
    }
  }

  function handleRefresh() {
    router.refresh();
  }

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header with Title and File Incident Button (Navigates to Dedicated Page) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
            <AlertTriangle className="size-5 sm:size-6 text-amber-600 dark:text-amber-400" />
            <span>Incident Report & Repair Verification</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            3-Stage Progressive Workflow: (1) GSIS Auditing Review &rarr; (2) GSIS Fund Release & Under Repair &rarr; (3) Shop Repair Official Receipt & Usable Again.
          </p>
        </div>

        <Link href="/incident-reports/new">
          <Button
            className="font-semibold text-xs sm:text-sm bg-amber-600 hover:bg-amber-700 text-white gap-2 shadow-xs shrink-0 cursor-pointer"
          >
            <Plus className="size-4" />
            <span>Filing Incident Report</span>
          </Button>
        </Link>
      </div>

      {/* 2. KPI Summary Cards */}
      <IncidentKpis stats={stats} isLoading={isLoading} />

      {/* 3. Section Tabs: Active Incident Queue vs Insured Fleet Coverage */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("incidents")}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === "incidents"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
            }`}
          >
            <FileText className="size-4" />
            <span>Active Incident Claims ({records.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("insured")}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === "insured"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
            }`}
          >
            <ShieldCheck className="size-4" />
            <span>Insured Fleet Coverage ({vehicles.length})</span>
          </button>
        </div>

        {/* Tab 1: Incident Records DGV (Only Under Repair & In GSIS Insurance Process) */}
        {activeTab === "incidents" && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-muted-foreground gap-1.5 bg-muted/20 p-2.5 rounded-lg border border-border">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <span className="size-2 rounded-full bg-amber-500 animate-pulse" />
                Active Queue: Listing only vehicles under repair or in insurance process (GSIS approval).
              </span>
              <span>
                {stats?.forGsisApprovalCount ?? 0} in GSIS auditing • {stats?.underRepairCount ?? 0} under active repair
              </span>
            </div>

            <IncidentRecordsTable
              records={records}
              isLoading={isLoading}
              onViewDetails={handleViewIncidentDetails}
              onApproveGsisFund={handleOpenGsisFundDialog}
              onCompleteRepair={handleOpenRepairDialog}
            />
          </div>
        )}

        {/* Tab 2: Insured Vehicles DGV */}
        {activeTab === "insured" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground bg-muted/20 p-2.5 rounded-lg border border-border">
              <span>
                Displaying all fleet vehicles currently covered under active GSIS policy insurance.
              </span>
              <span className="font-medium text-foreground">
                {vehicles.filter((v) => v.status === "under_repair" || v.hasActiveIncident).length} unit(s) with active claims
              </span>
            </div>

            <InsuredVehiclesTable
              vehicles={vehicles}
              isLoading={isLoading}
              onFileIncident={handleFileIncidentForVehicle}
              onApproveGsisFund={handleOpenGsisFundDialog}
              onCompleteRepair={handleOpenRepairDialog}
              onViewIncidentHistory={handleViewIncidentHistory}
            />
          </div>
        )}
      </div>

      {/* Quick Stage 2 Dialog: GSIS Fund Release & Official Receipt */}
      <ApproveGsisFundDialog
        isOpen={isGsisFundDialogOpen}
        onClose={() => {
          setIsGsisFundDialogOpen(false);
          setTargetForGsisFund(null);
        }}
        target={targetForGsisFund}
        onSuccess={handleRefresh}
      />

      {/* Quick Stage 3 Dialog: Shop Repair Completion & Shop Official Receipt */}
      <CompleteRepairDialog
        isOpen={isRepairDialogOpen}
        onClose={() => {
          setIsRepairDialogOpen(false);
          setTargetForRepair(null);
        }}
        target={targetForRepair}
        onSuccess={handleRefresh}
      />
    </div>
  );
}
