"use client";

import { ClipboardText, Download } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/lib/toast";
import type { CoaInspectItem } from "@/types/coa-report.types";

interface CoaReportDetailDialogProps {
  item: CoaInspectItem | null;
  onClose: () => void;
}

export function CoaReportDetailDialog({ item, onClose }: CoaReportDetailDialogProps) {
  function handleExportItem() {
    if (!item) return;
    toast.success("COA Record Summary Exported", {
      description: `Prepared ${item.refCode} compliance extract for archival.`,
    });
    onClose();
  }

  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg p-0 overflow-hidden border border-border">
        <DialogHeader className="p-5 border-b border-border bg-muted/15">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <ClipboardText className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-sm font-bold text-foreground break-words">
                {item?.title || "COA Record Inspection"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground font-mono mt-0.5 break-words">
                {item?.subtitle || ""}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {item && (
          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl border border-border bg-muted/20">
              <div>
                <p className="text-[11px] text-muted-foreground uppercase font-bold">
                  {item.metric1Label}
                </p>
                <p className="text-xs font-semibold text-foreground mt-0.5 font-mono">
                  {item.metric1Value}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground uppercase font-bold">
                  {item.metric2Label}
                </p>
                <p className="text-xs font-semibold text-foreground mt-0.5 font-mono">
                  {item.metric2Value}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground uppercase font-bold">
                  {item.metric3Label}
                </p>
                <p className="text-xs font-semibold text-foreground mt-0.5 font-mono">
                  {item.metric3Value}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground uppercase font-bold">
                  Audit Status
                </p>
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {item.statusLabel}
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] text-muted-foreground uppercase font-bold">
                Audit Reference, Trip Tickets &amp; Basis
              </p>
              <p className="p-3 rounded-lg border border-border bg-card text-foreground font-medium leading-relaxed">
                {item.notes}
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-muted/40 border border-border flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">COA Circular 75-6 Reference</span>
              <span className="font-bold font-mono text-foreground">{item.refCode}</span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                onClick={handleExportItem}
                className="h-9 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Download className="size-3.5" />
                <span>Export Extract</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="h-9 px-4 text-xs font-semibold cursor-pointer"
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
