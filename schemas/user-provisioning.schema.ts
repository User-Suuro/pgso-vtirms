import { z } from "zod";
import { isValidPersonName, isValidPhoneNumber } from "@/lib/validation-patterns";

export const userProvisioningSchema = z.object({
  employeeId: z
    .string()
    .max(50, { message: "Employee ID cannot exceed 50 characters" })
    .optional()
    .or(z.literal("")),
  fullName: z
    .string()
    .trim()
    .max(60, { message: "Full name cannot exceed 60 characters" })
    .refine(isValidPersonName, {
      message: "Enter full name (First and Last name, e.g. Juan Dela Cruz)",
    }),
  email: z
    .string()
    .min(1, { message: "Enter the official provincial email" })
    .email({ message: "Enter a valid email address (e.g. name@camarinesnorte.gov.ph)" })
    .max(80, { message: "Email cannot exceed 80 characters" }),
  contactNumber: z
    .string()
    .trim()
    .refine(isValidPhoneNumber, {
      message: "Enter a valid phone number (7-13 digits, e.g. 0919-552-3341)",
    }),
  capitolOffice: z
    .string()
    .min(1, { message: "Select an assigned Capitol Office from the list" })
    .max(120, { message: "Office name cannot exceed 120 characters" }),
  roleId: z
    .string()
    .min(1, { message: "Select a system role for this user" }),
  isDriver: z.boolean(),
  isOfficeHead: z.boolean(),
});

export type UserProvisioningFormData = z.infer<typeof userProvisioningSchema>;
