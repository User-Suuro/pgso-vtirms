"use server";

import { eq, like, or } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { checkDatabaseConnection } from "@/lib/db-health";
import { getEncryptedFileUrl } from "@/lib/file-security";
import { getTripRequestActivityLogs } from "@/lib/trip-request-activity";
import type {
  TripTicketDetailRecord,
  ItineraryStopRecord,
} from "@/types/trip-ticket.types";
import {
  toISODateOnly,
  getFileMeta,
  getConvoyUnitsForTravelOrder,
} from "./trip-ticket.helpers";

async function resolveRequestingOfficeMeta(
  officeId: number | null | undefined,
  requestingOffice: string | null | undefined
): Promise<{ shortCode: string | null; logoUrl: string | null }> {
  let office: { shortCode: string | null; logoId: number | null; logoUrl: string | null } | undefined;

  if (officeId) {
    const [found] = await db
      .select({
        shortCode: schema.offices.shortCode,
        logoId: schema.offices.logoId,
        logoUrl: schema.offices.logoUrl,
      })
      .from(schema.offices)
      .where(eq(schema.offices.id, officeId))
      .limit(1);
    office = found;
  }

  if (!office && requestingOffice?.trim()) {
    const cleanName = requestingOffice.trim();
    const [found] = await db
      .select({
        shortCode: schema.offices.shortCode,
        logoId: schema.offices.logoId,
        logoUrl: schema.offices.logoUrl,
      })
      .from(schema.offices)
      .where(
        or(
          eq(schema.offices.officeName, cleanName),
          eq(schema.offices.shortCode, cleanName)
        )
      )
      .limit(1);
    office = found;
  }

  if (!office) {
    return { shortCode: null, logoUrl: null };
  }

  return {
    shortCode: office.shortCode?.trim() || null,
    logoUrl: office.logoId
      ? getEncryptedFileUrl(office.logoId, { scope: "public" })
      : office.logoUrl || null,
  };
}

