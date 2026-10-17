"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { SignOut, CircleNotch } from "@phosphor-icons/react/dist/ssr";
import { logoutAction } from "@/actions/auth.actions";
import { toast } from "@/lib/toast";

interface LogoutConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function LogoutConfirmationModal({
  open,
  onOpenChange,
}: LogoutConfirmationModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleConfirmLogout() {
    startTransition(async () => {
      try {
        const result = await logoutAction();
        if (result.success) {
          onOpenChange(false);
          toast.info("Signed out", {
            description: "You have securely signed out of PGSO-VTIRMS.",
          });
          router.replace("/");
          router.refresh();
        } else {
          toast.error("Sign out failed", {
            description: "Unable to complete sign out. Please try again.",
          });
        }
      } catch {
        toast.error("Sign out error", {
          description: "An unexpected error occurred while signing out.",
        });
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={isPending ? () => {} : onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center shrink-0 border border-destructive/20">
              <SignOut className="size-5" />
            </div>
            <div>
              <AlertDialogTitle>Confirm Sign Out</AlertDialogTitle>
              <p className="text-xs text-muted-foreground font-medium">
                End active provincial session
              </p>
            </div>
          </div>
          <AlertDialogDescription className="pt-2">
            Are you sure you want to sign out of your PGSO-VTIRMS session? You will need to re-authenticate with your provincial staff credentials to regain access.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
            className="h-10 px-4 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmLogout}
            disabled={isPending}
            className="h-10 px-4 gap-2 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            {isPending ? (
              <CircleNotch className="size-4 animate-spin" />
            ) : (
              <SignOut className="size-4" />
            )}
            <span>{isPending ? "Signing Out..." : "Sign Out"}</span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
