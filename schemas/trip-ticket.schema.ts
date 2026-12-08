import { z } from "zod";
import {
  DECIMAL_AMOUNT_REGEX,
  hasControlDigits,
  isPositiveFuelLiters,
  isValidOfficeOrAgencyName,
  isValidPersonName,
  isValidPlateNumber,
  isValidVehicleModel,
} from "@/lib/validation-patterns";

export const walkInConvoyUnitSchema = z.object({
  sourceType: z.enum([
    "pgso_pool_both",
    "pgso_pool_vehicle",
    "ro_vehicle_pgso_driver",
    "own_vehicle",
    "capitol_borrowed",
    "borrowed_external",
  ] as const),
  assignedVehicleId: z.number().optional(),
  assignedDriverId: z.number().optional(),
  relayDriverId: z.number().optional(),
  roDriverName: z.string().optional(),
  borrowedLendingOffice: z.string().optional(),
  borrowedPlateNo: z.string().optional(),
  borrowedModel: z.string().optional(),
  borrowedDriverName: z.string().optional(),
  borrowedAgreementFileId: z.number().optional(),
  borrowedOrcrFileId: z.number().optional(),
  borrowedDriverLicenseFileId: z.number().optional(),
  allocatedFuelLiters: z.string().optional(),
  fuelType: z.string().optional(),
  chargeTo: z.string().optional(),
  noFuelNeeded: z.boolean().optional(),
});

export type WalkInConvoyUnitInput = z.infer<typeof walkInConvoyUnitSchema>;

export const walkInRequestSchema = z.object({
  isWalkIn: z.boolean().optional(),
  approvalMode: z.enum(["digital", "paper"]).optional(),
  isCivilianLending: z.boolean().optional(),
  civilianOrgName: z.string().optional(),
  civilianRepContact: z.string().optional(),
  urgentReason: z.string().optional(),
  approvingAuthority: z.string().optional(),
  allowanceBasis: z.string().optional(),
  travelOrderFileId: z.number().optional(),
  goEndorsementMemoFileId: z.number().optional(),
  headSigned: z.boolean().optional(),
  execSigned: z.boolean().optional(),
  officeId: z
    .number({ message: "Select requesting office" })
    .positive({ message: "Select requesting office" }),
  requesterName: z
    .string()
    .trim()
    .refine(isValidPersonName, {
      message: "Enter full name (First and Last name, e.g. Juan Dela Cruz)",
    }),
  purpose: z
    .string()
    .trim()
    .min(5, { message: "Enter specific mission purpose (minimum 5 characters)" }),
  destination: z
    .string()
    .trim()
    .min(3, { message: "Enter destination or official travel route" })
    .max(200, { message: "Keep destination concise (maximum 200 characters)" }),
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
  trackingSlipNo: z.string().optional(),
  estimatedFuelLiters: z
    .string()
    .trim()
    .refine((v) => DECIMAL_AMOUNT_REGEX.test(v), {
      message: "Enter valid fuel liters (e.g. 25.0)",
    }),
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
  convoyUnits: z.array(walkInConvoyUnitSchema).optional(),
}).superRefine((data, ctx) => {
  if (!data.isEmergency && data.departureDate) {
    const manilaNow = new Date(
      new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
    );
    const todayIso = `${manilaNow.getFullYear()}-${String(
      manilaNow.getMonth() + 1
    ).padStart(2, "0")}-${String(manilaNow.getDate()).padStart(2, "0")}`;
    if (data.departureDate < todayIso) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["departureDate"],
        message: "Departure date cannot be in the past. Pick today or a future date.",
      });
    }
  }

  if (data.isWalkIn !== false && !data.isEmergency) {
    if (data.isCivilianLending && !data.goEndorsementMemoFileId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["goEndorsementMemoFileId"],
        message: "Attach the signed Governor's Endorsement Memo scan before proceeding.",
      });
    }
  }

  (data.convoyUnits || []).forEach((unit, idx) => {
    const unitNum = idx + 1;
    if (unit.sourceType === "borrowed_external") {
      if (!isValidOfficeOrAgencyName(unit.borrowedLendingOffice || "")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["convoyUnits", idx, "borrowedLendingOffice"],
          message: `Unit #${unitNum}: Enter full lending office or agency name (e.g. DPWH Camarines Norte).`,
        });
      }
      if (!isValidPlateNumber(unit.borrowedPlateNo || "")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["convoyUnits", idx, "borrowedPlateNo"],
          message: `Unit #${unitNum}: Enter a valid plate number with letters and numbers (e.g. SAA-1021).`,
        });
      }
      if (unit.borrowedModel && !isValidVehicleModel(unit.borrowedModel)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["convoyUnits", idx, "borrowedModel"],
          message: `Unit #${unitNum}: Enter full vehicle make and model (e.g. Toyota HiAce).`,
        });
      }
      if (!isValidPersonName(unit.borrowedDriverName || "")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["convoyUnits", idx, "borrowedDriverName"],
          message: `Unit #${unitNum}: Enter driver's full name (First and Last name, e.g. Danilo Ramos).`,
        });
      }
    }
    if (
      (unit.sourceType === "own_vehicle" || unit.sourceType === "pgso_pool_vehicle") &&
      unit.roDriverName &&
      !isValidPersonName(unit.roDriverName)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["convoyUnits", idx, "roDriverName"],
        message: `Unit #${unitNum}: Enter staff driver's full name (First and Last name).`,
      });
    }
    if (!unit.noFuelNeeded && unit.allocatedFuelLiters && !isPositiveFuelLiters(unit.allocatedFuelLiters)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["convoyUnits", idx, "allocatedFuelLiters"],
        message: `Unit #${unitNum}: Enter valid fuel liters (0.1 to 5,000).`,
      });
    }
  });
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
    .int()
    .nonnegative()
    .optional(),
  driverId: z
    .number({ message: "Select an available plantilla or pool driver" })
    .int()
    .nonnegative()
    .optional(),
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
    .trim()
    .min(2, { message: "Select at least one issue area" })
    .max(255, { message: "Selected categories exceed maximum length" }),
  feedbackRemarks: z
    .string()
    .trim()
    .min(10, { message: "Enter detailed deficiency notes for requesting office (min 10 characters)" }),
});

