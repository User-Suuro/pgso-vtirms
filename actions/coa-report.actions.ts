"use server";

import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { getSystemSettingsAction } from "@/actions/settings.actions";
import type {
  CoaDriverLogRow,
  CoaExpiryForecastRow,
  CoaFuelLedgerRow,
  CoaOfficeFrequencyRow,
  CoaReportData,
  CoaTripDetailEntry,
} from "@/types/coa-report.types";

function extractAcronym(officeName: string, shortCode?: string | null): string {
  if (shortCode && shortCode.trim()) return shortCode.trim().toUpperCase();
  const match = officeName.match(/\(([^)]+)\)/);
  if (match?.[1]) return match[1].trim().toUpperCase();
  return officeName.slice(0, 6).replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "PGSO";
}

function getMonthKeyAndLabel(dateInput: Date | string | null | undefined): {
  key: string;
  label: string;
  isoDate: string;
} {
  const date = dateInput ? new Date(dateInput) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const year = safeDate.getFullYear();
  const monthIdx = safeDate.getMonth();
  const day = safeDate.getDate();
  const key = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
  const isoDate = `${key}-${String(day).padStart(2, "0")}`;
  const label = safeDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return { key, label, isoDate };
}

export async function getCoaComplianceReportAction(): Promise<CoaReportData> {
  await connection();

  try {
    const [
      settings,
      allVehicles,
      allRegistrations,
      allInsurances,
      allOffices,
      allDrivers,
      allTripRequests,
      allTripTickets,
      allRis,
      allLiquidations,
    ] = await Promise.all([
      getSystemSettingsAction(),
      db.query.vehicles.findMany(),
      db.query.registrations.findMany(),
      db.query.insurances.findMany(),
      db.query.offices.findMany(),
      db.query.users.findMany({ where: eq(schema.users.role, "driver") }),
      db.query.tripRequests.findMany(),
      db.query.tripTickets.findMany(),
      db.query.risIssuances.findMany(),
      db.query.tripLiquidations.findMany(),
    ]);

    const dieselRate = Number(settings.fuelPriceDiesel) || 68.5;
    const gasolineRate = Number(settings.fuelPriceGasoline) || 64.2;

    const reqById = new Map(allTripRequests.map((r) => [r.id, r]));
    const liqByTtId = new Map(allLiquidations.map((l) => [l.tripTicketId, l]));
    const risByTtId = new Map(allRis.map((r) => [r.tripTicketId, r]));
    const vehicleById = new Map(allVehicles.map((v) => [v.id, v]));
    const driverById = new Map(allDrivers.map((d) => [d.id, d]));

    const inferNormalKmPerLiter = (vehicleType: string, model: string): number => {
      const text = `${vehicleType} ${model}`.toLowerCase();
      if (/motorcycle|tricycle|motor/i.test(text)) return 25;
      if (/dump|truck|bus|heavy|grader|loader|coaster/i.test(text)) return 6;
      if (/l-?300|van|fb|pickup|pick-up|pick up|hilux|strada|ranger|navara/i.test(text)) return 9;
      if (/innova|everest|fortuner|montero|suv|mpv|avanza|adventure|crosswind/i.test(text)) return 8;
      return 8;
    };

    // 1. Fuel & Distance Ledger per Vehicle x Month + granular tripEntries for Start/End Date filtering
    const ledgerMap = new Map<string, CoaFuelLedgerRow>();
    const monthsMap = new Map<string, string>();
    const tripEntries: CoaTripDetailEntry[] = [];
    const currentMonth = getMonthKeyAndLabel(new Date());
    monthsMap.set(currentMonth.key, currentMonth.label);

    for (const tt of allTripTickets) {
      if (
        tt.status === "cancelled_pre_issuance" ||
        tt.status === "voided_post_issuance"
      ) {
        continue;
      }
      const req = reqById.get(tt.tripRequestId);
      const ris = risByTtId.get(tt.id);
      const liq = liqByTtId.get(tt.id);
      const veh = tt.vehicleId ? vehicleById.get(tt.vehicleId) : undefined;

      const { key: monthKey, label: monthLabel, isoDate } = getMonthKeyAndLabel(
        tt.departureDateTime || req?.departureDate || tt.createdAt
      );
      const { isoDate: returnDateIso } = getMonthKeyAndLabel(
        liq?.actualReturnDate || tt.returnDateTime || req?.returnDate || tt.departureDateTime || tt.createdAt
      );
      monthsMap.set(monthKey, monthLabel);

      const officeName = req?.requestingOffice || veh?.assignedOffice || "PGSO";
      const officeCode = extractAcronym(officeName);
      const liters = Number(
        liq?.actualFuelConsumedLiters || ris?.netIssuedLiters || req?.estimatedFuelLiters || 0
      );
      const km = Number(liq?.totalDistanceKm || 0) || Math.round(liters * 6.2);
      const driverIds = [tt.driverId, tt.relayDriverId].filter(
        (id): id is number => typeof id === "number" && id > 0
      );
      const driverNames = driverIds
        .map((id) => driverById.get(id)?.fullName)
        .filter((n): n is string => Boolean(n && n.trim()));
      if (driverNames.length === 0 && req?.borrowedDriverName) {
        driverNames.push(req.borrowedDriverName);
      }
      const startOdo = typeof liq?.startingOdometer === "number" && liq.startingOdometer > 0 ? liq.startingOdometer : null;
      const endOdo = typeof liq?.endingOdometer === "number" && liq.endingOdometer > 0 ? liq.endingOdometer : null;
      const isOdoDamaged = Boolean(liq?.hasOdometerOverride);
      const cleanRemarks = (liq?.remarks || tt.remarks || "")
        .replace(/^\[[^\]]+\]\s*/gm, "")
        .trim();

      tripEntries.push({
        dateIso: isoDate,
        returnDateIso,
        monthKey,
        monthLabel,
        vehicleId: veh?.id ?? null,
        plateNo: veh?.plateNo || req?.borrowedPlateNo || "Pool Unit",
        vehicleLabel: veh
          ? `${veh.brand} ${veh.model}`
          : req?.borrowedModel || "Official Vehicle",
        vehicleType: veh?.vehicleType || veh?.model || "Official Vehicle",
        fuelType: veh?.fuelType || ris?.fuelType || "Diesel",
        officeCode,
        officeName,
        tripTicketRef: tt.tripTicketNumber,
        risRef: ris?.risNumber || `RIS-${veh?.plateNo || tt.tripTicketNumber}`,
        startingOdometer: startOdo,
        endingOdometer: endOdo,
        hasOdometerOverride: isOdoDamaged,
        litersConsumed: Number(liters.toFixed(1)),
        distanceKm: km,
        routeNote: `${tt.destination} — ${tt.purpose}`,
        remarks: cleanRemarks,
        driverIds,
        driverNames,
        driverRatingOverall: liq?.driverRatingOverall ?? null,
      });

      if (!veh) continue;

      const bucketKey = `${veh.id}-${monthKey}`;
      const existing = ledgerMap.get(bucketKey);
      if (existing) {
        existing.litersConsumed = Number((existing.litersConsumed + liters).toFixed(1));
        existing.distanceKm += km;
        existing.tripCount += 1;
        if (isoDate < existing.earliestDateIso) existing.earliestDateIso = isoDate;
        if (isoDate > existing.latestDateIso) existing.latestDateIso = isoDate;
        if (isOdoDamaged) existing.odometerDamaged = true;
        if (startOdo !== null && (existing.beginningOdometer === null || startOdo < existing.beginningOdometer)) {
          existing.beginningOdometer = startOdo;
        }
        if (endOdo !== null && (existing.endingOdometer === null || endOdo > existing.endingOdometer)) {
          existing.endingOdometer = endOdo;
        }
        for (const dn of driverNames) {
          if (!existing.driverNames.includes(dn)) existing.driverNames.push(dn);
        }
        if (cleanRemarks && !existing.remarks.includes(cleanRemarks)) {
          existing.remarks = existing.remarks ? `${existing.remarks}; ${cleanRemarks}` : cleanRemarks;
        }
        if (!existing.tripTicketRef.includes(tt.tripTicketNumber)) {
          existing.tripTicketRef = `${existing.tripTicketRef}, ${tt.tripTicketNumber}`;
        }
        if (ris && !existing.risRef.includes(ris.risNumber)) {
          existing.risRef = `${existing.risRef}, ${ris.risNumber}`;
        }
      } else {
        ledgerMap.set(bucketKey, {
          id: `FUEL-${veh.id}-${monthKey}`,
          plateNo: veh.plateNo,
          vehicleLabel: `${veh.brand} ${veh.model}`,
          vehicleType: veh.vehicleType || veh.model,
          fuelType: veh.fuelType || "Diesel",
          officeCode,
          officeName: officeName,
          risRef: ris?.risNumber || `RIS-${veh.plateNo}`,
          tripTicketRef: tt.tripTicketNumber,
          monthKey,
          monthLabel,
          earliestDateIso: isoDate,
          latestDateIso: isoDate,
          beginningOdometer: startOdo,
          endingOdometer: endOdo,
          odometerDamaged: isOdoDamaged,
          normalKmPerLiter: inferNormalKmPerLiter(veh.vehicleType || "", veh.model || ""),
          litersConsumed: Number(liters.toFixed(1)),
          distanceKm: km,
          tripCount: 1,
          driverNames: [...driverNames],
          routeNote: `${tt.destination} — ${tt.purpose}`,
          remarks: cleanRemarks,
        });
      }
    }

    const fuelLedger = Array.from(ledgerMap.values()).sort(
      (a, b) => b.litersConsumed - a.litersConsumed
    );

    // 2. LTO & GSIS Statutory Renewal Expiry Forecast grouped by Month Window
    const expiryGroups = new Map<
      string,
      {
        windowLabel: string;
        sortKey: string;
        earliestExpiryIso: string;
        latestExpiryIso: string;
        vehicleIds: Set<number>;
        plates: Set<string>;
        ltoTotal: number;
        gsisTotal: number;
        hasImmediate: boolean;
      }
    >();

    const nowMs = Date.now();
    const fortyFiveDaysMs = 45 * 24 * 60 * 60 * 1000;

    const latestRegByVeh = new Map<number, (typeof allRegistrations)[number]>();
    for (const reg of [...allRegistrations].sort((a, b) => b.id - a.id)) {
      const curr = latestRegByVeh.get(reg.vehicleId);
      if (!curr || (curr.documentStatus === "pending_documents" && reg.documentStatus === "complete")) {
        latestRegByVeh.set(reg.vehicleId, reg);
      }
    }
    const latestInsByVeh = new Map<number, (typeof allInsurances)[number]>();
    for (const ins of [...allInsurances].sort((a, b) => b.id - a.id)) {
      const curr = latestInsByVeh.get(ins.vehicleId);
      if (!curr || (curr.documentStatus === "pending_documents" && ins.documentStatus === "complete")) {
        latestInsByVeh.set(ins.vehicleId, ins);
      }
    }

    for (const reg of latestRegByVeh.values()) {
      if (!reg.expiryDate) continue;
      const veh = vehicleById.get(reg.vehicleId);
      if (veh && (veh.status === "exempt_active" || veh.ownershipType === "donated")) continue;
      const { key, label, isoDate } = getMonthKeyAndLabel(reg.expiryDate);
      const existing = expiryGroups.get(key) || {
        windowLabel: label,
        sortKey: key,
        earliestExpiryIso: isoDate,
        latestExpiryIso: isoDate,
        vehicleIds: new Set<number>(),
        plates: new Set<string>(),
        ltoTotal: 0,
        gsisTotal: 0,
        hasImmediate: false,
      };
      if (isoDate < existing.earliestExpiryIso) existing.earliestExpiryIso = isoDate;
      if (isoDate > existing.latestExpiryIso) existing.latestExpiryIso = isoDate;
      existing.vehicleIds.add(reg.vehicleId);
      if (veh) existing.plates.add(`${veh.plateNo} (${extractAcronym(veh.assignedOffice)})`);
      const amount = Number(String(reg.ltoAmount || "3200").replace(/[^0-9.]/g, "")) || 3200;
      existing.ltoTotal += amount;
      const diff = new Date(reg.expiryDate).getTime() - nowMs;
      if (diff <= fortyFiveDaysMs) existing.hasImmediate = true;
      expiryGroups.set(key, existing);
    }

    for (const ins of latestInsByVeh.values()) {
      if (!ins.expiryDate) continue;
      const veh = vehicleById.get(ins.vehicleId);
      const { key, label, isoDate } = getMonthKeyAndLabel(ins.expiryDate);
      const existing = expiryGroups.get(key) || {
        windowLabel: label,
        sortKey: key,
        earliestExpiryIso: isoDate,
        latestExpiryIso: isoDate,
        vehicleIds: new Set<number>(),
        plates: new Set<string>(),
        ltoTotal: 0,
        gsisTotal: 0,
        hasImmediate: false,
      };
      if (isoDate < existing.earliestExpiryIso) existing.earliestExpiryIso = isoDate;
      if (isoDate > existing.latestExpiryIso) existing.latestExpiryIso = isoDate;
      existing.vehicleIds.add(ins.vehicleId);
      if (veh) existing.plates.add(`${veh.plateNo} (${extractAcronym(veh.assignedOffice)})`);
      const amount = Number(String(ins.gsisAmount || "7400").replace(/[^0-9.]/g, "")) || 7400;
      existing.gsisTotal += amount;
      const diff = new Date(ins.expiryDate).getTime() - nowMs;
      if (diff <= fortyFiveDaysMs) existing.hasImmediate = true;
      expiryGroups.set(key, existing);
    }

    const expiryForecast: CoaExpiryForecastRow[] = Array.from(expiryGroups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, grp], idx) => ({
        id: `EXP-${key}`,
        monthKey: key,
        windowLabel: grp.windowLabel,
        earliestExpiryIso: grp.earliestExpiryIso,
        latestExpiryIso: grp.latestExpiryIso,
        vehicleCount: grp.vehicleIds.size,
        estimatedLtoCost: Math.round(grp.ltoTotal),
        estimatedGsisCost: Math.round(grp.gsisTotal),
        statusLabel: grp.hasImmediate ? "Immediate Window" : "Scheduled Renewal",
        statusTone: grp.hasImmediate ? "amber" : "emerald",
        platesSummary: Array.from(grp.plates).join(", ") || "Assigned fleet units",
        refCode: `LTO-GSIS-${key.replace("-", "")}-${String(idx + 1).padStart(2, "0")}`,
        basisNote:
          "Compiled from live LTO OR/MVUC receipts and GSIS comprehensive coverage expiration dates.",
      }));

    // 3. Capitol Office Travel Frequency
    const officeStatsMap = new Map<string, CoaOfficeFrequencyRow>();
    for (const office of allOffices) {
      const code = extractAcronym(office.officeName, office.shortCode);
      officeStatsMap.set(code, {
        id: `OFC-${office.id}`,
        officeCode: code,
        officeName: office.officeName,
        description: office.description || "Capitol requesting department",
        tripsCount: 0,
        litersConsumed: 0,
        statusLabel: "Within Quota",
        statusTone: "emerald",
        sampleTripTickets: "No dispatches logged yet",
      });
    }

    for (const req of allTripRequests) {
      if (req.status === "draft" || req.status === "cancelled") continue;
      const code = extractAcronym(req.requestingOffice);
      const existing = officeStatsMap.get(code) || {
        id: `OFC-${code}`,
        officeCode: code,
        officeName: req.requestingOffice,
        description: "Provincial government department",
        tripsCount: 0,
        litersConsumed: 0,
        statusLabel: "Within Quota",
        statusTone: "emerald" as const,
        sampleTripTickets: "",
      };
      existing.tripsCount += 1;
      const matchingTt = allTripTickets.find((t) => t.tripRequestId === req.id);
      const ris = matchingTt ? risByTtId.get(matchingTt.id) : undefined;
      const liters = Number(ris?.netIssuedLiters || req.estimatedFuelLiters || 0);
      existing.litersConsumed = Number((existing.litersConsumed + liters).toFixed(1));
      if (matchingTt) {
        existing.sampleTripTickets =
          existing.sampleTripTickets && existing.sampleTripTickets !== "No dispatches logged yet"
            ? `${existing.sampleTripTickets}, ${matchingTt.tripTicketNumber}`
            : matchingTt.tripTicketNumber;
      }
      if (existing.tripsCount >= 5) {
        existing.statusLabel = "High Utilization";
        existing.statusTone = "amber";
      }
      officeStatsMap.set(code, existing);
    }

    const officeFrequency = Array.from(officeStatsMap.values()).sort(
      (a, b) => b.tripsCount - a.tripsCount || a.officeName.localeCompare(b.officeName)
    );

    // 4. Driver Duty & Shift Log
    const driverLogs: CoaDriverLogRow[] = allDrivers.map((drv) => {
      const drvTrips = allTripTickets.filter(
        (t) =>
          t.status !== "cancelled_pre_issuance" &&
          t.status !== "voided_post_issuance" &&
          (t.driverId === drv.id || t.relayDriverId === drv.id)
      );
      let kmTotal = 0;
      let ratingSum = 0;
      let ratingCount = 0;

      for (const t of drvTrips) {
        const liq = liqByTtId.get(t.id);
        if (liq) {
          kmTotal += Number(liq.totalDistanceKm || 0);
          if (liq.driverRatingOverall) {
            ratingSum += liq.driverRatingOverall;
            ratingCount += 1;
          }
        }
      }

      const assignedVeh = drv.assignedVehicleId
        ? vehicleById.get(drv.assignedVehicleId)
        : undefined;

      const dutyStatusLabel =
        drv.dutyStatus === "on_duty"
          ? "On Duty"
          : drv.dutyStatus === "on_leave"
          ? "On Official Leave"
          : "Standby Pool";

      const sampleTts = drvTrips.slice(0, 3).map((t) => t.tripTicketNumber).join(", ");

      return {
        id: `DRV-LOG-${drv.id}`,
        employeeId: drv.employeeId,
        driverName: drv.fullName,
        stationLabel: drv.capitolOffice,
        missionsCount: drvTrips.length,
        distanceKm: kmTotal,
        dutyHours: drvTrips.length * 8,
        ratingAverage: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(1)) : null,
        ratingCount,
        assignedUnit: assignedVeh
          ? `${assignedVeh.plateNo} • ${assignedVeh.brand} ${assignedVeh.model}`
          : "PGSO Motorpool Pool Unit",
        dutyStatusLabel,
        notes:
          sampleTts
            ? `Audited Trip Tickets: ${sampleTts}. LTO License: ${drv.licenseNo || "On File"}.`
            : `Assigned to ${drv.capitolOffice}. LTO License: ${drv.licenseNo || "On File"}.`,
      };
    });

    const availableMonths = Array.from(monthsMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([value, label]) => ({ value, label }));

    const officeMap = new Map<string, { code: string; name: string }>();
    for (const o of allOffices) {
      const code = extractAcronym(o.officeName, o.shortCode);
      if (!officeMap.has(code)) {
        officeMap.set(code, { code, name: o.officeName });
      }
    }
    const availableOffices = Array.from(officeMap.values()).sort((a, b) =>
      a.code.localeCompare(b.code)
    );

    const driverMeta = allDrivers.map((drv) => {
      const assignedVeh = drv.assignedVehicleId
        ? vehicleById.get(drv.assignedVehicleId)
        : undefined;
      return {
        driverId: drv.id,
        employeeId: drv.employeeId,
        driverName: drv.fullName,
        stationLabel: drv.capitolOffice,
        assignedUnit: assignedVeh
          ? `${assignedVeh.plateNo} • ${assignedVeh.brand} ${assignedVeh.model}`
          : "PGSO Motorpool Pool Unit",
        dutyStatusLabel:
          drv.dutyStatus === "on_duty"
            ? "On Duty"
            : drv.dutyStatus === "on_leave"
            ? "On Official Leave"
            : "Standby Pool",
        licenseNo: drv.licenseNo || null,
      };
    });

    return {
      dieselRate,
      gasolineRate,
      fuelRateUpdatedAt: settings.fuelPriceUpdatedAt || null,
      availableMonths,
      availableOffices,
      fuelLedger,
      expiryForecast,
      officeFrequency,
      driverLogs,
      tripEntries,
      driverMeta,
    };
  } catch (error) {
    console.error("Failed to compile COA compliance reports:", error);
    return {
      dieselRate: 68.5,
      gasolineRate: 64.2,
      fuelRateUpdatedAt: null,
      availableMonths: [],
      availableOffices: [],
      fuelLedger: [],
      expiryForecast: [],
      officeFrequency: [],
      driverLogs: [],
      tripEntries: [],
      driverMeta: [],
    };
  }
}
