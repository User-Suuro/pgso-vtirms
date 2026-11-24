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

export const changeOwnPasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, { message: "Enter your current password." })
      .max(128, { message: "Password cannot exceed 128 characters." }),
    newPassword: z
      .string()
      .min(8, { message: "New password must be at least 8 characters long." })
      .max(128, { message: "New password cannot exceed 128 characters." })
      .refine((val) => val.trim().toLowerCase() !== "password123", {
        message: "Choose a strong password instead of the default system password.",
      }),
    confirmPassword: z
      .string()
      .min(1, { message: "Confirm your new password." })
      .max(128, { message: "Password confirmation cannot exceed 128 characters." }),
  })
  .superRefine((data, ctx) => {
    if (data.currentPassword && data.newPassword === data.currentPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newPassword"],
        message: "New password must be different from your current password.",
      });
    }
    if (data.confirmPassword && data.newPassword !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "New password and confirmation do not match.",
      });
    }
  });

export type ChangeOwnPasswordInput = z.infer<typeof changeOwnPasswordSchema>;

