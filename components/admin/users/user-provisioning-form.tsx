"use client";

import { useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "@phosphor-icons/react/dist/ssr";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { ConfirmationModal } from "@/components/shared/confirmation-modal";
import { toast } from "@/lib/toast";
import { DEFAULT_ROLES } from "@/types/user.types";
import { EmployeeCredentialsSection } from "./employee-credentials-section";
import { CapitolOfficeSection } from "./capitol-office-section";
import { RoleSelectionSection } from "./role-selection-section";
import {
  userProvisioningSchema,
  type UserProvisioningFormData,
} from "@/schemas/user-provisioning.schema";
import { provisionUserAction } from "@/actions/user.actions";

const INITIAL_FORM_VALUES: UserProvisioningFormData = {
  employeeId: "",
  fullName: "",
  email: "",
  contactNumber: "",
  capitolOffice: "",
  roleId: "",
};

import type { OfficeOption } from "@/components/shared/office-combobox";

interface UserProvisioningFormProps {
  availableOffices?: (OfficeOption | string)[];
}

export function UserProvisioningForm({
  availableOffices,
}: UserProvisioningFormProps = {}) {
  const [isConfirmProvisionOpen, setIsConfirmProvisionOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [pendingFormData, setPendingFormData] =
    useState<UserProvisioningFormData | null>(null);
  const [isSubmittingProvision, setIsSubmittingProvision] = useState(false);

  const form = useForm<UserProvisioningFormData>({
    resolver: zodResolver(userProvisioningSchema),
    mode: "onTouched",
    defaultValues: INITIAL_FORM_VALUES,
  });

  const { isSubmitting } = form.formState;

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

  function onInvalid(errors: FieldErrors<UserProvisioningFormData>) {
    const errorKeys = Object.keys(errors) as (keyof UserProvisioningFormData)[];
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];
      const firstError = errors[firstKey]?.message || "Please complete all required credentials.";
      toast.warning("Incomplete User Credentials", {
        description: String(firstError),
      });
      form.setFocus(firstKey);
    }
  }

  function handleFormSubmit(data: UserProvisioningFormData) {
    setPendingFormData(data);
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
      // Per rule: "Modal action fails → keep the modal open, show an error toast"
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

  return (
    <>
      <Card className="border-border bg-card shadow-xs rounded-xl overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border/80 p-4 sm:p-6 bg-muted/20">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <UserPlus className="size-5" />
            </div>
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              New User Provisioning & Role Assignment
            </CardTitle>
          </div>

          <Badge
            variant="secondary"
            className="bg-primary/10 text-primary border-transparent font-bold text-xs px-3 py-1 shrink-0"
          >
            User Provisioning
          </Badge>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 lg:p-8 space-y-8">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleFormSubmit, onInvalid)}
              className="space-y-8"
              noValidate
            >
              <EmployeeCredentialsSection />

              <CapitolOfficeSection availableOffices={availableOffices} />

              <RoleSelectionSection />

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetClick}
                  disabled={isSubmitting || isSubmittingProvision}
                  className="h-10 px-4 font-semibold text-xs sm:text-sm cursor-pointer order-2 sm:order-1 active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                  Reset Form
                </Button>

                <Button
                  type="submit"
                  disabled={isSubmitting || isSubmittingProvision}
                  className="h-10 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs sm:text-sm rounded-lg shadow-sm cursor-pointer order-1 sm:order-2 active:scale-[0.98] transition-all duration-150 ease-out focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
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

      {/* Confirmation Modal before Provisioning */}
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
            ? `Are you sure you want to provision an account for ${pendingFormData.fullName} (${pendingFormData.employeeId}) with ${selectedRoleTitle} permissions in ${selectedOfficeShortName}?`
            : "Confirm user provisioning details."
        }
        confirmText="Provision Account"
        cancelText="Cancel"
        isLoading={isSubmittingProvision}
        onConfirm={handleConfirmProvision}
      />

      {/* Confirmation Modal before Resetting (Discard Changes) */}
      <ConfirmationModal
        isOpen={isResetConfirmOpen}
        onOpenChange={setIsResetConfirmOpen}
        variant="destructive"
        title="Discard Entered Details?"
        description="Are you sure you want to reset the user provisioning form? All entered government credentials, office, and role selections will be discarded. This action cannot be undone."
        confirmText="Reset Form"
        cancelText="Keep Editing"
        onConfirm={handleConfirmReset}
      />
    </>
  );
}
