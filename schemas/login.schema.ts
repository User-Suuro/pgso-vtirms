import { z } from "zod";

export const loginSchema = z.object({
  username: z
    .string()
    .min(1, { message: "Enter your username or official provincial email" })
    .max(120, { message: "Username or email cannot exceed 120 characters" }),
  password: z
    .string()
    .min(1, { message: "Enter your password" })
    .min(6, { message: "Password must be at least 6 characters" })
    .max(128, { message: "Password cannot exceed 128 characters" }),
});

export type LoginFormData = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  identifier: z
    .string()
    .min(1, { message: "Enter your Employee ID or official provincial email" })
    .max(80, { message: "Identifier cannot exceed 80 characters" }),
  remarks: z
    .string()
    .max(160, { message: "Optional note cannot exceed 160 characters" })
    .optional(),
});

export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(1, { message: "Password reset token is missing or invalid." }),
    newPassword: z
      .string()
      .min(8, { message: "New password must be at least 8 characters long." })
      .max(128, { message: "New password cannot exceed 128 characters." })
      .refine((val) => val.trim().toLowerCase() !== "password123", {
        message: "Choose a personal password instead of the default system password.",
      }),
    confirmPassword: z
      .string()
      .min(1, { message: "Confirm your new password." })
      .max(128, { message: "Password confirmation cannot exceed 128 characters." }),
  })
  .superRefine((data, ctx) => {
    if (data.confirmPassword && data.newPassword !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "New password and confirmation do not match.",
      });
    }
  });

export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
