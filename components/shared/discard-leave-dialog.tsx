"use client";

import { Warning } from "@phosphor-icons/react/dist/ssr";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface DiscardLeaveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  stayLabel?: string;
  onConfirmLeave: () => void;
  onCancel?: () => void;
}

/**
 * Shared confirmation dialog shown when leaving any multi-field form with unsaved input.
 */
export function DiscardLeaveDialog({
  open,
  onOpenChange,
  title = "Discard Unsaved Changes?",
  description = "This form has not been submitted yet and will not be saved as a draft. Leaving now will clear all entered fields and uploaded files.",
  stayLabel = "Stay on Form",
  onConfirmLeave,
  onCancel,
}: DiscardLeaveDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) onCancel?.();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center shrink-0 border border-destructive/20">
              <Warning className="size-5" />
            </div>
            <div>
              <AlertDialogTitle>{title}</AlertDialogTitle>
              <p className="text-xs text-muted-foreground font-medium">
                No draft will be saved
              </p>
            </div>
          </div>
          <AlertDialogDescription className="pt-2">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onOpenChange(false);
              onCancel?.();
            }}
            className="cursor-pointer"
          >
            {stayLabel}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirmLeave}
            className="cursor-pointer"
          >
            Discard &amp; Leave
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
