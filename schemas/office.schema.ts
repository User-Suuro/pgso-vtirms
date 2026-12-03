import { z } from "zod";
import { isValidPersonName } from "@/lib/validation-patterns";

export const officeSchema = z.object({
  officeName: z
    .string()
    .trim()
    .min(3, { message: "Enter the complete official office name (minimum 3 characters)" })
    .max(80, { message: "Office name cannot exceed 80 characters" })
    .regex(/^[A-Za-z(][A-Za-z0-9\s.,/&()-]*$/, {
      message: "Office name must start with a letter or '(' (e.g. (GO) ProVet)",
    }),
  shortCode: z
    .string()
    .trim()
    .min(2, { message: "Enter the official acronym or short code (e.g. PGSO)" })
    .max(12, { message: "Short code must be 12 characters or less" })
    .regex(/^[A-Za-z0-9-]+$/, {
      message: "Short code may only contain letters, numbers, and hyphens",
    }),
  contactPerson: z
    .string()
    .trim()
    .max(50, { message: "Department head name cannot exceed 50 characters" })
    .refine(isValidPersonName, {
      message: "Enter department head's full name (First and Last name)",
    }),
  contactNumber: z
    .string()
    .trim()
    .min(3, {
      message: "Enter a contact number, Messenger name, or contact person (minimum 3 characters)",
    })
    .max(50, { message: "Contact number / person cannot exceed 50 characters" }),
  description: z
    .string()
    .max(140, { message: "Description must be 140 characters or less" })
    .optional()
    .or(z.literal("")),
});

export type OfficeFormData = z.infer<typeof officeSchema>;
