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
import { exportCsvAndOpenPrintTab } from "@/lib/export-print";
import { toast } from "@/lib/toast";
import type { CoaInspectItem } from "@/types/coa-report.types";

interface CoaReportDetailDialogProps {
  item: CoaInspectItem | null;
  onClose: () => void;
}

export function CoaReportDetailDialog({ item, onClose }: CoaReportDetailDialogProps) {
  function handleExportItem() {
    if (!item) return;
    const safeSlug = (item.refCode || "record")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-");
    const { openedPrintTab } = exportCsvAndOpenPrintTab({
      filename: `coa-extract-${safeSlug}.csv`,
      title: item.title,
      subtitle: item.subtitle,
      metrics: [
        { label: item.metric1Label, value: item.metric1Value },
        { label: item.metric2Label, value: item.metric2Value },
        { label: item.metric3Label, value: item.metric3Value },
        { label: "Audit Status", value: item.statusLabel },
      ],
      sections: [
        {
          heading: "COA Compliance Record Details",
          rows: [
            { label: "Record Title", value: item.title },
            { label: "Period / Scope", value: item.subtitle },
            { label: item.metric1Label, value: item.metric1Value },
            { label: item.metric2Label, value: item.metric2Value },
            { label: item.metric3Label, value: item.metric3Value },
            { label: "Audit Status", value: item.statusLabel },
          ],
        },
      ],
      headers: [
        "Title",
        "Period / Scope",
        item.metric1Label,
        item.metric2Label,
        item.metric3Label,
        "Audit Status",
        "COA Reference",
        "Audit Basis & Notes",
      ],
      rows: [
        [
          item.title,
          item.subtitle,
          item.metric1Value,
          item.metric2Value,
          item.metric3Value,
          item.statusLabel,
          item.refCode,
          item.notes,
        ],
      ],
      notes: item.notes,
      referenceLabel: "COA Circular 75-6 Reference",
      referenceCode: item.refCode,
    });

    if (openedPrintTab) {
      toast.success("COA Extract Preview Opened", {
        description: `Opened ${item.refCode} preview in a new tab with Download PDF and Download CSV options.`,
      });
      onClose();
    } else {
      toast.info("Pop-ups Blocked", {
        description: "Allow pop-ups for this site to open the extract preview tab.",
      });
    }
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
