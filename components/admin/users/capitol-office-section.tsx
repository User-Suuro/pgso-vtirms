"use client";

import { useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";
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
  nextSequenceByOffice?: Record<string, number>;
}

export function getOfficeAcronym(officeName?: string): string {
  if (!officeName) return "PGSO";
  const match = officeName.match(/\(([^)]+)\)/);
  const raw = match ? match[1] : officeName.slice(0, 6);
  return raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "PGSO";
}

export function CapitolOfficeSection({
  availableOffices,
  nextSequenceByOffice = {},
}: CapitolOfficeSectionProps = {}) {
  const { control } = useFormContext<UserProvisioningFormData>();

  const selectedOffice = useWatch({ control, name: "capitolOffice" });
  const selectedRole = useWatch({ control, name: "roleId" });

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

  const previewEmployeeId = useMemo(() => {
    const code = getOfficeAcronym(selectedOffice);
    const nextSeq = nextSequenceByOffice[selectedOffice] ?? 1;
    const padded = String(nextSeq).padStart(4, "0");
    return selectedRole === "driver"
      ? `${code}-DRV-${padded}`
      : `EMP-${code}-${padded}`;
  }, [selectedOffice, selectedRole, nextSequenceByOffice]);

  return (
    <section className="space-y-4 pt-5 border-t border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
          Assigned Capitol Department
        </h2>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-border bg-muted/30 text-xs">
          <span className="text-muted-foreground font-medium">Auto Employee ID:</span>
          <span className="font-mono font-bold text-primary">{previewEmployeeId}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <FormField
          control={control}
          name="capitolOffice"
          render={({ field, fieldState }) => (
            <FormItem className="space-y-1.5 text-left">
              <FormLabel className="text-xs font-semibold">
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
              <FormMessage />
            </FormItem>
          )}
        />

        {selectedRole !== "driver" && (
          <FormField
            control={control}
            name="isDriver"
            render={({ field }) => (
              <FormItem className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-0">
                <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
                  <FormControl>
                    <input
                      type="checkbox"
                      checked={field.value}
                      onChange={(e) => field.onChange(e.target.checked)}
                      className="mt-0.5 size-4 accent-primary rounded cursor-pointer"
                    />
                  </FormControl>
                  <div>
                    <span className="text-xs font-semibold text-foreground block">
                      Also Certified as Motorpool Driver
                    </span>
                    <span className="text-[11px] text-muted-foreground block mt-0.5">
                      Allows this account to be assigned trips without a separate driver login.
                    </span>
                  </div>
                </label>
              </FormItem>
            )}
          />
        )}
      </div>
    </section>
  );
}
