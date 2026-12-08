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
    .refine((v) => !v || isValidPersonName(v), {
      message: "Enter full name (First and Last name, e.g. Divine Ponciano)",
    }),
  designation: z.string().trim().optional(),
});

export const roOwnUnitSchema = z.object({
  vehicleId: z.number().int().nonnegative(),
  driverId: z.number().int().nonnegative(),
  relayDriverId: z.number().int().nullable().optional(),
  fuelLiters: z.string().trim(),
  noFuelNeeded: z.boolean().optional(),
});

export const roPoolUnitSchema = z.object({
  seaterCount: z.number().int().min(1).max(40).optional(),
  preferredVehicleType: z.string().optional(),
  cargoSpecs: z.string().optional(),
  vehicleId: z.number().int().nullable().optional(),
  driverId: z.number().int().nullable().optional(),
  relayDriverId: z.number().int().nullable().optional(),
  fuelLiters: z.string().trim(),
  noFuelNeeded: z.boolean().optional(),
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
  fuelLiters: z.string().trim(),
  noFuelNeeded: z.boolean().optional(),
});

export const roNewRequestSchema = z
  .object({
    documentType: z
      .enum(["travel_order", "project_proposal", "request_letter"])
      .optional(),
    selectedDocumentTypes: z
      .array(z.enum(["travel_order", "project_proposal", "request_letter"]))
      .optional(),
    additionalDocumentFileIds: z
      .record(z.string(), z.number().int().nullable())
      .optional(),
    poNumber: z.string().trim().max(80).optional(),
    isEmergency: z.boolean(),
    urgentReason: z.string().optional(),
    travelOrderNo: z.string().optional(),
    travelOrderDateIssued: z.string().optional(),
    approvingAuthority: z.string().optional(),
    approvingAuthorityOther: z.string().optional(),
    travelOrderFileId: z.number().int().nullable().optional(),
    officials: z.array(roOfficialItemSchema),
    destination: z
      .string()
      .trim()
      .max(200, { message: "Keep destination concise (maximum 200 characters)" }),
    destinationLat: z.number().optional(),
    destinationLon: z.number().optional(),
    distanceKm: z.number().optional(),
    durationMinutes: z.number().optional(),
    baselineFuelLiters: z.number().optional(),
    purpose: z
      .string()
      .trim()
      .min(3, { message: "Enter purpose of travel (minimum 3 characters)" }),
    departureDate: z.string().min(1, { message: "Select departure date" }),
    departureTime: z.string().min(1, { message: "Select departure time" }),
    returnDate: z.string().optional(),
    returnTime: z.string().optional(),
    returnTimeUponCompletion: z.boolean().optional(),
    allowanceBasis: z.enum(["official_time", "per_diems"]),
    chargeTo: z.string().optional(),
    remarks: z.string().optional(),
    tankBalanceLiters: z.string().optional(),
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
    const docType = data.documentType || "travel_order";
    const nonBlankOfficials = data.officials.filter((o) => o.name.trim().length > 0);
    if (nonBlankOfficials.length < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["officials", 0, "name"],
        message: "Enter at least one requestor or passenger name",
      });
    }

    // Destination is optional ONLY when Project Proposal alone is selected
    const docTypes =
      data.selectedDocumentTypes && data.selectedDocumentTypes.length > 0
        ? data.selectedDocumentTypes
        : [docType];
    const isProjectProposalAlone =
      docTypes.length === 1 && docTypes[0] === "project_proposal";
    if (!isProjectProposalAlone && data.destination.trim().length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["destination"],
        message: "Enter place of destination (e.g. Labo, Camarines Norte or Provincewide)",
      });
    }

    // Block past departure dates unless Urgent / Emergency
    if (!data.isEmergency && data.departureDate) {
      const manilaNow = new Date(
        new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
      );
      const todayIso = `${manilaNow.getFullYear()}-${String(
        manilaNow.getMonth() + 1
      ).padStart(2, "0")}-${String(manilaNow.getDate()).padStart(2, "0")}`;
      if (data.departureDate < todayIso) {
        ctx.addIssue({
          code: "custom",
          path: ["departureDate"],
          message: "Departure date cannot be in the past. Pick today or a future date.",
        });
      }
    }

    if (data.isEmergency) {
      if (!data.urgentReason || data.urgentReason.trim().length < 5) {
        ctx.addIssue({
          code: "custom",
          path: ["urgentReason"],
          message: "State the urgent reason (minimum 5 characters)",
        });
      }
    } else {
      if (!data.returnDate || data.returnDate.trim().length < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["returnDate"],
          message: "Select expected date of arrival / return",
        });
      }
      if (
        (!data.approvingAuthority || data.approvingAuthority.trim().length < 2) &&
        (!data.approvingAuthorityOther || data.approvingAuthorityOther.trim().length < 2)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["approvingAuthority"],
          message: "Select or enter the Approving Authority",
        });
      }
      if (!data.travelOrderFileId || data.travelOrderFileId <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["travelOrderFileId"],
          message: "Attach the signed document scan (waived only for Urgent requests)",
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
        message: "Date of arrival cannot be earlier than date of departure",
      });
    } else if (
      !data.returnTimeUponCompletion &&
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
        message: "Return time must be later than departure time for same-day travel.",
      });
    }

    if (data.vehicleSource === "own") {
      data.ownUnits.forEach((u, idx) => {
        if (!u.vehicleId || u.vehicleId <= 0) {
          ctx.addIssue({
            code: "custom",
            path: ["ownUnits", idx, "vehicleId"],
            message: "Select a vehicle",
          });
        }
        if (!u.driverId || u.driverId <= 0) {
          ctx.addIssue({
            code: "custom",
            path: ["ownUnits", idx, "driverId"],
            message: "Select a driver",
          });
        }
        if (!u.noFuelNeeded && !isPositiveFuelLiters(u.fuelLiters || "")) {
          ctx.addIssue({
            code: "custom",
            path: ["ownUnits", idx, "fuelLiters"],
            message: "Enter valid fuel quantity between 0.1 and 5,000 liters",
          });
        }
      });
    } else if (data.vehicleSource === "pool") {
      data.poolUnits.forEach((u, idx) => {
        if (!u.vehicleId || u.vehicleId <= 0) {
          ctx.addIssue({
            code: "custom",
            path: ["poolUnits", idx, "vehicleId"],
            message: "Select a PGSO vehicle",
          });
        }
        if (!u.driverId || u.driverId <= 0) {
          ctx.addIssue({
            code: "custom",
            path: ["poolUnits", idx, "driverId"],
            message: "Select a PGSO driver",
          });
        }
        if (!u.noFuelNeeded && !isPositiveFuelLiters(u.fuelLiters || "")) {
          ctx.addIssue({
            code: "custom",
            path: ["poolUnits", idx, "fuelLiters"],
            message: "Enter valid fuel quantity between 0.1 and 5,000 liters",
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
        if (!u.noFuelNeeded && !isPositiveFuelLiters(u.fuelLiters || "")) {
          ctx.addIssue({
            code: "custom",
            path: ["borrowedUnits", idx, "fuelLiters"],
            message: "Enter valid fuel quantity between 0.1 and 5,000 liters",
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
