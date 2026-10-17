"use client";

import { useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Buildings, Plus } from "@phosphor-icons/react/dist/ssr";
import { FileUpload } from "@/components/shared/file-upload";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "@/lib/toast";
import { officeSchema, type OfficeFormData } from "@/schemas/office.schema";
import { createOfficeAction } from "@/actions/office.actions";

interface CreateOfficeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function CreateOfficeModal({
  open,
  onOpenChange,
  onSuccess,
}: CreateOfficeModalProps) {
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const form = useForm<OfficeFormData>({
    resolver: zodResolver(officeSchema),
    mode: "onTouched",
    defaultValues: {
      officeName: "",
      shortCode: "",
      contactPerson: "",
      contactNumber: "",
      description: "",
    },
  });

  const { isSubmitting } = form.formState;

  function onInvalid(errors: FieldErrors<OfficeFormData>) {
    const errorKeys = Object.keys(errors) as (keyof OfficeFormData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please fill in all required office details.";
      toast.warning("Incomplete Office Details", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  async function handleSubmit(data: OfficeFormData) {
    const toastId = toast.loading("Registering requester office...", {
      description: `Adding ${data.officeName} to provincial requester directory...`,
    });

    try {
      const formData = new FormData();
      formData.append("officeName", data.officeName);
      formData.append("shortCode", data.shortCode);
      formData.append("contactPerson", data.contactPerson);
      formData.append("contactNumber", data.contactNumber);
      if (data.description) formData.append("description", data.description);
      if (logoFile) {
        formData.append("logo", logoFile);
      }

      const result = await createOfficeAction(formData);

      if (!result.success) {
        toast.dismiss(toastId);
        if (result.fieldError) {
          form.setError(result.fieldError.field, {
            type: "server",
            message: result.fieldError.message,
          });
          form.setFocus(result.fieldError.field);
        }
        toast.error("Registration Failed", {
          description: result.error || "Please verify the requester office information.",
        });
        return;
      }

      toast.dismiss(toastId);
      toast.success("Requester Office Registered", {
        description: `${data.officeName} is now registered in the provincial requester directory.`,
      });

      setLogoFile(null);
      form.reset();
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast.dismiss(toastId);
      toast.error("Registration Error", {
        description:
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while creating the office.",
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md sm:max-w-lg p-6 bg-card border-border">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2 text-primary font-bold">
            <Buildings className="size-5" />
            <DialogTitle className="text-lg">Register Requester Office</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Add an authorized provincial department to submit vehicle dispatch requests to PGSO.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit, onInvalid)}
            className="space-y-4 pt-2"
            noValidate
          >
            <FormField
              control={form.control}
              name="officeName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Requester Office Name <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="text"
                      placeholder="e.g. Provincial Health Office (PHO)"
                      className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="shortCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Short Code / Acronym <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="text"
                        placeholder="e.g. PHO"
                        className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30 uppercase"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="contactNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Contact Number <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="tel"
                        placeholder="e.g. 054-721-0006"
                        className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="contactPerson"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Department Head / Contact Person <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="text"
                      placeholder="e.g. Dr. Arlene G. Mendoza, MD"
                      className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Office Description / Notes</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="text"
                      placeholder="e.g. Primary health administration and hospital services"
                      className="h-10 px-3 text-xs sm:text-sm bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Optional Office Logo Upload */}
            <FileUpload
              label="Department Logo / Crest (Optional)"
              fileType="image"
              maxSizeMb={10}
              value={logoFile}
              onChange={setLogoFile}
              compact
              placeholder="Upload Department Logo or Official Crest (Optional)"
            />

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="h-10 px-4 text-xs font-semibold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-10 px-4 text-xs font-bold gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="size-4" />
                <span>{isSubmitting ? "Saving..." : "Add Office"}</span>
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
