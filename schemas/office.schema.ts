import { z } from "zod";

export const officeSchema = z.object({
  officeName: z
    .string()
    .min(2, { message: "Enter the complete official office name" }),
  shortCode: z
    .string()
    .min(1, { message: "Enter the official acronym or short code (e.g. PGSO)" })
    .max(20, { message: "Short code must be 20 characters or less" }),
  contactPerson: z
    .string()
    .min(1, { message: "Enter the department head or contact person" }),
  contactNumber: z
    .string()
    .min(1, { message: "Enter the official contact number" })
    .regex(/^[0-9+()-\s]{7,20}$/, {
      message: "Enter a valid phone number (e.g. 054-721-0003 or 0919-552-0001)",
    }),
  description: z
    .string()
    .max(500, { message: "Description must be 500 characters or less" })
    .optional()
    .or(z.literal("")),
});

export type OfficeFormData = z.infer<typeof officeSchema>;
