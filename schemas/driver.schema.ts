import { z } from "zod";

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
      .min(3, "Enter the driver's full legal name")
      .max(255, "Full name cannot exceed 255 characters"),
    email: z
      .string()
      .trim()
      .email("Enter a valid official email address")
      .max(255, "Email cannot exceed 255 characters"),
    contactNumber: z
      .string()
      .trim()
      .min(7, "Enter a valid mobile / contact number")
      .max(20, "Contact number cannot exceed 20 characters")
      .regex(/^[0-9+()-\s]{7,20}$/, {
        message: "Enter a valid phone number using digits only (e.g. 0917-842-1980)",
      }),
    capitolOffice: z
      .string()
      .trim()
      .min(2, "Select the assigned station / department"),
    medicalStatus: z
      .string()
      .trim()
      .min(2, "Enter medical clearance status"),
    yearsOfService: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d+$/.test(v), "Years of service must be a whole number")
      .optional()
      .or(z.literal("")),
    position: z
      .string()
      .trim()
      .min(2, "Enter the driver's official designation / rank"),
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
      .min(5, "Enter a valid LTO driver's license number (e.g. D02-14-089123)")
      .max(50, "License number cannot exceed 50 characters"),
    licenseType: z
      .string()
      .trim()
      .min(2, "Select at least one LTO restriction / DL code"),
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
