import { z } from "zod";

export const approveGoExecutiveSchema = z.object({
  requestId: z.number().int().positive({ message: "Select a valid travel request." }),
  signerTitle: z
    .string()
    .trim()
    .min(3, { message: "Signer title is required." })
    .max(120)
    .optional(),
});

export type ApproveGoExecutiveInput = z.infer<typeof approveGoExecutiveSchema>;

export const returnGoExecutiveSchema = z.object({
  requestId: z.number().int().positive({ message: "Select a valid travel request." }),
  reasonCategory: z
    .string()
    .trim()
    .max(255, { message: "Keep flagged areas concise." })
    .optional(),
  reason: z
    .string()
    .trim()
    .min(5, { message: "Enter disapproval or return reason (min 5 characters)." })
    .max(200, { message: "Keep reason concise (maximum 200 characters)." }),
});

export type ReturnGoExecutiveInput = z.infer<typeof returnGoExecutiveSchema>;
