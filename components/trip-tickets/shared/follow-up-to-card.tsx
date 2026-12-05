"use client";

import { useState } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import { submitFollowUpTravelOrderAction } from "@/actions/trip-ticket.actions";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";

interface FollowUpToCardProps {
  tripRequestId: number;
  currentTravelOrderNo?: string | null;
  urgentReason?: string | null;
  onSuccess: () => void;
}

export function FollowUpToCard({
  tripRequestId,
  urgentReason,
  onSuccess,
}: FollowUpToCardProps) {
  const [uploadedScan, setUploadedScan] = useState<UploadedScanMeta | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!uploadedScan?.fileId) {
      toast.error("Please attach the signed Follow-Up Travel Order scan first.");
      return;
    }

    try {
      setIsSaving(true);
      const res = await submitFollowUpTravelOrderAction({
        tripRequestId,
        travelOrderNo: "Signed TO Attached",
        travelOrderFileId: uploadedScan.fileId,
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

  const cleanReason = (urgentReason || "").trim();

  return (
    <div className="p-4 sm:p-5 rounded-xl border border-border bg-card shadow-xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <WarningCircle className="size-5 text-amber-500 shrink-0 mt-0.5" weight="fill" />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-foreground">Follow-Up Travel Order</p>
            <p className="text-muted-foreground leading-relaxed">
              {cleanReason && cleanReason.toLowerCase() !== "emergency"
                ? `Emergency — ${cleanReason}`
                : "Emergency"}
            </p>
          </div>
        </div>

        <Button
          type="button"
          disabled={isSaving || !uploadedScan}
          onClick={handleSave}
          className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
        >
          <CheckCircle className="size-4" />
          <span>
            {isSaving ? "Saving..." : "Signed Follow-Up TO Received"}
          </span>
        </Button>
      </div>

      <WalkinFileUploadBox
        tall
        label="Signed Follow-Up Travel Order Scan"
        placeholder="Attach the signed Follow-Up Travel Order scan (PDF, JPG, or PNG) before closing liquidation."
        value={uploadedScan}
        onUploaded={setUploadedScan}
        onClear={() => setUploadedScan(null)}
      />
    </div>
  );
}
