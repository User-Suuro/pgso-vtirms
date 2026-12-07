"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { saveFile } from "@/lib/file-storage";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  updateItinerarySchema,
  type UpdateItineraryInput,
} from "@/schemas/trip-ticket.schema";

const saveTripTicketDocSchema = z.object({
  identifier: z.string().trim().min(1, { message: "Trip ticket identifier is required." }),
  stage: z.string().trim().min(1, { message: "Document stage is required." }),
  documentNo: z.string().trim().optional(),
  purpose: z.string().trim().optional(),
  vehicleId: z.number().int().positive().nullable().optional(),
  driverId: z.number().int().positive().nullable().optional(),
  allocatedLiters: z.string().trim().optional(),
  fuelType: z.string().trim().optional(),
  tankDeductionLiters: z.string().trim().optional(),
  remarks: z.string().trim().optional(),
});

/**
 * Saves a document and document number progressively (in any order)
 * for a trip ticket or request.
 */
export async function saveTripTicketDocumentAction(formData: FormData): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  fileId?: number;
}> {
  const session = await getSession();
  const isTtpOrAdmin = session?.role === "ttp" || session?.role === "admin";
  const isRo = session?.role === "ro";
  if (!session || (!isTtpOrAdmin && !isRo)) {
    return { success: false, error: "Unauthorized." };
  }

  const vehicleIdRaw = formData.get("vehicleId");
  const driverIdRaw = formData.get("driverId");

  const rawPayload = {
    identifier: String(formData.get("identifier") || "").trim(),
    stage: String(formData.get("stage") || "").trim(),
    documentNo: String(formData.get("documentNo") || "").trim(),
    purpose: String(formData.get("purpose") || "").trim(),
    vehicleId: vehicleIdRaw ? parseInt(String(vehicleIdRaw), 10) : null,
    driverId: driverIdRaw ? parseInt(String(driverIdRaw), 10) : null,
    allocatedLiters: String(formData.get("allocatedLiters") || "").trim(),
    fuelType: String(formData.get("fuelType") || "").trim(),
    tankDeductionLiters: String(formData.get("tankDeductionLiters") || "0.0").trim(),
    remarks: String(formData.get("remarks") || "").trim(),
  };

  const parseResult = saveTripTicketDocSchema.safeParse(rawPayload);
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid document payload",
    };
  }

  const {
    identifier,
    stage,
    documentNo,
    purpose,
    vehicleId,
    driverId,
    allocatedLiters,
    fuelType,
    tankDeductionLiters,
    remarks,
  } = parseResult.data;

  const fileItem = formData.get("documentFile");

  // Find ticket or request
  let [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.tripTicketNumber, identifier));

  let req = null;
  if (tt) {
    const [matchedReq] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, tt.tripRequestId));
    req = matchedReq;
  } else {
    const [matchedReq] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.requestNumber, identifier));
    req = matchedReq;
    if (req) {
      const [matchedTt] = await db
        .select()
        .from(schema.tripTickets)
        .where(eq(schema.tripTickets.tripRequestId, req.id));
      if (matchedTt) {
        tt = matchedTt;
      }
    }
  }

  if (!tt && !req) {
    return { success: false, error: "Trip ticket or travel request record not found." };
  }

  if (isRo) {
    if (stage !== "trip_ticket" && stage !== "ris") {
      return {
        success: false,
        error: "Requesting Office can only attach Trip Ticket or RIS scans here.",
      };
    }
    const [dbUser] = await db
      .select({ officeId: schema.users.officeId })
      .from(schema.users)
      .where(eq(schema.users.id, session.id));
    if (!req || !dbUser?.officeId || req.officeId !== dbUser.officeId) {
      return { success: false, error: "Unauthorized for this office request." };
    }
  }

  if (tt?.status === "liquidated_closed" || req?.status === "cancelled" || req?.status === "liquidated") {
    return {
      success: false,
      error: "Cannot attach or replace scans after liquidation is closed or request is cancelled.",
    };
  }

  const hadPreviousTtScan = Boolean(tt?.tripTicketFileId || req?.tripTicketFileId);
  const hadPreviousRisScan = Boolean(tt?.risFileId || req?.risFileId);
  const hadPreviousToScan = Boolean(req?.travelOrderFileId);

  let uploadedFileId: number | null = null;
  let uploadedFileName: string | null = null;
  if (fileItem && typeof fileItem === "object" && "size" in fileItem && (fileItem as File).size > 0) {
    const file = fileItem as File;
    uploadedFileName = file.name;
    const buffer = Buffer.from(await file.arrayBuffer());
    const storedFile = await saveFile({
      buffer,
      originalFilename: file.name,
      mimeType: file.type || "application/pdf",
      type: "documents",
    });
    uploadedFileId = storedFile.id;
  }

  if (stage === "travel_order") {
    const reqUpdates: Partial<typeof schema.tripRequests.$inferInsert> = {};
    const ttUpdates: Partial<typeof schema.tripTickets.$inferInsert> = {};

    if (documentNo) {
      reqUpdates.travelOrderNo = documentNo;
      ttUpdates.travelOrderNo = documentNo;
    }
    if (purpose) {
      reqUpdates.purpose = purpose;
      ttUpdates.purpose = purpose;
    }
    if (uploadedFileId) {
      reqUpdates.travelOrderFileId = uploadedFileId;
    }

    if (req && Object.keys(reqUpdates).length > 0) {
      await db.update(schema.tripRequests).set(reqUpdates).where(eq(schema.tripRequests.id, req.id));
    }
    if (tt && Object.keys(ttUpdates).length > 0) {
      await db.update(schema.tripTickets).set(ttUpdates).where(eq(schema.tripTickets.id, tt.id));
    }
  } else if (stage === "ris") {
    // 1. Assign Vehicle and Driver in RIS
    if (vehicleId) {
      if (req) await db.update(schema.tripRequests).set({ requestedVehicleId: vehicleId }).where(eq(schema.tripRequests.id, req.id));
      if (tt) await db.update(schema.tripTickets).set({ vehicleId }).where(eq(schema.tripTickets.id, tt.id));
    }
    if (driverId) {
      if (req) await db.update(schema.tripRequests).set({ requestedDriverId: driverId }).where(eq(schema.tripRequests.id, req.id));
      if (tt) await db.update(schema.tripTickets).set({ driverId }).where(eq(schema.tripTickets.id, tt.id));
    }
    if (allocatedLiters && req) {
      await db.update(schema.tripRequests).set({ estimatedFuelLiters: allocatedLiters }).where(eq(schema.tripRequests.id, req.id));
    }
    if (fuelType && req) {
      await db.update(schema.tripRequests).set({ fuelType }).where(eq(schema.tripRequests.id, req.id));
    }

    // 2. RIS document & issuance records
    if (req && uploadedFileId) {
      await db.update(schema.tripRequests).set({ risFileId: uploadedFileId }).where(eq(schema.tripRequests.id, req.id));
    }
    if (tt) {
      if (uploadedFileId) {
        await db.update(schema.tripTickets).set({ risFileId: uploadedFileId }).where(eq(schema.tripTickets.id, tt.id));
      }
      if (documentNo || allocatedLiters) {
        const [existingRis] = await db
          .select()
          .from(schema.risIssuances)
          .where(eq(schema.risIssuances.tripTicketId, tt.id));
        const netLiters = (
          (parseFloat(allocatedLiters || "35.0") || 35) - (parseFloat(tankDeductionLiters || "0") || 0)
        ).toFixed(1);

        if (existingRis) {
          await db.update(schema.risIssuances).set({
            risNumber: documentNo || existingRis.risNumber,
            allocatedLiters: allocatedLiters || existingRis.allocatedLiters,
            netIssuedLiters: netLiters,
            fuelType: fuelType || existingRis.fuelType,
            tankDeductionLiters: tankDeductionLiters || existingRis.tankDeductionLiters,
            remarks: remarks || existingRis.remarks,
          }).where(eq(schema.risIssuances.id, existingRis.id));
        } else {
          await db.insert(schema.risIssuances).values({
            risNumber: documentNo || `RIS-${new Date().getFullYear()}-${String(tt.id).padStart(4, "0")}`,
            tripTicketId: tt.id,
            fuelType: fuelType || "Diesel",
            allocatedLiters: allocatedLiters || "35.0",
            tankDeductionLiters: tankDeductionLiters || "0.0",
            netIssuedLiters: netLiters,
            remarks: remarks || null,
          });
        }
      }
    }
  } else if (stage === "trip_ticket") {
    if (tt) {
      const updates: Partial<typeof schema.tripTickets.$inferInsert> = {};
      if (documentNo && documentNo !== tt.tripTicketNumber) {
        updates.tripTicketNumber = documentNo;
      }
      if (uploadedFileId) {
        updates.tripTicketFileId = uploadedFileId;
      }
      if (vehicleId) {
        updates.vehicleId = vehicleId;
      }
      if (driverId) {
        updates.driverId = driverId;
      }
      if (Object.keys(updates).length > 0) {
        await db.update(schema.tripTickets).set(updates).where(eq(schema.tripTickets.id, tt.id));
      }
    }
    if (req) {
      const reqUpdates: Partial<typeof schema.tripRequests.$inferInsert> = {};
      if (vehicleId) reqUpdates.requestedVehicleId = vehicleId;
      if (driverId) reqUpdates.requestedDriverId = driverId;
      if (uploadedFileId) reqUpdates.tripTicketFileId = uploadedFileId;
      if (Object.keys(reqUpdates).length > 0) {
        await db.update(schema.tripRequests).set(reqUpdates).where(eq(schema.tripRequests.id, req.id));
      }
    }
  } else if (stage === "disbursement_voucher") {
    if (documentNo) {
      if (req) await db.update(schema.tripRequests).set({ disbursementVoucherNo: documentNo }).where(eq(schema.tripRequests.id, req.id));
      if (tt) await db.update(schema.tripTickets).set({ disbursementVoucherNo: documentNo }).where(eq(schema.tripTickets.id, tt.id));
    }
    if (uploadedFileId) {
      if (req) await db.update(schema.tripRequests).set({ disbursementVoucherFileId: uploadedFileId }).where(eq(schema.tripRequests.id, req.id));
      if (tt) await db.update(schema.tripTickets).set({ disbursementVoucherFileId: uploadedFileId }).where(eq(schema.tripTickets.id, tt.id));
    }
  } else if (stage === "utilization_report") {
    if (tt) {
      const updates: Partial<typeof schema.tripTickets.$inferInsert> = {};
      if (documentNo) updates.utilizationReportNo = documentNo;
      if (uploadedFileId) updates.utilizationReportFileId = uploadedFileId;
      if (Object.keys(updates).length > 0) {
        await db.update(schema.tripTickets).set(updates).where(eq(schema.tripTickets.id, tt.id));
      }
    }
  } else if (stage === "borrowed_agreement") {
    if (uploadedFileId && req) {
      await db.update(schema.tripRequests).set({ borrowedAgreementFileId: uploadedFileId }).where(eq(schema.tripRequests.id, req.id));
    }
  } else if (stage === "borrowed_orcr") {
    if (uploadedFileId && req) {
      await db.update(schema.tripRequests).set({ borrowedOrcrFileId: uploadedFileId }).where(eq(schema.tripRequests.id, req.id));
    }
  }

  if (uploadedFileId && req) {
    const stageLabels: Record<string, { label: string; replaced: boolean }> = {
      trip_ticket: { label: "Signed Trip Ticket Scan", replaced: hadPreviousTtScan },
      ris: { label: "Signed RIS Scan", replaced: hadPreviousRisScan },
      travel_order: { label: "Signed Travel Order Scan", replaced: hadPreviousToScan },
    };
    const info = stageLabels[stage];
    if (info) {
      const actionVerb = info.replaced ? "Replaced" : "Attached";
      await logTripRequestActivity({
        tripRequestId: req.id,
        actionType: "updated",
        actorName: session.fullName || "User",
        actorRole: session.role.toUpperCase(),
        summary: `${info.label} ${actionVerb}`,
        note: `${actionVerb} by ${session.fullName || session.role.toUpperCase()}${uploadedFileName ? ` (${uploadedFileName})` : ""}`,
      });
    }
  }

  revalidatePath("/trip-tickets");
  revalidatePath(`/trip-tickets/${encodeURIComponent(identifier)}`);
  revalidatePath(`/trip-tickets/dispatch/${encodeURIComponent(identifier)}`);
  revalidatePath("/ro/requests");
  revalidatePath(`/ro/requests/${encodeURIComponent(identifier)}`);
  if (req?.requestNumber && req.requestNumber !== identifier) {
    revalidatePath(`/ro/requests/${encodeURIComponent(req.requestNumber)}`);
  }
  if (tt?.tripTicketNumber && tt.tripTicketNumber !== identifier) {
    revalidatePath(`/ro/requests/${encodeURIComponent(tt.tripTicketNumber)}`);
    revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
  }

  return {
    success: true,
    message: "Document updated and attached to trip ticket record successfully.",
    fileId: uploadedFileId ?? undefined,
  };
}

