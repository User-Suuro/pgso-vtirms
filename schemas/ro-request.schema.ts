import { z } from "zod";
import {
  hasControlDigits,
  isPositiveFuelLiters,
  isValidLtoLicenseNo,
  isValidOfficeOrAgencyName,
  isValidPersonName,
  isValidPlateNumber,
  isValidVehicleModel,
} from "@/lib/validation-patterns";

export const roOfficialItemSchema = z.object({
  name: z
    .string()
    .trim()
    .refine(isValidPersonName, {
      message: "Enter full name (First and Last name, e.g. Divine Ponciano)",
    }),
  designation: z
    .string()
    .trim()
    .min(2, { message: "Enter position or designation" }),
});

export const roOwnUnitSchema = z.object({
  vehicleId: z.number().int().nonnegative(),
  driverId: z.number().int().nonnegative(),
  relayDriverId: z.number().int().nullable().optional(),
  fuelLiters: z
    .string()
    .trim()
    .refine(isPositiveFuelLiters, {
      message: "Enter valid fuel quantity between 0.1 and 5,000 liters",
    }),
});

export const roPoolUnitSchema = z.object({
  seaterCount: z.number().int().min(1).max(40).optional(),
  preferredVehicleType: z.string().optional(),
  cargoSpecs: z.string().optional(),
  vehicleId: z.number().int().nullable().optional(),
  driverId: z.number().int().nullable().optional(),
  relayDriverId: z.number().int().nullable().optional(),
  fuelLiters: z
    .string()
    .trim()
    .refine(isPositiveFuelLiters, {
      message: "Enter valid fuel quantity between 0.1 and 5,000 liters",
    }),
});

export const roBorrowedUnitSchema = z.object({
  lendingOffice: z.string().trim(),
  plateNo: z.string().trim(),
  model: z.string().trim(),
  vehicleType: z.string().trim(),
  driverSource: z.enum(["own", "external"]),
  driverId: z.number().int().nullable().optional(),
  externalDriverName: z.string().optional(),
  externalDriverLicense: z.string().optional(),
  agreementFileId: z.number().int().nullable().optional(),
  orcrFileId: z.number().int().nullable().optional(),
  driverLicenseFileId: z.number().int().nullable().optional(),
  fuelLiters: z
    .string()
    .trim()
    .refine(isPositiveFuelLiters, {
      message: "Enter valid fuel quantity between 0.1 and 5,000 liters",
    }),
});

