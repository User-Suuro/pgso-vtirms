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

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const avatarFileMetaSchema = z.object({
  size: z
    .number()
    .int()
    .positive({ message: "Select a valid image file." })
    .max(AVATAR_MAX_BYTES, {
      message: "Profile picture must be 2 MB or smaller.",
    }),
  mimeType: z.enum(ALLOWED_AVATAR_MIME_TYPES, {
    message: "Upload a JPG, PNG, or WEBP profile picture.",
  }),
  fileName: z
    .string()
    .trim()
    .min(1, { message: "Profile picture filename is missing." })
    .max(255),
});

