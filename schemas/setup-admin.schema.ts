import { z } from "zod";

export const setupAdminSchema = z
  .object({
    fullName: z
      .string()
      .min(2, { message: "Enter your complete full name" })
      .max(60, { message: "Full name cannot exceed 60 characters" }),
    employeeId: z
      .string()
      .min(1, { message: "Enter your official plantilla or employee ID" })
      .max(30, { message: "Employee ID cannot exceed 30 characters" }),
    email: z
      .string()
      .min(1, { message: "Enter your official provincial email" })
      .email({ message: "Enter a valid email address (e.g. admin@camarinesnorte.gov.ph)" })
      .max(80, { message: "Email cannot exceed 80 characters" }),
    contactNumber: z
      .string()
      .min(1, { message: "Enter your contact number" })
      .max(20, { message: "Contact number cannot exceed 20 characters" })
      .regex(/^[0-9+()-\s]{7,20}$/, {
        message: "Enter a valid contact number (e.g. 0919-552-0001)",
      }),
    capitolOffice: z
      .string()
      .min(1, { message: "Enter or select the administrator office" })
      .max(100, { message: "Office name cannot exceed 100 characters" }),
    password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters long" })
      .max(128, { message: "Password cannot exceed 128 characters" }),
    confirmPassword: z
      .string()
      .min(8, { message: "Please confirm your password" })
      .max(128, { message: "Password cannot exceed 128 characters" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SetupAdminFormData = z.infer<typeof setupAdminSchema>;