export type DeficiencyNoticeInput = z.infer<typeof deficiencyNoticeSchema>;

export const rejectRequestSchema = z.object({
  requestId: z.number({ message: "Request ID is required" }).positive(),
  reasonCategory: z
    .string()
    .min(2, { message: "Select a rejection reason" }),
  rejectionRemarks: z
    .string()
    .min(5, { message: "Specify why PGSO cannot accommodate this request (min 5 characters)" }),
});

export type RejectRequestInput = z.infer<typeof rejectRequestSchema>;

export const itineraryStopSchema = z.object({
  tripDate: z.string().optional(),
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
      .trim()
      .min(1, { message: "Enter actual fuel consumed in liters (per defense feedback)" })
      .refine(
        (v) =>
          DECIMAL_AMOUNT_REGEX.test(v) &&
          parseFloat(v) >= 0 &&
          parseFloat(v) <= 5000,
        { message: "Enter a valid fuel quantity in liters (e.g. 28.5)" }
      ),
    fuelCost: z
      .string()
      .optional()
      .refine(
        (v) => {
          const clean = (v || "").replace(/[₱,\s]/g, "").trim();
          if (!clean) return true;
          return DECIMAL_AMOUNT_REGEX.test(clean) && parseFloat(clean) >= 0;
        },
        { message: "Enter a valid peso amount (e.g. 1250.00)" }
      ),
    excessFuelCreditedLiters: z.string(),
    actualReturnDate: z.string().optional(),
    fuelReceiptFileId: z.number().int().positive().optional().nullable(),
    fuelReceiptNo: z.string().trim().max(100).optional(),
    fuelStationName: z.string().trim().max(120).optional(),
    poNumber: z.string().trim().max(100).optional(),
    hasLostFuelReceipt: z.boolean().optional(),
    lostFuelReceiptRemarks: z.string().trim().max(500).optional(),
    destination: z.string().trim().max(255).optional(),
    purpose: z.string().trim().max(1000).optional(),
    auditEditReason: z.string().trim().max(1000).optional(),
    auditVarianceConfirmed: z.boolean().optional(),
    boardedPassengers: z.array(z.string()).optional(),
    remarks: z.string().optional(),
    stops: z.array(itineraryStopSchema).optional(),
    hasOdometerOverride: z.boolean().optional(),
    odometerDiscrepancyRemarks: z.string().optional(),
    physicalTicketFileId: z.number().int().positive().optional().nullable(),
    signedCopyReceived: z.boolean().optional(),
    sendingDuplicateCopyToPgso: z.boolean().optional(),
    fuelVariancePercent: z.string().optional(),
    driverRatingOverall: z.number().min(1).max(5).optional(),
    driverRatingPunctuality: z.number().min(1).max(5).optional(),
    driverRatingSafety: z.number().min(1).max(5).optional(),
    driverRatingProfessionalism: z.number().min(1).max(5).optional(),
    driverRatingRemarks: z.string().optional(),
  })
  .refine(
    (data) => {
      if (!data.hasOdometerOverride && data.endingOdometer < data.startingOdometer) {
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
  )
  .refine(
    (data) => {
      if (data.hasLostFuelReceipt) {
        return (
          typeof data.lostFuelReceiptRemarks === "string" &&
          data.lostFuelReceiptRemarks.trim().length >= 5
        );
      }
      return true;
    },
    {
      message:
        "Please provide a brief explanation for the missing fuel receipt (min 5 characters).",
      path: ["lostFuelReceiptRemarks"],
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

export const followUpTravelOrderSchema = z.object({
  tripRequestId: z.number({ message: "Request ID is required" }).positive(),
  travelOrderNo: z.string().trim().max(100).optional(),
  travelOrderFileId: z.number().int().positive().nullable().optional(),
  executiveApprovedByTitle: z.string().trim().max(150).optional(),
  issuanceDate: z.string().trim().max(30).optional(),
  allowanceBasis: z.enum(["official_time_only", "per_diem"]).optional(),
});

export type FollowUpTravelOrderInput = z.infer<typeof followUpTravelOrderSchema>;

export const returnLiquidationRevisionSchema = z.object({
  tripTicketId: z.number({ message: "Trip ticket ID is required" }).int().positive(),
  reasonCategory: z
    .string()
    .trim()
    .min(1, { message: "Select at least one area that needs correction" }),
  feedbackRemarks: z
    .string()
    .trim()
    .min(5, { message: "Enter clear instructions on what needs to be fixed (min 5 characters)" })
    .max(1000, { message: "Remarks cannot exceed 1000 characters" }),
});

export type ReturnLiquidationRevisionInput = z.infer<
  typeof returnLiquidationRevisionSchema
>;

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

export const rescheduleTripTicketSchema = z
  .object({
    tripTicketId: z.number({ message: "Trip Ticket ID is required." }).int().positive(),
    departureDate: z.string().min(1, { message: "Select new departure date." }),
    departureTime: z.string().min(1, { message: "Enter new departure start time." }),
    returnDate: z.string().min(1, { message: "Select new return date." }),
    returnTime: z.string().min(1, { message: "Enter new expected return time." }),
  })
  .superRefine((data, ctx) => {
    if (data.returnDate < data.departureDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["returnDate"],
        message: "Return date cannot be earlier than departure date.",
      });
    } else if (
      data.returnDate === data.departureDate &&
      data.returnTime <= data.departureTime
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["returnTime"],
        message: "Return time must be later than departure time for same-day travel.",
      });
    }
  });

