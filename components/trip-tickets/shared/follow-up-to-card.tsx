"use client";

import { useState } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import { submitFollowUpTravelOrderAction } from "@/actions/trip-ticket.actions";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";

interface FollowUpToCardProps {
  tripRequestId: number;
  currentTravelOrderNo?: string | null;
  urgentReason?: string | null;
  compact?: boolean;
  onSuccess: () => void;
}

const APPROVING_AUTHORITIES = [
  "Ricarte R. Padilla (Provincial Governor)",
  "Don Eduardo S. Padilla (Provincial Administrator / By Authority)",
  "Other",
] as const;

export function FollowUpToCard({
  tripRequestId,
  urgentReason,
  compact = false,
  onSuccess,
}: FollowUpToCardProps) {
  const [travelOrderNo, setTravelOrderNo] = useState("");
  const [approvingAuthority, setApprovingAuthority] = useState<string>(
    APPROVING_AUTHORITIES[0]
  );
  const [customAuthorityName, setCustomAuthorityName] = useState("");
  const [issuanceDate, setIssuanceDate] = useState("");
  const [allowanceBasis, setAllowanceBasis] = useState<"official_time_only" | "per_diem">(
    "official_time_only"
  );
  const [uploadedScan, setUploadedScan] = useState<UploadedScanMeta | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!uploadedScan?.fileId) {
      toast.error("Please attach the signed Follow-Up Travel Order scan first.");
      return;
    }

    const resolvedAuthority =
      approvingAuthority === "Other"
        ? customAuthorityName.trim()
        : approvingAuthority.trim();

    if (approvingAuthority === "Other" && !resolvedAuthority) {
      toast.error("Please enter the approving authority name.");
      return;
    }

    try {
      setIsSaving(true);
      const res = await submitFollowUpTravelOrderAction({
        tripRequestId,
        travelOrderNo: travelOrderNo.trim() || "Signed TO Attached",
        travelOrderFileId: uploadedScan.fileId,
        executiveApprovedByTitle: resolvedAuthority || undefined,
        issuanceDate: issuanceDate || undefined,
        allowanceBasis,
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
    <div
      id="follow-up-to-card"
      className="p-4 sm:p-5 rounded-xl border border-border bg-card shadow-xs space-y-3 scroll-mt-24 transition-shadow target:ring-2 target:ring-primary"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <WarningCircle className="size-5 text-amber-500 shrink-0 mt-0.5" weight="fill" />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-foreground">Follow-Up Travel Order</p>
            <p className="text-muted-foreground leading-relaxed">
              {cleanReason && cleanReason.toLowerCase() !== "emergency"
                ? `Emergency — ${cleanReason}`
                : "Due within 1 working day"}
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
            {isSaving ? "Saving..." : "Save Follow-Up TO"}
          </span>
        </Button>
      </div>

      <div className={`grid grid-cols-1 ${compact ? "" : "sm:grid-cols-2"} gap-2.5 text-xs`}>
        <div className="space-y-1">
          <label
            htmlFor="followup-to-issuance-date"
            className="text-[11px] font-medium text-muted-foreground"
          >
            Date of Issuance
          </label>
          <Input
            id="followup-to-issuance-date"
            type="date"
            value={issuanceDate}
            onChange={(e) => setIssuanceDate(e.target.value)}
            className="h-9 text-xs"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-muted-foreground">
            Approving Authority
          </label>
          <Select
            value={approvingAuthority}
            onValueChange={(val) => {
              if (val) setApprovingAuthority(val);
            }}
          >
            <SelectTrigger className="!h-9 py-0 w-full text-xs">
              <SelectValue placeholder="Select approving authority...">
                {approvingAuthority}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {APPROVING_AUTHORITIES.map((auth) => (
                <SelectItem key={auth} value={auth} className="text-xs">
                  {auth}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {approvingAuthority === "Other" && (
            <Input
              value={customAuthorityName}
              onChange={(e) => setCustomAuthorityName(e.target.value)}
              placeholder="Enter approving authority name & title..."
              className="h-9 text-xs mt-1.5"
            />
          )}
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-muted-foreground">
            Allowance Basis
          </label>
          <Select
            value={allowanceBasis}
            onValueChange={(val) =>
              setAllowanceBasis(val as "official_time_only" | "per_diem")
            }
          >
            <SelectTrigger className="!h-9 py-0 w-full text-xs">
              <SelectValue>
                {allowanceBasis === "per_diem" ? "Per Diem" : "Official Time Only"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="official_time_only">Official Time Only</SelectItem>
              <SelectItem value="per_diem">Per Diem</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-medium text-muted-foreground">
            Travel Order No. <span className="text-muted-foreground/70">(Optional)</span>
          </label>
          <Input
            value={travelOrderNo}
            onChange={(e) => setTravelOrderNo(e.target.value)}
            placeholder="e.g. TO-2026-0142"
            className="h-9 text-xs"
          />
        </div>
      </div>

      <WalkinFileUploadBox
        tall={!compact}
        label="Signed Follow-Up Travel Order Scan"
        placeholder="Attach the signed Follow-Up Travel Order scan (PDF, JPG, or PNG)."
        value={uploadedScan}
        onUploaded={setUploadedScan}
        onClear={() => setUploadedScan(null)}
      />
    </div>
  );
}