export const roNewRequestSchema = z
  .object({
    isEmergency: z.boolean(),
    urgentReason: z.string().optional(),
    travelOrderNo: z.string().optional(),
    travelOrderDateIssued: z.string().optional(),
    approvingAuthority: z.string().optional(),
    travelOrderFileId: z.number().int().nullable().optional(),
    officials: z
      .array(roOfficialItemSchema)
      .min(1, { message: "Add at least one official directed to travel" }),
    destination: z
      .string()
      .trim()
      .min(3, { message: "Enter official destination (minimum 3 characters)" })
      .max(200, { message: "Keep destination concise (maximum 200 characters)" }),
    destinationLat: z.number().optional(),
    destinationLon: z.number().optional(),
    distanceKm: z.number().optional(),
    durationMinutes: z.number().optional(),
    baselineFuelLiters: z.number().optional(),
    purpose: z
      .string()
      .trim()
      .min(5, { message: "Enter authorized purpose of travel (minimum 5 characters)" }),
    departureDate: z.string().min(1, { message: "Select departure date" }),
    departureTime: z.string().min(1, { message: "Select departure time" }),
    returnDate: z.string().min(1, { message: "Select expected return date" }),
    returnTime: z.string().min(1, { message: "Select expected return time" }),
    allowanceBasis: z.enum(["official_time", "per_diems"]),
    vehicleSource: z.enum(["own", "pool", "borrowed"]),
    poolProvision: z.enum(["both", "vehicle", "driver"]),
    poolReason: z.string().optional(),
    poolTerrain: z.string().optional(),
    ownUnits: z.array(roOwnUnitSchema).min(1),
    poolUnits: z.array(roPoolUnitSchema).min(1),
    borrowedUnits: z.array(roBorrowedUnitSchema).min(1),
    approvalMode: z.enum(["paper", "digital"]),
  })
  .superRefine((data, ctx) => {
    if (data.isEmergency) {
      if (!data.urgentReason || data.urgentReason.trim().length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["urgentReason"],
          message: "State emergency justification why Travel Order will follow (min 5 characters)",
        });
      }
    } else {
      const cleanTo = (data.travelOrderNo || "").trim();
      if (!cleanTo || cleanTo.length < 4 || cleanTo === "FOLLOW-UP TO DUE") {
        ctx.addIssue({
          code: "custom",
          path: ["travelOrderNo"],
          message: "Enter a valid Travel Order number (minimum 4 characters, e.g. TO-2026-0418).",
        });
      } else if (cleanTo.length > 60) {
        ctx.addIssue({
          code: "custom",
          path: ["travelOrderNo"],
          message: "Travel Order number cannot exceed 60 characters.",
        });
      } else if (
        !/^[A-Za-z0-9][A-Za-z0-9\-/_.\s]{2,59}$/.test(cleanTo) ||
        !hasControlDigits(cleanTo)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["travelOrderNo"],
          message:
            "Enter a valid Travel Order number containing letters and numbers (e.g. TO-2026-0418).",
        });
      }
      if (!data.travelOrderDateIssued || data.travelOrderDateIssued.trim().length < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["travelOrderDateIssued"],
          message: "Select Travel Order issuance date",
        });
      }
      if (!data.approvingAuthority || data.approvingAuthority.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["approvingAuthority"],
          message: "Select Approving Authority",
        });
      }
      if (!data.travelOrderFileId || data.travelOrderFileId <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["travelOrderFileId"],
          message: "Attach the signed Travel Order scan (required unless Urgent / Emergency)",
        });
      }
    }

    if (
      data.departureDate &&
      data.returnDate &&
      data.returnDate < data.departureDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["returnDate"],
        message: "Expected return date cannot be earlier than departure date",
      });
    } else if (
      data.departureDate &&
      data.returnDate &&
      data.departureDate === data.returnDate &&
      data.departureTime &&
      data.returnTime &&
      data.returnTime <= data.departureTime
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["returnTime"],
        message: "Expected return time must be later than departure time for same-day travel.",
      });
    }

    if (data.vehicleSource === "own") {
      data.ownUnits.forEach((u, idx) => {
        if (!u.vehicleId || u.vehicleId <= 0) {
          ctx.addIssue({
            code: "custom",
            path: ["ownUnits", idx, "vehicleId"],
            message: "Select an office-assigned vehicle",
          });
        }
        if (!u.driverId || u.driverId <= 0) {
          ctx.addIssue({
            code: "custom",
            path: ["ownUnits", idx, "driverId"],
            message: "Select a designated office driver",
          });
        }
      });
    } else if (data.vehicleSource === "pool") {
      if (!data.poolReason || data.poolReason.trim().length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["poolReason"],
          message: "Enter reason for PGSO Central Pool request (min 5 characters)",
        });
      }
      data.poolUnits.forEach((u, idx) => {
        if (data.poolProvision === "driver" && (!u.vehicleId || u.vehicleId <= 0)) {
          ctx.addIssue({
            code: "custom",
            path: ["poolUnits", idx, "vehicleId"],
            message: "Select your office vehicle that requires a PGSO pool driver",
          });
        }
        if (data.poolProvision === "vehicle" && (!u.driverId || u.driverId <= 0)) {
          ctx.addIssue({
            code: "custom",
            path: ["poolUnits", idx, "driverId"],
            message: "Select your office driver to operate the pool vehicle",
          });
        }
        if (data.poolProvision !== "driver" && (!u.seaterCount || u.seaterCount < 1)) {
          ctx.addIssue({
            code: "custom",
            path: ["poolUnits", idx, "seaterCount"],
            message: "Enter required seating capacity",
          });
        }
      });
    } else if (data.vehicleSource === "borrowed") {
      data.borrowedUnits.forEach((u, idx) => {
        if (!isValidOfficeOrAgencyName(u.lendingOffice || "")) {
          ctx.addIssue({
            code: "custom",
            path: ["borrowedUnits", idx, "lendingOffice"],
            message:
              "Enter the full lending office or agency name (e.g. DPWH Camarines Norte)",
          });
        }
        if (!isValidPlateNumber(u.plateNo || "")) {
          ctx.addIssue({
            code: "custom",
            path: ["borrowedUnits", idx, "plateNo"],
            message:
              "Enter a valid plate number with letters and numbers (e.g. SAA-1021 or ABC 1234)",
          });
        }
        if (!isValidVehicleModel(u.model || "")) {
          ctx.addIssue({
            code: "custom",
            path: ["borrowedUnits", idx, "model"],
            message:
              "Enter full vehicle make & model (e.g. Toyota HiAce GL or Mitsubishi L300)",
          });
        }
        if (u.driverSource === "own" && (!u.driverId || u.driverId <= 0)) {
          ctx.addIssue({
            code: "custom",
            path: ["borrowedUnits", idx, "driverId"],
            message: "Select your office chauffeur",
          });
        }
        if (u.driverSource === "external") {
          if (!isValidPersonName(u.externalDriverName || "")) {
            ctx.addIssue({
              code: "custom",
              path: ["borrowedUnits", idx, "externalDriverName"],
              message:
                "Enter external driver's full name (First and Last name, e.g. Danilo Ramos)",
            });
          }
          if (!isValidLtoLicenseNo(u.externalDriverLicense || "")) {
            ctx.addIssue({
              code: "custom",
              path: ["borrowedUnits", idx, "externalDriverLicense"],
              message:
                "Enter a valid LTO license number (e.g. D02-14-089123 or D02-91-88219 (Prof))",
            });
          }
        }
        if (!u.agreementFileId) {
          ctx.addIssue({
            code: "custom",
            path: ["borrowedUnits", idx, "agreementFileId"],
            message: "Attach Lending Authorization / MOA scan for IRP verification",
          });
        }
        if (!u.orcrFileId) {
          ctx.addIssue({
            code: "custom",
            path: ["borrowedUnits", idx, "orcrFileId"],
            message: "Attach LTO OR/CR & Insurance scan for IRP verification",
          });
        }
        if (u.driverSource === "external" && !u.driverLicenseFileId) {
          ctx.addIssue({
            code: "custom",
            path: ["borrowedUnits", idx, "driverLicenseFileId"],
            message: "Attach external driver's professional license scan",
          });
        }
      });
    }
  });

