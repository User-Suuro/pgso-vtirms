"use client";

import { useState } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import { submitFollowUpTravelOrderAction } from "@/actions/trip-ticket.actions";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";

interface FollowUpToCardProps {
  tripRequestId: number;
  currentTravelOrderNo?: string | null;
  onSuccess: () => void;
}

export function FollowUpToCard({
  tripRequestId,
  currentTravelOrderNo,
  onSuccess,
}: FollowUpToCardProps) {
  const [toNo, setToNo] = useState(
    currentTravelOrderNo && currentTravelOrderNo !== "EMERGENCY-DISPATCH-PENDING"
      ? currentTravelOrderNo
      : ""
  );
  const [uploadedScan, setUploadedScan] = useState<UploadedScanMeta | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!toNo.trim() || toNo.trim().length < 3) {
      toast.error("Enter official Follow-Up Travel Order number");
      return;
    }

    try {
      setIsSaving(true);
      const res = await submitFollowUpTravelOrderAction({
        tripRequestId,
        travelOrderNo: toNo.trim(),
        travelOrderFileId: uploadedScan?.fileId,
      });

      if (res.success) {
        toast.success("Follow-Up Travel Order Recorded", {
          description: res.message,
        });
        onSuccess();
      } else {
        toast.error("Save Failed", {
          description: res.error || "Unable to record Follow-Up Travel Order.",
        });
      }
    } catch (err: unknown) {
      toast.error("Submission Error", {
        description: err instanceof Error ? err.message : "Unexpected error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-3">
      <div className="flex items-start gap-2.5">
        <WarningCircle className="size-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs space-y-0.5">
          <p className="font-bold text-amber-900 dark:text-amber-200">
            Urgent / Weekend Dispatch &mdash; Signed Follow-Up Travel Order Due
          </p>
          <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
            This mission was dispatched under emergency priority without a Travel Order. Record the signed Follow-Up Travel Order number and upload its scan before closing liquidation.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1">
            Official Follow-Up TO No. <span className="text-destructive">*</span>
          </label>
          <Input
            value={toNo}
            onChange={(e) => setToNo(e.target.value)}
            placeholder="e.g. TO-2026-0441"
            className="h-9 text-xs font-mono bg-background"
          />
        </div>
        <div className="flex items-end">
          <Button
            type="button"
            disabled={isSaving || !toNo.trim()}
            onClick={handleSave}
            className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer w-full md:w-auto"
          >
            <CheckCircle className="size-4" />
            <span>
              {isSaving ? "Recording..." : "Mark Signed Follow-Up TO Received"}
            </span>
          </Button>
        </div>
      </div>

      <WalkinFileUploadBox
        compact
        label="Signed Follow-Up Travel Order Scan"
        placeholder="Attach signed Travel Order scan (PDF/JPG/PNG)"
        value={uploadedScan}
        onUploaded={setUploadedScan}
        onClear={() => setUploadedScan(null)}
      />
    </div>
  );
}
