import { z } from "zod";
import {
  isValidLtoLicenseNo,
  isValidPersonName,
  isValidPhoneNumber,
} from "@/lib/validation-patterns";

export const driverSchema = z
  .object({
    employeeId: z
      .string()
      .max(50, "Employee ID cannot exceed 50 characters")
      .optional()
      .or(z.literal("")),
    fullName: z
      .string()
      .trim()
      .max(255, "Full name cannot exceed 255 characters")
      .refine(isValidPersonName, {
        message: "Enter driver's full legal name (First and Last name, e.g. Danilo Ramos)",
      }),
    email: z
      .string()
      .trim()
      .email("Enter a valid official email address")
      .max(255, "Email cannot exceed 255 characters"),
    contactNumber: z
      .string()
      .trim()
      .refine(isValidPhoneNumber, {
        message: "Enter a valid phone number (7-13 digits, e.g. 0917-842-1980)",
      }),
    capitolOffice: z
      .string()
      .trim()
      .min(2, "Select the assigned station / department"),
    medicalStatus: z
      .string()
      .trim()
      .max(100, "Medical status cannot exceed 100 characters")
      .optional()
      .or(z.literal("")),
    yearsOfService: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d+$/.test(v), "Years of service must be a whole number")
      .optional()
      .or(z.literal("")),
    position: z
      .string()
      .trim()
      .min(2, "Select the driver's official designation / rank"),
    employmentType: z
      .string()
      .trim()
      .min(2, "Select appointment status"),
    assignedVehicleId: z
      .number()
      .nullable()
      .optional(),
    licenseNo: z
      .string()
      .trim()
      .max(50, "License number cannot exceed 50 characters")
      .refine(isValidLtoLicenseNo, {
        message: "Enter a valid Philippine LTO license number (e.g. D02-14-089123 or D02-15-2536662)",
      }),
    licenseType: z
      .string()
      .trim()
      .min(1, "Enter the driver's LTO license codes (e.g. A, A1, B, B1, B2 or 1, 2, 3)")
      .max(100, "License codes cannot exceed 100 characters"),
    licenseExpiry: z
      .string()
      .trim()
      .min(10, "Select a valid license expiry date"),
    dutyStatus: z
      .enum(["on_duty", "standby", "on_leave"]),
    leavePurpose: z
      .string()
      .optional(),
    leaveStartDate: z
      .string()
      .optional(),
    leaveReturnDate: z
      .string()
      .optional(),
    licenseFrontImageId: z
      .number()
      .nullable()
      .optional(),
    licenseBackImageId: z
      .number()
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      if (data.dutyStatus === "on_leave") {
        return !!data.leavePurpose && data.leavePurpose.trim().length >= 3;
      }
      return true;
    },
    {
      message: "State the purpose of leave when driver is on leave",
      path: ["leavePurpose"],
    }
  )
  .refine(
    (data) => {
      if (data.dutyStatus === "on_leave") {
        return !!data.leaveReturnDate && data.leaveReturnDate.trim().length >= 10;
      }
      return true;
    },
    {
      message: "Specify the expected date of return when driver is on leave",
      path: ["leaveReturnDate"],
    }
  );

export type DriverFormData = z.infer<typeof driverSchema>;

export const updateDutyStatusSchema = z
  .object({
    driverId: z.number(),
    dutyStatus: z.enum(["on_duty", "standby", "on_leave"]),
    leavePurpose: z.string().optional(),
    leaveStartDate: z.string().optional(),
    leaveReturnDate: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.dutyStatus === "on_leave") {
        return !!data.leavePurpose && data.leavePurpose.trim().length >= 3;
      }
      return true;
    },
    {
      message: "State the purpose of leave",
      path: ["leavePurpose"],
    }
  )
  .refine(
    (data) => {
      if (data.dutyStatus === "on_leave") {
        return !!data.leaveReturnDate && data.leaveReturnDate.trim().length >= 10;
      }
      return true;
    },
    {
      message: "Specify the expected date of return",
      path: ["leaveReturnDate"],
    }
  );

export type UpdateDutyStatusData = z.infer<typeof updateDutyStatusSchema>;
