"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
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
import { formatPhContactNumber } from "@/lib/format-phone";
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
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      officeName: "",
      shortCode: "",
      contactPerson: "",
      contactNumber: "",
      description: "",
    },
  });
  useSingleFormError(form);

  const { isSubmitting } = form.formState;

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      form.clearErrors();
    }
    onOpenChange(nextOpen);
  }

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.clearErrors();

    const parsed = officeSchema.safeParse(form.getValues());
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const firstField = firstIssue?.path?.[0] as keyof OfficeFormData | undefined;
      if (firstField) {
        form.setError(firstField, {
          type: "manual",
          message: firstIssue.message,
        });
        form.setFocus(firstField);
      }
      toast.warning("Incomplete Office Details", {
        description: firstIssue?.message || "Please fill in the highlighted office field.",
      });
      return;
    }

    await handleSubmit(parsed.data);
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
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="max-w-md sm:max-w-xl p-0 overflow-hidden bg-card border-border gap-0">
        <DialogHeader className="p-5 sm:p-6 pr-12 border-b border-border bg-muted/15 text-left">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <Buildings className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-semibold text-foreground leading-tight">
                Register Requester Office
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Enroll an authorized provincial department to submit vehicle dispatch requests.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={handleFormSubmit}
            className="p-5 sm:p-6 space-y-4 max-h-[78vh] overflow-y-auto"
            noValidate
          >
            <FormField
              control={form.control}
              name="officeName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-semibold">
                    Requester Office Name <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="text"
                      maxLength={80}
                      placeholder="e.g. Provincial Health Office (PHO)"
                      className="h-10 px-3 text-xs md:text-xs bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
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
                    <FormLabel className="text-xs font-semibold">
                      Short Code / Acronym <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="text"
                        maxLength={12}
                        placeholder="e.g. PHO"
                        className="h-10 px-3 text-xs md:text-xs bg-card border-input placeholder:text-muted-foreground/70 placeholder:normal-case uppercase rounded-lg focus-visible:ring-primary/30"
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
                    <FormLabel className="text-xs font-semibold">
                      Contact Number <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="tel"
                        inputMode="tel"
                        maxLength={20}
                        placeholder="e.g. 054-721-0006 or 0917-842-1980"
                        onChange={(e) =>
                          field.onChange(formatPhContactNumber(e.target.value))
                        }
                        className="h-10 px-3 text-xs md:text-xs bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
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
                  <FormLabel className="text-xs font-semibold">
                    Department Head / Contact Person <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="text"
                      maxLength={50}
                      placeholder="e.g. Dr. Arlene G. Mendoza, MD"
                      className="h-10 px-3 text-xs md:text-xs bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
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
                  <FormLabel className="text-xs font-semibold">
                    Office Description / Notes
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="text"
                      maxLength={140}
                      placeholder="e.g. Primary health administration and hospital services"
                      className="h-10 px-3 text-xs md:text-xs bg-card border-input placeholder:text-muted-foreground/70 rounded-lg focus-visible:ring-primary/30"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Spacious Office Logo Upload */}
            <FileUpload
              label="Department Seal / Crest (Optional)"
              fileType="image"
              maxSizeMb={10}
              value={logoFile}
              onChange={setLogoFile}
              placeholder="Click to browse or drop department crest image"
            />

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleDialogOpenChange(false)}
                disabled={isSubmitting}
                className="h-10 px-4 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-10 px-5 text-xs font-semibold gap-2 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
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
