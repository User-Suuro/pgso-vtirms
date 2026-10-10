import { z } from "zod";

export const userProvisioningSchema = z.object({
  employeeId: z
    .string()
    .min(1, { message: "Enter the plantilla or employee ID" })
    .regex(/^EMP-[A-Z]+-\d+$/i, {
      message: "Employee ID must follow the standard format (e.g. EMP-PHO-0192)",
    }),
  fullName: z
    .string()
    .min(2, { message: "Enter the complete full name with title/suffix" }),
  email: z
    .string()
    .min(1, { message: "Enter the official provincial email" })
    .email({ message: "Enter a valid email address (e.g. name@camarinesnorte.gov.ph)" }),
  contactNumber: z
    .string()
    .min(1, { message: "Enter the official contact number" })
    .regex(/^[0-9+()-\s]{7,20}$/, {
      message: "Enter a valid phone number (e.g. 0919-552-3341)",
    }),
  capitolOffice: z
    .string()
    .min(1, { message: "Select an assigned Capitol Office from the list" }),
  roleId: z
    .string()
    .min(1, { message: "Select a system role for this user" }),
});

export type UserProvisioningFormData = z.infer<typeof userProvisioningSchema>;
