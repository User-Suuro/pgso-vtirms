import { z } from "zod";

export const driverSchema = z.object({
  employeeId: z
    .string()
    .min(3, "Enter an employee ID with at least 3 characters")
    .max(50, "Employee ID cannot exceed 50 characters"),
  fullName: z
    .string()
    .min(3, "Enter the driver's full name")
    .max(255, "Full name cannot exceed 255 characters"),
  email: z
    .string()
    .email("Enter a valid official email address")
    .max(255, "Email cannot exceed 255 characters"),
  contactNumber: z
    .string()
    .min(7, "Enter a valid contact number")
    .max(50, "Contact number cannot exceed 50 characters"),
  capitolOffice: z
    .string()
    .min(2, "Select or enter the assigned department"),
  position: z
    .string()
    .min(2, "Enter the driver's official designation / rank"),
  licenseNo: z
    .string()
    .min(5, "Enter a valid LTO driver's license number (e.g. D02-12-004921)")
    .max(50, "License number cannot exceed 50 characters"),
  licenseType: z
    .string()
    .min(2, "Enter license type or restriction codes"),
  licenseExpiry: z
    .string()
    .min(10, "Select a valid license expiry date"),
});

export type DriverFormData = z.infer<typeof driverSchema>;
