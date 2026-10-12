import { z } from "zod";

export const renewalSchema = z.object({
  vehicleId: z
    .number({ message: "Please select a vehicle from the fleet" })
    .positive({ message: "Please select a vehicle from the fleet" }),
  renewalType: z.enum(["lto", "gsis", "both"], {
    message: "Select the renewal type (LTO, GSIS, or Both)",
  }),
  referenceNumber: z
    .string()
    .min(3, { message: "Enter a valid Official Receipt (OR) or Policy Number" })
    .max(100, { message: "Reference number cannot exceed 100 characters" }),
  amount: z
    .string()
    .min(1, { message: "Enter the official renewal fee or premium amount" })
    .regex(/^\d+(\.\d{1,2})?$/, {
      message: "Enter a valid monetary amount (e.g. 8487.18)",
    }),
  effectiveDate: z
    .string()
    .min(1, { message: "Enter the transaction or issue date (YYYY-MM-DD)" }),
  expiryDate: z
    .string()
    .min(1, { message: "Enter the expiration date (YYYY-MM-DD)" }),
  checkNo: z
    .string()
    .max(100, { message: "Check number cannot exceed 100 characters" })
    .optional(),
  remarks: z
    .string()
    .max(500, { message: "Remarks cannot exceed 500 characters" })
    .optional(),
});

export type RenewalFormData = z.infer<typeof renewalSchema>;
