"use client";

import { useCallback, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSingleFormError } from "@/hooks/use-single-form-error";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { DiscardLeaveDialog } from "@/components/shared/discard-leave-dialog";
import { UserPlus } from "@phosphor-icons/react/dist/ssr";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { toast } from "@/lib/toast";
import { DEFAULT_ROLES } from "@/types/user.types";
import { EmployeeCredentialsSection } from "./employee-credentials-section";
import { CapitolOfficeSection, getOfficeAcronym } from "./capitol-office-section";
import { RoleSelectionSection } from "./role-selection-section";
import {
  userProvisioningSchema,
  type UserProvisioningFormData,
} from "@/schemas/user-provisioning.schema";
import { provisionUserAction } from "@/actions/user.actions";
import type { OfficeOption } from "@/components/shared/office-combobox";
import type { users } from "@/db/schema";

type UserRecord = typeof users.$inferSelect;

const INITIAL_FORM_VALUES: UserProvisioningFormData = {
  employeeId: "",
  fullName: "",
  email: "",
  contactNumber: "",
  capitolOffice: "",
  roleId: "",
  isDriver: false,
  isOfficeHead: false,
};

interface UserProvisioningFormProps {
  availableOffices?: (OfficeOption | string)[];
  existingUsers?: UserRecord[];
}

