"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  FileText,
  Image as ImageIcon,
  Receipt,
  CheckCircle2,
  Wrench,
  ExternalLink,
  MapPin,
  Car,
  UserCheck,
  Maximize2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IncidentDetailsBreadcrumb } from "./incident-details-breadcrumb";
import { IncidentDetailsHeader } from "./incident-details-header";
import { ApproveGsisFundDialog } from "./approve-gsis-fund-dialog";
import { CompleteRepairDialog } from "./complete-repair-dialog";
import type { IncidentRecordWithDetails } from "@/types/incident.types";

interface IncidentDetailsPageViewProps {
  record: IncidentRecordWithDetails;
}

export function IncidentDetailsPageView({ record }: IncidentDetailsPageViewProps) {
  const router = useRouter();
  const [isGsisFundDialogOpen, setIsGsisFundDialogOpen] = useState(false);
  const [isRepairDialogOpen, setIsRepairDialogOpen] = useState(false);

  function handleSuccess() {
    router.refresh();
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* 1. Breadcrumb Navigation */}
      <IncidentDetailsBreadcrumb incidentNumber={record.incidentNumber} />

      {/* 2. Top Header & Action Controls */}
      <IncidentDetailsHeader
        record={record}
        onApproveGsisFund={() => setIsGsisFundDialogOpen(true)}
        onCompleteRepair={() => setIsRepairDialogOpen(true)}
      />

      {/* 3. Progressive Workflow Status Visualizer */}
      <div className="p-4 rounded-xl border border-border bg-card shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3 mb-4">
          <span className="text-xs font-bold text-foreground uppercase tracking-wider">
            Progressive Workflow Status
          </span>
          <span className="text-xs text-muted-foreground">
            Current Stage:{" "}
            <span className="font-semibold text-foreground">
              {record.status === "repaired"
                ? "Stage 3 — Shop Repaired & Fleet Restored"
                : record.status === "under_repair"
                ? "Stage 2 — GSIS Fund Released & Under Active Repair"
                : "Stage 1 — For GSIS Insurance Approval & Auditing"}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Stage 1 Block */}
          <div
            className={`p-3 rounded-lg border text-xs space-y-1 ${
              record.status === "for_gsis_approval"
                ? "border-blue-500 bg-blue-500/10 text-foreground"
                : "border-emerald-500/30 bg-emerald-500/5 text-foreground"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-[11px] uppercase tracking-wide">
                Stage 1: Filing & GSIS Auditing
              </span>
              <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Police blotter, damage evidence, and driver details logged.
            </p>
          </div>

          {/* Stage 2 Block */}
          <div
            className={`p-3 rounded-lg border text-xs space-y-1 ${
              record.status === "under_repair"
                ? "border-amber-500 bg-amber-500/10 text-foreground"
                : record.status === "repaired"
                ? "border-emerald-500/30 bg-emerald-500/5 text-foreground"
                : "border-border bg-muted/20 text-muted-foreground"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-[11px] uppercase tracking-wide">
                Stage 2: GSIS Fund & Repair
              </span>
              {record.status === "repaired" ? (
                <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : record.status === "under_repair" ? (
                <Wrench className="size-3.5 text-amber-500 animate-pulse" />
              ) : (
                <span className="text-[10px] text-muted-foreground">Pending</span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {record.gsisFundAmount
                ? `Fund approved: ${record.gsisFundAmount} (OR: ${record.gsisCheckOrNo || "Recorded"})`
                : "Awaiting GSIS auditing evaluation and disbursement."}
            </p>
          </div>

          {/* Stage 3 Block */}
          <div
            className={`p-3 rounded-lg border text-xs space-y-1 ${
              record.status === "repaired"
                ? "border-emerald-500 bg-emerald-500/10 text-foreground"
                : "border-border bg-muted/20 text-muted-foreground"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-[11px] uppercase tracking-wide">
                Stage 3: Shop OR & Certification
              </span>
              {record.status === "repaired" ? (
                <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <span className="text-[10px] text-muted-foreground">Pending</span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {record.status === "repaired"
                ? `Repaired at ${record.repairShop || "Shop"} (Cost: ${record.repairCost || "Recorded"})`
                : "Shop Official Receipt required once physical repair is done."}
            </p>
          </div>
        </div>
      </div>

      {/* 4. Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Narrative, Damage Evidence, Backing Documents (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Circumstances & Narrative */}
          <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                <span>Incident Circumstances & Narrative</span>
              </h3>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="size-3.5 text-muted-foreground" />
                <span className="font-medium text-foreground">{record.location}</span>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-border bg-muted/15 text-xs sm:text-sm leading-relaxed text-foreground whitespace-pre-line">
              {record.description}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              <div className="p-2.5 rounded-lg border border-border bg-background">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  Incident Type
                </span>
                <span className="font-medium text-foreground mt-0.5 block">
                  {record.incidentType}
                </span>
              </div>
              <div className="p-2.5 rounded-lg border border-border bg-background">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  Date & Time
                </span>
                <span className="font-medium text-foreground mt-0.5 block">
                  {record.incidentDate} {record.incidentTime ? `• ${record.incidentTime}` : ""}
                </span>
              </div>
              <div className="p-2.5 rounded-lg border border-border bg-background">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  Initial Cost Estimate
                </span>
                <span className="font-mono font-medium text-foreground mt-0.5 block">
                  {record.gsisFundAmount || "Pending evaluation"}
                </span>
              </div>
            </div>
          </div>

          {/* Photographic Evidence Gallery */}
          <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <ImageIcon className="size-4 text-amber-500" />
                <span>Physical Damage Photographic Evidence</span>
              </h3>
              <span className="text-xs text-muted-foreground">
                Verified high-resolution damage capture
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {record.damageImageUrl ? (
                <div className="space-y-1.5">
                  <div className="relative w-full h-56 rounded-lg overflow-hidden border border-border bg-black/90 group">
                    <Image
                      src={record.damageImageUrl}
                      alt="Primary Damage Angle"
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 100vw, 50vw"
                      className="object-contain"
                    />
                    <a
                      href={record.damageImageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold gap-1.5"
                    >
                      <Maximize2 className="size-4" />
                      <span>View Full Resolution</span>
                    </a>
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground block text-center">
                    Primary Damage Angle (Angle #1)
                  </span>
                </div>
              ) : (
                <div className="h-56 rounded-lg border border-dashed border-border flex items-center justify-center text-xs text-muted-foreground">
                  No primary damage photo recorded
                </div>
              )}

              {record.damageImage2Url ? (
                <div className="space-y-1.5">
                  <div className="relative w-full h-56 rounded-lg overflow-hidden border border-border bg-black/90 group">
                    <Image
                      src={record.damageImage2Url}
                      alt="Secondary Damage Angle"
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 100vw, 50vw"
                      className="object-contain"
                    />
                    <a
                      href={record.damageImage2Url}
                      target="_blank"
                      rel="noreferrer"
                      className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold gap-1.5"
                    >
                      <Maximize2 className="size-4" />
                      <span>View Full Resolution</span>
                    </a>
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground block text-center">
                    Secondary Damage Angle (Angle #2)
                  </span>
                </div>
              ) : (
                <div className="h-56 rounded-lg border border-dashed border-border flex flex-col items-center justify-center text-xs text-muted-foreground p-4 text-center">
                  <ImageIcon className="size-6 mb-1 text-muted-foreground/50" />
                  <span>No secondary damage photograph attached</span>
                </div>
              )}
            </div>
          </div>

          {/* Blotter & Backing Document Card */}
          <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <FileText className="size-4 text-primary" />
              <span>Police Blotter & Driver Affidavit Documentation</span>
            </h3>

            {record.reportFileUrl ? (
              <div className="p-3.5 rounded-lg border border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <FileText className="size-5 text-primary" />
                  </div>
                  <div className="truncate">
                    <span className="text-xs font-semibold text-foreground block truncate">
                      Police Blotter / Driver Affidavit Backing File
                    </span>
                    <span className="text-[11px] text-muted-foreground font-mono block truncate">
                      {record.reportFileName || "Incident-Report-Document.pdf"}
                    </span>
                  </div>
                </div>

                <a
                  href={record.reportFileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors gap-2 shrink-0"
                >
                  <ExternalLink className="size-3.5" />
                  <span>Inspect Document</span>
                </a>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No police blotter document attached to this incident record.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Vehicle Details & Progressive Official Receipts (1 Col) */}
        <div className="space-y-6">
          {/* Affected Vehicle Profile Card */}
          <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Car className="size-4 text-primary" />
                <span>Affected Fleet Unit</span>
              </h3>
              <Link href={`/vehicles/${record.chassisNo}`}>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 p-1">
                  <span>Profile</span>
                  <ExternalLink className="size-3" />
                </Button>
              </Link>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  Plate Number
                </span>
                <span className="font-mono font-bold text-sm text-foreground block mt-0.5">
                  {record.plateNo}
                </span>
                <span className="text-xs text-muted-foreground block">
                  {record.vehicleName}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  Assigned Office
                </span>
                <span className="font-medium text-foreground block mt-0.5">
                  {record.assignedOffice}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  Chassis / Engine Number
                </span>
                <span className="font-mono text-xs text-foreground block mt-0.5">
                  {record.chassisNo}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  Drivers Involved
                </span>
                <span className="font-medium text-foreground block mt-0.5">
                  {record.driverName}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  Reporting Officer
                </span>
                <span className="font-medium text-foreground flex items-center gap-1.5 mt-0.5">
                  <UserCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{record.reportedBy}</span>
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">
                  GSIS Policy No.
                </span>
                <span className="font-mono font-semibold text-primary block mt-0.5">
                  {record.policyNo}
                </span>
              </div>
            </div>
          </div>

          {/* Stage 2 Card: GSIS Fund & Official Receipt */}
          <div className="p-4 sm:p-6 rounded-xl border border-blue-500/30 bg-blue-500/5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-blue-500/20 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Receipt className="size-4" />
                <span>Stage 2: GSIS Insurance Fund & OR</span>
              </h3>
              {record.status === "for_gsis_approval" && (
                <Badge variant="outline" className="text-[10px] border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  Pending
                </Badge>
              )}
            </div>

            {record.gsisFundAmount || record.gsisReceiptFileUrl ? (
              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[10px] text-muted-foreground block">Disbursement Release Date</span>
                  <span className="font-semibold text-foreground">{record.gsisApprovalDate || "—"}</span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block">Approved Fund Amount</span>
                  <span className="font-semibold font-mono text-blue-600 dark:text-blue-400 text-sm">
                    {record.gsisFundAmount}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block">Check / OR No.</span>
                  <span className="font-mono font-bold text-foreground">
                    {record.gsisCheckOrNo || "—"}
                  </span>
                </div>

                {record.gsisRemarks && (
                  <div className="p-2.5 rounded-lg bg-background border border-border text-xs text-foreground">
                    <span className="text-[10px] font-semibold text-muted-foreground block mb-0.5">
                      GSIS Auditing Notes
                    </span>
                    {record.gsisRemarks}
                  </div>
                )}

                {record.gsisReceiptFileUrl && (
                  <div className="pt-1">
                    <a
                      href={record.gsisReceiptFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center h-8 px-3 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:bg-muted/50 transition-colors gap-1.5 w-full"
                    >
                      <Receipt className="size-3 text-blue-600" />
                      <span>View GSIS Official Receipt</span>
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Claim is currently under GSIS insurance evaluation. When GSIS issues the repair disbursement voucher or OR, click below to record the fund.
                </p>
                <Button
                  size="sm"
                  onClick={() => setIsGsisFundDialogOpen(true)}
                  className="w-full text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
                >
                  <Receipt className="size-3.5" />
                  <span>Record GSIS Fund (OR)</span>
                </Button>
              </div>
            )}
          </div>

          {/* Stage 3 Card: Shop Repair Resolution & Official Receipt */}
          <div
            className={`p-4 sm:p-6 rounded-xl border shadow-2xs space-y-3 ${
              record.status === "repaired"
                ? "border-emerald-500/30 bg-emerald-500/5"
                : "border-border bg-card"
            }`}
          >
            <div
              className={`flex items-center justify-between border-b pb-2 ${
                record.status === "repaired"
                  ? "border-emerald-500/20"
                  : "border-border"
              }`}
            >
              <h3
                className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  record.status === "repaired"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-foreground"
                }`}
              >
                <CheckCircle2 className="size-4" />
                <span>Stage 3: Shop Repair & Final OR</span>
              </h3>
              {record.status === "under_repair" && (
                <Badge variant="outline" className="text-[10px] border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  In Repair
                </Badge>
              )}
            </div>

            {record.status === "repaired" ? (
              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[10px] text-muted-foreground block">Completion Date</span>
                  <span className="font-semibold text-foreground">{record.repairedDate}</span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block">Repair Facility</span>
                  <span className="font-semibold text-foreground">{record.repairShop}</span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block">Shop Invoice / OR No.</span>
                  <span className="font-mono font-bold text-foreground">
                    {record.repairInvoiceNo}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block">Actual Repair Cost</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    {record.repairCost}
                  </span>
                </div>

                {record.resolutionRemarks && (
                  <div className="p-2.5 rounded-lg bg-background border border-border text-xs text-foreground">
                    <span className="text-[10px] font-semibold text-muted-foreground block mb-0.5">
                      Certification Remarks
                    </span>
                    {record.resolutionRemarks}
                  </div>
                )}

                <div className="flex flex-col gap-1.5 pt-1">
                  {record.repairReceiptFileUrl && (
                    <a
                      href={record.repairReceiptFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center h-8 px-3 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:bg-muted/50 transition-colors gap-1.5 w-full"
                    >
                      <Receipt className="size-3 text-emerald-600" />
                      <span>View Shop Official Receipt</span>
                    </a>
                  )}
                  {record.completionDocFileUrl && (
                    <a
                      href={record.completionDocFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center h-8 px-3 rounded-lg border border-border bg-background text-xs font-medium text-foreground hover:bg-muted/50 transition-colors gap-1.5 w-full"
                    >
                      <FileText className="size-3 text-primary" />
                      <span>View Completion Certificate</span>
                    </a>
                  )}
                </div>
              </div>
            ) : record.status === "under_repair" ? (
              <div className="space-y-2.5">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Vehicle is currently undergoing repair. Once mechanical work is complete, submit the Shop Official Receipt (OR) to restore the unit to active service.
                </p>
                <Button
                  size="sm"
                  onClick={() => setIsRepairDialogOpen(true)}
                  className="w-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                >
                  <Wrench className="size-3.5" />
                  <span>Submit Shop OR & Restore</span>
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Shop repair and final receipt liquidation will become active after Stage 2 GSIS fund approval.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Stage 2 Action Dialog */}
      <ApproveGsisFundDialog
        isOpen={isGsisFundDialogOpen}
        onClose={() => setIsGsisFundDialogOpen(false)}
        target={record}
        onSuccess={handleSuccess}
      />

      {/* Stage 3 Action Dialog */}
      <CompleteRepairDialog
        isOpen={isRepairDialogOpen}
        onClose={() => setIsRepairDialogOpen(false)}
        target={record}
        onSuccess={handleSuccess}
      />
    </div>
  );
}
