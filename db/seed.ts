import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import bcrypt from "bcryptjs";
import * as schema from "./schema";
import {
  DUMMY_OFFICES,
  DUMMY_ADMIN_USER,
  DUMMY_TTP_USER,
  DUMMY_IRP_USERS,
  DUMMY_DRIVERS,
  DUMMY_SYSTEM_SETTINGS,
  DUMMY_VEHICLES,
  DUMMY_INCIDENTS,
} from "../.agents/dummy";

const host = process.env.SQL_SERVER || "127.0.0.1";
const port = Number(process.env.SQL_PORT || "3306");
const user = process.env.SQL_USER || "root";
const password = process.env.SQL_PASS || "";
const database = process.env.SQL_DB || "pgso_vtirms";

async function seed() {
  console.log(`Connecting to ${database} on ${host}:${port}...`);
  const connection = await mysql.createConnection({ host, port, user, password, database });
  const db = drizzle(connection, { schema, mode: "default" });

  // 1. Seed Requester Offices
  console.log("Seeding Requester Offices...");
  let seededOfficesCount = 0;
  for (const item of DUMMY_OFFICES) {
    const existing = await db.query.offices.findFirst({
      where: (offices, { eq }) => eq(offices.officeName, item.name),
    });

    if (!existing) {
      await db.insert(schema.offices).values({
        officeName: item.name,
        shortCode: item.shortCode,
        contactPerson: item.contactPerson,
        contactNumber: item.contactNumber,
        description: item.description,
      });
      seededOfficesCount++;
    }
  }
  console.log(`Requester offices initialized (seeded: ${seededOfficesCount}, total: ${DUMMY_OFFICES.length}).`);

  // 2. Seed Default Staff Accounts (Admin, TTP, IRP, Drivers)
  console.log("Seeding Staff and Driver Accounts...");
  const defaultPasswordHash = await bcrypt.hash("password123", 10);
  const allStaff = [
    DUMMY_ADMIN_USER,
    DUMMY_TTP_USER,
    ...DUMMY_IRP_USERS,
    ...DUMMY_DRIVERS,
  ];

  for (const staff of allStaff) {
    const existingUser = await db.query.users.findFirst({
      where: (u, { or, eq }) => or(eq(u.employeeId, staff.employeeId), eq(u.email, staff.email)),
    });

    if (!existingUser) {
      await db.insert(schema.users).values({
        employeeId: staff.employeeId,
        fullName: staff.fullName,
        email: staff.email,
        passwordHash: defaultPasswordHash,
        contactNumber: staff.contactNumber,
        officeId: null,
        capitolOffice: staff.capitolOffice,
        position: staff.position,
        role: staff.role,
        isActive: staff.isActive,
        dutyStatus: staff.dutyStatus || "standby",
        licenseNo: staff.licenseNo || null,
        licenseType: staff.licenseType || null,
        licenseExpiry: staff.licenseExpiry ? new Date(staff.licenseExpiry) : null,
        employmentType: staff.employmentType || "Permanent / Plantilla",
        yearsOfService: staff.yearsOfService || null,
        medicalStatus: staff.medicalStatus || "Annual Physical Passed",
        leavePurpose: staff.leavePurpose || null,
        leaveStartDate: staff.leaveStartDate ? new Date(staff.leaveStartDate) : null,
        leaveReturnDate: staff.leaveReturnDate ? new Date(staff.leaveReturnDate) : null,
      });
      console.log(`  + Created user: ${staff.fullName} (${staff.employeeId} / ${staff.role})`);
    }
  }

  // 3. Seed System Settings
  console.log("Seeding System Settings...");
  for (const setting of DUMMY_SYSTEM_SETTINGS) {
    const existingSetting = await db.query.systemSettings.findFirst({
      where: (s, { eq }) => eq(s.settingKey, setting.settingKey),
    });
    if (!existingSetting) {
      await db.insert(schema.systemSettings).values({
        settingKey: setting.settingKey,
        value: setting.value,
        description: setting.description,
      });
      console.log(`  + Seeded setting: ${setting.settingKey}`);
    }
  }

  // 4. Seed Vehicles, Registrations, and Insurances
  const existingVehiclesCount = await db.query.vehicles.findMany({
    columns: { id: true },
  });

  if (existingVehiclesCount.length === 0) {
    console.log("No fleet vehicles detected. Seeding realistic Camarines Norte provincial fleet dummy data...");
    
    // Map offices
    const allOffices = await db.query.offices.findMany();
    const officeByCode = new Map<string, number>();
    for (const off of allOffices) {
      if (off.shortCode) officeByCode.set(off.shortCode, off.id);
      if (off.officeName) officeByCode.set(off.officeName, off.id);
    }

    const vehicleIdMap = new Map<string, number>();
    const insuranceIdMap = new Map<string, number>();

    for (const item of DUMMY_VEHICLES) {
      const officeId = item.assignedOfficeCode ? officeByCode.get(item.assignedOfficeCode) || null : null;

      const [vResult] = await db.insert(schema.vehicles).values({
        plateNo: item.plateNo,
        chassisNo: item.chassisNo,
        engineNo: item.engineNo,
        brand: item.brand,
        model: item.model,
        yearModel: item.yearModel,
        vehicleType: item.vehicleType,
        fuelType: item.fuelType,
        color: item.color,
        officeId,
        assignedOffice: item.assignedOffice,
        ownershipType: item.ownershipType,
        status: item.status,
        odometerKm: item.odometerKm,
        fuelBalanceLiters: item.fuelBalanceLiters,
        dateAcquired: new Date(item.dateAcquired),
      });

      const vehicleId = (vResult as unknown as { insertId: number }).insertId;
      vehicleIdMap.set(item.plateNo, vehicleId);

      await db.insert(schema.registrations).values({
        vehicleId,
        registrationOrNo: item.reg.orNo,
        crNo: item.reg.crNo,
        mvFileNo: item.reg.mvFileNo,
        emissionOrNo: item.reg.emissionOrNo,
        disbursementVoucherNo: item.reg.dvNo,
        checkNo: item.reg.checkNo,
        ltoAmount: item.reg.amount,
        dateRegistered: new Date(item.reg.dateReg),
        expiryDate: new Date(item.reg.expiry),
        documentStatus: "complete",
        status: item.reg.status,
        remarks: item.reg.remarks,
      });

      const [insResult] = await db.insert(schema.insurances).values({
        vehicleId,
        policyNo: item.ins.policyNo,
        cocNo: item.ins.cocNo,
        gsisOrNo: item.ins.gsisOrNo,
        disbursementVoucherNo: item.ins.dvNo,
        checkNo: item.ins.checkNo,
        gsisAmount: item.ins.amount,
        dateInsured: new Date(item.ins.dateIns),
        expiryDate: new Date(item.ins.expiry),
        documentStatus: "complete",
        status: item.ins.status,
        remarks: item.ins.remarks,
      });

      insuranceIdMap.set(item.plateNo, (insResult as unknown as { insertId: number }).insertId);
    }

    console.log(`Successfully seeded ${DUMMY_VEHICLES.length} fleet vehicles, LTO records, and GSIS policies.`);

    // 5. Seed Incident Reports
    for (const inc of DUMMY_INCIDENTS) {
      const vId = vehicleIdMap.get(inc.vehiclePlate);
      if (!vId) continue;
      const insId = insuranceIdMap.get(inc.vehiclePlate) || null;

      await db.insert(schema.incidentReports).values({
        incidentNumber: inc.incidentNumber,
        vehicleId: vId,
        insuranceId: insId,
        driverName: inc.driverName,
        reportedBy: inc.reportedBy,
        incidentDate: new Date(inc.incidentDate),
        incidentTime: inc.incidentTime,
        location: inc.location,
        incidentType: inc.incidentType,
        severity: inc.severity,
        description: inc.description,
        status: inc.status,
        gsisApprovalDate: inc.gsisApprovalDate ? new Date(inc.gsisApprovalDate) : null,
        gsisFundAmount: inc.gsisFundAmount || null,
        gsisCheckOrNo: inc.gsisCheckOrNo || null,
        gsisRemarks: inc.gsisRemarks || null,
        repairedDate: inc.repairedDate ? new Date(inc.repairedDate) : null,
        repairShop: inc.repairShop || null,
        repairCost: inc.repairCost || null,
        repairInvoiceNo: inc.repairInvoiceNo || null,
        resolutionRemarks: inc.resolutionRemarks || null,
      });
    }

    console.log(`Seeded ${DUMMY_INCIDENTS.length} incident reports across workflow stages.`);
  } else {
    console.log(`Vehicles already present (${existingVehiclesCount.length} records).`);
  }

  console.log("Database seed complete.");
  await connection.end();
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
