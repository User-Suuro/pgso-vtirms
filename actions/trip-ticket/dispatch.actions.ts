"use server";

import { revalidatePath } from "next/cache";
import { eq, and, or, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  dispatchTripTicketSchema,
  type DispatchTripTicketInput,
} from "@/schemas/trip-ticket.schema";
import { parseTripDateTime, toISODateOnly } from "./trip-ticket.helpers";

/**
 * Issues official trip ticket and authorizes fuel release for an incoming request.
 */
export async function dispatchTripTicketAction(input: DispatchTripTicketInput) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return { success: false, error: "Unauthorized. Must be Trip Ticket Officer or Admin." };
  }

  const parsed = dispatchTripTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Validation failed",
    };
  }

  const data = parsed.data;

  // Retrieve request
  const [request] = await db
    .select()
    .from(schema.tripRequests)
    .where(eq(schema.tripRequests.id, data.requestId));

  if (!request) {
    return { success: false, error: "Trip request not found." };
  }

  if (request.status === "draft") {
    return {
      success: false,
      error: "This request is still an unsubmitted RO draft batch.",
    };
  }

  if (request.status === "pending_executive") {
    return {
      success: false,
      error:
        "Early Preview only: Governor or Provincial Administrator digital approval is required before issuing RIS.",
    };
  }

  if (request.status === "deficiency_flagged") {
    return {
      success: false,
      error:
        "Returned to Requesting Office: wait for the office to fix and resubmit this request before generating RIS.",
    };
  }

  // Enforce Travel Order requirement (waived for emergency missions; PGSO reads RO TO)
  const travelOrderNo = (request.travelOrderNo || data.travelOrderNo || "").trim();
  if (!travelOrderNo && !request.isEmergency) {
    return {
      success: false,
      error: "Cannot dispatch vehicle: Official Travel Order (TO) number is required.",
    };
  }

  // Check unique trip ticket number
  const [existingTt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.tripTicketNumber, data.tripTicketNumber));

  if (existingTt) {
    return { success: false, error: `Trip Ticket number ${data.tripTicketNumber} already exists.` };
  }

  const isExternalBorrowed =
    request.requestType === "borrowed_unit" && Boolean(request.borrowedPlateNo);

  let selectedVehicleId: number | null =
    data.vehicleId && data.vehicleId > 0 ? data.vehicleId : null;
  let selectedDriverId: number | null =
    data.driverId && data.driverId > 0 ? data.driverId : null;

  const hasRoStaffDriver = Boolean(request.borrowedDriverName?.trim());

  if (!isExternalBorrowed) {
    if (!selectedVehicleId || selectedVehicleId <= 0) {
      return { success: false, error: "Select an active, compliant fleet vehicle." };
    }
    if (!hasRoStaffDriver && (!selectedDriverId || selectedDriverId <= 0)) {
      return { success: false, error: "Select an assigned driver for this mission." };
    }

    // Hard Compliance Lockout Check (LTO / GSIS / Vehicle status)
    const [selectedVehicle] = await db
      .select()
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, selectedVehicleId));

    if (!selectedVehicle) {
      return { success: false, error: "Selected vehicle not found." };
    }
    if (
      selectedVehicle.status !== "compliant_active" &&
      selectedVehicle.status !== "exempt_active" &&
      selectedVehicle.status !== "expiring_soon"
    ) {
      return {
        success: false,
        error: `Dispatch Lockout: Vehicle ${selectedVehicle.plateNo} is ${selectedVehicle.status.replace(/_/g, " ")} and grounded by IRP.`,
      };
    }
  } else {
    selectedVehicleId = null;
    if (!request.requestedDriverId && request.borrowedDriverName) {
      selectedDriverId = null;
    }
  }

  // Enforce Driver License validity before issuing dispatch
  if (selectedDriverId) {
    const [selectedDriver] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, selectedDriverId));
    if (!selectedDriver || !selectedDriver.isActive) {
      return { success: false, error: "Selected driver account is inactive or missing." };
    }
    const todayIso = toISODateOnly(new Date());
    const drvExpiryIso = selectedDriver.licenseExpiry
      ? toISODateOnly(selectedDriver.licenseExpiry)
      : "";
    if (drvExpiryIso && drvExpiryIso < todayIso) {
      return {
        success: false,
        error: `Driver Lockout: ${selectedDriver.fullName}'s license expired on ${formatDate(drvExpiryIso)} and cannot be dispatched.`,
      };
    }
  }

  // Calculate net fuel from RO's approved request estimate (read-only for PGSO)
  const allocatedStr = request.estimatedFuelLiters || data.allocatedLiters || "0.0";
  const deductionStr = data.tankDeductionLiters || "0.0";
  const allocated = parseFloat(allocatedStr) || 0;
  const deduction = parseFloat(deductionStr) || 0;
  const netLiters = Math.max(0, allocated - deduction).toFixed(1);

  // Insert trip ticket
  const [ttResult] = await db.insert(schema.tripTickets).values({
    officeId: request.officeId || null,
    ticketYear: new Date().getFullYear(),
    tripTicketNumber: data.tripTicketNumber,
    tripRequestId: data.requestId,
    isEmergency: Boolean(request.isEmergency),
    vehicleId: selectedVehicleId,
    driverId: selectedDriverId,
    relayDriverId: data.relayDriverId || null,
    travelOrderNo: travelOrderNo || (request.isEmergency ? "EMERGENCY-DISPATCH-PENDING" : null),
    destination: request.destination,
    purpose: request.purpose,
    departureDateTime: parseTripDateTime(request.departureDate, request.departureTime, "08:00"),
    returnDateTime: parseTripDateTime(request.returnDate, request.returnTime, "17:00"),
    passengerCount: request.passengerCount,
    passengerNames: request.passengerNames,
    status: "in_transit",
  });

  const ttId = (ttResult as unknown as { insertId: number }).insertId;

  // Sequential RIS sequence number from settings
  const [counterSetting] = await db
    .select()
    .from(schema.systemSettings)
    .where(eq(schema.systemSettings.settingKey, "next_ris_counter"));
  const nextSeq = counterSetting ? parseInt(counterSetting.value, 10) || 3206 : 3206;

  // Insert RIS issuance mapped directly from trip ticket number
  const risNumber = `RIS-${data.tripTicketNumber.replace("TT-", "")}`;
  await db.insert(schema.risIssuances).values({
    risSequenceNo: nextSeq,
    risNumber,
    tripTicketId: ttId,
    issuedByUserId: session.id,
    fuelType: request.fuelType || data.fuelType,
    allocatedLiters: allocatedStr,
    depotSource: data.depotSource,
    tankDeductionLiters: deductionStr,
    netIssuedLiters: netLiters,
    remarks: data.remarks || null,
  });

  if (counterSetting) {
    await db
      .update(schema.systemSettings)
      .set({ value: String(nextSeq + 1) })
      .where(eq(schema.systemSettings.settingKey, "next_ris_counter"));
  }

  // Link any initial itinerary stops for this request to the new trip ticket ID
  await db
    .update(schema.itineraryStops)
    .set({ tripTicketId: ttId })
    .where(eq(schema.itineraryStops.tripRequestId, data.requestId));

  // If no itinerary stops existed yet, create default initial stop
  const existingStops = await db
    .select()
    .from(schema.itineraryStops)
    .where(eq(schema.itineraryStops.tripTicketId, ttId));

  if (existingStops.length === 0 && request.destination) {
    await db.insert(schema.itineraryStops).values({
      tripTicketId: ttId,
      tripRequestId: data.requestId,
      orderIndex: 1,
      fromPlace: "Provincial Capitol Motorpool, Daet",
      toPlace: request.destination,
      departureTime: request.departureTime || "08:00 AM",
      arrivalTime: null,
      kmsTravelled: 0,
      purpose: request.purpose || "Official government mission",
    });
  }

  // Update driver duty status when dispatched
  if (selectedDriverId) {
    await db
      .update(schema.users)
      .set({ dutyStatus: "on_duty" })
      .where(
        and(
          eq(schema.users.id, selectedDriverId),
          eq(schema.users.dutyStatus, "standby")
        )
      );
  }

  // Update request status to dispatched
  await db
    .update(schema.tripRequests)
    .set({
      status: "dispatched",
      requestedVehicleId: data.vehicleId,
      requestedDriverId: data.driverId,
      travelOrderNo: travelOrderNo,
    })
    .where(eq(schema.tripRequests.id, data.requestId));

  await logTripRequestActivity({
    tripRequestId: data.requestId,
    actionType: "dispatched",
    actorName: session.fullName,
    actorRole: "PGSO TTP",
    summary: "Trip Ticket & RIS Issued",
    note: `${data.tripTicketNumber} • ${risNumber} (${netLiters} L ${data.fuelType})`,
  });

  revalidatePath("/trip-tickets");
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/approvals");
  revalidatePath("/ro/fleet");
  revalidatePath("/drivers");
  return {
    success: true,
    tripTicketNumber: data.tripTicketNumber,
    risNumber,
    message: `Trip Ticket ${data.tripTicketNumber} issued with ${netLiters} L ${data.fuelType} (${risNumber}).`,
  };
}

