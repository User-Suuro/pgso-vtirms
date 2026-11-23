"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserCircle } from "@phosphor-icons/react/dist/ssr";
import { toast } from "@/lib/toast";
import { formatPhContactNumber } from "@/lib/format-phone";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { updateOwnContactAction } from "@/actions/auth.actions";
import {
  updateOwnContactSchema,
  type UpdateOwnContactInput,
} from "@/schemas/profile.schema";
import type { TopHeaderUser } from "@/types/dashboard.types";

interface ProfileContactModalProps {
  user: TopHeaderUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Compact dialog displaying account identity and letting the signed-in user update their contact number.
 */
export function ProfileContactModal({
  user,
  open,
  onOpenChange,
}: ProfileContactModalProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<UpdateOwnContactInput>({
    resolver: zodResolver(updateOwnContactSchema),
    mode: "onSubmit",
    reValidateMode: "onSubmit",
    values: {
      contactNumber: user.contactNumber || "",
    },
  });

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      form.clearErrors();
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.clearErrors();

    const parsed = updateOwnContactSchema.safeParse(form.getValues());
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first.path.join(".") as keyof UpdateOwnContactInput;
      form.setError(path, { type: "manual", message: first.message });
      try {
        form.setFocus(path);
      } catch {
        // Non-focusable
      }
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await updateOwnContactAction(parsed.data);
      if (!res.success) {
        form.setError("contactNumber", {
          type: "manual",
          message: res.error || "Unable to update contact number.",
        });
        toast.error("Update Failed", {
          description: res.error || "Unable to save contact number.",
        });
        return;
      }

      toast.success("Contact Updated", { description: res.message });
      handleClose(false);
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <UserCircle className="size-5 text-primary shrink-0" />
            <span>Profile &amp; Contact</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Provincial account credentials and direct dispatch contact number.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-lg border border-border bg-muted/30 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-0.5">
              <p className="text-muted-foreground font-medium">Full Name</p>
              <p className="font-semibold text-foreground">{user.name}</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-muted-foreground font-medium">Employee ID</p>
              <p className="font-mono font-semibold text-foreground">
                {user.employeeId || "—"}
              </p>
            </div>
            <div className="space-y-0.5 sm:col-span-2">
              <p className="text-muted-foreground font-medium">Assigned Office</p>
              <p className="font-semibold text-foreground">
                {user.capitolOffice || "Provincial Capitol"}
                {user.position ? ` • ${user.position}` : ""}
              </p>
            </div>
            <div className="space-y-0.5 sm:col-span-2">
              <p className="text-muted-foreground font-medium">Official Email</p>
              <p className="font-mono text-foreground break-all">
                {user.email || "—"}
              </p>
            </div>
          </div>

          <Form {...form}>
            <form id="profile-contact-form" onSubmit={handleSubmit} className="space-y-4">
              <FormField
                control={form.control}
                name="contactNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-bold">
                      Contact Number <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="tel"
                        placeholder="09XX-XXX-XXXX"
                        onChange={(e) => {
                          field.onChange(formatPhContactNumber(e.target.value));
                          form.clearErrors("contactNumber");
                        }}
                        className="h-10 text-xs font-mono"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={() => handleClose(false)}
            className="text-xs font-semibold cursor-pointer"
          >
            Close
          </Button>
          <Button
            type="submit"
            form="profile-contact-form"
            size="sm"
            disabled={isSubmitting}
            className="text-xs font-bold cursor-pointer"
          >
            {isSubmitting ? "Saving..." : "Save Contact"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
