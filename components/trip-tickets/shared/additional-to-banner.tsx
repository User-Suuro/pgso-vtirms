"use client";

import { CalendarPlus, Eye, PencilSimple } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format-date";

interface AdditionalToBannerProps {
  additionalTravelOrder: {
    travelOrderNo: string;
    fileUrl: string | null;
    reason: string | null;
    addedAt: string | null;
  };
  canEdit?: boolean;
  onViewFile: () => void;
  onEdit?: () => void;
}

export function AdditionalToBanner({
  additionalTravelOrder,
  canEdit = false,
  onViewFile,
  onEdit,
}: AdditionalToBannerProps) {
  const formattedDate = additionalTravelOrder.addedAt
    ? /^\d{4}-\d{2}-\d{2}/.test(additionalTravelOrder.addedAt)
      ? formatDate(additionalTravelOrder.addedAt)
      : additionalTravelOrder.addedAt
    : null;

  return (
    <div className="p-4 rounded-xl border border-primary/25 bg-primary/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        <div className="size-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
          <CalendarPlus className="size-4" />
        </div>
        <div className="text-xs space-y-0.5 min-w-0">
          <p className="font-bold text-foreground">
            Additional Travel Order Attached:{" "}
            <span className="font-mono text-primary">
              {additionalTravelOrder.travelOrderNo}
            </span>
          </p>
          <p className="text-muted-foreground leading-relaxed">
            {additionalTravelOrder.reason || "Trip rescheduled with 2nd Travel Order."}
            {formattedDate ? ` • Added ${formattedDate}` : ""}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {additionalTravelOrder.fileUrl && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onViewFile}
            className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer bg-card"
          >
            <Eye className="size-4 text-muted-foreground" />
            <span>View 2nd TO</span>
          </Button>
        )}
        {canEdit && onEdit && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onEdit}
            className="h-9 px-3 text-xs font-semibold gap-1.5 cursor-pointer bg-card"
          >
            <PencilSimple className="size-4 text-muted-foreground" />
            <span>Update</span>
          </Button>
        )}
      </div>
    </div>
  );
}