export async function getTripTicketByNumberAction(
  identifier: string
): Promise<TripTicketDetailRecord | null> {
  const dbStatus = await checkDatabaseConnection();
  if (!dbStatus.isConnected) {
    throw new Error("Database connection unavailable");
  }

  const cleanId = decodeURIComponent(identifier).trim();
  if (!cleanId) return null;

  // 1. Try finding by tripTicketNumber first
  const ttRows = await db
    .select({
      tt: schema.tripTickets,
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
      ris: schema.risIssuances,
      liq: schema.tripLiquidations,
      flog: schema.driverFieldLogs,
    })
    .from(schema.tripTickets)
    .innerJoin(schema.tripRequests, eq(schema.tripTickets.tripRequestId, schema.tripRequests.id))
    .leftJoin(schema.vehicles, eq(schema.tripTickets.vehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripTickets.driverId, schema.users.id))
    .leftJoin(schema.risIssuances, eq(schema.tripTickets.id, schema.risIssuances.tripTicketId))
    .leftJoin(schema.tripLiquidations, eq(schema.tripTickets.id, schema.tripLiquidations.tripTicketId))
    .leftJoin(schema.driverFieldLogs, eq(schema.tripTickets.id, schema.driverFieldLogs.tripTicketId))
    .where(eq(schema.tripTickets.tripTicketNumber, cleanId));

  if (ttRows.length > 0) {
    const { tt, req, veh, drv, ris, liq, flog } = ttRows[0];

    // Fetch relay driver if assigned
    let relayDriver = null;
    if (tt.relayDriverId) {
      const [rDrv] = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, tt.relayDriverId));
      if (rDrv) {
        relayDriver = {
          id: rDrv.id,
          fullName: rDrv.fullName,
          employeeId: rDrv.employeeId,
        };
      }
    }

    // Fetch itinerary stops if any
    let stopsRaw = await db
      .select()
      .from(schema.itineraryStops)
      .where(eq(schema.itineraryStops.tripTicketId, tt.id))
      .orderBy(schema.itineraryStops.orderIndex);

    if (stopsRaw.length === 0 && tt.tripRequestId) {
      stopsRaw = await db
        .select()
        .from(schema.itineraryStops)
        .where(eq(schema.itineraryStops.tripRequestId, tt.tripRequestId))
        .orderBy(schema.itineraryStops.orderIndex);
    }

    const itineraryStops: ItineraryStopRecord[] = stopsRaw.map((s) => ({
      id: s.id,
      tripTicketId: s.tripTicketId || tt.id,
      tripRequestId: s.tripRequestId || tt.tripRequestId || undefined,
      orderIndex: s.orderIndex,
      tripDate: s.tripDate || undefined,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || undefined,
      arrivalTime: s.arrivalTime || undefined,
      kmsTravelled: s.kmsTravelled,
      purpose: s.purpose || undefined,
    }));

    if (itineraryStops.length === 0 && (tt.destination || req.destination)) {
      itineraryStops.push({
        orderIndex: 1,
        fromPlace: "Provincial Capitol Motorpool, Daet",
        toPlace: tt.destination || req.destination,
        departureTime: req.departureTime || "08:00 AM",
        arrivalTime: "",
        kmsTravelled: 0,
        purpose: tt.purpose || req.purpose || "Official government mission",
      });
    }

    const [
      toFile,
      additionalToFile,
      goMemoFile,
      risFile,
      ttFile,
      physicalTtFile,
      dvFile,
      utilFile,
      agreementFile,
      orcrFile,
      driverLicenseFile,
      convoyUnits,
      activityLogs,
      headSigner,
      execSigner,
      issuerSigner,
      irpVerifier,
      flogFuelReceiptFile,
      requestingOfficeMeta,
    ] = await Promise.all([
      getFileMeta(req.travelOrderFileId),
      getFileMeta(req.additionalTravelOrderFileId),
      getFileMeta(req.goEndorsementMemoFileId),
      getFileMeta(tt.risFileId || req.risFileId),
      getFileMeta(tt.tripTicketFileId || req.tripTicketFileId),
      getFileMeta(tt.physicalTicketFileId),
      getFileMeta(tt.disbursementVoucherFileId || req.disbursementVoucherFileId),
      getFileMeta(tt.utilizationReportFileId),
      getFileMeta(req.borrowedAgreementFileId),
      getFileMeta(req.borrowedOrcrFileId),
      getFileMeta(req.borrowedDriverLicenseFileId),
      getConvoyUnitsForTravelOrder(
        tt.travelOrderNo || req.travelOrderNo,
        req.id,
        req.travelOrderGroupId
      ),
      req?.id ? getTripRequestActivityLogs(req.id) : Promise.resolve([]),
      req?.officeHeadApprovedById
        ? db
          .select({
            fullName: schema.users.fullName,
            isOfficeHead: schema.users.isOfficeHead,
            signatureImageId: schema.users.signatureImageId,
          })
          .from(schema.users)
          .where(eq(schema.users.id, req.officeHeadApprovedById))
          .then((r) => r[0] || null)
        : Promise.resolve(null),
      req?.executiveApprovedById
        ? db
          .select({
            fullName: schema.users.fullName,
            signatureImageId: schema.users.signatureImageId,
          })
          .from(schema.users)
          .where(eq(schema.users.id, req.executiveApprovedById))
          .then((r) => r[0] || null)
        : Promise.resolve(null),
      ris
        ? db
          .select({
            fullName: schema.users.fullName,
            signatureImageId: schema.users.signatureImageId,
          })
          .from(schema.users)
          .where(like(schema.users.fullName, "%Basqui%"))
          .then(async (rows) => {
            if (rows[0]) return rows[0];
            if (!ris.issuedByUserId) return null;
            return db
              .select({
                fullName: schema.users.fullName,
                signatureImageId: schema.users.signatureImageId,
              })
              .from(schema.users)
              .where(eq(schema.users.id, ris.issuedByUserId))
              .then((r) => r[0] || null);
          })
        : Promise.resolve(null),
      req.irpVerifiedById
        ? db
          .select({ fullName: schema.users.fullName })
          .from(schema.users)
          .where(eq(schema.users.id, req.irpVerifiedById))
          .then((r) => r[0] || null)
        : Promise.resolve(null),
      getFileMeta(flog?.fuelReceiptFileId),
      resolveRequestingOfficeMeta(req.officeId, req.requestingOffice),
    ]);

    return {
      id: tt.id,
      businessIdentifier: tt.tripTicketNumber,
      isTripTicket: true,
      tripTicketNumber: tt.tripTicketNumber,
      tripRequestId: req.id,
      requestNumber: req.requestNumber,
      requestType: req.requestType,
      requestingOffice: req.requestingOffice,
      requestingOfficeCode: requestingOfficeMeta.shortCode,
      requestingOfficeLogoUrl: requestingOfficeMeta.logoUrl,
      requesterName: req.requesterName,
      purpose: tt.purpose || req.purpose,
      destination: tt.destination || req.destination,
      departureDate: toISODateOnly(req.departureDate),
      departureTime: req.departureTime,
      returnDate: toISODateOnly(req.returnDate),
      returnTime: req.returnTime,
      passengerCount: req.passengerCount,
      passengerNames: req.passengerNames,
      estimatedFuelLiters: req.estimatedFuelLiters,
      fuelType: req.fuelType,
      convoyUnits,
      approvalMode: req.approvalMode,
      isCivilianLending: Boolean(req.isCivilianLending),
      officeHeadApprovedAt: req.officeHeadApprovedAt ? new Date(req.officeHeadApprovedAt).toISOString() : null,
      officeHeadSignerName: headSigner
        ? headSigner.isOfficeHead
          ? headSigner.fullName
          : `${headSigner.fullName} (Acting Head)`
        : null,
      officeHeadSignatureUrl:
        req.approvalMode === "digital" && headSigner?.signatureImageId
          ? getEncryptedFileUrl(headSigner.signatureImageId, { scope: "trip_ticket_doc" })
          : null,
      executiveApprovedAt: req.executiveApprovedAt ? new Date(req.executiveApprovedAt).toISOString() : null,
      executiveApprovedByTitle: req.executiveApprovedByTitle || null,
      executiveSignatureUrl:
        req.approvalMode === "digital" && execSigner?.signatureImageId
          ? getEncryptedFileUrl(execSigner.signatureImageId, { scope: "trip_ticket_doc" })
          : null,
      isWalkIn: Boolean(req.isWalkIn),
      isEmergency: Boolean(req.isEmergency),
      travelOrderNo: tt.travelOrderNo || req.travelOrderNo,
      trackingSlipNo: req.trackingSlipNo || null,
      signedCopyReceivedAt: tt.signedCopyReceivedAt ? new Date(tt.signedCopyReceivedAt).toISOString() : null,
      requestStatus: req.status,
      ticketStatus: tt.status,
      additionalTravelOrder: req.additionalTravelOrderNo
        ? {
            travelOrderNo: req.additionalTravelOrderNo,
            fileId: additionalToFile.id,
            fileName: additionalToFile.filename,
            fileUrl: additionalToFile.url,
            reason: req.additionalTravelOrderReason || null,
            addedAt: req.additionalTravelOrderAddedAt
              ? new Date(req.additionalTravelOrderAddedAt).toISOString()
              : null,
          }
        : null,
      cancellationReason: tt.cancellationReason,
      deficiencyReason: req.deficiencyReason,
      deficiencyRemarks: req.deficiencyRemarks,
      vehicle: veh
        ? {
          id: veh.id,
          plateNo: veh.plateNo,
          brand: veh.brand,
          model: veh.model,
          vehicleType: veh.vehicleType,
          fuelType: veh.fuelType,
          odometerKm: veh.odometerKm,
          fuelBalanceLiters: veh.fuelBalanceLiters,
          assignedOffice: veh.assignedOffice,
          status: veh.status,
        }
        : null,
      borrowedDetails:
        req.requestType === "borrowed_unit" ||
          req.requestType === "own_vehicle" ||
          Boolean(req.borrowedDriverName || req.borrowedPlateNo || req.borrowedLendingOffice)
          ? {
            lendingOffice: req.borrowedLendingOffice,
            plateNo: req.borrowedPlateNo,
            model: req.borrowedModel,
            driverName: req.borrowedDriverName,
          }
          : null,
      irpVerification:
        req.requestType === "borrowed_unit"
          ? {
            status:
              req.irpVerificationStatus === "cleared"
                ? "cleared"
                : req.irpVerificationStatus === "rejected"
                  ? "rejected"
                  : "pending",
            verifiedByName: irpVerifier?.fullName || null,
            verifiedAt: req.irpVerifiedAt
              ? new Date(req.irpVerifiedAt).toISOString()
              : null,
            remarks: req.irpVerificationRemarks || null,
          }
          : null,
      driver: drv
        ? {
          id: drv.id,
          fullName: drv.fullName,
          employeeId: drv.employeeId,
          contactNumber: drv.contactNumber,
          licenseNo: drv.licenseNo,
          licenseType: drv.licenseType,
          dutyStatus: drv.dutyStatus,
        capitolOffice: drv.capitolOffice,
        }
        : null,
      relayDriver,
      ris: ris
        ? {
          id: ris.id,
          risSequenceNo: ris.risSequenceNo,
          risNumber: ris.risNumber,
          fuelType: ris.fuelType,
          allocatedLiters: ris.allocatedLiters,
          depotSource: ris.depotSource,
          tankDeductionLiters: ris.tankDeductionLiters || "0.0",
          netIssuedLiters: ris.netIssuedLiters,
          issuedAt: ris.issuedAt ? new Date(ris.issuedAt).toISOString() : "",
          issuedByName: issuerSigner?.fullName || "Maricel G. Basquiñas",
          issuedBySignatureUrl:
            req.approvalMode === "digital" && issuerSigner?.signatureImageId
              ? getEncryptedFileUrl(issuerSigner.signatureImageId, { scope: "trip_ticket_doc" })
              : null,
          remarks: ris.remarks,
        }
        : null,
      liquidation: liq
        ? {
          id: liq.id,
          startingOdometer: liq.startingOdometer,
          endingOdometer: liq.endingOdometer,
          totalDistanceKm: liq.totalDistanceKm,
          actualFuelConsumedLiters: liq.actualFuelConsumedLiters,
          fuelCost: liq.fuelCost,
          excessFuelCreditedLiters: liq.excessFuelCreditedLiters,
          actualReturnDate: liq.actualReturnDate ? String(liq.actualReturnDate) : null,
          liquidatedBy: liq.liquidatedBy,
          liquidatedAt: liq.liquidatedAt ? new Date(liq.liquidatedAt).toISOString() : "",
          remarks: liq.remarks,
          hasOdometerOverride: Boolean(liq.hasOdometerOverride),
          odometerDiscrepancyRemarks: liq.odometerDiscrepancyRemarks || null,
          fuelVariancePercent: liq.fuelVariancePercent || null,
          driverRatingOverall: liq.driverRatingOverall ?? null,
          driverRatingPunctuality: liq.driverRatingPunctuality ?? null,
          driverRatingSafety: liq.driverRatingSafety ?? null,
          driverRatingProfessionalism: liq.driverRatingProfessionalism ?? null,
          driverRatingRemarks: liq.driverRatingRemarks || null,
          boardedPassengers: (() => {
            if (!liq.boardedPassengersJson) return null;
            try {
              const parsed = JSON.parse(liq.boardedPassengersJson);
              return Array.isArray(parsed)
                ? parsed.filter((x): x is string => typeof x === "string")
                : null;
            } catch {
              return null;
            }
          })(),
          amendmentNote: liq.amendmentNote || null,
          amendedBy: liq.amendedBy || null,
          amendedAt: liq.amendedAt ? new Date(liq.amendedAt).toISOString() : null,
          originalSnapshot: (() => {
            if (!liq.originalSnapshotJson) return null;
            try {
              return JSON.parse(liq.originalSnapshotJson);
            } catch {
              return null;
            }
          })(),
        }
        : null,
      itineraryStops,
      driverFieldLog: flog
        ? {
          departureOdometer: flog.departureOdometer,
          arrivalOdometer: flog.arrivalOdometer ?? null,
          odometerDamaged: Boolean(flog.odometerDamaged),
          estimatedDistanceKm: flog.estimatedDistanceKm ?? null,
          fuelConsumedLiters: flog.fuelConsumedLiters || null,
          fuelReceiptNo: flog.fuelReceiptNo || null,
          fuelReceiptFileId: flog.fuelReceiptFileId ?? null,
          fuelReceiptFileName: flogFuelReceiptFile.filename,
          odometerPhotoUrl: flog.odometerPhotoId
            ? getEncryptedFileUrl(flog.odometerPhotoId, { scope: "trip_ticket_doc" })
            : null,
          fuelReceiptUrl: flogFuelReceiptFile.url,
          notes: flog.notes || null,
          submittedAt: flog.submittedAt ? new Date(flog.submittedAt).toISOString() : null,
          passengerSignoffs: (() => {
            if (!flog.passengerSignoffsJson) return [];
            try {
              const parsed = JSON.parse(flog.passengerSignoffsJson);
              if (!Array.isArray(parsed)) return [];
              return parsed.filter(
                (item) => item && typeof item.name === "string" && item.name.trim().length > 0
              );
            } catch {
              return [];
            }
          })(),
        }
        : null,
      documents: {
        travelOrderNo: tt.travelOrderNo || req.travelOrderNo,
        travelOrderFileId: toFile.id,
        travelOrderFileName: toFile.filename,
        travelOrderFileUrl: toFile.url,

        risNumber: ris?.risNumber || null,
        risFileId: risFile.id,
        risFileName: risFile.filename,
        risFileUrl: risFile.url,

        tripTicketNumber: tt.tripTicketNumber,
        tripTicketFileId: ttFile.id,
        tripTicketFileName: ttFile.filename,
        tripTicketFileUrl: ttFile.url,

        physicalTicketFileId: physicalTtFile.id,
        physicalTicketFileName: physicalTtFile.filename,
        physicalTicketFileUrl: physicalTtFile.url,

        disbursementVoucherNo: tt.disbursementVoucherNo || req.disbursementVoucherNo || null,
        disbursementVoucherFileId: dvFile.id,
        disbursementVoucherFileName: dvFile.filename,
        disbursementVoucherFileUrl: dvFile.url,

        utilizationReportNo: tt.utilizationReportNo || null,
        utilizationReportFileId: utilFile.id,
        utilizationReportFileName: utilFile.filename,
        utilizationReportFileUrl: utilFile.url,

        borrowedAgreementFileId: agreementFile.id,
        borrowedAgreementFileName: agreementFile.filename,
        borrowedAgreementFileUrl: agreementFile.url,

        borrowedOrcrFileId: orcrFile.id,
        borrowedOrcrFileName: orcrFile.filename,
        borrowedOrcrFileUrl: orcrFile.url,

        borrowedDriverLicenseFileId: driverLicenseFile.id,
        borrowedDriverLicenseFileName: driverLicenseFile.filename,
        borrowedDriverLicenseFileUrl: driverLicenseFile.url,

        goEndorsementMemoFileId: goMemoFile.id,
        goEndorsementMemoFileName: goMemoFile.filename,
        goEndorsementMemoFileUrl: goMemoFile.url,
      },
      activityLogs,
      createdAt: tt.createdAt ? new Date(tt.createdAt).toISOString() : "",
      updatedAt: tt.updatedAt ? new Date(tt.updatedAt).toISOString() : "",
    };
  }

  // 2. Not found as trip ticket; try finding by requestNumber (e.g. pending requests)
  const reqRows = await db
    .select({
      req: schema.tripRequests,
      veh: schema.vehicles,
      drv: schema.users,
    })
    .from(schema.tripRequests)
    .leftJoin(schema.vehicles, eq(schema.tripRequests.requestedVehicleId, schema.vehicles.id))
    .leftJoin(schema.users, eq(schema.tripRequests.requestedDriverId, schema.users.id))
    .where(eq(schema.tripRequests.requestNumber, cleanId));

  if (reqRows.length > 0) {
    const { req, veh, drv } = reqRows[0];

    // Check if an issued trip ticket exists for this request
    const [associatedTt] = await db
      .select()
      .from(schema.tripTickets)
      .where(eq(schema.tripTickets.tripRequestId, req.id));

    let associatedRis = null;
    if (associatedTt) {
      const [r] = await db
        .select()
        .from(schema.risIssuances)
        .where(eq(schema.risIssuances.tripTicketId, associatedTt.id));
      associatedRis = r;
    }

    // Fetch initial or progressive itinerary stops for this request
    let reqStopsRaw: (typeof schema.itineraryStops.$inferSelect)[] = [];
    if (associatedTt) {
      reqStopsRaw = await db
        .select()
        .from(schema.itineraryStops)
        .where(eq(schema.itineraryStops.tripTicketId, associatedTt.id))
        .orderBy(schema.itineraryStops.orderIndex);
    }
    if (reqStopsRaw.length === 0) {
      reqStopsRaw = await db
        .select()
        .from(schema.itineraryStops)
        .where(eq(schema.itineraryStops.tripRequestId, req.id))
        .orderBy(schema.itineraryStops.orderIndex);
    }

    const reqItineraryStops: ItineraryStopRecord[] = reqStopsRaw.map((s) => ({
      id: s.id,
      tripTicketId: s.tripTicketId || associatedTt?.id || undefined,
      tripRequestId: s.tripRequestId || req.id,
      orderIndex: s.orderIndex,
      tripDate: s.tripDate || undefined,
      fromPlace: s.fromPlace,
      toPlace: s.toPlace,
      departureTime: s.departureTime || undefined,
      arrivalTime: s.arrivalTime || undefined,
      kmsTravelled: s.kmsTravelled,
      purpose: s.purpose || undefined,
    }));

    if (reqItineraryStops.length === 0 && req.destination) {
      reqItineraryStops.push({
        orderIndex: 1,
        fromPlace: "Provincial Capitol Motorpool, Daet",
        toPlace: req.destination,
        departureTime: req.departureTime || "08:00 AM",
        arrivalTime: "",
        kmsTravelled: 0,
        purpose: req.purpose || "Official government mission",
      });
    }

    const [
      toFile,
      additionalToFile,
      goMemoFile,
      dvFile,
      agreementFile,
      orcrFile,
      driverLicenseFile,
      risFile,
      ttFile,
      physicalTtFile,
      utilFile,
      convoyUnits,
      activityLogs,
      headSigner,
      execSigner,
      irpVerifier,
      requestingOfficeMeta,
    ] = await Promise.all([
      getFileMeta(req.travelOrderFileId),
      getFileMeta(req.additionalTravelOrderFileId),
      getFileMeta(req.goEndorsementMemoFileId),
      getFileMeta(req.disbursementVoucherFileId || associatedTt?.disbursementVoucherFileId),
      getFileMeta(req.borrowedAgreementFileId),
      getFileMeta(req.borrowedOrcrFileId),
      getFileMeta(req.borrowedDriverLicenseFileId),
      getFileMeta(associatedTt?.risFileId || req.risFileId),
      getFileMeta(associatedTt?.tripTicketFileId || req.tripTicketFileId),
      getFileMeta(associatedTt?.physicalTicketFileId),
      getFileMeta(associatedTt?.utilizationReportFileId),
      getConvoyUnitsForTravelOrder(
        req.travelOrderNo || associatedTt?.travelOrderNo,
        req.id,
        req.travelOrderGroupId
      ),
      getTripRequestActivityLogs(req.id),
      req.officeHeadApprovedById
        ? db
          .select({
            fullName: schema.users.fullName,
            isOfficeHead: schema.users.isOfficeHead,
            signatureImageId: schema.users.signatureImageId,
          })
          .from(schema.users)
          .where(eq(schema.users.id, req.officeHeadApprovedById))
          .then((r) => r[0] || null)
        : Promise.resolve(null),
      req.executiveApprovedById
        ? db
          .select({
            fullName: schema.users.fullName,
            signatureImageId: schema.users.signatureImageId,
          })
          .from(schema.users)
          .where(eq(schema.users.id, req.executiveApprovedById))
          .then((r) => r[0] || null)
        : Promise.resolve(null),
      req.irpVerifiedById
        ? db
          .select({ fullName: schema.users.fullName })
          .from(schema.users)
          .where(eq(schema.users.id, req.irpVerifiedById))
          .then((r) => r[0] || null)
        : Promise.resolve(null),
      resolveRequestingOfficeMeta(req.officeId, req.requestingOffice),
    ]);

    return {
      id: req.id,
      businessIdentifier: req.requestNumber,
      isTripTicket: Boolean(associatedTt),
      tripTicketNumber: associatedTt?.tripTicketNumber || null,
      tripRequestId: req.id,
      requestNumber: req.requestNumber,
      requestType: req.requestType,
      requestingOffice: req.requestingOffice,
      requestingOfficeCode: requestingOfficeMeta.shortCode,
      requestingOfficeLogoUrl: requestingOfficeMeta.logoUrl,
      requesterName: req.requesterName,
      purpose: associatedTt?.purpose || req.purpose,
      destination: associatedTt?.destination || req.destination,
      departureDate: toISODateOnly(req.departureDate),
      departureTime: req.departureTime,
      returnDate: toISODateOnly(req.returnDate),
      returnTime: req.returnTime,
      passengerCount: req.passengerCount,
      passengerNames: req.passengerNames,
      estimatedFuelLiters: req.estimatedFuelLiters,
      fuelType: req.fuelType,
      convoyUnits,
      approvalMode: req.approvalMode,
      isCivilianLending: Boolean(req.isCivilianLending),
      officeHeadApprovedAt: req.officeHeadApprovedAt ? new Date(req.officeHeadApprovedAt).toISOString() : null,
      officeHeadSignerName: headSigner
        ? headSigner.isOfficeHead
          ? headSigner.fullName
          : `${headSigner.fullName} (Acting Head)`
        : null,
      officeHeadSignatureUrl:
        req.approvalMode === "digital" && headSigner?.signatureImageId
          ? getEncryptedFileUrl(headSigner.signatureImageId, { scope: "trip_ticket_doc" })
          : null,
      executiveApprovedAt: req.executiveApprovedAt ? new Date(req.executiveApprovedAt).toISOString() : null,
      executiveApprovedByTitle: req.executiveApprovedByTitle || null,
      executiveSignatureUrl:
        req.approvalMode === "digital" && execSigner?.signatureImageId
          ? getEncryptedFileUrl(execSigner.signatureImageId, { scope: "trip_ticket_doc" })
          : null,
      isWalkIn: Boolean(req.isWalkIn),
      isEmergency: Boolean(req.isEmergency),
      travelOrderNo: req.travelOrderNo || associatedTt?.travelOrderNo,
      additionalTravelOrder: req.additionalTravelOrderNo
        ? {
            travelOrderNo: req.additionalTravelOrderNo,
            fileId: additionalToFile.id,
            fileName: additionalToFile.filename,
            fileUrl: additionalToFile.url,
            reason: req.additionalTravelOrderReason || null,
            addedAt: req.additionalTravelOrderAddedAt
              ? new Date(req.additionalTravelOrderAddedAt).toISOString()
              : null,
          }
        : null,
      signedCopyReceivedAt: associatedTt?.signedCopyReceivedAt
        ? new Date(associatedTt.signedCopyReceivedAt).toISOString()
        : null,
      requestStatus: req.status,
      ticketStatus: associatedTt?.status || null,
      cancellationReason: associatedTt?.cancellationReason,
      deficiencyReason: req.deficiencyReason,
      deficiencyRemarks: req.deficiencyRemarks,
      vehicle: veh
        ? {
          id: veh.id,
          plateNo: veh.plateNo,
          brand: veh.brand,
          model: veh.model,
          vehicleType: veh.vehicleType,
          fuelType: veh.fuelType,
          odometerKm: veh.odometerKm,
          fuelBalanceLiters: veh.fuelBalanceLiters,
          assignedOffice: veh.assignedOffice,
          status: veh.status,
        }
        : null,
      borrowedDetails:
        req.requestType === "borrowed_unit" ||
          req.requestType === "own_vehicle" ||
          Boolean(req.borrowedDriverName || req.borrowedPlateNo || req.borrowedLendingOffice)
          ? {
            lendingOffice: req.borrowedLendingOffice,
            plateNo: req.borrowedPlateNo,
            model: req.borrowedModel,
            driverName: req.borrowedDriverName,
          }
          : null,
      irpVerification:
        req.requestType === "borrowed_unit"
          ? {
            status:
              req.irpVerificationStatus === "cleared"
                ? "cleared"
                : req.irpVerificationStatus === "rejected"
                  ? "rejected"
                  : "pending",
            verifiedByName: irpVerifier?.fullName || null,
            verifiedAt: req.irpVerifiedAt
              ? new Date(req.irpVerifiedAt).toISOString()
              : null,
            remarks: req.irpVerificationRemarks || null,
          }
          : null,
      driver: drv
        ? {
          id: drv.id,
          fullName: drv.fullName,
          employeeId: drv.employeeId,
          contactNumber: drv.contactNumber,
          licenseNo: drv.licenseNo,
          licenseType: drv.licenseType,
          dutyStatus: drv.dutyStatus,
        capitolOffice: drv.capitolOffice,
        }
        : null,
      relayDriver: null,
      ris: associatedRis
        ? {
          id: associatedRis.id,
          risNumber: associatedRis.risNumber,
          fuelType: associatedRis.fuelType,
          allocatedLiters: associatedRis.allocatedLiters,
          depotSource: associatedRis.depotSource,
          tankDeductionLiters: associatedRis.tankDeductionLiters || "0.0",
          netIssuedLiters: associatedRis.netIssuedLiters,
          issuedAt: associatedRis.issuedAt ? new Date(associatedRis.issuedAt).toISOString() : "",
          remarks: associatedRis.remarks,
        }
        : null,
      liquidation: null,
      itineraryStops: reqItineraryStops,
      documents: {
        travelOrderNo: req.travelOrderNo || associatedTt?.travelOrderNo,
        travelOrderFileId: toFile.id,
        travelOrderFileName: toFile.filename,
        travelOrderFileUrl: toFile.url,

        risNumber: associatedRis?.risNumber || null,
        risFileId: risFile.id,
        risFileName: risFile.filename,
        risFileUrl: risFile.url,

        tripTicketNumber: associatedTt?.tripTicketNumber || null,
        tripTicketFileId: ttFile.id,
        tripTicketFileName: ttFile.filename,
        tripTicketFileUrl: ttFile.url,

        physicalTicketFileId: physicalTtFile.id,
        physicalTicketFileName: physicalTtFile.filename,
        physicalTicketFileUrl: physicalTtFile.url,

        disbursementVoucherNo: req.disbursementVoucherNo || associatedTt?.disbursementVoucherNo || null,
        disbursementVoucherFileId: dvFile.id,
        disbursementVoucherFileName: dvFile.filename,
        disbursementVoucherFileUrl: dvFile.url,

        utilizationReportNo: associatedTt?.utilizationReportNo || null,
        utilizationReportFileId: utilFile.id,
        utilizationReportFileName: utilFile.filename,
        utilizationReportFileUrl: utilFile.url,

        borrowedAgreementFileId: agreementFile.id,
        borrowedAgreementFileName: agreementFile.filename,
        borrowedAgreementFileUrl: agreementFile.url,

        borrowedOrcrFileId: orcrFile.id,
        borrowedOrcrFileName: orcrFile.filename,
        borrowedOrcrFileUrl: orcrFile.url,

        borrowedDriverLicenseFileId: driverLicenseFile.id,
        borrowedDriverLicenseFileName: driverLicenseFile.filename,
        borrowedDriverLicenseFileUrl: driverLicenseFile.url,

        goEndorsementMemoFileId: goMemoFile.id,
        goEndorsementMemoFileName: goMemoFile.filename,
        goEndorsementMemoFileUrl: goMemoFile.url,
      },
      activityLogs,
      createdAt: req.createdAt ? new Date(req.createdAt).toISOString() : "",
      updatedAt: req.updatedAt ? new Date(req.updatedAt).toISOString() : "",
    };
  }

  return null;
}
