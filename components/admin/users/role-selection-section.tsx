"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useFormContext, useWatch } from "react-hook-form";
import { Buildings, Info, ShieldCheck, UserCheck } from "@phosphor-icons/react/dist/ssr";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RoleCard } from "./role-card";
import { DEFAULT_ROLES, type RoleOption } from "@/types/user.types";
import type { UserProvisioningFormData } from "@/schemas/user-provisioning.schema";
import { toast } from "@/lib/toast";

interface RoleSelectionSectionProps {
  roles?: RoleOption[];
  activeHeadByOffice?: Record<string, string>;
}

export function RoleSelectionSection({
  roles = DEFAULT_ROLES,
  activeHeadByOffice = {},
}: RoleSelectionSectionProps) {
  const { control, setValue, getValues } = useFormContext<UserProvisioningFormData>();
  const [isHeadModalOpen, setIsHeadModalOpen] = useState(false);

  const selectedOffice = useWatch({ control, name: "capitolOffice" });
  const selectedRole = useWatch({ control, name: "roleId" });
  const isOfficeHead = useWatch({ control, name: "isOfficeHead" });

  const hasSelectedOffice = Boolean(selectedOffice && selectedOffice.trim().length > 0);
  const isPgso = Boolean(
    selectedOffice &&
      (selectedOffice.includes("PGSO") ||
        selectedOffice.toLowerCase().includes("general services"))
  );
  const isExecutiveOffice = Boolean(
    selectedOffice &&
      (selectedOffice.includes("(PGO)") ||
        selectedOffice.includes("(PAO)") ||
        selectedOffice.toLowerCase().includes("governor") ||
        selectedOffice.toLowerCase().includes("administrator"))
  );

  const filteredRoles = useMemo(() => {
    const provisionableRoles = roles.filter((role) => role.id !== "driver");
    if (!hasSelectedOffice) return provisionableRoles;
    if (isPgso) return provisionableRoles.filter((role) => role.id !== "go");
    if (isExecutiveOffice) return provisionableRoles.filter((role) => role.id === "ro" || role.id === "go");
    return provisionableRoles.filter((role) => role.id === "ro");
  }, [roles, hasSelectedOffice, isPgso, isExecutiveOffice]);

  useEffect(() => {
    if (!hasSelectedOffice) return;
    const currentRole = getValues("roleId");

    if (isPgso) {
      if (currentRole === "go") {
        setValue("roleId", "", { shouldValidate: true });
      }
    } else if (isExecutiveOffice) {
      if (currentRole !== "ro" && currentRole !== "go") {
        setValue("roleId", "go", { shouldValidate: true });
      }
    } else {
      if (currentRole !== "ro") {
        setValue("roleId", "ro", { shouldValidate: true });
      }
    }
  }, [selectedOffice, isPgso, isExecutiveOffice, hasSelectedOffice, setValue, getValues]);

  // Clear isOfficeHead whenever office changes or role switches away from 'ro'
  useEffect(() => {
    if (selectedRole !== "ro" && getValues("isOfficeHead")) {
      setValue("isOfficeHead", false);
    }
  }, [selectedRole, setValue, getValues]);

  useEffect(() => {
    if (getValues("isOfficeHead")) {
      setValue("isOfficeHead", false);
    }
  }, [selectedOffice, setValue, getValues]);

  const existingHeadName = hasSelectedOffice
    ? activeHeadByOffice[selectedOffice] || ""
    : "";

  return (
    <section className="space-y-4 pt-5 border-t border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
          System Role &amp; Permissions
        </h2>
        {hasSelectedOffice && (
          <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
            {isPgso ? (
              <>
                <ShieldCheck className="size-3.5 text-primary" />
                PGSO Operational &amp; Requesting Office Roles
              </>
            ) : (
              <>
                <Buildings className="size-3.5 text-primary" />
                {isExecutiveOffice ? "Executive & Department Roles" : "Requester Office Role"}
              </>
            )}
          </span>
        )}
      </div>

      <FormField
        control={control}
        name="roleId"
        render={({ field }) => (
          <FormItem className="space-y-3 text-left">
            <FormLabel className="sr-only">
              Select User Role <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredRoles.map((role) => (
                  <RoleCard
                    key={role.id}
                    role={role}
                    isSelected={field.value === role.id}
                    onSelect={() => field.onChange(role.id)}
                  />
                ))}
              </div>
            </FormControl>

            <div className="p-3 rounded-xl border border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
              <div className="flex items-start gap-2">
                <Info className="size-4 text-primary shrink-0 mt-0.5" />
                <span>
                  Assigning a dedicated <strong className="text-foreground">Motorpool or Department Driver</strong>? Drivers require LTO license credentials and must be registered in Driver Management.
                </span>
              </div>
              <Link
                href="/drivers/new"
                className="font-semibold text-primary hover:underline whitespace-nowrap shrink-0"
              >
                Register Certified Driver →
              </Link>
            </div>

            {selectedRole === "ro" && hasSelectedOffice && (
              <div className="p-3.5 rounded-xl border border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <UserCheck className="size-4 text-primary shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-foreground">
                      Department Office Head Role (1 active Head per office)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {existingHeadName
                        ? `Active Head: ${existingHeadName}`
                        : isOfficeHead
                        ? `Selected as Office Head for ${selectedOffice} (click Provision Account to save)`
                        : "No active Department Head assigned"}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant={isOfficeHead ? "default" : "outline"}
                  size="sm"
                  onClick={() => setIsHeadModalOpen(true)}
                  className="h-8 px-3 text-xs font-semibold cursor-pointer shrink-0"
                >
                  {existingHeadName
                    ? "Office Head Assigned"
                    : isOfficeHead
                    ? "Office Head ✓"
                    : "Assign Office Head"}
                </Button>
              </div>
            )}

            <FormMessage />
          </FormItem>
        )}
      />

      <Dialog open={isHeadModalOpen} onOpenChange={setIsHeadModalOpen}>
        <DialogContent className="w-full sm:max-w-md p-0 overflow-hidden border border-border shadow-xl gap-0">
          <DialogHeader className="p-5 pr-12 pb-4 border-b border-border bg-muted/20">
            <DialogTitle className="text-base font-bold text-foreground">
              Department Office Head Role
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-0.5">
              {selectedOffice || "Capitol Department"}
            </DialogDescription>
          </DialogHeader>

          <div className="p-5 text-xs text-muted-foreground leading-relaxed">
            {existingHeadName ? (
              <p>
                <strong className="text-foreground">{selectedOffice}</strong> already has an active Office Head (
                <strong className="text-foreground">{existingHeadName}</strong>). Only one active Office Head is permitted per Capitol office.
              </p>
            ) : (
              <p>
                Designating this account as Department Office Head unlocks the{" "}
                <strong className="text-foreground">For My Approval</strong> sign-off queue and date-ranged Acting OIC delegation.
              </p>
            )}
          </div>

          <DialogFooter className="p-4 bg-muted/20 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsHeadModalOpen(false)}
              className="h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              Close
            </Button>
            {!existingHeadName && isOfficeHead && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setValue("isOfficeHead", false);
                  setIsHeadModalOpen(false);
                }}
                className="h-9 px-4 text-xs font-semibold text-destructive cursor-pointer"
              >
                Remove Head Role
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={Boolean(existingHeadName)}
              onClick={() => {
                setValue("isOfficeHead", true);
                setIsHeadModalOpen(false);
                toast.info("Office Head role selected on form", {
                  description: `Click Provision Account below to create and save this user as ${selectedOffice} Office Head.`,
                });
              }}
              className="h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              {existingHeadName ? "Head Already Assigned" : "Assign as Office Head"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
