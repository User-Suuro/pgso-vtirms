import { z } from "zod";
import { DECIMAL_AMOUNT_REGEX, isValidPlateNumber } from "@/lib/validation-patterns";

export const vehicleSchema = z
  .object({
    plateNo: z
      .string()
      .trim()
      .max(50, { message: "Plate number cannot exceed 50 characters" })
      .refine(isValidPlateNumber, {
        message: "Enter a valid plate, conduction, or temporary MV File number (e.g. SAA-1021 or 0504-000012345)",
      }),
    chassisNo: z
      .string()
      .trim()
      .min(5, { message: "Enter a valid chassis / VIN number (minimum 5 characters)" })
      .max(100, { message: "Chassis number cannot exceed 100 characters" })
      .regex(/^[A-Za-z0-9-]+$/, {
        message: "Chassis number may only contain letters, numbers, and hyphens",
      }),
    engineNo: z
      .string()
      .trim()
      .min(4, { message: "Enter a valid engine number (minimum 4 characters)" })
      .max(100, { message: "Engine number cannot exceed 100 characters" })
      .regex(/^[A-Za-z0-9-]+$/, {
        message: "Engine number may only contain letters, numbers, and hyphens",
      }),
    brand: z
      .string()
      .min(1, { message: "Select or enter the vehicle make/brand" })
      .max(100, { message: "Brand name cannot exceed 100 characters" }),
    model: z
      .string()
      .min(1, { message: "Enter the specific vehicle model" })
      .max(100, { message: "Model name cannot exceed 100 characters" }),
    yearModel: z
      .string()
      .min(1, { message: "Enter the year model" })
      .regex(/^(19|20)\d{2}$/, { message: "Enter a valid 4-digit year (e.g. 2024)" }),
    vehicleType: z
      .string()
      .trim()
      .min(1, { message: "Select or enter the vehicle category/type" })
      .max(100, { message: "Vehicle category/type cannot exceed 100 characters" }),
    seatingCapacity: z
      .number()
      .int()
      .min(1, { message: "Enter seating capacity (at least 1 passenger)" })
      .max(60, { message: "Seating capacity cannot exceed 60" })
      .optional(),
    fuelType: z.enum(["Diesel", "Gasoline", "Electric", "Hybrid"], {
      message: "Select a valid fuel type",
    }),
    color: z
      .string()
      .min(1, { message: "Enter the vehicle exterior color" })
      .max(50, { message: "Color cannot exceed 50 characters" }),
    assignedOffice: z
      .string()
      .min(1, { message: "Select the department assignment" }),
    officeId: z
      .number()
      .nullable()
      .optional(),
    ownershipType: z.enum(["pgcn_owned", "donated", "leased"], {
      message: "Select the acquisition ownership type",
    }),
    odometerKm: z
      .string()
      .trim()
      .min(1, { message: "Enter an odometer reading in kilometers" })
      .regex(/^\d+$/, {
        message: "Enter a valid whole-number odometer reading in kilometers",
      }),
    fuelBalanceLiters: z
      .string()
      .min(1, { message: "Enter the initial fuel level in liters" })
      .regex(/^\d+(\.\d{1,2})?$/, {
        message: "Enter a valid fuel balance in liters (e.g. 15.0)",
      }),
    tankCapacityLiters: z
      .string()
      .trim()
      .regex(/^\d+(\.\d{1,2})?$/, {
        message: "Enter a valid max tank capacity in liters (e.g. 60.0)",
      })
      .optional(),
    dateAcquired: z
      .string()
      .min(1, { message: "Select the official acquisition date" })
      .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Acquisition date must be YYYY-MM-DD" }),

    // Initial LTO Registration (OR/CR) & Renewal Window
    includeLtoRegistration: z.boolean(),
    ltoRegistrationOrNo: z.string().trim().max(100, { message: "OR number cannot exceed 100 characters" }).optional(),
    ltoCrNo: z.string().trim().max(100, { message: "CR number cannot exceed 100 characters" }).optional(),
    ltoMvFileNo: z.string().trim().max(100, { message: "MV File number cannot exceed 100 characters" }).optional(),
    ltoEmissionOrNo: z.string().trim().max(100, { message: "Emission OR number cannot exceed 100 characters" }).optional(),
    ltoAmount: z.string().trim().optional(),
    ltoDateRegistered: z.string().trim().optional(),
    ltoExpiryDate: z.string().trim().optional(),

    // Initial GSIS Insurance & Renewal Window
    includeGsisInsurance: z.boolean(),
    gsisPolicyNo: z.string().trim().max(100, { message: "Policy number cannot exceed 100 characters" }).optional(),
    gsisCocNo: z.string().trim().max(100, { message: "COC number cannot exceed 100 characters" }).optional(),
    gsisOrNo: z.string().trim().max(100, { message: "GSIS OR number cannot exceed 100 characters" }).optional(),
    gsisAmount: z.string().trim().optional(),
    gsisDateInsured: z.string().trim().optional(),
    gsisExpiryDate: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.includeLtoRegistration) {
      if (!data.ltoRegistrationOrNo?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoRegistrationOrNo"],
          message: "Enter the LTO Official Receipt (OR) number",
        });
      }
      if (!data.ltoCrNo?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoCrNo"],
          message: "Enter the Certificate of Registration (CR) number",
        });
      }
      if (data.ltoAmount?.trim() && !DECIMAL_AMOUNT_REGEX.test(data.ltoAmount.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoAmount"],
          message: "Enter a valid LTO fee amount (e.g. 8487.18)",
        });
      }
      if (!data.ltoDateRegistered?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoDateRegistered"],
          message: "Select the LTO registration date",
        });
      }
      if (!data.ltoExpiryDate?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoExpiryDate"],
          message: "Select the LTO registration expiry / renewal date",
        });
      } else if (
        data.ltoDateRegistered?.trim() &&
        data.ltoExpiryDate.trim() < data.ltoDateRegistered.trim()
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ltoExpiryDate"],
          message: "LTO renewal expiry date must be on or after the registration date",
        });
      }
    }

    if (data.includeGsisInsurance) {
      if (!data.gsisPolicyNo?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisPolicyNo"],
          message: "Enter the GSIS Insurance Policy number",
        });
      }
      if (data.gsisAmount?.trim() && !DECIMAL_AMOUNT_REGEX.test(data.gsisAmount.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisAmount"],
          message: "Enter a valid GSIS amount (e.g. 5240.50)",
        });
      }
      if (!data.gsisDateInsured?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisDateInsured"],
          message: "Select the GSIS insurance effectivity date",
        });
      }
      if (!data.gsisExpiryDate?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisExpiryDate"],
          message: "Select the GSIS policy expiry / renewal date",
        });
      } else if (
        data.gsisDateInsured?.trim() &&
        data.gsisExpiryDate.trim() < data.gsisDateInsured.trim()
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gsisExpiryDate"],
          message: "GSIS renewal expiry date must be on or after the effectivity date",
        });
      }
    }
  });

