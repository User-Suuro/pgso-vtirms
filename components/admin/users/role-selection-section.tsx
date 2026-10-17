"use client";

import { useEffect, useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Info, Buildings, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { RoleCard } from "./role-card";
import { DEFAULT_ROLES, type RoleOption } from "@/types/user.types";
import type { UserProvisioningFormData } from "@/schemas/user-provisioning.schema";

interface RoleSelectionSectionProps {
  roles?: RoleOption[];
}

export function RoleSelectionSection({
  roles = DEFAULT_ROLES,
}: RoleSelectionSectionProps) {
  const { control, setValue, getValues } = useFormContext<UserProvisioningFormData>();

  const selectedOffice = useWatch({
    control,
    name: "capitolOffice",
  });

  const hasSelectedOffice = Boolean(selectedOffice && selectedOffice.trim().length > 0);
  const isPgso = Boolean(
    selectedOffice &&
      (selectedOffice.includes("PGSO") ||
        selectedOffice.toLowerCase().includes("general services"))
  );

  // Filter roles based on the selected office:
  // - When PGSO is selected: Requesting Office (ro) does not show.
  // - When any other office is selected: only Requesting Office (ro) shows.
  // - When no office is selected yet: show all available roles.
  const filteredRoles = useMemo(() => {
    if (!hasSelectedOffice) {
      return roles;
    }
    if (isPgso) {
      return roles.filter((role) => role.id !== "ro");
    }
    return roles.filter((role) => role.id === "ro");
  }, [roles, hasSelectedOffice, isPgso]);

  // Synchronize roleId when office selection changes
  useEffect(() => {
    if (!hasSelectedOffice) return;

    const currentRole = getValues("roleId");

    if (isPgso) {
      // If switching to PGSO and current role is 'ro', reset it
      if (currentRole === "ro") {
        setValue("roleId", "", { shouldValidate: true });
      }
    } else {
      // If switching to a Requester Office, automatically select 'ro'
      if (currentRole !== "ro") {
        setValue("roleId", "ro", { shouldValidate: true });
      }
    }
  }, [selectedOffice, isPgso, hasSelectedOffice, setValue, getValues]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <h2 className="text-xs font-bold text-primary">
          System role & permissions
        </h2>
        {hasSelectedOffice && (
          <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
            {isPgso ? (
              <>
                <ShieldCheck className="size-3.5 text-primary" />
                Showing Internal PGSO Operational Roles
              </>
            ) : (
              <>
                <Buildings className="size-3.5 text-primary" />
                Showing Requester Office Role
              </>
            )}
          </span>
        )}
      </div>

      <FormField
        control={control}
        name="roleId"
        render={({ field }) => (
          <FormItem className="space-y-2 text-left">
            <FormLabel className="sr-only">
              Select User Role <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <div
                className={
                  filteredRoles.length === 1
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                    : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                }
              >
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

            {hasSelectedOffice && !isPgso && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1">
                <Info className="size-3.5 text-primary shrink-0" />
                <span>
                  Employees under this provincial department are registered exclusively as Requesters to submit official vehicle trip requests.
                </span>
              </p>
            )}

            {hasSelectedOffice && isPgso && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1">
                <Info className="size-3.5 text-primary shrink-0" />
                <span>
                  Select the operational responsibility for this internal PGSO employee (Dispatch, LTO/Insurance, Driver, or Administration).
                </span>
              </p>
            )}

            <FormMessage />
          </FormItem>
        )}
      />
    </section>
  );
}