export function UserProvisioningForm({
  availableOffices,
  existingUsers = [],
}: UserProvisioningFormProps = {}) {
  const [isConfirmProvisionOpen, setIsConfirmProvisionOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [pendingFormData, setPendingFormData] =
    useState<UserProvisioningFormData | null>(null);
  const [isSubmittingProvision, setIsSubmittingProvision] = useState(false);

  const form = useForm<UserProvisioningFormData>({
    resolver: zodResolver(userProvisioningSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: INITIAL_FORM_VALUES,
  });
  useSingleFormError(form);

  const resetUserForm = useCallback(() => {
    form.reset(INITIAL_FORM_VALUES);
    setPendingFormData(null);
    setIsConfirmProvisionOpen(false);
    setIsResetConfirmOpen(false);
  }, [form]);

  const {
    discardDialogOpen,
    setDiscardDialogOpen,
    cancelLeave,
    confirmDiscardAndLeave,
  } = useUnsavedChangesGuard({
    hasUnsavedChanges: form.formState.isDirty,
    onDiscard: resetUserForm,
    currentPath: "/users/new",
  });

  const { isSubmitting } = form.formState;

  const { activeHeadByOffice, nextSequenceByOffice } = useMemo(() => {
    const headMap: Record<string, string> = {};
    const countMap: Record<string, number> = {};

    for (const u of existingUsers) {
      countMap[u.capitolOffice] = (countMap[u.capitolOffice] || 0) + 1;
      if (u.isActive && u.isOfficeHead && !headMap[u.capitolOffice]) {
        headMap[u.capitolOffice] = u.fullName;
      }
    }

    const nextSeqMap: Record<string, number> = {};
    for (const [officeName, count] of Object.entries(countMap)) {
      nextSeqMap[officeName] = count + 1;
    }

    return {
      activeHeadByOffice: headMap,
      nextSequenceByOffice: nextSeqMap,
    };
  }, [existingUsers]);

  function handleResetClick() {
    const values = form.getValues();
    const hasValues = Object.values(values).some(
      (val) => Boolean(val && typeof val === "string" && val.trim().length > 0)
    );

    if (!hasValues) {
      form.reset(INITIAL_FORM_VALUES);
      return;
    }

    setIsResetConfirmOpen(true);
  }

  function handleConfirmReset() {
    form.reset(INITIAL_FORM_VALUES);
    setIsResetConfirmOpen(false);
    setPendingFormData(null);
    toast.info("Form reset", {
      description: "User provisioning inputs have been cleared.",
    });
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.clearErrors();

    const parsed = userProvisioningSchema.safeParse(form.getValues());
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const firstField = firstIssue?.path?.[0] as keyof UserProvisioningFormData | undefined;
      if (firstField) {
        form.setError(firstField, {
          type: "manual",
          message: firstIssue.message,
        });
        try {
          form.setFocus(firstField);
        } catch {
          if (firstField === "capitolOffice") {
            document.getElementById("capitolOffice")?.focus();
          }
        }
      }
      toast.warning("Incomplete User Credentials", {
        description: firstIssue?.message || "Please complete the highlighted required field.",
      });
      return;
    }

    if (
      parsed.data.roleId === "ro" &&
      !activeHeadByOffice[parsed.data.capitolOffice] &&
      !parsed.data.isOfficeHead
    ) {
      form.setError("roleId", {
        type: "manual",
        message: `Create the Department Office Head account for ${parsed.data.capitolOffice} first before adding regular RO staff.`,
      });
      toast.warning("Office Head Required First", {
        description: `The first RO account for ${parsed.data.capitolOffice} must be the Department Office Head.`,
      });
      return;
    }

    setPendingFormData(parsed.data);
    setIsConfirmProvisionOpen(true);
  }

  async function handleConfirmProvision() {
    if (!pendingFormData) return;
    setIsSubmittingProvision(true);

    const selectedRole = DEFAULT_ROLES.find(
      (role) => role.id === pendingFormData.roleId
    );
    const roleTitle = selectedRole?.title || "Assigned Role";
    const officeShortName = pendingFormData.capitolOffice;

    const provisionPromise = provisionUserAction(pendingFormData);

    toast.promise(provisionPromise, {
      loading: `Provisioning account for ${pendingFormData.fullName}...`,
      success: (res) => {
        if (!res.success) throw new Error(res.error || "Provisioning failed.");
        return `Account provisioned: ${res.user?.employeeId}`;
      },
      error: (err: unknown) =>
        err instanceof Error ? err.message : "Failed to provision user account.",
      description: `Assigned to ${officeShortName} with ${roleTitle} permissions.`,
    });

    try {
      const res = await provisionPromise;
      if (!res.success) {
        if (res.fieldError) {
          form.setError(res.fieldError.field, {
            type: "server",
            message: res.fieldError.message,
          });
        }
        return;
      }

      setIsConfirmProvisionOpen(false);
      form.reset(INITIAL_FORM_VALUES);
      setPendingFormData(null);
    } catch {
      // Keep modal open on failure
    } finally {
      setIsSubmittingProvision(false);
    }
  }

  const selectedRole = DEFAULT_ROLES.find(
    (role) => role.id === pendingFormData?.roleId
  );
  const selectedRoleTitle = selectedRole?.title || "System Role";
  const selectedOfficeShortName =
    pendingFormData?.capitolOffice || "Designated Office";

  const previewAutoId = useMemo(() => {
    if (!pendingFormData) return "";
    const code = getOfficeAcronym(pendingFormData.capitolOffice);
    const seq = String(nextSequenceByOffice[pendingFormData.capitolOffice] ?? 1).padStart(4, "0");
    return pendingFormData.roleId === "driver"
      ? `${code}-DRV-${seq}`
      : `EMP-${code}-${seq}`;
  }, [pendingFormData, nextSequenceByOffice]);

  return (
    <>
      <Card className="border-border bg-card shadow-xs rounded-xl overflow-visible relative z-20">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border px-4 sm:px-6 pt-8 sm:pt-10 pb-5 sm:pb-6 bg-card rounded-t-xl">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-muted border border-border text-muted-foreground flex items-center justify-center shrink-0">
              <UserPlus className="size-5" />
            </div>
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              New User Provisioning &amp; Role Assignment
            </CardTitle>
          </div>

          <Badge
            variant="outline"
            className="bg-muted/40 text-muted-foreground border-border font-semibold text-xs px-3 py-1 shrink-0"
          >
            User Provisioning
          </Badge>
        </CardHeader>

        <CardContent className="px-4 sm:px-6 pt-6 pb-6 space-y-6">
          <Form {...form}>
            <form
              onSubmit={handleFormSubmit}
              className="space-y-6"
              noValidate
            >
              <EmployeeCredentialsSection />

              <CapitolOfficeSection
                availableOffices={availableOffices}
                nextSequenceByOffice={nextSequenceByOffice}
              />

              <RoleSelectionSection activeHeadByOffice={activeHeadByOffice} />

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetClick}
                  disabled={isSubmitting || isSubmittingProvision}
                  className="h-10 px-4 font-semibold text-xs sm:text-sm cursor-pointer order-2 sm:order-1"
                >
                  Reset Form
                </Button>

                <Button
                  type="submit"
                  disabled={isSubmitting || isSubmittingProvision}
                  className="h-10 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm rounded-lg shadow-2xs cursor-pointer order-1 sm:order-2"
                >
                  {isSubmitting || isSubmittingProvision
                    ? "Provisioning..."
                    : "Provision User Account"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <ConfirmationModal
        isOpen={isConfirmProvisionOpen}
        onOpenChange={(open) => {
          if (!isSubmittingProvision) {
            setIsConfirmProvisionOpen(open);
            if (!open) setPendingFormData(null);
          }
        }}
        variant="primary"
        title="Confirm User Provisioning"
        description={
          pendingFormData
            ? `Provision ${pendingFormData.fullName} (Auto ID: ${previewAutoId}) as ${selectedRoleTitle}${pendingFormData.isOfficeHead ? " [Department Head]" : ""} in ${selectedOfficeShortName}?`
            : "Confirm user provisioning details."
        }
        confirmText="Provision Account"
        cancelText="Cancel"
        isLoading={isSubmittingProvision}
        onConfirm={handleConfirmProvision}
      />

      <ConfirmationModal
        isOpen={isResetConfirmOpen}
        onOpenChange={setIsResetConfirmOpen}
        variant="destructive"
        title="Discard Entered Details?"
        description="Are you sure you want to reset the user provisioning form? All entered credentials, office, and role selections will be cleared."
        confirmText="Reset Form"
        cancelText="Keep Editing"
        onConfirm={handleConfirmReset}
      />

      <DiscardLeaveDialog
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        description="You have unsaved user account details in this form. If you leave now, all entered fields and role selections will be cleared."
        onCancel={cancelLeave}
        onConfirmLeave={() => confirmDiscardAndLeave("/users")}
      />
    </>
  );
}
