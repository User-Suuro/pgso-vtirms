"use client";

import { useState } from "react";
import { Clock, Check, ShieldWarning, CircleNotch } from "@phosphor-icons/react/dist/ssr";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/toast";
import { updateUserInactivityThresholdAction } from "@/actions/settings.actions";

interface InactivityPolicyModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  currentThreshold: number;
  onThresholdSaved: (days: number) => void;
}

const PRESET_OPTIONS = [
  { days: 7, label: "1 Week (7 Days)", isDefault: true, desc: "Standard recommended security policy" },
  { days: 14, label: "2 Weeks (14 Days)", desc: "Moderate inactivity tolerance" },
  { days: 30, label: "1 Month (30 Days)", desc: "Relaxed threshold for seasonal staff" },
  { days: 60, label: "2 Months (60 Days)", desc: "Extended quarterly review cycle" },
];

export function InactivityPolicyModal({
  isOpen,
  onOpenChange,
  currentThreshold,
  onThresholdSaved,
}: InactivityPolicyModalProps) {
  const [selectedDays, setSelectedDays] = useState<number>(currentThreshold);
  const [customDays, setCustomDays] = useState<string>("");
  const [isCustom, setIsCustom] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [prevThreshold, setPrevThreshold] = useState<number>(currentThreshold);
  const [prevOpen, setPrevOpen] = useState<boolean>(isOpen);

  if (prevThreshold !== currentThreshold || prevOpen !== isOpen) {
    setPrevThreshold(currentThreshold);
    setPrevOpen(isOpen);
    setSelectedDays(currentThreshold);
    const matchingPreset = PRESET_OPTIONS.find((p) => p.days === currentThreshold);
    if (!matchingPreset) {
      setIsCustom(true);
      setCustomDays(String(currentThreshold));
    } else {
      setIsCustom(false);
      setCustomDays("");
    }
  }

  async function handleSave() {
    const targetDays = isCustom ? parseInt(customDays, 10) : selectedDays;
    if (isNaN(targetDays) || targetDays < 1 || targetDays > 365) {
      toast.error("Invalid Inactivity Threshold", {
        description: "Please specify a whole number of days between 1 and 365.",
      });
      return;
    }

    setIsSaving(true);
    try {
      const res = await updateUserInactivityThresholdAction(targetDays);
      if (!res.success) {
        toast.error("Policy Update Failed", {
          description: res.error || "Unable to update account inactivity threshold.",
        });
        return;
      }

      toast.success("Inactivity Policy Updated", {
        description: `Accounts without login activity for ${targetDays} day(s) (${targetDays === 7 ? "1 week" : `${targetDays} days`}) will now be marked Inactive.`,
      });

      onThresholdSaved(targetDays);
      onOpenChange(false);
    } catch (err: unknown) {
      toast.error("Save Error", {
        description: err instanceof Error ? err.message : "Failed to persist setting.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-5 sm:p-6 space-y-4">
        <DialogHeader className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
              <Clock className="size-4" />
            </div>
            <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
              Configure Account Inactivity Policy
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Define the threshold for system personnel accounts. Users without recorded login activity past this duration will be marked as <span className="font-semibold text-destructive">Inactive</span> in the directory.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <label className="text-xs font-semibold text-foreground">
            Inactivity Duration Threshold
          </label>

          <div className="space-y-2">
            {PRESET_OPTIONS.map((preset) => {
              const isSelected = !isCustom && selectedDays === preset.days;
              return (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => {
                    setIsCustom(false);
                    setSelectedDays(preset.days);
                  }}
                  className={`w-full p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                      : "border-border bg-background hover:bg-muted/40"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold text-foreground">
                        {preset.label}
                      </span>
                      {preset.isDefault && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-primary/20 font-semibold">
                          Default
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {preset.desc}
                    </p>
                  </div>
                  {isSelected && (
                    <div className="size-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                      <Check className="size-3 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}

            {/* Custom Option */}
            <div
              className={`p-3 rounded-xl border transition-all space-y-2.5 ${
                isCustom
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "border-border bg-background hover:bg-muted/40"
              }`}
            >
              <button
                type="button"
                onClick={() => setIsCustom(true)}
                className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-0.5">
                  <span className="text-xs sm:text-sm font-bold text-foreground">
                    Custom Threshold
                  </span>
                  <p className="text-[11px] text-muted-foreground">
                    Specify an exact number of days (1 - 365)
                  </p>
                </div>
                {isCustom && (
                  <div className="size-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                    <Check className="size-3 stroke-[3]" />
                  </div>
                )}
              </button>

              {isCustom && (
                <div className="pt-1 flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    value={customDays}
                    onChange={(e) => setCustomDays(e.target.value)}
                    placeholder="Enter days (e.g. 7)"
                    className="h-9 text-xs sm:text-sm"
                    autoFocus
                  />
                  <span className="text-xs font-medium text-muted-foreground shrink-0">
                    Days
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-muted/40 border border-border text-[11px] text-muted-foreground flex items-start gap-2">
            <ShieldWarning className="size-3.5 text-primary shrink-0 mt-0.5" />
            <span>
              Current Policy: <strong>{isCustom ? customDays || "—" : selectedDays} days</strong>. Users who haven&apos;t logged in for {isCustom ? customDays || "—" : selectedDays} days will automatically display as Inactive. Admins can also manually reactivate or deactivate individual accounts anytime.
            </span>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
            className="h-9 text-xs cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            className="h-9 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            {isSaving ? (
              <>
                <CircleNotch className="size-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <span>Save Policy</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
