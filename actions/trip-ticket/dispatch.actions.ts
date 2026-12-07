"use server";

import { revalidatePath } from "next/cache";
import { eq, and, or, ne, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSession } from "@/lib/auth";
import { checkDatabaseConnection } from "@/lib/db-health";
import { formatDate } from "@/lib/format-date";
import { logTripRequestActivity } from "@/lib/trip-request-activity";
import {
  dispatchTripTicketSchema,
  rescheduleTripTicketSchema,
  type DispatchTripTicketInput,
  type RescheduleTripTicketInput,
} from "@/schemas/trip-ticket.schema";
import {
  allocateNextRisSequence,
  buildManilaDateTimeMs,
  doManilaTimeWindowsOverlap,
  parseTripDateTime,
  toISODateOnly,
} from "./trip-ticket.helpers";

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

  const dispatchEndIso = toISODateOnly(request.returnDate) || toISODateOnly(request.departureDate);
  const currentTodayIso = toISODateOnly(new Date());
  if (!request.isEmergency && dispatchEndIso && dispatchEndIso < currentTodayIso) {
    return {
      success: false,
      error:
        "Invalidated Request: This request's scheduled travel date has already passed without dispatch and can no longer be issued an RIS.",
    };
  }

  // Travel Order Number is no longer required (Capitol TOs have no control number)
  const travelOrderNo = (request.travelOrderNo || data.travelOrderNo || "").trim();

  // Check unique trip ticket number (allow resuming if a prior dispatch created the TT without an RIS)
  const [existingTt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.tripTicketNumber, data.tripTicketNumber));

  if (existingTt) {
    if (existingTt.tripRequestId !== data.requestId) {
      return {
        success: false,
        error: `Trip Ticket number ${data.tripTicketNumber} already exists.`,
      };
    }
    const [existingRis] = await db
      .select()
      .from(schema.risIssuances)
      .where(eq(schema.risIssuances.tripTicketId, existingTt.id));
    if (existingRis) {
      return {
        success: false,
        error: `RIS ${existingRis.risNumber} has already been issued for ${data.tripTicketNumber}.`,
      };
    }
  }

  const isExternalBorrowed =
    request.requestType === "borrowed_unit" && Boolean(request.borrowedPlateNo);

  if (
    request.requestType === "borrowed_unit" &&
    !request.isEmergency &&
    request.irpVerificationStatus !== "cleared"
  ) {
    return {
      success: false,
      error:
        request.irpVerificationStatus === "rejected"
          ? "Rejected by IRP: This borrowed vehicle failed IRP compliance verification and cannot be dispatched."
          : "IRP Compliance Clearance Required: Borrowed vehicle OR/CR and documents must be verified and cleared by IRP before dispatch.",
    };
  }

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

  // Enforce Driver License validity & leave availability before issuing dispatch
  const reqStartIso = toISODateOnly(request.departureDate);
  const reqEndIso = toISODateOnly(request.returnDate) || reqStartIso;

  const isDriverOnLeaveForTrip = (drv: typeof schema.users.$inferSelect) => {
    const leaveStart = drv.leaveStartDate ? toISODateOnly(drv.leaveStartDate) : "";
    const leaveEnd = drv.leaveReturnDate ? toISODateOnly(drv.leaveReturnDate) : "";
    if (!leaveStart && !leaveEnd) {
      return drv.dutyStatus === "on_leave";
    }
    const effectiveStart = leaveStart || reqStartIso;
    const effectiveEnd = leaveEnd || "9999-12-31";
    return (
      (drv.dutyStatus === "on_leave" || Boolean(leaveStart && leaveEnd)) &&
      effectiveStart <= reqEndIso &&
      effectiveEnd >= reqStartIso
    );
  };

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
    if (isDriverOnLeaveForTrip(selectedDriver)) {
      const returnLabel = selectedDriver.leaveReturnDate
        ? ` until ${formatDate(toISODateOnly(selectedDriver.leaveReturnDate))}`
        : "";
      return {
        success: false,
        error: `Driver Leave Conflict: ${selectedDriver.fullName} is on leave${returnLabel} during this travel window.`,
      };
    }
  }

  if (data.relayDriverId) {
    const [relayDriver] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, data.relayDriverId));
    if (!relayDriver || !relayDriver.isActive) {
      return { success: false, error: "Selected relief co-driver account is inactive or missing." };
    }
    const todayIso = toISODateOnly(new Date());
    const relayExpiryIso = relayDriver.licenseExpiry
      ? toISODateOnly(relayDriver.licenseExpiry)
      : "";
    if (relayExpiryIso && relayExpiryIso < todayIso) {
      return {
        success: false,
        error: `Driver Lockout: ${relayDriver.fullName}'s license expired on ${formatDate(relayExpiryIso)} and cannot be dispatched.`,
      };
    }
    if (isDriverOnLeaveForTrip(relayDriver)) {
      const returnLabel = relayDriver.leaveReturnDate
        ? ` until ${formatDate(toISODateOnly(relayDriver.leaveReturnDate))}`
        : "";
      return {
        success: false,
        error: `Relief Driver Leave Conflict: ${relayDriver.fullName} is on leave${returnLabel} during this travel window.`,
      };
    }
  }

  if (selectedDriverId && data.relayDriverId && selectedDriverId === data.relayDriverId) {
    return {
      success: false,
      error: "Primary driver and relief co-driver cannot be the same person.",
    };
  }

  // Enforce Convoy & Overlapping Schedule Availability Lock for both Vehicle and Driver
  if (selectedVehicleId || selectedDriverId || data.relayDriverId) {
    const cleanToLower = travelOrderNo.toLowerCase();

    const [activeTicketRows, queuedRequestRows] = await Promise.all([
      db
        .select({
          tt: schema.tripTickets,
          req: schema.tripRequests,
          veh: schema.vehicles,
          drv: schema.users,
        })
        .from(schema.tripTickets)
        .innerJoin(
          schema.tripRequests,
          eq(schema.tripTickets.tripRequestId, schema.tripRequests.id)
        )
        .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
        .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
        .where(inArray(schema.tripTickets.status, ["in_transit", "scheduled"])),

      db
        .select({
          req: schema.tripRequests,
          veh: schema.vehicles,
          drv: schema.users,
        })
        .from(schema.tripRequests)
        .leftJoin(
          schema.vehicles,
          eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id)
        )
        .leftJoin(
          schema.users,
          eq(schema.tripRequests.requestedDriverId, schema.users.id)
        )
        .where(
          inArray(schema.tripRequests.status, [
            "pending_office_head",
            "pending_executive",
            "pending_dispatch",
            "approved",
          ])
        ),
    ]);

    const ticketReqIds = new Set(activeTicketRows.map((r) => r.tt.tripRequestId));

    const reqStartMs = parseTripDateTime(
      request.departureDate,
      request.departureTime,
      "07:30"
    ).getTime();
    const reqEndMs = parseTripDateTime(
      request.returnDate || request.departureDate,
      request.returnTimeUponCompletion ? "23:59" : request.returnTime,
      "17:00"
    ).getTime();
    const reqGroupId = (request.travelOrderGroupId || "").trim();

    for (const other of activeTicketRows) {
      if (existingTt && other.tt.id === existingTt.id) continue;
      if (other.tt.tripRequestId === data.requestId) continue;
      // If paper trip ticket was already returned early, vehicle & driver are immediately free!
      if (other.tt.paperReturnedAt) continue;

      const otherStart = toISODateOnly(
        other.tt.departureDateTime || other.req.departureDate
      );
      const otherEnd =
        toISODateOnly(other.tt.returnDateTime || other.req.returnDate) || otherStart;
      const otherStartMs = (
        other.tt.departureDateTime ||
        parseTripDateTime(other.req.departureDate, other.req.departureTime, "07:30")
      ).getTime();
      const otherEndMs = (
        other.tt.returnDateTime ||
        parseTripDateTime(
          other.req.returnDate || other.req.departureDate,
          other.req.returnTimeUponCompletion ? "23:59" : other.req.returnTime,
          "17:00"
        )
      ).getTime();

      const otherGroupId = (other.req.travelOrderGroupId || "").trim();
      const sameConvoyGroup = Boolean(reqGroupId && otherGroupId && reqGroupId === otherGroupId);
      const overlapsWindow =
        !Number.isNaN(reqStartMs) &&
        !Number.isNaN(reqEndMs) &&
        !Number.isNaN(otherStartMs) &&
        !Number.isNaN(otherEndMs)
          ? reqStartMs < otherEndMs && reqEndMs > otherStartMs
          : Boolean(
              reqStartIso &&
                otherStart &&
                otherStart <= reqEndIso &&
                otherEnd >= reqStartIso
            );

      if (!sameConvoyGroup && !overlapsWindow) continue;

      if (selectedVehicleId && other.tt.vehicleId === selectedVehicleId) {
        return {
          success: false,
          error: `Vehicle Conflict: ${other.veh?.plateNo || "Selected vehicle"} is already scheduled on ${other.tt.tripTicketNumber} during this time window. Select another vehicle or mark the earlier trip returned first.`,
        };
      }

      if (
        selectedDriverId &&
        (other.tt.driverId === selectedDriverId ||
          other.tt.relayDriverId === selectedDriverId)
      ) {
        return {
          success: false,
          error: `Driver Conflict: ${other.drv?.fullName || "Selected driver"} is already scheduled on ${other.tt.tripTicketNumber} during this time window. Select another driver or mark the earlier trip returned first.`,
        };
      }

      if (
        data.relayDriverId &&
        (other.tt.driverId === data.relayDriverId ||
          other.tt.relayDriverId === data.relayDriverId)
      ) {
        return {
          success: false,
          error: `Relief Driver Conflict: Selected co-driver is already assigned to ${other.tt.tripTicketNumber}.`,
        };
      }
    }

    for (const otherReq of queuedRequestRows) {
      if (otherReq.req.id === data.requestId) continue;
      if (ticketReqIds.has(otherReq.req.id)) continue;

      const otherStart = toISODateOnly(otherReq.req.departureDate);
      const otherEnd = toISODateOnly(otherReq.req.returnDate) || otherStart;
      const otherStartMs = parseTripDateTime(
        otherReq.req.departureDate,
        otherReq.req.departureTime,
        "07:30"
      ).getTime();
      const otherEndMs = parseTripDateTime(
        otherReq.req.returnDate || otherReq.req.departureDate,
        otherReq.req.returnTimeUponCompletion ? "23:59" : otherReq.req.returnTime,
        "17:00"
      ).getTime();
      const otherGroupId = (otherReq.req.travelOrderGroupId || "").trim();
      const sameConvoyGroup = Boolean(reqGroupId && otherGroupId && reqGroupId === otherGroupId);
      const overlapsWindow =
        !Number.isNaN(reqStartMs) &&
        !Number.isNaN(reqEndMs) &&
        !Number.isNaN(otherStartMs) &&
        !Number.isNaN(otherEndMs)
          ? reqStartMs < otherEndMs && reqEndMs > otherStartMs
          : Boolean(
              reqStartIso &&
                otherStart &&
                otherStart <= reqEndIso &&
                otherEnd >= reqStartIso
            );

      if (!sameConvoyGroup && !overlapsWindow) continue;

      if (selectedVehicleId && otherReq.req.requestedVehicleId === selectedVehicleId) {
        return {
          success: false,
          error: `Vehicle Availability Conflict: ${otherReq.veh?.plateNo || "Selected vehicle"} is already queued on request ${otherReq.req.requestNumber}.`,
        };
      }

      if (selectedDriverId && otherReq.req.requestedDriverId === selectedDriverId) {
        return {
          success: false,
          error: `Driver Availability Conflict: ${otherReq.drv?.fullName || "Selected driver"} is already assigned to queued request ${otherReq.req.requestNumber}.`,
        };
      }

      if (data.relayDriverId && otherReq.req.requestedDriverId === data.relayDriverId) {
        return {
          success: false,
          error: `Relief Driver Conflict: Selected co-driver is already assigned to queued request ${otherReq.req.requestNumber}.`,
        };
      }
    }
  }

  // RO inputs the fuel amount on the request; Sir Victor only numbers and issues the RIS
  const roFuel = (request.estimatedFuelLiters || "").trim();
  const allocatedStr =
    (roFuel && parseFloat(roFuel) > 0 ? roFuel : data.allocatedLiters) || "0.0";
  const deductionStr = "0.0";
  const allocated = parseFloat(allocatedStr) || 0;
  const netLiters = Math.max(0, allocated).toFixed(1);
  const initialTicketStatus = request.isEmergency ? "in_transit" : "scheduled";
  const normalizedTicketNo = data.tripTicketNumber.trim().toUpperCase();

  // Insert or update trip ticket
  let ttId: number;
  if (existingTt) {
    await db
      .update(schema.tripTickets)
      .set({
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
        chargeTo: request.chargeTo || request.requestingOffice || null,
        remarks: request.remarks || null,
        tripTicketFileId: existingTt.tripTicketFileId || request.tripTicketFileId || null,
        risFileId: existingTt.risFileId || request.risFileId || null,
        status: initialTicketStatus,
      })
      .where(eq(schema.tripTickets.id, existingTt.id));
    ttId = existingTt.id;
  } else {
    const [ttResult] = await db.insert(schema.tripTickets).values({
      officeId: request.officeId || null,
      ticketYear: new Date().getFullYear(),
      tripTicketNumber: normalizedTicketNo,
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
      chargeTo: request.chargeTo || request.requestingOffice || null,
      remarks: request.remarks || null,
      tripTicketFileId: request.tripTicketFileId || null,
      risFileId: request.risFileId || null,
      status: initialTicketStatus,
    });
    ttId = (ttResult as unknown as { insertId: number }).insertId;
  }

  // Allocate unique sequential PGSO RIS control number only when fuel > 0 L is requested
  const isNoRisTrip = allocated <= 0;
  let risNumber = "";
  if (!isNoRisTrip) {
    const nextSeq = await allocateNextRisSequence();
    const risYear = new Date().getFullYear();
    risNumber = `RIS-${risYear}-${String(nextSeq).padStart(4, "0")}`;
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

  // Update driver & relief co-driver duty status immediately only when starting in_transit right away (emergency)
  const emergencyDriverIds = [selectedDriverId, data.relayDriverId].filter(
    (id): id is number => typeof id === "number" && id > 0
  );
  if (emergencyDriverIds.length > 0 && initialTicketStatus === "in_transit") {
    await db
      .update(schema.users)
      .set({ dutyStatus: "on_duty" })
      .where(
        and(
          inArray(schema.users.id, emergencyDriverIds),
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
    summary: isNoRisTrip ? "Trip Ticket Issued (No RIS)" : "Trip Ticket & RIS Issued",
    note: isNoRisTrip
      ? `${data.tripTicketNumber} • Trip Ticket Only (uses tank balance)`
      : `${data.tripTicketNumber} • ${risNumber} (${netLiters} L ${data.fuelType})`,
  });

  revalidatePath("/trip-tickets");
  revalidatePath(`/trip-tickets/${encodeURIComponent(data.tripTicketNumber)}`);
  revalidatePath(`/trip-tickets/dispatch/${encodeURIComponent(request.requestNumber)}`);
  revalidatePath("/dashboard");
  revalidatePath("/ro/requests");
  revalidatePath("/ro/approvals");
  revalidatePath("/ro/fleet");
  revalidatePath("/drivers");
  revalidatePath("/vehicles");
  revalidatePath("/dispatch");
  return {
    success: true,
    tripTicketNumber: data.tripTicketNumber,
    risNumber,
    message: isNoRisTrip
      ? `Trip Ticket ${data.tripTicketNumber} issued (No RIS needed — uses tank balance).`
      : `Trip Ticket ${data.tripTicketNumber} issued with ${netLiters} L ${data.fuelType} (${risNumber}).`,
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
    .where(inArray(schema.vehicles.status, ["compliant_active", "exempt_active", "expiring_soon"]))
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

/**
 * Reschedules the authorized travel dates and times for a scheduled Trip Ticket
 * (e.g. when a same-day dispatch lapses past 5:00 PM Capitol office hours).
 */
export async function rescheduleTripTicketAction(input: RescheduleTripTicketInput) {
  const session = await getSession();
  if (!session || (session.role !== "ttp" && session.role !== "admin")) {
    return {
      success: false as const,
      error: "Unauthorized. Only PGSO Trip Ticket Officers or Admins can reschedule dispatches.",
    };
  }

  const parsed = rescheduleTripTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Check rescheduled date and time values.",
    };
  }

  const data = parsed.data;
  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, data.tripTicketId));

  if (!tt) {
    return { success: false as const, error: "Trip Ticket not found." };
  }

  if (tt.status !== "scheduled" && tt.status !== "in_transit") {
    return {
      success: false as const,
      error: "Only scheduled or active Trip Tickets can be rescheduled.",
    };
  }

  // Overlap check: prevent double-booking the assigned vehicle or driver(s) on the new schedule
  const newStartMs = buildManilaDateTimeMs(data.departureDate, data.departureTime, "08:00");
  const newEndMs = buildManilaDateTimeMs(data.returnDate, data.returnTime, "17:00");
  if (newStartMs !== null && newEndMs !== null && newEndMs < newStartMs) {
    return {
      success: false as const,
      error: "Return date/time must be after the departure date/time.",
    };
  }

  const targetDriverIds = new Set(
    [tt.driverId, tt.relayDriverId].filter((id): id is number => typeof id === "number" && id > 0)
  );

  if (tt.vehicleId || targetDriverIds.size > 0) {
    const otherActive = await db
      .select({
        otherTt: schema.tripTickets,
        otherReq: schema.tripRequests,
      })
      .from(schema.tripTickets)
      .leftJoin(
        schema.tripRequests,
        eq(schema.tripTickets.tripRequestId, schema.tripRequests.id)
      )
      .where(
        and(
          ne(schema.tripTickets.id, tt.id),
          inArray(schema.tripTickets.status, ["scheduled", "in_transit"])
        )
      );

    for (const { otherTt, otherReq } of otherActive) {
      const otherDepDate = otherTt.departureDateTime
        ? toISODateOnly(otherTt.departureDateTime)
        : toISODateOnly(otherReq?.departureDate);
      const otherRetDate = otherTt.returnDateTime
        ? toISODateOnly(otherTt.returnDateTime)
        : toISODateOnly(otherReq?.returnDate) || otherDepDate;
      const otherStartMs = otherTt.departureDateTime
        ? new Date(otherTt.departureDateTime).getTime()
        : buildManilaDateTimeMs(otherDepDate, otherReq?.departureTime, "08:00");
      const otherEndMs = otherTt.returnDateTime
        ? new Date(otherTt.returnDateTime).getTime()
        : buildManilaDateTimeMs(otherRetDate, otherReq?.returnTime, "17:00");

      const overlaps = doManilaTimeWindowsOverlap(
        newStartMs,
        newEndMs,
        otherStartMs,
        otherEndMs
      );
      if (!overlaps) continue;

      if (tt.vehicleId && otherTt.vehicleId === tt.vehicleId) {
        return {
          success: false as const,
          error: `Schedule conflict: this vehicle is already assigned to ${otherTt.tripTicketNumber} (${formatDate(otherDepDate)}). Pick a non-overlapping schedule.`,
        };
      }

      const otherDrivers = [otherTt.driverId, otherTt.relayDriverId].filter(
        (id): id is number => typeof id === "number" && id > 0
      );
      if (otherDrivers.some((id) => targetDriverIds.has(id))) {
        return {
          success: false as const,
          error: `Schedule conflict: the assigned driver is already scheduled on ${otherTt.tripTicketNumber} (${formatDate(otherDepDate)}). Pick a non-overlapping schedule.`,
        };
      }
    }
  }

  await db
    .update(schema.tripTickets)
    .set({
      departureDateTime: parseTripDateTime(data.departureDate, data.departureTime, "08:00"),
      returnDateTime: parseTripDateTime(data.returnDate, data.returnTime, "17:00"),
    })
    .where(eq(schema.tripTickets.id, tt.id));

  await db
    .update(schema.tripRequests)
    .set({
      departureDate: new Date(data.departureDate),
      departureTime: data.departureTime,
      returnDate: new Date(data.returnDate),
      returnTime: data.returnTime,
    })
    .where(eq(schema.tripRequests.id, tt.tripRequestId));

  await logTripRequestActivity({
    tripRequestId: tt.tripRequestId,
    actionType: "updated",
    actorName: session.fullName,
    actorRole: "PGSO TTP",
    summary: "Dispatch Schedule Rescheduled",
    note: `Rescheduled ${tt.tripTicketNumber} to ${formatDate(data.departureDate)} (${data.departureTime} – ${data.returnTime})`,
  });

  revalidatePath("/trip-tickets");
  revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/driver");
  revalidatePath(`/driver/trips/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/ro/requests");
  revalidatePath("/dispatch");

  return {
    success: true as const,
    message: `${tt.tripTicketNumber} rescheduled to ${formatDate(data.departureDate)} (${data.departureTime} – ${data.returnTime}).`,
  };
}

/**
 * 1-click "Mark Returned (Paper Received)" for TTP (PGSO vehicles/drivers) or RO (office-owned vehicles/drivers).
 * Immediately frees the vehicle and driver for another trip on the same day, even before liquidation is encoded.
 */
export async function markTripPaperReturnedAction(tripTicketId: number) {
  const session = await getSession();
  if (
    !session ||
    (session.role !== "ttp" && session.role !== "admin" && session.role !== "ro")
  ) {
    return { success: false as const, error: "Unauthorized session." };
  }

  const [tt] = await db
    .select()
    .from(schema.tripTickets)
    .where(eq(schema.tripTickets.id, tripTicketId));

  if (!tt) {
    return { success: false as const, error: "Trip record not found." };
  }

  if (tt.status !== "scheduled" && tt.status !== "in_transit") {
    return {
      success: false as const,
      error: "This trip is already marked returned or closed.",
    };
  }

  await db
    .update(schema.tripTickets)
    .set({
      paperReturnedAt: new Date(),
      paperReturnedByUserId: session.id,
      status: "completed_awaiting_liquidation",
    })
    .where(eq(schema.tripTickets.id, tt.id));

  await db
    .update(schema.tripRequests)
    .set({ status: "completed" })
    .where(eq(schema.tripRequests.id, tt.tripRequestId));

  await logTripRequestActivity({
    tripRequestId: tt.tripRequestId,
    actionType: "updated",
    actorName: session.fullName,
    actorRole: session.role === "ro" ? "Requesting Office" : "PGSO TTP",
    summary: "Vehicle & Driver Marked Returned",
    note: `Paper Trip Ticket returned (${tt.tripTicketNumber}). Vehicle and driver are now free for new trips; ready for liquidation.`,
  });

  revalidatePath("/trip-tickets");
  revalidatePath(`/trip-tickets/${encodeURIComponent(tt.tripTicketNumber)}`);
  revalidatePath("/ro/requests");
  revalidatePath("/ro/fleet");
  revalidatePath("/dispatch");
  revalidatePath("/dashboard");

  return {
    success: true as const,
    message: "Vehicle & driver marked returned and freed for new trips. Ready for liquidation.",
  };
}


