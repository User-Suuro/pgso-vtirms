"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Stamp } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { WalkinFileUploadBox } from "@/components/trip-tickets/new/walkin-file-upload-box";
import { updateSignatureStampAction } from "@/actions/ro/oic.actions";
import type { UploadedScanMeta } from "@/components/trip-tickets/new/walkin-wizard-types";

interface DigitalSignatureStampCardProps {
  userName: string;
  roleSubtitle: string;
  initialSignatureUrl?: string | null;
  description?: string;
}

/**
 * Reusable Digital Signature Stamp configuration card for signing roles
 * (GO / PA, PGSO Admin, PGSO TTP, and Office Head / Acting OIC).
 */
export function DigitalSignatureStampCard({
  userName,
  roleSubtitle,
  initialSignatureUrl = null,
  description = "Stamped onto Digital Trip Tickets & Fuel RIS printouts when you sign or issue documents.",
}: DigitalSignatureStampCardProps) {
  const router = useRouter();
  const [uploadedScan, setUploadedScan] = useState<UploadedScanMeta | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const activePreviewUrl = uploadedScan?.url || initialSignatureUrl || null;

  const handleSave = async (fileId: number | null) => {
    try {
      setIsSaving(true);
      const res = await updateSignatureStampAction({ fileId });
      if (!res.success) {
        toast.error("Update Failed", { description: res.error });
        return;
      }
      if (fileId === null) {
        setUploadedScan(null);
      }
      toast.success("Signature Stamp Updated", { description: res.message });
      router.refresh();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
      <div className="flex items-start gap-2.5">
        <Stamp className="size-4 text-primary shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-foreground">Digital Signature Stamp</p>
          <p className="text-[11px] text-muted-foreground leading-relaxed">{description}</p>
        </div>
      </div>

      <div className="p-4 rounded-xl border border-dashed border-border bg-card text-center space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Active Stamp Preview
        </p>
        {activePreviewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activePreviewUrl}
            alt="Digital signature stamp preview"
            className="h-12 max-w-[200px] mx-auto object-contain my-1"
          />
        ) : (
          <p className="text-base font-semibold italic text-primary pt-1">{userName}</p>
        )}
        <p className="text-xs font-semibold text-foreground">{userName}</p>
        <p className="text-[11px] text-muted-foreground">{roleSubtitle}</p>
      </div>

      <WalkinFileUploadBox
        compact
        imageOnly
        label="Signature Photo"
        placeholder="Upload photo on paper — crop & auto-clean included"
        value={uploadedScan}
        onUploaded={(meta) => {
          setUploadedScan(meta);
          void handleSave(meta.fileId);
        }}
        onClear={() => setUploadedScan(null)}
      />

      {activePreviewUrl && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isSaving}
          onClick={() => void handleSave(null)}
          className="w-full h-9 text-xs font-semibold text-rose-600 cursor-pointer"
        >
          {isSaving ? "Updating..." : "Revert to Text Stamp Only"}
        </Button>
      )}
    </div>
  );
}