export type RescheduleTripTicketInput = z.infer<typeof rescheduleTripTicketSchema>;

export const additionalTravelOrderSchema = z
  .object({
    tripRequestId: z.number({ message: "Trip Request ID is required." }).int().positive(),
    additionalTravelOrderNo: z
      .string()
      .trim()
      .min(2, { message: "Enter the 2nd Travel Order number." })
      .max(100, { message: "Travel Order number is too long." }),
    additionalTravelOrderFileId: z
      .number({ message: "Attach a scan or photo of the signed 2nd Travel Order." })
      .int()
      .positive({ message: "Attach a scan or photo of the signed 2nd Travel Order." }),
    newDepartureDate: z.string().min(1, { message: "Select the new departure date." }),
    newReturnDate: z.string().min(1, { message: "Select the new return date." }),
    newDepartureTime: z.string().optional(),
    newReturnTime: z.string().optional(),
    reason: z
      .string()
      .trim()
      .min(5, { message: "Enter a short reason for rescheduling (at least 5 characters)." })
      .max(500, { message: "Keep the reason under 500 characters." }),
  })
  .superRefine((data, ctx) => {
    if (data.newReturnDate < data.newDepartureDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newReturnDate"],
        message: "Return date cannot be earlier than departure date.",
      });
    }
  });

export type AdditionalTravelOrderInput = z.infer<typeof additionalTravelOrderSchema>;


