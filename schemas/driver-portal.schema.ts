import { z } from "zod";

export const driverItineraryStopSchema = z.object({
  orderIndex: z.number().int().min(1),
  stopCategory: z.string().trim().max(80).optional(),
  fromPlace: z
    .string()
    .trim()
    .min(2, { message: "Enter departure location or origin." })
    .max(200),
  toPlace: z
    .string()
    .trim()
    .min(2, { message: "Enter destination or stop location." })
    .max(200),
  departureTime: z.string().trim().max(20).optional(),
  arrivalTime: z.string().trim().max(20).optional(),
  kmsTravelled: z.number().int().min(0).max(10000),
  purpose: z.string().trim().max(250).optional(),
});

export const driverPassengerSignoffSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { message: "Enter passenger name." })
    .max(120),
  role: z.string().trim().max(80).optional(),
  isExtra: z.boolean().optional(),
  signedAt: z.string().nullable().optional(),
  signatureDataUrl: z.string().max(300_000).nullable().optional(),
});

export const startDriverTripSchema = z.object({
  tripTicketId: z.number().int().positive({ message: "Select a valid trip ticket." }),
});

export const submitDriverFieldLogSchema = z.object({
  tripTicketId: z.number().int().positive({ message: "Select a valid trip ticket." }),
  departureOdometer: z.number().int().min(0, { message: "Enter valid departure odometer." }).max(2_000_000),
  arrivalOdometer: z.number().int().min(0).max(2_000_000).nullable(),
  odometerDamaged: z.boolean().default(false),
  estimatedDistanceKm: z.number().int().min(0).max(50_000).nullable(),
  odometerPhotoFileId: z.number().int().positive().nullable(),
  fuelConsumedLiters: z.string().trim().max(20).optional(),
  fuelReceiptNo: z.string().trim().max(80).optional(),
  fuelReceiptFileId: z.number().int().positive().nullable(),
  passengerSignoffs: z.array(driverPassengerSignoffSchema).max(30),
  stops: z.array(driverItineraryStopSchema).max(40),
  notes: z.string().trim().max(500).optional(),
  markCompleted: z.boolean().default(false),
});

export type DriverItineraryStopInput = z.infer<typeof driverItineraryStopSchema>;
export type DriverPassengerSignoffInput = z.infer<typeof driverPassengerSignoffSchema>;
export type SubmitDriverFieldLogInput = z.infer<typeof submitDriverFieldLogSchema>;
