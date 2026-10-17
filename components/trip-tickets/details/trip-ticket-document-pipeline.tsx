"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  GasPump,
  CheckCircle,
  Clock,
  ArrowSquareOut,
  CircleNotch,
  CaretLeft,
  CaretRight,
  FloppyDisk,
} from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/toast";
import { cn } from "cn";
import { FileUpload } from "@/components/shared/file-upload";
import { saveTripTicketDocumentAction } from "@/actions/trip-ticket.actions";
import type { TripTicketDocuments, TripRequestType } from "@/types/trip-ticket.types";

interface TripTicketDocumentPipelineProps {
  identifier: string;
  documents: TripTicketDocuments;
  requestType?: TripRequestType;
  ticketStatus?: string | null;
  requestStatus?: string | null;
}

type DocumentStageKey = "travel_order" | "ris";

interface StageConfig {
  key: DocumentStageKey;
  label: string;
  shortLabel: string;
  tag: string;
  icon: typeof FileText;
  description: string;
  numberLabel: string;
  numberPlaceholder: string;
  currentNumber: string;
  fileId: number | null | undefined;
  fileName: string | null | undefined;
  fileUrl: string | null | undefined;
}

export function TripTicketDocumentPipeline({
  identifier,
  documents,
}: TripTicketDocumentPipelineProps) {
  const router = useRouter();

  // Local form state for each stage (numbers and files)
  const [activeStageKey, setActiveStageKey] = useState<DocumentStageKey>("travel_order");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Stage numbers state
  const [travelOrderNo, setTravelOrderNo] = useState(documents.travelOrderNo || "");
  const [risNumber, setRisNumber] = useState(documents.risNumber || "");

  // Staged files state (newly selected in UI)
  const [travelOrderFile, setTravelOrderFile] = useState<File | null>(null);
  const [risFile, setRisFile] = useState<File | null>(null);

  // Stages configuration: Strictly Travel Order and RIS only
  const stages: StageConfig[] = [
    {
      key: "travel_order",
      label: "1. Travel Order (TO)",
      shortLabel: "Travel Order",
      tag: "Pre-Dispatch Authorization",
      icon: FileText,
      description:
        "Official Travel Order authorized and signed by the requesting office head or Governor/Provincial Administrator approving the official travel.",
      numberLabel: "Travel Order / Memo Number",
      numberPlaceholder: "e.g. TO-2026-0412",
      currentNumber: travelOrderNo,
      fileId: documents.travelOrderFileId,
      fileName: documents.travelOrderFileName,
      fileUrl: documents.travelOrderFileUrl,
    },
    {
      key: "ris",
      label: "2. Requisition & Issue Slip (RIS)",
      shortLabel: "RIS Issuance Slip",
      tag: "Fuel Depot Warehouse Authorization",
      icon: GasPump,
      description:
        "Warehouse fuel withdrawal slip (RIS) authorizing fuel depot release of liters, approved by the PGSO Supply Officer and Motorpool Keeper.",
      numberLabel: "Provincial RIS Control Number",
      numberPlaceholder: "e.g. RIS-2026-0891",
      currentNumber: risNumber,
      fileId: documents.risFileId,
      fileName: documents.risFileName,
      fileUrl: documents.risFileUrl,
    },
  ];

  // Calculate live completion metrics
  const getStageStatus = (stage: StageConfig) => {
    let hasNo = false;
    let hasFl = false;

    if (stage.key === "travel_order") {
      hasNo = Boolean(travelOrderNo.trim());
      hasFl = Boolean(travelOrderFile || documents.travelOrderFileId);
    } else if (stage.key === "ris") {
      hasNo = Boolean(risNumber.trim());
      hasFl = Boolean(risFile || documents.risFileId);
    }

    if (hasNo && hasFl) return "complete";
    if (hasNo || hasFl) return "partial";
    return "pending";
  };

  const completedCount = stages.filter((s) => getStageStatus(s) === "complete").length;
  const partialCount = stages.filter((s) => getStageStatus(s) === "partial").length;
  const isAllComplete = completedCount === stages.length;

  const currentStageIndex = stages.findIndex((s) => s.key === activeStageKey);
  const activeStage = stages[currentStageIndex] || stages[0];

  // Save active stage handler
  async function handleSaveCurrentStage() {
    setIsSubmitting(true);
    const toastId = toast.loading(`Saving ${activeStage.shortLabel}...`, {
      description: `Updating document control records for ${identifier}...`,
    });

    try {
      const formData = new FormData();
      formData.set("identifier", identifier);
      formData.set("stage", activeStage.key);

      if (activeStage.key === "travel_order") {
        formData.set("documentNo", travelOrderNo.trim());
        if (travelOrderFile) formData.set("documentFile", travelOrderFile);
      } else if (activeStage.key === "ris") {
        formData.set("documentNo", risNumber.trim());
        if (risFile) formData.set("documentFile", risFile);
      }

      const result = await saveTripTicketDocumentAction(formData);

      toast.dismiss(toastId);
      if (!result.success) {
        toast.error("Failed to update document", {
          description: result.error || "Please verify the information provided.",
        });
        return;
      }

      toast.success(`${activeStage.shortLabel} Saved!`, {
        description: "Document number and attachment recorded to provincial audit system.",
      });

      router.refresh();
    } catch (err: unknown) {
      console.error("Document update error:", err);
      toast.dismiss(toastId);
      toast.error("System Error", {
        description:
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while saving the document.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-6 shadow-xs">
      {/* Pipeline Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <FileText className="size-4" />
            </span>
            <h3 className="font-bold text-sm sm:text-base text-foreground tracking-tight">
              Mission Document Pipeline (Progressive Upload)
            </h3>
          </div>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Attach the required Travel Order and Requisition &amp; Issue Slip (RIS) in any order.
            Both official control numbers and scanned files are verified for COA audit compliance.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge
            variant="outline"
            className={cn(
              "text-xs font-bold px-3 py-1 gap-1.5",
              isAllComplete
                ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
                : partialCount > 0
                ? "border-amber-500/30 text-amber-600 bg-amber-500/10"
                : "border-border text-muted-foreground bg-muted/20"
            )}
          >
            {isAllComplete ? (
              <>
                <CheckCircle className="size-3.5" />
                All {stages.length} Documents Attached
              </>
            ) : (
              <>
                <Clock className="size-3.5" />
                {completedCount} of {stages.length} Documents Ready
              </>
            )}
          </Badge>
        </div>
      </div>

      {/* Stage Selector Grid Tabs - 2 stages only */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-muted-foreground block">
          Select Document Stage to View / Update (Click Any in Any Order):
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {stages.map((stage) => {
            const Icon = stage.icon;
            const status = getStageStatus(stage);
            const isActive = stage.key === activeStageKey;

            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => setActiveStageKey(stage.key)}
                className={cn(
                  "p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-all cursor-pointer select-none",
                  isActive
                    ? "border-primary bg-primary/10 text-primary font-bold shadow-xs ring-1 ring-primary/30"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                )}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className="p-1.5 rounded-lg bg-background/80 shrink-0">
                    <Icon className="size-4 text-primary" />
                  </span>
                  {status === "complete" ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5"
                    >
                      ✓ Ready
                    </Badge>
                  ) : status === "partial" ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold border-amber-500/30 text-amber-600 bg-amber-500/10 px-1.5 py-0.5"
                    >
                      Incomplete
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-medium border-border text-muted-foreground bg-muted/20 px-1.5 py-0.5"
                    >
                      Pending
                    </Badge>
                  )}
                </div>

                <div>
                  <span className="text-xs font-semibold block text-foreground truncate">
                    {stage.shortLabel}
                  </span>
                  <span className="text-[11px] text-muted-foreground truncate block font-mono">
                    {stage.currentNumber ? stage.currentNumber : "No record"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Stage Detail & Upload Card */}
      <div className="p-4 sm:p-5 rounded-xl border border-border bg-muted/20 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-card border border-border text-primary shadow-2xs">
              <activeStage.icon className="size-4" />
            </span>
            <div>
              <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                {activeStage.label}
                <Badge variant="outline" className="text-[10px] font-normal border-border">
                  {activeStage.tag}
                </Badge>
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl leading-relaxed">
                {activeStage.description}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {getStageStatus(activeStage) === "complete" ? (
              <Badge
                variant="outline"
                className="text-xs font-bold border-emerald-500/30 text-emerald-600 bg-emerald-500/10 gap-1 px-2.5 py-1"
              >
                <CheckCircle className="size-3.5" />
                Verified &amp; Attached
              </Badge>
            ) : getStageStatus(activeStage) === "partial" ? (
              <Badge
                variant="outline"
                className="text-xs font-bold border-amber-500/30 text-amber-600 bg-amber-500/10 gap-1 px-2.5 py-1"
              >
                <Clock className="size-3.5" />
                Requires File or Number
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-xs font-medium border-border text-muted-foreground bg-muted/30 px-2.5 py-1"
              >
                Not Yet Uploaded
              </Badge>
            )}
          </div>
        </div>

        {/* Input Form Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Left Column: Document Number */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-foreground flex items-center gap-1">
              {activeStage.numberLabel} <span className="text-destructive">*</span>
            </label>

            {activeStage.key === "travel_order" && (
              <Input
                value={travelOrderNo}
                onChange={(e) => setTravelOrderNo(e.target.value)}
                placeholder={activeStage.numberPlaceholder}
                className="font-mono text-sm"
              />
            )}

            {activeStage.key === "ris" && (
              <Input
                value={risNumber}
                onChange={(e) => setRisNumber(e.target.value)}
                placeholder={activeStage.numberPlaceholder}
                className="font-mono text-sm"
              />
            )}

            <div className="p-3 rounded-lg border border-border bg-card space-y-1 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground block">Audit Reference Guidance:</span>
              <p className="leading-relaxed">
                Enter the exact control number stamped on the official hardcopy slip. This number ties
                the audit ledger in PGSO fleet records to provincial accounting records.
              </p>
            </div>
          </div>

          {/* Right Column: Scanned File Attachment */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-foreground block">
              Digital Scanned Document (PDF / JPG / PNG)
            </label>

            {/* Existing file preview if available */}
            {activeStage.fileUrl && (
              <div className="p-3 rounded-xl border border-border bg-card flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                    <FileText className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-foreground truncate block">
                      {activeStage.fileName || `${activeStage.shortLabel} Attached`}
                    </span>
                    <span className="text-[11px] text-muted-foreground block">
                      Verified attachment on server
                    </span>
                  </div>
                </div>

                <a
                  href={activeStage.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-semibold text-primary transition-colors shrink-0"
                >
                  <span>View</span>
                  <ArrowSquareOut className="size-3.5" />
                </a>
              </div>
            )}

            {/* Upload input */}
            <FileUpload
              onChange={(file) => {
                if (activeStage.key === "travel_order") setTravelOrderFile(file);
                else if (activeStage.key === "ris") setRisFile(file);
              }}
              value={activeStage.key === "travel_order" ? travelOrderFile : risFile}
              fileType="document"
              accept=".pdf,.jpg,.jpeg,.png"
              label={activeStage.fileId ? "Replace Attached File" : "Choose File to Upload"}
              helperText="Upload scanned or photographed slip. Max 25MB."
            />
          </div>
        </div>

        {/* Action Buttons Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border/60">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentStageIndex === 0}
              onClick={() => {
                if (currentStageIndex > 0) {
                  setActiveStageKey(stages[currentStageIndex - 1].key);
                }
              }}
              className="text-xs h-9 cursor-pointer"
            >
              <CaretLeft className="size-3.5 mr-1" />
              Previous Document
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentStageIndex === stages.length - 1}
              onClick={() => {
                if (currentStageIndex < stages.length - 1) {
                  setActiveStageKey(stages[currentStageIndex + 1].key);
                }
              }}
              className="text-xs h-9 cursor-pointer"
            >
              Next Document
              <CaretRight className="size-3.5 ml-1" />
            </Button>
          </div>

          <Button
            type="button"
            onClick={handleSaveCurrentStage}
            disabled={isSubmitting}
            className="h-9 px-4 text-xs font-semibold cursor-pointer gap-2"
          >
            {isSubmitting ? (
              <>
                <CircleNotch className="size-3.5 animate-spin" />
                Saving Document...
              </>
            ) : (
              <>
                <FloppyDisk className="size-3.5" />
                Save &amp; Update {activeStage.shortLabel}
              </>
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
}