export type RoNewRequestInput = z.infer<typeof roNewRequestSchema>;

export const cancelRoRequestSchema = z.object({
  requestId: z.number().int().positive({ message: "Select a valid trip request." }),
  scope: z.enum(["single", "convoy"]),
  reason: z
    .string()
    .trim()
    .min(5, { message: "Enter cancellation reason (minimum 5 characters)." })
    .max(500, { message: "Keep cancellation reason concise (max 500 characters)." }),
  signedLetterFileId: z.number().int().nullable().optional(),
});

export type CancelRoRequestInput = z.infer<typeof cancelRoRequestSchema>;

export const returnRoRequestSchema = z.object({
  requestId: z.number().int().positive({ message: "Select a valid trip request." }),
  reasonCategory: z
    .string()
    .trim()
    .max(255, { message: "Keep flagged categories concise." })
    .optional(),
  reason: z
    .string()
    .trim()
    .min(5, { message: "Enter correction reason (minimum 5 characters)." })
    .max(200, { message: "Keep correction note concise (maximum 200 characters)." }),
});

export type ReturnRoRequestInput = z.infer<typeof returnRoRequestSchema>;

export const appointOicSchema = z
  .object({
    oicUserId: z.number().int().positive({ message: "Select an office staff designee." }),
    startDate: z.string().min(1, { message: "Select effective start date." }),
    endDate: z.string().min(1, { message: "Select effective end date." }),
    reason: z
      .string()
      .trim()
      .min(5, { message: "Enter delegation reason or Travel Order ref (min 5 chars)." })
      .max(80, { message: "Keep reason concise (maximum 80 characters)." }),
  })
  .refine((data) => !data.startDate || !data.endDate || data.endDate >= data.startDate, {
    path: ["endDate"],
    message: "End date must be on or after start date.",
  });

export type AppointOicInput = z.infer<typeof appointOicSchema>;

export const revokeOicSchema = z.object({
  delegationId: z.number().int().positive({ message: "Select delegation record." }),
});

export const updateSignatureStampSchema = z.object({
  fileId: z.number().int().positive().nullable(),
});
