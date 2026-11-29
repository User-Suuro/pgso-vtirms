"use client";

import { formatPhContactNumber } from "@/lib/format-phone";

import { useFormContext } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { UserProvisioningFormData } from "@/schemas/user-provisioning.schema";

export function EmployeeCredentialsSection() {
  const { control } = useFormContext<UserProvisioningFormData>();

  return (
    <section className="space-y-4">
      <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
        Government Employee Credentials
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        <FormField
          control={control}
          name="fullName"
          render={({ field }) => (
            <FormItem className="space-y-1.5 text-left">
              <FormLabel className="text-xs font-semibold">
                Full Name with Title / Suffix <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={60}
                  placeholder="e.g. Dr. Arlene G. Mendoza, MD"
                  className="h-10 px-3 text-xs md:text-xs bg-card border-input rounded-lg focus-visible:ring-primary/30"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="email"
          render={({ field }) => (
            <FormItem className="space-y-1.5 text-left">
              <FormLabel className="text-xs font-semibold">
                Official Provincial Email (Login) <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="email"
                  maxLength={80}
                  placeholder="e.g. arlene.mendoza@camarinesnorte.gov.ph"
                  className="h-10 px-3 text-xs md:text-xs bg-card border-input rounded-lg focus-visible:ring-primary/30"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="contactNumber"
          render={({ field }) => (
            <FormItem className="space-y-1.5 text-left">
              <FormLabel className="text-xs font-semibold">
                Official Contact Number <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  placeholder="e.g. 0919-552-3341 or +63-919-552-3341"
                  onChange={(event) => {
                    field.onChange(formatPhContactNumber(event.target.value));
                  }}
                  className="h-10 px-3 text-xs md:text-xs bg-card border-input rounded-lg focus-visible:ring-primary/30"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </section>
  );
}
