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