export type VehicleFormData = z.infer<typeof vehicleSchema>;

export const VEHICLE_BRANDS = [
  "Toyota",
  "Isuzu",
  "Mitsubishi",
  "Nissan",
  "Ford",
  "Hyundai",
  "Hino",
  "Suzuki",
  "Kia",
  "Foton",
] as const;

export const VEHICLE_TYPES = [
  "Shuttle",
  "Coaster / Mini Bus",
  "Passenger Van",
  "Utility Van",
  "Utility Vehicle",
  "Utility Truck",
  "Pickup Truck",
  "Pickup Utility",
  "MPV",
  "Multi-Purpose Vehicle (MPV)",
  "Sports Utility Vehicle (SUV)",
  "Executive Sedan",
  "Emergency Ambulance",
  "Rescue Vehicle",
  "Patrol Vehicle",
  "Heavy Dump Truck",
  "Heavy Equipment / Backhoe",
  "Motorcycle",
] as const;

export const FUEL_TYPES = ["Diesel", "Gasoline", "Hybrid", "Electric"] as const;

export const OWNERSHIP_TYPES = [
  { value: "pgcn_owned", label: "PGCN Owned (Provincial Asset)" },
  { value: "donated", label: "Donated (National / Agency Grant)" },
  { value: "leased", label: "Leased / Contracted Unit" },
] as const;
