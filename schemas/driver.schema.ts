import { z } from "zod";

export const driverSchema = z
  .object({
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
    employmentType: z
      .string()
      .min(2, "Select employment type"),
    yearsOfService: z
      .string()
      .optional(),
    assignedVehicleId: z
      .number()
      .nullable()
      .optional(),
    medicalStatus: z
      .string()
      .min(2, "Enter medical clearance status"),
    licenseNo: z
      .string()
      .min(5, "Enter a valid LTO driver's license number (e.g. D02-12-004921)")
      .max(50, "License number cannot exceed 50 characters"),
    licenseType: z
      .string()
      .min(2, "Enter license type or restriction codes (e.g. Codes 1, 2, 3)"),
    licenseExpiry: z
      .string()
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
