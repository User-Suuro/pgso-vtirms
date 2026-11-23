import { z } from "zod";

export const updateOwnContactSchema = z.object({
  contactNumber: z
    .string()
    .trim()
    .min(7, { message: "Enter a valid contact number (at least 7 digits)." })
    .max(30, { message: "Contact number cannot exceed 30 characters." })
    .refine((val) => val.replace(/\D/g, "").length >= 7, {
      message: "Enter a valid contact number with at least 7 digits.",
    }),
});

export type UpdateOwnContactInput = z.infer<typeof updateOwnContactSchema>;
