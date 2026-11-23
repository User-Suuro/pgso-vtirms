"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { WarningCircle, Trash } from "@phosphor-icons/react/dist/ssr";

import { OfficeHeader } from "./office-header";
import { OfficeTableSection } from "./office-table-section";
import { CreateOfficeModal } from "./create-office-modal";
import { OfficeDetailsModal } from "./office-details-modal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import {
  deleteOfficeAction,
  type OfficeWithEmployees,
} from "@/actions/office.actions";

interface OfficeManagementViewProps {
  initialOffices: OfficeWithEmployees[];
  isLoading?: boolean;
  hideHeader?: boolean;
  externalCreateOpen?: boolean;
  onExternalCreateOpenChange?: (open: boolean) => void;
}

export function OfficeManagementView({
  initialOffices,
  isLoading = false,
  hideHeader = false,
  externalCreateOpen,
  onExternalCreateOpenChange,
}: OfficeManagementViewProps) {
  const router = useRouter();
  const [internalCreateOpen, setInternalCreateOpen] = useState(false);
  const isCreateOpen = externalCreateOpen ?? internalCreateOpen;
  const setIsCreateOpen = onExternalCreateOpenChange ?? setInternalCreateOpen;
  const [detailsOffice, setDetailsOffice] = useState<OfficeWithEmployees | null>(
    null
  );
  const [officeToDelete, setOfficeToDelete] = useState<OfficeWithEmployees | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDeleteConfirm() {
    if (!officeToDelete) return;

    setIsDeleting(true);
    const result = await deleteOfficeAction(officeToDelete.id);
    setIsDeleting(false);

    if (!result.success) {
      toast.error("Deletion Prevented", {
        description:
          result.error ||
          "Cannot remove this requester office. Ensure all assigned requesters are reassigned first.",
      });
      return;
    }

    toast.success("Requester Office Removed", {
      description: `${officeToDelete.officeName} was removed from the requester directory.`,
    });

    setOfficeToDelete(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {!hideHeader && (
        <OfficeHeader
          totalCount={initialOffices.length}
          onAddOffice={() => setIsCreateOpen(true)}
        />
      )}

      <OfficeTableSection
        offices={initialOffices}
        isLoading={isLoading}
        onViewDetails={(office) => setDetailsOffice(office)}
        onDeleteOffice={(office) => setOfficeToDelete(office)}
      />

      <CreateOfficeModal
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSuccess={() => router.refresh()}
      />

      <OfficeDetailsModal
        office={detailsOffice}
        open={!!detailsOffice}
        onOpenChange={(open) => {
          if (!open) setDetailsOffice(null);
        }}
      />

      {/* Delete Confirmation Modal */}
      <Dialog
        open={!!officeToDelete}
        onOpenChange={(open) => {
          if (!open) setOfficeToDelete(null);
        }}
      >
        <DialogContent className="max-w-md p-6 bg-card border-border">
          <DialogHeader className="space-y-1">
            <div className="flex items-center gap-2 text-destructive font-bold">
              <WarningCircle className="size-5" />
              <DialogTitle className="text-base">
                Delete Requester Office
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to remove{" "}
              <span className="font-bold text-foreground">
                {officeToDelete?.officeName}
              </span>{" "}
              from the directory? Personnel under this office will no longer be eligible to request vehicle dispatches.
            </DialogDescription>
          </DialogHeader>

          {officeToDelete && officeToDelete.employeeCount > 0 && (
            <div className="p-3 rounded-lg border border-destructive/20 bg-destructive/10 text-destructive text-xs font-semibold">
              Warning: This requester office has {officeToDelete.employeeCount} registered
              requester(s). The system requires them to be reassigned before deletion.
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOfficeToDelete(null)}
              disabled={isDeleting}
              className="h-10 px-4 text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={isDeleting || (officeToDelete?.employeeCount ?? 0) > 0}
              className="h-10 px-4 text-xs font-bold gap-2"
            >
              <Trash className="size-4" />
              <span>{isDeleting ? "Deleting..." : "Confirm Delete"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
