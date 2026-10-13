"use client";

import { useMemo } from "react";
import { useFormContext } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { OfficeCombobox, type OfficeOption } from "@/components/shared/office-combobox";
import { CAPITOL_OFFICES } from "@/types/user.types";
import type { UserProvisioningFormData } from "@/schemas/user-provisioning.schema";

interface CapitolOfficeSectionProps {
  availableOffices?: (OfficeOption | string)[];
}

export function CapitolOfficeSection({
  availableOffices,
}: CapitolOfficeSectionProps = {}) {
  const { control } = useFormContext<UserProvisioningFormData>();

  const combinedOffices = useMemo(() => {
    const list: (OfficeOption | string)[] = [];
    if (availableOffices && availableOffices.length > 0) {
      list.push(...availableOffices);
    }

    for (const name of CAPITOL_OFFICES) {
      const exists = list.some((item) =>
        typeof item === "string"
          ? item.toLowerCase().trim() === name.toLowerCase().trim()
          : item.officeName.toLowerCase().trim() === name.toLowerCase().trim()
      );
      if (!exists) {
        list.push(name);
      }
    }
    return list;
  }, [availableOffices]);

  return (
    <section className="space-y-4">
      <h2 className="text-xs font-bold text-primary">
        Assigned provincial department
      </h2>

      <FormField
        control={control}
        name="capitolOffice"
        render={({ field, fieldState }) => (
          <FormItem className="space-y-2 text-left">
            <FormLabel>
              Assigned Capitol Office <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <OfficeCombobox
                id="capitolOffice"
                value={field.value}
                onChange={field.onChange}
                offices={combinedOffices}
                error={fieldState.invalid}
                placeholder="Search and select Capitol Office..."
              />
            </FormControl>
            <p className="text-xs text-muted-foreground">
              This office association strictly partitions trip requests, department fleets, and approvals.
            </p>
            <FormMessage />
          </FormItem>
        )}
      />
    </section>
  );
}
