import { z } from "zod";

export const vehicleSchema = z.object({
  plateNo: z
    .string()
    .min(1, { message: "Enter the official vehicle plate number" })
    .max(50, { message: "Plate number cannot exceed 50 characters" })
    .regex(/^[A-Za-z0-9\s-]+$/, {
      message: "Plate number can only contain letters, numbers, spaces, and hyphens",
    }),
  chassisNo: z
    .string()
    .min(1, { message: "Enter the chassis number (VIN)" })
    .max(100, { message: "Chassis number cannot exceed 100 characters" }),
  engineNo: z
    .string()
    .min(1, { message: "Enter the engine number" })
    .max(100, { message: "Engine number cannot exceed 100 characters" }),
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
    .min(1, { message: "Select the vehicle category/type" }),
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
    .number({ message: "Enter an odometer reading in kilometers" })
    .min(0, { message: "Odometer reading cannot be negative" }),
  fuelBalanceLiters: z
    .string()
    .min(1, { message: "Enter the initial fuel level in liters" })
    .regex(/^\d+(\.\d{1,2})?$/, {
      message: "Enter a valid fuel balance in liters (e.g. 15.0)",
    }),
  dateAcquired: z
    .string()
    .min(1, { message: "Select the official acquisition date" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Acquisition date must be YYYY-MM-DD" }),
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
  "Pickup Utility",
  "Utility Vehicle",
  "Multi-Purpose Vehicle (MPV)",
  "Sports Utility Vehicle (SUV)",
  "Passenger Van",
  "Executive Sedan",
  "Emergency Ambulance",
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
