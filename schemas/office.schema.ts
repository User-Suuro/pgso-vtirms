import { z } from "zod";

export const officeSchema = z.object({
  officeName: z
    .string()
    .min(2, { message: "Enter the complete official office name" })
    .max(60, { message: "Office name cannot exceed 60 characters" }),
  shortCode: z
    .string()
    .min(1, { message: "Enter the official acronym or short code (e.g. PGSO)" })
    .max(12, { message: "Short code must be 12 characters or less" }),
  contactPerson: z
    .string()
    .min(1, { message: "Enter the department head or contact person" })
    .max(50, { message: "Department head name cannot exceed 50 characters" }),
  contactNumber: z
    .string()
    .min(1, { message: "Enter the official contact number" })
    .max(20, { message: "Contact number cannot exceed 20 characters" })
    .regex(/^[0-9+()-\s]{7,20}$/, {
      message: "Enter a valid phone number (e.g. 054-721-0003 or 0919-552-0001)",
    }),
  description: z
    .string()
    .max(100, { message: "Description must be 100 characters or less" })
    .optional()
    .or(z.literal("")),
});

export type OfficeFormData = z.infer<typeof officeSchema>;