/**
 * Loads request information and asset options for the dedicated Dispatch & Number page.
 */
export async function getRequestForDispatchAction(identifier: string) {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const cleanId = decodeURIComponent(identifier).trim();
  if (!cleanId) return null;

  const [row] = await db
    .select({
      req: schema.tripRequests,
      office: schema.offices,
      veh: schema.vehicles,
      drv: schema.users,
      toFile: schema.files,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.offices, eq(schema.tripRequests.officeId, schema.offices.id))
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
    .leftJoin(schema.files, eq(schema.tripRequests.travelOrderFileId, schema.files.id))
    .where(
      or(
        eq(schema.tripRequests.requestNumber, cleanId),
        sql`CAST(${schema.tripRequests.id} AS CHAR) = ${cleanId}`
      )
    );

  if (!row) return null;

  const availableVehiclesRaw = await db
    .select({
      id: schema.vehicles.id,
      plateNo: schema.vehicles.plateNo,
      brand: schema.vehicles.brand,
      model: schema.vehicles.model,
      yearModel: schema.vehicles.yearModel,
      vehicleType: schema.vehicles.vehicleType,
      fuelType: schema.vehicles.fuelType,
      status: schema.vehicles.status,
      assignedOffice: schema.vehicles.assignedOffice,
      odometerKm: schema.vehicles.odometerKm,
      fuelBalanceLiters: schema.vehicles.fuelBalanceLiters,
    })
    .from(schema.vehicles)
    .where(inArray(schema.vehicles.status, ["compliant_active", "exempt_active"]))
    .orderBy(schema.vehicles.plateNo);

  const availableDriversRaw = await db
    .select({
      id: schema.users.id,
      fullName: schema.users.fullName,
      employeeId: schema.users.employeeId,
      dutyStatus: schema.users.dutyStatus,
      licenseNo: schema.users.licenseNo,
      licenseExpiry: schema.users.licenseExpiry,
      employmentType: schema.users.employmentType,
    })
    .from(schema.users)
    .where(eq(schema.users.role, "driver"))
    .orderBy(schema.users.fullName);

  return {
    request: {
      id: row.req.id,
      requestNumber: row.req.requestNumber,
      requestType: row.req.requestType,
      officeId: row.req.officeId,
      requestingOffice: row.office?.officeName || row.req.requestingOffice,
      requesterName: row.req.requesterName,
      purpose: row.req.purpose,
      destination: row.req.destination,
      departureDate: toISODateOnly(row.req.departureDate),
      departureTime: row.req.departureTime || "08:00",
      returnDate: toISODateOnly(row.req.returnDate),
      returnTime: row.req.returnTime || "17:00",
      passengerCount: row.req.passengerCount,
      passengerNames: row.req.passengerNames || "",
      requestedVehicleId: row.req.requestedVehicleId,
      requestedDriverId: row.req.requestedDriverId,
      assignedPlateNo: row.veh?.plateNo || null,
      assignedVehicleModel: row.veh ? `${row.veh.brand} ${row.veh.model}` : null,
      assignedDriverName: row.drv?.fullName || null,
      travelOrderNo: row.req.travelOrderNo || "",
      travelOrderFileId: row.req.travelOrderFileId,
      travelOrderFileName: row.toFile?.originalFilename || null,
      estimatedFuelLiters: row.req.estimatedFuelLiters || "35.0",
      fuelType: row.req.fuelType || "Diesel",
      isWalkIn: Boolean(row.req.isWalkIn),
      isEmergency: Boolean(row.req.isEmergency),
      status: row.req.status,
    },
    availableVehicles: availableVehiclesRaw,
    availableDrivers: availableDriversRaw.map((d) => ({
      id: d.id,
      fullName: d.fullName,
      employeeId: d.employeeId,
      dutyStatus: d.dutyStatus,
      licenseNo: d.licenseNo,
      licenseExpiry: d.licenseExpiry ? String(d.licenseExpiry) : null,
      employmentType: d.employmentType,
    })),
  };
}