/**
 * Updates field itinerary stops and kilometers for an active or completed trip ticket.
 * Allows updating intermediate destinations, waypoints, and distance logged on the road.
 */
export async function updateTripItineraryAction(
  input: UpdateItineraryInput
): Promise<{ success: boolean; message?: string; error?: string }> {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin" && session.role !== "driver")) {
    return { success: false, error: "Unauthorized." };
  }

  const parsed = updateItinerarySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const { tripTicketId, tripRequestId, identifier, stops } = parsed.data;

  // Resolve target ticket and/or request
  let targetTtId = tripTicketId || null;
  let targetReqId = tripRequestId || null;
  let revalidateTicketNo: string | null = null;
  let revalidateReqNo: string | null = null;

  if (targetTtId) {
    const [tt] = await db
      .select()
      .from(schema.tripTickets)
      .where(eq(schema.tripTickets.id, targetTtId));
    if (tt) {
      revalidateTicketNo = tt.tripTicketNumber;
      targetReqId = tt.tripRequestId;
    }
  }

  if (!targetTtId && identifier) {
    // Check if it's a trip ticket number
    const [tt] = await db
      .select()
      .from(schema.tripTickets)
      .where(eq(schema.tripTickets.tripTicketNumber, identifier));
    if (tt) {
      targetTtId = tt.id;
      targetReqId = tt.tripRequestId;
      revalidateTicketNo = tt.tripTicketNumber;
    } else {
      // Check if it's a request number
      const [req] = await db
        .select()
        .from(schema.tripRequests)
        .where(eq(schema.tripRequests.requestNumber, identifier));
      if (req) {
        targetReqId = req.id;
        revalidateReqNo = req.requestNumber;
        const [associatedTt] = await db
          .select()
          .from(schema.tripTickets)
          .where(eq(schema.tripTickets.tripRequestId, req.id));
        if (associatedTt) {
          targetTtId = associatedTt.id;
          revalidateTicketNo = associatedTt.tripTicketNumber;
        }
      }
    }
  }

  if (!targetTtId && targetReqId) {
    const [req] = await db
      .select()
      .from(schema.tripRequests)
      .where(eq(schema.tripRequests.id, targetReqId));
    if (req) {
      revalidateReqNo = req.requestNumber;
      const [associatedTt] = await db
        .select()
        .from(schema.tripTickets)
        .where(eq(schema.tripTickets.tripRequestId, req.id));
      if (associatedTt) {
        targetTtId = associatedTt.id;
        revalidateTicketNo = associatedTt.tripTicketNumber;
      }
    }
  }

  if (!targetTtId && !targetReqId) {
    return { success: false, error: "Trip ticket or travel request record not found." };
  }

  // Delete existing itinerary stops for this ticket or request
  if (targetTtId) {
    await db
      .delete(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripTicketId, targetTtId));
  }
  if (targetReqId) {
    await db
      .delete(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripRequestId, targetReqId));
  }

  // Insert updated itinerary stops with sequential orderIndex
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    await db.insert(schema.itineraryStops).values({
      tripTicketId: targetTtId,
      tripRequestId: targetReqId,
      orderIndex: i + 1,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || null,
      arrivalTime: s.arrivalTime || null,
      kmsTravelled: s.kmsTravelled || 0,
      purpose: s.purpose || null,
    });
  }

  revalidatePath("/trip-tickets");
  if (revalidateTicketNo) {
    revalidatePath(`/trip-tickets/${encodeURIComponent(revalidateTicketNo)}`);
    revalidatePath(`/trip-tickets/liquidate/${encodeURIComponent(revalidateTicketNo)}`);
  }
  if (revalidateReqNo) {
    revalidatePath(`/trip-tickets/${encodeURIComponent(revalidateReqNo)}`);
  }

  return {
    success: true,
    message: "Initial itinerary travel and route legs saved successfully.",
  };
}
