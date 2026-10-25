import { z } from "zod";

const monetaryRegex = /^\d+(\.\d{1,2})?$/;

export const renewalSchema = z
  .object({
    vehicleId: z
      .number({ message: "Please select a vehicle from the fleet" })
      .positive({ message: "Please select a vehicle from the fleet" }),
    renewalType: z.enum(["lto", "gsis", "both"], {
      message: "Select renewal type (LTO Registration, GSIS Insurance, or Both)",
    }),

    // LTO Registration Fields
    ltoRegistrationOrNo: z.string().optional(),
    ltoCrNo: z.string().max(100).optional(),
    ltoEmissionOrNo: z.string().max(100).optional(),
    ltoAmount: z.string().optional(),
    ltoDateRegistered: z.string().optional(),
    ltoExpiryDate: z.string().optional(),
    ltoCheckNo: z.string().max(100).optional(),
    ltoMvisrNo: z.string().max(100).optional(),
    ltoMvisrDateInspected: z.string().optional(),
    ltoRemarks: z.string().max(500).optional(),

    // GSIS Insurance Fields
    gsisPolicyNo: z.string().optional(),
    gsisCocNo: z.string().max(100).optional(),
    gsisAmount: z.string().optional(),
    gsisDateInsured: z.string().optional(),
    gsisExpiryDate: z.string().optional(),
    gsisCheckNo: z.string().max(100).optional(),
    gsisRemarks: z.string().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.renewalType === "lto" || data.renewalType === "both") {
      if (!data.ltoRegistrationOrNo || data.ltoRegistrationOrNo.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoRegistrationOrNo"],
          message: "Enter the LTO Official Receipt (OR) Number",
        });
      }
      if (!data.ltoAmount || !monetaryRegex.test(data.ltoAmount.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoAmount"],
          message: "Enter a valid LTO fee amount (e.g. 8487.18)",
        });
      }
      if (!data.ltoDateRegistered || data.ltoDateRegistered.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoDateRegistered"],
          message: "Enter the LTO registration date",
        });
      }
      if (!data.ltoExpiryDate || data.ltoExpiryDate.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoExpiryDate"],
          message: "Enter the LTO expiration date",
        });
      }
    }

    if (data.renewalType === "gsis" || data.renewalType === "both") {
      if (!data.gsisPolicyNo || data.gsisPolicyNo.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisPolicyNo"],
          message: "Enter the GSIS Insurance Policy Number",
        });
      }
      if (!data.gsisAmount || !monetaryRegex.test(data.gsisAmount.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisAmount"],
          message: "Enter a valid GSIS premium amount (e.g. 5240.50)",
        });
      }
      if (!data.gsisDateInsured || data.gsisDateInsured.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisDateInsured"],
          message: "Enter the GSIS insurance effectivity date",
        });
      }
      if (!data.gsisExpiryDate || data.gsisExpiryDate.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisExpiryDate"],
          message: "Enter the GSIS expiration date",
        });
      }
    }
  });

export type RenewalFormData = z.infer<typeof renewalSchema>;
