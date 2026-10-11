"use client";

import { useFormContext } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { RoleCard } from "@/components/users/role-card";
import { DEFAULT_ROLES, type RoleOption } from "@/types/user.types";
import type { UserProvisioningFormData } from "@/schemas/user-provisioning.schema";

interface RoleSelectionSectionProps {
  roles?: RoleOption[];
}

export function RoleSelectionSection({
  roles = DEFAULT_ROLES,
}: RoleSelectionSectionProps) {
  const { control } = useFormContext<UserProvisioningFormData>();

  return (
    <section className="space-y-4">
      <h2 className="text-xs font-bold text-primary">
        System role & permissions
      </h2>

      <FormField
        control={control}
        name="roleId"
        render={({ field }) => (
          <FormItem className="space-y-2 text-left">
            <FormLabel className="sr-only">
              Select User Role <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {roles.map((role) => (
                  <RoleCard
                    key={role.id}
                    role={role}
                    isSelected={field.value === role.id}
                    onSelect={() => field.onChange(role.id)}
                  />
                ))}
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </section>
  );
}
