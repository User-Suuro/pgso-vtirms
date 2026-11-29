"use client";

import { SlidersHorizontal } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { useStoredPageSize } from "@/lib/user-preferences";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DigitalSignatureStampCard } from "@/components/shared/digital-signature-stamp-card";
import type { TopHeaderUser } from "@/types/dashboard.types";

const PAGE_SIZE_OPTIONS = [5, 10, 25, 50] as const;

interface UserPreferencesModalProps {
  user: TopHeaderUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function canConfigureDigitalSignature(user: TopHeaderUser): boolean {
  return (
    user.roleKey === "go" ||
    user.roleKey === "ttp" ||
    user.roleKey === "admin" ||
    Boolean(user.isOfficeHead || user.isActingOic)
  );
}

/**
 * Account preferences & personal digital signature dialog.
 */
export function UserPreferencesModal({
  user,
  open,
  onOpenChange,
}: UserPreferencesModalProps) {
  const [pageSize, setPageSize] = useStoredPageSize(undefined, 10, [5, 10, 25, 50]);
  const showSignatureConfig = canConfigureDigitalSignature(user);
  const roleSubtitle = user.position || user.capitolOffice || user.role;

  const handleSelectSize = (nextSize: number) => {
    setPageSize(nextSize);
    toast.success("Preference Saved", {
      description: `Default table page size updated to ${nextSize} rows.`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <SlidersHorizontal className="size-5 text-primary shrink-0" />
            <span>Settings &amp; Preferences</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Customize your workspace display and digital signing preferences for this account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          {showSignatureConfig && (
            <DigitalSignatureStampCard
              userName={user.name}
              roleSubtitle={roleSubtitle}
              initialSignatureUrl={user.signatureImageUrl}
            />
          )}

          <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
            <div className="space-y-0.5">
              <p className="font-bold text-foreground">Default Table Rows Per Page</p>
              <p className="text-muted-foreground">
                Controls how many records appear by default in data tables.
              </p>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PAGE_SIZE_OPTIONS.map((opt) => {
                const isActive = pageSize === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectSize(opt)}
                    className={`h-9 rounded-lg border font-mono font-bold text-xs transition-colors cursor-pointer ${
                      isActive
                        ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                        : "border-border bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs font-semibold cursor-pointer"
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
