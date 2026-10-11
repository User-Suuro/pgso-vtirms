import { z } from "zod";

export const setupAdminSchema = z
  .object({
    fullName: z
      .string()
      .min(2, { message: "Enter your complete full name" }),
    employeeId: z
      .string()
      .min(1, { message: "Enter your official plantilla or employee ID" }),
    email: z
      .string()
      .min(1, { message: "Enter your official provincial email" })
      .email({ message: "Enter a valid email address (e.g. admin@camarinesnorte.gov.ph)" }),
    contactNumber: z
      .string()
      .min(1, { message: "Enter your contact number" })
      .regex(/^[0-9+()-\s]{7,20}$/, {
        message: "Enter a valid contact number (e.g. 0919-552-0001)",
      }),
    capitolOffice: z
      .string()
      .min(1, { message: "Enter or select the administrator office" }),
    password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters long" }),
    confirmPassword: z
      .string()
      .min(8, { message: "Please confirm your password" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SetupAdminFormData = z.infer<typeof setupAdminSchema>;
