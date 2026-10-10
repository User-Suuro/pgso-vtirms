"use client";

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
      <h2 className="text-xs font-bold uppercase tracking-normal text-primary">
        Government Employee Credentials
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        <FormField
          control={control}
          name="employeeId"
          render={({ field }) => (
            <FormItem className="space-y-2 text-left">
              <FormLabel>
                Employee ID <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="EMP-PHO-0192"
                  className="h-10 px-3 text-xs sm:text-sm bg-card border-input rounded-lg focus-visible:ring-primary/30"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="fullName"
          render={({ field }) => (
            <FormItem className="space-y-2 text-left">
              <FormLabel>
                Full Name with Title / Suffix <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  placeholder="Dr. Arlene G. Mendoza, MD"
                  className="h-10 px-3 text-xs sm:text-sm bg-card border-input rounded-lg focus-visible:ring-primary/30"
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
            <FormItem className="space-y-2 text-left">
              <FormLabel>
                Official Provincial Email (Username) <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="email"
                  placeholder="arlene.mendoza@camarinesnorte.gov.ph"
                  className="h-10 px-3 text-xs sm:text-sm bg-card border-input rounded-lg focus-visible:ring-primary/30"
                />
              </FormControl>
              <p className="text-xs text-muted-foreground">
                Official email or Employee ID acts as the login username.
              </p>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="contactNumber"
          render={({ field }) => (
            <FormItem className="space-y-2 text-left">
              <FormLabel>
                Official Contact Number <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="tel"
                  placeholder="0919-552-3341"
                  className="h-10 px-3 text-xs sm:text-sm bg-card border-input rounded-lg focus-visible:ring-primary/30"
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
