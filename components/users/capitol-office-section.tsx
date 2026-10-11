"use client";

import { useFormContext } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { CAPITOL_OFFICES } from "@/types/user.types";
import type { UserProvisioningFormData } from "@/schemas/user-provisioning.schema";

interface CapitolOfficeSectionProps {
  availableOffices?: string[];
}

export function CapitolOfficeSection({
  availableOffices,
}: CapitolOfficeSectionProps = {}) {
  const { control } = useFormContext<UserProvisioningFormData>();

  const officeList =
    availableOffices && availableOffices.length > 0
      ? Array.from(new Set([...availableOffices, ...CAPITOL_OFFICES]))
      : CAPITOL_OFFICES;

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
              <div className="relative">
                <select
                  {...field}
                  id="capitolOffice"
                  aria-invalid={fieldState.invalid}
                  className="h-10 px-3 w-full rounded-lg border border-input bg-card text-foreground text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer shadow-2xs transition-colors appearance-none aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
                >
                  <option value="">Select an assigned Capitol Office</option>
                  {officeList.map((office) => (
                    <option key={office} value={office}>
                      {office}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground">
                  <svg
                    className="size-4"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </div>
              </div>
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
