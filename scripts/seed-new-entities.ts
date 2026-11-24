import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "../db/schema";

function serializeActivityDetails(payload: {
  note?: string | null;
  flaggedItems?: string[];
}): string | null {
  const clean: { note?: string; flaggedItems?: string[] } = {};
  if (payload.note && payload.note.trim()) clean.note = payload.note.trim();
  if (payload.flaggedItems && payload.flaggedItems.length > 0) {
    clean.flaggedItems = payload.flaggedItems.filter((item) => item.trim().length > 0);
  }
  return clean.note || clean.flaggedItems?.length ? JSON.stringify(clean) : null;
}

const host = process.env.SQL_SERVER || "127.0.0.1";
const port = Number(process.env.SQL_PORT || "3306");
const user = process.env.SQL_USER || "root";
const password = process.env.SQL_PASS || "";
const database = process.env.SQL_DB || "pgso_vtirms";

async function seedNewEntities() {
  console.log(`Connecting to ${database} on ${host}:${port}...`);
  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    database,
  });
  const db = drizzle(connection, { schema, mode: "default" });

  try {
    const allOffices = await db.select().from(schema.offices);
    const allUsers = await db.select().from(schema.users);
    const allVehicles = await db.select().from(schema.vehicles);

    const officeByCode = new Map(
      allOffices.map((o) => [(o.shortCode || "").toUpperCase(), o])
    );
    const userByEmpId = new Map(allUsers.map((u) => [u.employeeId, u]));
    const vehicleByPlate = new Map(allVehicles.map((v) => [v.plateNo, v]));

    const pho = officeByCode.get("PHO") || allOffices[0];
    const pgo = officeByCode.get("PGO") || allOffices[0];
    if (!pho || !pgo) {
      throw new Error("Required offices (PHO/PGO) are missing. Run base seed first.");
    }

    const demoRo = userByEmpId.get("EMP-DEMO-RO");
    const demoRoHead = userByEmpId.get("EMP-DEMO-RO-HEAD");
    const demoRoOic = userByEmpId.get("EMP-DEMO-RO-OIC");
    const demoGo = userByEmpId.get("EMP-DEMO-GO");
    const demoTtp =
      userByEmpId.get("EMP-DEMO-TTP") || userByEmpId.get("EMP-TTP-001");
    const demoDriver =
      userByEmpId.get("EMP-DEMO-DRV") ||
      allUsers.find((u) => u.role === "driver");

    const vHilux = vehicleByPlate.get("SAB-3412") || allVehicles[0];
    const vHiace = vehicleByPlate.get("SNH-8820") || allVehicles[0];
    const vInnova = vehicleByPlate.get("SJA-1092") || allVehicles[0];
    const vFortuner = vehicleByPlate.get("SKL-3105") || allVehicles[0];

    // -------------------------------------------------------------------------
    // 1. Seed office_head_delegations (4 historical/revoked rows -> 5 total)
    // -------------------------------------------------------------------------
    let addedDelegations = 0;
    if (demoRoHead && demoRoOic && demoRo) {
      const delegationSeeds: {
        officeId: number;
        delegatedByUserId: number;
        oicUserId: number;
        startDate: string;
        endDate: string;
        reason: string;
        status: "completed" | "revoked";
        revokedAt?: Date;
      }[] = [
        {
          officeId: pho.id,
          delegatedByUserId: demoRoHead.id,
          oicUserId: demoRoOic.id,
          startDate: "2026-08-10",
          endDate: "2026-08-14",
          reason: "DOH Region V Health Stakeholders Summit (Legazpi)",
          status: "completed",
        },
        {
          officeId: pho.id,
          delegatedByUserId: demoRoHead.id,
          oicUserId: demoRo.id,
          startDate: "2026-09-14",
          endDate: "2026-09-18",
          reason: "Annual Provincial Budget & AIP Hearing Week",
          status: "completed",
        },
        {
          officeId: pho.id,
          delegatedByUserId: demoRoHead.id,
          oicUserId: demoRoOic.id,
          startDate: "2026-10-05",
          endDate: "2026-10-09",
          reason: "Regional Cold-Chain Facility Audit (Rescheduled)",
          status: "revoked",
          revokedAt: new Date("2026-10-06T09:15:00Z"),
        },
        {
          officeId: pho.id,
          delegatedByUserId: demoRoHead.id,
          oicUserId: demoRoOic.id,
          startDate: "2026-11-02",
          endDate: "2026-11-06",
          reason: "Maternal & Rural Health Field Evaluation Leave",
          status: "completed",
        },
      ];

      for (const item of delegationSeeds) {
        const existing = await db
          .select({ id: schema.officeHeadDelegations.id })
          .from(schema.officeHeadDelegations)
          .where(
            and(
              eq(schema.officeHeadDelegations.officeId, item.officeId),
              eq(schema.officeHeadDelegations.reason, item.reason)
            )
          );

        if (existing.length === 0) {
          await db.insert(schema.officeHeadDelegations).values({
            officeId: item.officeId,
            delegatedByUserId: item.delegatedByUserId,
            oicUserId: item.oicUserId,
            startDate: new Date(item.startDate),
            endDate: new Date(item.endDate),
            reason: item.reason,
            status: item.status,
            revokedAt: item.revokedAt || null,
          });
          addedDelegations++;
        }
      }
    }
    console.log(`1. office_head_delegations: inserted ${addedDelegations} row(s).`);

    // -------------------------------------------------------------------------
    // 2. Ensure Demo Workflow trip_requests & trip_tickets exist (for Approvals & Driver PWA)
    // -------------------------------------------------------------------------
    async function ensureTripRequest(
      reqNo: string,
      values: typeof schema.tripRequests.$inferInsert
    ): Promise<number> {
      const [existing] = await db
        .select({ id: schema.tripRequests.id })
        .from(schema.tripRequests)
        .where(eq(schema.tripRequests.requestNumber, reqNo));
      if (existing) return existing.id;

      const [res] = await db.insert(schema.tripRequests).values(values);
      return Number((res as unknown as { insertId: number }).insertId);
    }

    const reqPendingHead1Id = await ensureTripRequest("REQ-2026-11-0201", {
      requestNumber: "REQ-2026-11-0201",
      requestType: "pgso_pool",
      officeId: pho.id,
      requestingOffice: pho.officeName,
      requesterName: demoRo?.fullName || "Demo Requesting Office Staff",
      purpose: "Barangay Health Station Vaccine Cold-Chain Inspection",
      destination: "Talisay & Vinzons Rural Health Units, Camarines Norte",
      departureDate: new Date("2026-11-26"),
      departureTime: "08:00",
      returnDate: new Date("2026-11-26"),
      returnTime: "16:30",
      passengerCount: 3,
      passengerNames: "Demo Requesting Office Staff, Nurse Elena Cruz, Cold-Chain Tech Mark Lim",
      requestedVehicleId: vHiace?.id || null,
      requestedDriverId: demoDriver?.id || null,
      travelOrderNo: "TO-2026-PHO-0201",
      approvalMode: "digital",
      estimatedFuelLiters: "22.0",
      fuelType: "Diesel",
      status: "pending_office_head",
    });

    const reqPendingHead2Id = await ensureTripRequest("REQ-2026-11-0202", {
      requestNumber: "REQ-2026-11-0202",
      requestType: "pgso_pool",
      officeId: pho.id,
      requestingOffice: pho.officeName,
      requesterName: demoRo?.fullName || "Demo Requesting Office Staff",
      purpose: "Provincial Medical Mission & Civic Volunteer Doctors Transport",
      destination: "Labo District Hospital & Capalonga Coastal Barangay",
      departureDate: new Date("2026-11-27"),
      departureTime: "06:30",
      returnDate: new Date("2026-11-27"),
      returnTime: "18:00",
      passengerCount: 6,
      passengerNames: "Dr. M. Villanueva (Civic Volunteer), Dr. R. Tan, 4 Medical Aides",
      requestedVehicleId: vHilux?.id || null,
      requestedDriverId: demoDriver?.id || null,
      travelOrderNo: "TO-2026-PHO-0202",
      approvalMode: "digital",
      isCivilianLending: true,
      estimatedFuelLiters: "40.0",
      fuelType: "Diesel",
      status: "pending_office_head",
    });

    const reqPendingExec1Id = await ensureTripRequest("REQ-2026-11-0203", {
      requestNumber: "REQ-2026-11-0203",
      requestType: "pgso_pool",
      officeId: pho.id,
      requestingOffice: pho.officeName,
      requesterName: demoRo?.fullName || "Demo Requesting Office Staff",
      purpose: "Inter-Provincial DOH Region V Health Logistics Coordination",
      destination: "DOH Center for Health Development, Legazpi City, Albay",
      departureDate: new Date("2026-11-28"),
      departureTime: "05:30",
      returnDate: new Date("2026-11-29"),
      returnTime: "19:00",
      passengerCount: 4,
      passengerNames: "Dr. Maria Corazon Santos, Demo Requesting Office Staff, 2 Pharmacy Leads",
      requestedVehicleId: vInnova?.id || null,
      requestedDriverId: demoDriver?.id || null,
      travelOrderNo: "TO-2026-PHO-0203",
      approvalMode: "digital",
      officeHeadApprovedById: demoRoHead?.id || null,
      officeHeadApprovedAt: new Date("2026-11-23T09:30:00Z"),
      estimatedFuelLiters: "68.0",
      fuelType: "Diesel",
      status: "pending_executive",
    });

    const reqPendingExec2Id = await ensureTripRequest("REQ-2026-11-0204", {
      requestNumber: "REQ-2026-11-0204",
      requestType: "convoy",
      officeId: pgo.id,
      requestingOffice: pgo.officeName,
      requesterName: "Atty. Francis Balce (Provincial Administrator)",
      purpose: "Governor's Provincial Serbisyo Caravan Site Advance Reconnaissance",
      destination: "Santa Elena & Jose Panganiban Municipal Grounds",
      departureDate: new Date("2026-11-29"),
      departureTime: "07:00",
      returnDate: new Date("2026-11-29"),
      returnTime: "17:30",
      passengerCount: 5,
      passengerNames: "Atty. Francis Balce, PGO Advance Officer, Media Crew (3)",
      requestedVehicleId: vFortuner?.id || null,
      requestedDriverId: demoDriver?.id || null,
      travelOrderNo: "TO-2026-PGO-0204",
      approvalMode: "digital",
      officeHeadApprovedById: demoRoHead?.id || null,
      officeHeadApprovedAt: new Date("2026-11-23T10:15:00Z"),
      estimatedFuelLiters: "45.0",
      fuelType: "Diesel",
      status: "pending_executive",
    });

    const reqDemoDrvActiveId = await ensureTripRequest("REQ-2026-11-0205", {
      requestNumber: "REQ-2026-11-0205",
      requestType: "pgso_pool",
      officeId: pho.id,
      requestingOffice: pho.officeName,
      requesterName: demoRo?.fullName || "Demo Requesting Office Staff",
      purpose: "Maternal Nutrition Kit Delivery to Mercedes Coastal Barangays",
      destination: "Mercedes Port & Barangay Apuao Health Outpost",
      departureDate: new Date("2026-11-24"),
      departureTime: "08:00",
      returnDate: new Date("2026-11-24"),
      returnTime: "17:00",
      passengerCount: 2,
      passengerNames: "Nurse Elena Cruz, Nutrition Officer Carlo Mendoza",
      requestedVehicleId: vHilux?.id || null,
      requestedDriverId: demoDriver?.id || null,
      travelOrderNo: "TO-2026-PHO-0205",
      approvalMode: "digital",
      officeHeadApprovedById: demoRoHead?.id || null,
      officeHeadApprovedAt: new Date("2026-11-22T09:00:00Z"),
      executiveApprovedById: demoGo?.id || null,
      executiveApprovedByTitle: "Provincial Administrator",
      executiveApprovedAt: new Date("2026-11-22T14:20:00Z"),
      estimatedFuelLiters: "24.0",
      fuelType: "Diesel",
      status: "dispatched",
    });

    const reqDemoDrvSchedId = await ensureTripRequest("REQ-2026-11-0206", {
      requestNumber: "REQ-2026-11-0206",
      requestType: "own_vehicle",
      officeId: pho.id,
      requestingOffice: pho.officeName,
      requesterName: demoRo?.fullName || "Demo Requesting Office Staff",
      purpose: "Dengue Vector Surveillance & Mist Blower Dispatch",
      destination: "Basud & San Vicente Poblacion Health Centers",
      departureDate: new Date("2026-11-25"),
      departureTime: "07:30",
      returnDate: new Date("2026-11-25"),
      returnTime: "16:00",
      passengerCount: 3,
      passengerNames: "Sanitary Inspector L. Dizon, Aide R. Bautista, Nurse M. Torres",
      requestedVehicleId: vHiace?.id || null,
      requestedDriverId: demoDriver?.id || null,
      travelOrderNo: "TO-2026-PHO-0206",
      approvalMode: "digital",
      officeHeadApprovedById: demoRoHead?.id || null,
      officeHeadApprovedAt: new Date("2026-11-23T08:00:00Z"),
      executiveApprovedById: demoGo?.id || null,
      executiveApprovedByTitle: "Provincial Administrator",
      executiveApprovedAt: new Date("2026-11-23T11:30:00Z"),
      estimatedFuelLiters: "18.0",
      fuelType: "Diesel",
      status: "dispatched",
    });

    const reqDemoDrvLiqId = await ensureTripRequest("REQ-2026-11-0207", {
      requestNumber: "REQ-2026-11-0207",
      requestType: "pgso_pool",
      officeId: pho.id,
      requestingOffice: pho.officeName,
      requesterName: demoRo?.fullName || "Demo Requesting Office Staff",
      purpose: "Provincial Cold-Chain Generator & Vaccine Carrier Transfer",
      destination: "Paracale District Hospital, Camarines Norte",
      departureDate: new Date("2026-11-20"),
      departureTime: "07:00",
      returnDate: new Date("2026-11-20"),
      returnTime: "16:30",
      passengerCount: 2,
      passengerNames: "Cold-Chain Tech Mark Lim, Pharmacist J. Villanueva",
      requestedVehicleId: vInnova?.id || null,
      requestedDriverId: demoDriver?.id || null,
      travelOrderNo: "TO-2026-PHO-0207",
      approvalMode: "digital",
      officeHeadApprovedById: demoRoHead?.id || null,
      officeHeadApprovedAt: new Date("2026-11-19T08:30:00Z"),
      executiveApprovedById: demoGo?.id || null,
      executiveApprovedByTitle: "Provincial Administrator",
      executiveApprovedAt: new Date("2026-11-19T14:00:00Z"),
      estimatedFuelLiters: "26.0",
      fuelType: "Diesel",
      status: "liquidated",
    });

    async function ensureTripTicket(
      ticketNo: string,
      values: typeof schema.tripTickets.$inferInsert,
      ris?: {
        risNumber: string;
        seqNo: number;
        allocatedLiters: string;
      },
      stops?: {
        orderIndex: number;
        fromPlace: string;
        toPlace: string;
        departureTime: string;
        arrivalTime: string;
        kmsTravelled: number;
        purpose: string;
      }[]
    ): Promise<number> {
      const [existing] = await db
        .select({ id: schema.tripTickets.id })
        .from(schema.tripTickets)
        .where(eq(schema.tripTickets.tripTicketNumber, ticketNo));

      let ttId: number;
      if (existing) {
        ttId = existing.id;
      } else {
        const [res] = await db.insert(schema.tripTickets).values(values);
        ttId = Number((res as unknown as { insertId: number }).insertId);
      }

      if (ris) {
        const [existingRis] = await db
          .select({ id: schema.risIssuances.id })
          .from(schema.risIssuances)
          .where(eq(schema.risIssuances.tripTicketId, ttId));
        if (!existingRis) {
          await db.insert(schema.risIssuances).values({
            risSequenceNo: ris.seqNo,
            risNumber: ris.risNumber,
            tripTicketId: ttId,
            issuedByUserId: demoTtp?.id || null,
            fuelType: "Diesel",
            allocatedLiters: ris.allocatedLiters,
            depotSource: "Motorpool Fuel Depot",
            tankDeductionLiters: "0.0",
            netIssuedLiters: ris.allocatedLiters,
          });
        }
      }

      if (stops && stops.length > 0) {
        const [existingStop] = await db
          .select({ id: schema.itineraryStops.id })
          .from(schema.itineraryStops)
          .where(eq(schema.itineraryStops.tripTicketId, ttId));
        if (!existingStop) {
          for (const s of stops) {
            await db.insert(schema.itineraryStops).values({
              tripTicketId: ttId,
              tripRequestId: values.tripRequestId,
              orderIndex: s.orderIndex,
              fromPlace: s.fromPlace,
              toPlace: s.toPlace,
              departureTime: s.departureTime,
              arrivalTime: s.arrivalTime,
              kmsTravelled: s.kmsTravelled,
              purpose: s.purpose,
            });
          }
        }
      }

      return ttId;
    }

    const ttDemoActiveId = await ensureTripTicket(
      "TT-2026-11-0201",
      {
        officeId: pho.id,
        ticketYear: 2026,
        tripTicketNumber: "TT-2026-11-0201",
        tripRequestId: reqDemoDrvActiveId,
        vehicleId: vHilux?.id || null,
        driverId: demoDriver?.id || null,
        travelOrderNo: "TO-2026-PHO-0205",
        destination: "Mercedes Port & Barangay Apuao Health Outpost",
        purpose: "Maternal Nutrition Kit Delivery to Mercedes Coastal Barangays",
        departureDateTime: new Date("2026-11-24T08:00:00Z"),
        returnDateTime: new Date("2026-11-24T17:00:00Z"),
        passengerCount: 2,
        passengerNames: "Nurse Elena Cruz, Nutrition Officer Carlo Mendoza",
        status: "in_transit",
      },
      { risNumber: "RIS-2026-11-0201", seqNo: 3203, allocatedLiters: "24.0" },
      [
        {
          orderIndex: 1,
          fromPlace: "PGSO Motorpool, Capitol Compound, Daet",
          toPlace: "Mercedes Municipal Health & Port Depot",
          departureTime: "08:05 AM",
          arrivalTime: "08:35 AM",
          kmsTravelled: 12,
          purpose: "Unload initial nutrition kits for coastal boat transfer",
        },
      ]
    );

    await ensureTripTicket(
      "TT-2026-11-0202",
      {
        officeId: pho.id,
        ticketYear: 2026,
        tripTicketNumber: "TT-2026-11-0202",
        tripRequestId: reqDemoDrvSchedId,
        vehicleId: vHiace?.id || null,
        driverId: demoDriver?.id || null,
        travelOrderNo: "TO-2026-PHO-0206",
        destination: "Basud & San Vicente Poblacion Health Centers",
        purpose: "Dengue Vector Surveillance & Mist Blower Dispatch",
        departureDateTime: new Date("2026-11-25T07:30:00Z"),
        returnDateTime: new Date("2026-11-25T16:00:00Z"),
        passengerCount: 3,
        passengerNames: "Sanitary Inspector L. Dizon, Aide R. Bautista, Nurse M. Torres",
        status: "scheduled",
      },
      { risNumber: "RIS-2026-11-0202", seqNo: 3204, allocatedLiters: "18.0" }
    );

    const ttDemoLiqId = await ensureTripTicket(
      "TT-2026-11-0203",
      {
        officeId: pho.id,
        ticketYear: 2026,
        tripTicketNumber: "TT-2026-11-0203",
        tripRequestId: reqDemoDrvLiqId,
        vehicleId: vInnova?.id || null,
        driverId: demoDriver?.id || null,
        travelOrderNo: "TO-2026-PHO-0207",
        destination: "Paracale District Hospital, Camarines Norte",
        purpose: "Provincial Cold-Chain Generator & Vaccine Carrier Transfer",
        departureDateTime: new Date("2026-11-20T07:00:00Z"),
        returnDateTime: new Date("2026-11-20T16:30:00Z"),
        passengerCount: 2,
        passengerNames: "Cold-Chain Tech Mark Lim, Pharmacist J. Villanueva",
        status: "liquidated_closed",
      },
      { risNumber: "RIS-2026-11-0203", seqNo: 3205, allocatedLiters: "26.0" },
      [
        {
          orderIndex: 1,
          fromPlace: "PHO Warehouse, Daet",
          toPlace: "Paracale District Hospital",
          departureTime: "07:15 AM",
          arrivalTime: "08:30 AM",
          kmsTravelled: 42,
          purpose: "Deliver cold-chain backup generator and vaccine carriers",
        },
        {
          orderIndex: 2,
          fromPlace: "Paracale District Hospital",
          toPlace: "PGSO Motorpool, Daet",
          departureTime: "03:00 PM",
          arrivalTime: "04:15 PM",
          kmsTravelled: 42,
          purpose: "Return empty insulated crates to provincial motorpool",
        },
      ]
    );

    // -------------------------------------------------------------------------
    // 3. Seed driver_field_logs (5 realistic rows covering all field-log modes)
    // -------------------------------------------------------------------------
    const allTickets = await db.select().from(schema.tripTickets);
    const ticketByNo = new Map(allTickets.map((t) => [t.tripTicketNumber, t]));

    const fieldLogSeeds: {
      ticketNo: string;
      departureOdometer: number;
      arrivalOdometer: number | null;
      odometerDamaged: boolean;
      estimatedDistanceKm: number | null;
      fuelConsumedLiters: string;
      fuelReceiptNo: string;
      passengerSignoffs: {
        name: string;
        role?: string;
        isExtra?: boolean;
        signedAt: string | null;
      }[];
      notes: string;
      submittedAt: Date | null;
    }[] = [
      {
        ticketNo: "TT-2026-11-0201",
        departureOdometer: 24150,
        arrivalOdometer: null,
        odometerDamaged: false,
        estimatedDistanceKm: null,
        fuelConsumedLiters: "14.5",
        fuelReceiptNo: "OR-PETRON-2026-9012",
        passengerSignoffs: [
          {
            name: "Nurse Elena Cruz",
            role: "Lead Nurse",
            isExtra: false,
            signedAt: "2026-11-24T08:40:00.000Z",
          },
          {
            name: "Nutrition Officer Carlo Mendoza",
            role: "Nutrition Officer",
            isExtra: false,
            signedAt: null,
          },
        ],
        notes: "Departed PGSO motorpool on schedule; arrived at Mercedes Port depot.",
        submittedAt: null,
      },
      {
        ticketNo: "TT-2026-10-0101",
        departureOdometer: 53940,
        arrivalOdometer: 54100,
        odometerDamaged: false,
        estimatedDistanceKm: null,
        fuelConsumedLiters: "29.4",
        fuelReceiptNo: "OR-PETRON-2026-8841",
        passengerSignoffs: [
          {
            name: "Nurse Supervisor Elena Reyes",
            role: "Team Lead",
            isExtra: false,
            signedAt: "2026-10-17T16:45:00.000Z",
          },
          {
            name: "Cold-Chain Specialist R. Gomez",
            role: "Staff",
            isExtra: false,
            signedAt: "2026-10-17T16:46:00.000Z",
          },
        ],
        notes: "Cold-chain vaccine deliveries completed across Paracale & Jose Panganiban RHUs.",
        submittedAt: new Date("2026-10-17T17:15:00Z"),
      },
      {
        ticketNo: "TT-2026-10-0091",
        departureOdometer: 53820,
        arrivalOdometer: null,
        odometerDamaged: true,
        estimatedDistanceKm: 44,
        fuelConsumedLiters: "11.2",
        fuelReceiptNo: "OR-SHELL-2026-1092",
        passengerSignoffs: [
          {
            name: "Dr. Maria Corazon Santos (PHO Head)",
            role: "Department Head",
            isExtra: false,
            signedAt: "2026-10-16T15:50:00.000Z",
          },
        ],
        notes: "Digital odometer display flickered during heavy rain; distance verified via GPS route.",
        submittedAt: new Date("2026-10-16T16:20:00Z"),
      },
      {
        ticketNo: "TT-2026-10-0092",
        departureOdometer: 31135,
        arrivalOdometer: 31200,
        odometerDamaged: false,
        estimatedDistanceKm: null,
        fuelConsumedLiters: "15.8",
        fuelReceiptNo: "OR-CALTEX-2026-4419",
        passengerSignoffs: [
          {
            name: "Rowena A. Dela Cruz (PSWDO Chief)",
            role: "Department Head",
            isExtra: false,
            signedAt: "2026-10-16T17:05:00.000Z",
          },
          {
            name: "Barangay Liaison J. Ocampo",
            role: "Field Escort",
            isExtra: true,
            signedAt: "2026-10-16T17:07:00.000Z",
          },
        ],
        notes: "Family food packs unloaded cleanly at Mercedes Central Evacuation Gymnasium.",
        submittedAt: new Date("2026-10-16T17:30:00Z"),
      },
      {
        ticketNo: "TT-2026-11-0203",
        departureOdometer: 38016,
        arrivalOdometer: 38100,
        odometerDamaged: false,
        estimatedDistanceKm: null,
        fuelConsumedLiters: "22.5",
        fuelReceiptNo: "OR-PETRON-2026-9004",
        passengerSignoffs: [
          {
            name: "Cold-Chain Tech Mark Lim",
            role: "PHO Technical Staff",
            isExtra: false,
            signedAt: "2026-11-20T16:15:00.000Z",
          },
          {
            name: "Pharmacist J. Villanueva",
            role: "PHO Pharmacist",
            isExtra: false,
            signedAt: "2026-11-20T16:17:00.000Z",
          },
        ],
        notes: "Round-trip cold-chain transfer completed without mechanical issues.",
        submittedAt: new Date("2026-11-20T16:35:00Z"),
      },
    ];

    let addedFieldLogs = 0;
    for (const item of fieldLogSeeds) {
      const tt = ticketByNo.get(item.ticketNo);
      if (!tt) continue;

      const [existing] = await db
        .select({ id: schema.driverFieldLogs.id })
        .from(schema.driverFieldLogs)
        .where(eq(schema.driverFieldLogs.tripTicketId, tt.id));

      if (!existing) {
        await db.insert(schema.driverFieldLogs).values({
          tripTicketId: tt.id,
          driverId: tt.driverId,
          departureOdometer: item.departureOdometer,
          arrivalOdometer: item.arrivalOdometer,
          odometerDamaged: item.odometerDamaged,
          estimatedDistanceKm: item.estimatedDistanceKm,
          fuelConsumedLiters: item.fuelConsumedLiters,
          fuelReceiptNo: item.fuelReceiptNo,
          passengerSignoffsJson: JSON.stringify(item.passengerSignoffs),
          notes: item.notes,
          submittedAt: item.submittedAt,
        });
        addedFieldLogs++;
      }
    }
    console.log(`2. driver_field_logs: inserted ${addedFieldLogs} row(s).`);

    // -------------------------------------------------------------------------
    // 4. Seed trip_liquidations rating/variance & ensure TT-2026-11-0203 liquidation
    // -------------------------------------------------------------------------
    const [existingDemoLiq] = await db
      .select({ id: schema.tripLiquidations.id })
      .from(schema.tripLiquidations)
      .where(eq(schema.tripLiquidations.tripTicketId, ttDemoLiqId));

    if (!existingDemoLiq) {
      await db.insert(schema.tripLiquidations).values({
        tripTicketId: ttDemoLiqId,
        startingOdometer: 38016,
        endingOdometer: 38100,
        totalDistanceKm: 84,
        actualFuelConsumedLiters: "22.5",
        fuelCost: "1406.25",
        excessFuelCreditedLiters: "3.5",
        actualReturnDate: new Date("2026-11-20"),
        remarks: "Fuel consumption within expected range; unused 3.5L credited back.",
        fuelVariancePercent: "-13.5%",
        driverRatingOverall: 5,
        driverRatingPunctuality: 5,
        driverRatingSafety: 5,
        driverRatingProfessionalism: 5,
        driverRatingRemarks: "Punctual departure and careful handling of sensitive cold-chain cargo.",
        liquidatedBy: demoTtp?.fullName || "Demo Trip Ticket Officer",
      });
    }

    const existingLiqs = await db.select().from(schema.tripLiquidations);
    let updatedLiqs = 0;
    const ratingPresets = [
      {
        variance: "3.8%",
        overall: 5,
        punctuality: 5,
        safety: 5,
        prof: 5,
        remarks: "Smooth defensive driving and timely return to Capitol motorpool.",
      },
      {
        variance: "-4.3%",
        overall: 4,
        punctuality: 5,
        safety: 4,
        prof: 5,
        remarks: "Courteous to field personnel and maintained clean vehicle cabin.",
      },
      {
        variance: "6.0%",
        overall: 5,
        punctuality: 4,
        safety: 5,
        prof: 5,
        remarks: "Handled rough barangay road safely during livestock vaccination run.",
      },
    ];
    for (let i = 0; i < existingLiqs.length; i++) {
      const liq = existingLiqs[i];
      if (liq.driverRatingOverall === null) {
        const preset = ratingPresets[i % ratingPresets.length];
        await db
          .update(schema.tripLiquidations)
          .set({
            fuelVariancePercent: liq.fuelVariancePercent || preset.variance,
            driverRatingOverall: preset.overall,
            driverRatingPunctuality: preset.punctuality,
            driverRatingSafety: preset.safety,
            driverRatingProfessionalism: preset.prof,
            driverRatingRemarks: preset.remarks,
          })
          .where(eq(schema.tripLiquidations.id, liq.id));
        updatedLiqs++;
      }
    }
    console.log(`3. trip_liquidations: updated ${updatedLiqs} existing row(s) with ratings & variance.`);

    // -------------------------------------------------------------------------
    // 5. Seed trip_request_activity_logs (timeline logs across 6+ requests)
    // -------------------------------------------------------------------------
    const allRequests = await db.select().from(schema.tripRequests);
    const reqByNo = new Map(allRequests.map((r) => [r.requestNumber, r]));

    const activityStreams: {
      requestNumber: string;
      entries: {
        actionType:
          | "submitted"
          | "returned"
          | "endorsed"
          | "executive_approved"
          | "dispatched"
          | "completed"
          | "liquidated";
        actorName: string;
        actorRole: string;
        summary: string;
        note?: string;
        flaggedItems?: string[];
      }[];
    }[] = [
      {
        requestNumber: "REQ-2026-10-0144",
        entries: [
          {
            actionType: "submitted",
            actorName: "Dr. Renato Morales",
            actorRole: "Requesting Office",
            summary: "Trip Request Submitted",
            note: "Emergency veterinary quarantine inspection request filed.",
          },
          {
            actionType: "returned",
            actorName: demoTtp?.fullName || "J. Reyes",
            actorRole: "PGSO TTP",
            summary: "Returned for Revision by PGSO TTP",
            flaggedItems: [
              "Signed Travel Order",
              "Exact Barangay Destination List",
            ],
            note: "Please upload the signed Travel Order PDF and specify exact barangay stops.",
          },
        ],
      },
      {
        requestNumber: "REQ-2026-10-0129",
        entries: [
          {
            actionType: "submitted",
            actorName: "Nurse Supervisor Elena Reyes",
            actorRole: "Requesting Office",
            summary: "Trip Request Submitted",
          },
          {
            actionType: "endorsed",
            actorName: demoRoHead?.fullName || "Dr. Maria Corazon Santos",
            actorRole: "Office Head",
            summary: "Endorsed by Department Head",
          },
          {
            actionType: "executive_approved",
            actorName: demoGo?.fullName || "Provincial Administrator",
            actorRole: "Executive Approver",
            summary: "Executive Approval Signed",
          },
          {
            actionType: "dispatched",
            actorName: demoTtp?.fullName || "J. Reyes",
            actorRole: "PGSO TTP",
            summary: "Trip Ticket & RIS Dispatched",
            note: "Assigned Toyota HiAce (SNH-8820) and Driver Eduardo Santos.",
          },
          {
            actionType: "completed",
            actorName: "Eduardo 'Eddie' Santos",
            actorRole: "Driver",
            summary: "Driver Field Log & Itinerary Submitted",
            note: "160 km travelled • 29.4 L fuel consumed.",
          },
        ],
      },
      {
        requestNumber: "REQ-2026-11-0201",
        entries: [
          {
            actionType: "submitted",
            actorName: demoRo?.fullName || "Demo Requesting Office Staff",
            actorRole: "Requesting Office",
            summary: "Trip Request Submitted for Office Head Review",
            note: "Awaiting PHO Office Head or Acting OIC endorsement.",
          },
        ],
      },
      {
        requestNumber: "REQ-2026-11-0203",
        entries: [
          {
            actionType: "submitted",
            actorName: demoRo?.fullName || "Demo Requesting Office Staff",
            actorRole: "Requesting Office",
            summary: "Inter-Provincial Travel Request Submitted",
          },
          {
            actionType: "endorsed",
            actorName: demoRoHead?.fullName || "Demo Office Head (PHO)",
            actorRole: "Office Head",
            summary: "Endorsed by Department Head",
            note: "Approved at office level; forwarded to Governor's Office for out-of-province sign-off.",
          },
        ],
      },
      {
        requestNumber: "REQ-2026-11-0205",
        entries: [
          {
            actionType: "submitted",
            actorName: demoRo?.fullName || "Demo Requesting Office Staff",
            actorRole: "Requesting Office",
            summary: "Trip Request Submitted",
          },
          {
            actionType: "endorsed",
            actorName: demoRoHead?.fullName || "Demo Office Head (PHO)",
            actorRole: "Office Head",
            summary: "Endorsed by Department Head",
          },
          {
            actionType: "executive_approved",
            actorName: demoGo?.fullName || "Demo Executive Approver",
            actorRole: "Executive Approver",
            summary: "Executive Approval Signed",
          },
          {
            actionType: "dispatched",
            actorName: demoTtp?.fullName || "Demo Trip Ticket Officer",
            actorRole: "PGSO TTP",
            summary: "Dispatched TT-2026-11-0201 to Demo Motorpool Driver",
            note: "Issued RIS-2026-11-0201 (24.0 L Diesel).",
          },
        ],
      },
      {
        requestNumber: "REQ-2026-11-0207",
        entries: [
          {
            actionType: "submitted",
            actorName: demoRo?.fullName || "Demo Requesting Office Staff",
            actorRole: "Requesting Office",
            summary: "Trip Request Submitted",
          },
          {
            actionType: "endorsed",
            actorName: demoRoHead?.fullName || "Demo Office Head (PHO)",
            actorRole: "Office Head",
            summary: "Endorsed by Department Head",
          },
          {
            actionType: "executive_approved",
            actorName: demoGo?.fullName || "Demo Executive Approver",
            actorRole: "Executive Approver",
            summary: "Executive Approval Signed",
          },
          {
            actionType: "dispatched",
            actorName: demoTtp?.fullName || "Demo Trip Ticket Officer",
            actorRole: "PGSO TTP",
            summary: "Dispatched TT-2026-11-0203 & RIS-2026-11-0203",
          },
          {
            actionType: "completed",
            actorName: demoDriver?.fullName || "Demo Motorpool Driver",
            actorRole: "Driver",
            summary: "Driver Field Log & Itinerary Submitted",
            note: "84 km • 2 stop(s) • 22.5 L fuel.",
          },
          {
            actionType: "liquidated",
            actorName: demoTtp?.fullName || "Demo Trip Ticket Officer",
            actorRole: "PGSO TTP",
            summary: "Liquidation Audited & Closed",
            note: "3.5 L excess fuel credited back; rated 5/5.",
          },
        ],
      },
    ];

    let addedActivityLogs = 0;
    for (const stream of activityStreams) {
      const req = reqByNo.get(stream.requestNumber);
      if (!req) continue;

      const existing = await db
        .select({ id: schema.tripRequestActivityLogs.id })
        .from(schema.tripRequestActivityLogs)
        .where(eq(schema.tripRequestActivityLogs.tripRequestId, req.id));

      if (existing.length === 0) {
        for (const entry of stream.entries) {
          await db.insert(schema.tripRequestActivityLogs).values({
            tripRequestId: req.id,
            actionType: entry.actionType,
            actorName: entry.actorName,
            actorRole: entry.actorRole,
            summary: entry.summary,
            detailsJson: serializeActivityDetails({
              note: entry.note,
              flaggedItems: entry.flaggedItems,
            }),
          });
          addedActivityLogs++;
        }
      }
    }
    console.log(`4. trip_request_activity_logs: inserted ${addedActivityLogs} row(s).`);

    // Print final summary counts for newly added / workflow tables
    const [counts] = await connection.query(`
      SELECT
        (SELECT COUNT(*) FROM driver_field_logs) AS driver_field_logs,
        (SELECT COUNT(*) FROM office_head_delegations) AS office_head_delegations,
        (SELECT COUNT(*) FROM trip_request_activity_logs) AS trip_request_activity_logs,
        (SELECT COUNT(*) FROM trip_requests) AS trip_requests,
        (SELECT COUNT(*) FROM trip_tickets) AS trip_tickets,
        (SELECT COUNT(*) FROM trip_liquidations) AS trip_liquidations
    `);
    console.log("\nUpdated table row counts:");
    console.table(counts);
  } finally {
    await connection.end();
  }
}

seedNewEntities().catch((err) => {
  console.error("Failed to seed new entities:", err);
  process.exit(1);
});
