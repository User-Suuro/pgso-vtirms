import { z } from "zod";

export const walkInRequestSchema = z.object({
  isWalkIn: z.boolean().optional(),
  officeId: z
    .number({ message: "Select requesting office" })
    .positive({ message: "Select requesting office" }),
  requesterName: z
    .string()
    .min(2, { message: "Enter requesting official or personnel name" }),
  purpose: z
    .string()
    .min(5, { message: "Enter specific mission purpose (minimum 5 characters)" }),
  destination: z
    .string()
    .min(3, { message: "Enter destination or official travel route" }),
  departureDate: z.string().min(1, { message: "Enter departure date" }),
  departureTime: z.string().min(1, { message: "Enter departure time" }),
  returnDate: z.string().min(1, { message: "Enter expected return date" }),
  returnTime: z.string().min(1, { message: "Enter return time" }),
  passengerCount: z.number().optional(),
  passengerNames: z.string().optional(),
  requestType: z.enum([
    "pgso_pool",
    "own_vehicle",
    "borrowed_unit",
    "convoy",
    "emergency",
  ] as const),
  travelOrderNo: z.string().optional(),
  estimatedFuelLiters: z.string(),
  fuelType: z.string(),
  isEmergency: z.boolean(),
  immediateDispatch: z.boolean(),

  // If immediate dispatch or assigned vehicle/driver:
  assignedVehicleId: z.number().optional(),
  assignedDriverId: z.number().optional(),
  relayDriverId: z.number().optional(),
  borrowedLendingOffice: z.string().optional(),
  borrowedPlateNo: z.string().optional(),
  borrowedModel: z.string().optional(),
  borrowedDriverName: z.string().optional(),
  allocatedFuelLiters: z.string().optional(),
  tripTicketNumber: z.string().optional(),
});

export type WalkInRequestInput = z.infer<typeof walkInRequestSchema>;

export const dispatchTripTicketSchema = z.object({
  requestId: z.number({ message: "Request ID is required" }).positive(),
  travelOrderNo: z.string().optional(),
  tripTicketNumber: z
    .string()
    .min(3, { message: "Enter official Trip Ticket number (e.g. TT-2026-03-0150)" }),
  vehicleId: z
    .number({ message: "Select an active, compliant vehicle" })
    .positive({ message: "Select an active, compliant vehicle" }),
  driverId: z
    .number({ message: "Select an available plantilla or pool driver" })
    .positive({ message: "Select an available plantilla or pool driver" }),
  relayDriverId: z.number().optional(),
  allocatedLiters: z
    .string()
    .min(1, { message: "Enter approved fuel quantity in liters" }),
  fuelType: z.string(),
  depotSource: z.string(),
  tankDeductionLiters: z.string(),
  remarks: z.string().optional(),
});

export type DispatchTripTicketInput = z.infer<typeof dispatchTripTicketSchema>;

export const deficiencyNoticeSchema = z.object({
  requestId: z.number({ message: "Request ID is required" }).positive(),
  reasonCategory: z
    .string()
    .min(2, { message: "Select a deficiency reason category" }),
  feedbackRemarks: z
    .string()
    .min(10, { message: "Enter detailed deficiency notes for requesting office (min 10 characters)" }),
});

export type DeficiencyNoticeInput = z.infer<typeof deficiencyNoticeSchema>;

export const itineraryStopSchema = z.object({
  fromPlace: z.string().min(1, { message: "Starting location required" }),
  toPlace: z.string().min(1, { message: "Destination required" }),
  departureTime: z.string().optional(),
  arrivalTime: z.string().optional(),
  kmsTravelled: z.number().min(0),
  purpose: z.string().optional(),
});

export const updateItinerarySchema = z.object({
  tripTicketId: z.number().positive().optional(),
  tripRequestId: z.number().positive().optional(),
  identifier: z.string().optional(),
  stops: z.array(itineraryStopSchema).min(1, { message: "At least one itinerary stop is required" }),
}).refine((data) => data.tripTicketId || data.tripRequestId || data.identifier, {
  message: "Trip ticket ID, request ID, or identifier is required",
});

export type UpdateItineraryInput = z.infer<typeof updateItinerarySchema>;

export const liquidateTripTicketSchema = z
  .object({
    tripTicketId: z.number({ message: "Trip ticket ID is required" }).positive(),
    startingOdometer: z
      .number({ message: "Enter starting odometer reading" })
      .min(0, { message: "Odometer must be non-negative" }),
    endingOdometer: z
      .number({ message: "Enter ending odometer reading" })
      .min(0, { message: "Odometer must be non-negative" }),
    actualFuelConsumedLiters: z
      .string()
      .min(1, { message: "Enter actual fuel consumed in liters (per defense feedback)" }),
    fuelCost: z.string().optional(),
    excessFuelCreditedLiters: z.string(),
    actualReturnDate: z.string().min(1, { message: "Enter actual return date" }),
    remarks: z.string().optional(),
    stops: z.array(itineraryStopSchema).optional(),
    hasOdometerOverride: z.boolean().optional(),
    odometerDiscrepancyRemarks: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.endingOdometer < data.startingOdometer) {
        return false;
      }
      return true;
    },
    {
      message: "Ending odometer reading cannot be less than starting odometer reading.",
      path: ["endingOdometer"],
    }
  )
  .refine(
    (data) => {
      if (data.hasOdometerOverride) {
        return (
          typeof data.odometerDiscrepancyRemarks === "string" &&
          data.odometerDiscrepancyRemarks.trim().length >= 5
        );
      }
      return true;
    },
    {
      message:
        "Please provide remarks explaining why the odometer value does not match km traveled (e.g. vehicle odometer defect, broken cable, or calibration variance).",
      path: ["odometerDiscrepancyRemarks"],
    }
  );

export type LiquidateTripTicketInput = z.infer<typeof liquidateTripTicketSchema>;

export const updateTripRequestSchema = z.object({
  requestId: z.number({ message: "Request ID is required" }).positive(),
  requesterName: z.string().min(2, { message: "Enter requesting official or personnel name" }),
  purpose: z.string().min(5, { message: "Enter mission purpose (min 5 characters)" }),
  destination: z.string().min(3, { message: "Enter destination" }),
  departureDate: z.string().min(1, { message: "Enter departure date" }),
  departureTime: z.string().optional(),
  returnDate: z.string().min(1, { message: "Enter return date" }),
  returnTime: z.string().optional(),
  passengerNames: z.string().optional(),
  passengerCount: z.number().optional(),
  travelOrderNo: z.string().optional(),
  estimatedFuelLiters: z.string().optional(),
  fuelType: z.string().optional(),
});

export type UpdateTripRequestInput = z.infer<typeof updateTripRequestSchema>;

export const updateNecessaryDocumentsSchema = z.object({
  tripTicketId: z.number({ message: "Trip ticket ID is required" }).positive(),
  travelOrderNo: z.string().min(2, { message: "Enter Travel Order Number" }),
  risNumber: z.string().min(2, { message: "Enter RIS Control Number" }),
  allocatedLiters: z.string().min(1, { message: "Enter allocated fuel liters" }),
  fuelType: z.string().min(1, { message: "Select fuel type" }),
  depotSource: z.string().min(2, { message: "Enter fuel depot source" }),
  tankDeductionLiters: z.string().optional(),
  remarks: z.string().optional(),
});

export type UpdateNecessaryDocumentsInput = z.infer<typeof updateNecessaryDocumentsSchema>;
