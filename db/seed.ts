import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import bcrypt from "bcryptjs";
import * as schema from "./schema";

const host = process.env.SQL_SERVER || "127.0.0.1";
const port = Number(process.env.SQL_PORT || "3306");
const user = process.env.SQL_USER || "root";
const password = process.env.SQL_PASS || "";
const database = process.env.SQL_DB || "pgso_vtirms";

/**
 * Clean, official Requester Offices for the Provincial Government of Camarines Norte.
 * Note: PGSO is the central fleet management provider and internal administrator,
 * so it is NOT registered as a requester office.
 */
const SEED_REQUESTER_OFFICES = [
  {
    name: "Provincial Governor's Office (PGO)",
    shortCode: "PGO",
    contactPerson: "Office of the Governor",
    contactNumber: "054-721-0001",
    description: "Executive office of the Provincial Governor of Camarines Norte.",
  },
  {
    name: "Provincial Administrator's Office (PAO)",
    shortCode: "PAO",
    contactPerson: "Provincial Administrator",
    contactNumber: "054-721-0002",
    description: "Administrative management and executive coordination for Camarines Norte.",
  },
  {
    name: "Provincial Planning and Development Office (PPDO)",
    shortCode: "PPDO",
    contactPerson: "Provincial Planning Coordinator",
    contactNumber: "054-721-0004",
    description: "Comprehensive socioeconomic and physical development planning.",
  },
  {
    name: "Provincial Engineering Office (PEO)",
    shortCode: "PEO",
    contactPerson: "Provincial Engineer",
    contactNumber: "054-721-0005",
    description: "Provincial infrastructure, civil works, and engineering operations.",
  },
  {
    name: "Provincial Health Office (PHO)",
    shortCode: "PHO",
    contactPerson: "Provincial Health Officer",
    contactNumber: "054-721-0006",
    description: "Provincial healthcare services, hospitals, and rural health administration.",
  },
  {
    name: "Office of the Provincial Agriculturist (OPAg)",
    shortCode: "OPAg",
    contactPerson: "Provincial Agriculturist",
    contactNumber: "054-721-0007",
    description: "Agricultural development, food security, and farmer support.",
  },
  {
    name: "Provincial Disaster Risk Reduction and Management Office (PDRRMO)",
    shortCode: "PDRRMO",
    contactPerson: "PDRRMO Officer",
    contactNumber: "054-721-0008",
    description: "Disaster preparedness, emergency response, and rescue operations.",
  },
  {
    name: "Provincial Social Welfare and Development Office (PSWDO)",
    shortCode: "PSWDO",
    contactPerson: "Provincial Social Welfare Officer",
    contactNumber: "054-721-0009",
    description: "Social protection, welfare programs, and community assistance.",
  },
  {
    name: "Provincial Treasurer's Office (PTO)",
    shortCode: "PTO",
    contactPerson: "Provincial Treasurer",
    contactNumber: "054-721-0010",
    description: "Revenue collection, treasury services, and fund disbursement.",
  },
  {
    name: "Provincial Accounting Office (PACCO)",
    shortCode: "PACCO",
    contactPerson: "Provincial Accountant",
    contactNumber: "054-721-0011",
    description: "Financial accounting, fiscal audit, and provincial bookkeeping.",
  },
  {
    name: "Provincial Budget Office (PBO)",
    shortCode: "PBO",
    contactPerson: "Provincial Budget Officer",
    contactNumber: "054-721-0012",
    description: "Budget preparation, expenditure management, and appropriations.",
  },
  {
    name: "Provincial Assessor's Office (PASSO)",
    shortCode: "PASSO",
    contactPerson: "Provincial Assessor",
    contactNumber: "054-721-0013",
    description: "Real property assessment, taxation appraisal, and records.",
  },
  {
    name: "Provincial Legal Office (PLO)",
    shortCode: "PLO",
    contactPerson: "Provincial Legal Officer",
    contactNumber: "054-721-0014",
    description: "Legal counsel, contract review, and provincial representation.",
  },
  {
    name: "Provincial Veterinary Office (ProVet)",
    shortCode: "ProVet",
    contactPerson: "Provincial Veterinarian",
    contactNumber: "054-721-0015",
    description: "Veterinary services, livestock development, and animal disease control.",
  },
];

async function seed() {
  console.log(`Connecting to ${database} on ${host}:${port}...`);
  const connection = await mysql.createConnection({ host, port, user, password, database });
  const db = drizzle(connection, { schema, mode: "default" });

  console.log("Seeding Requester Offices...");
  let seededOfficesCount = 0;

  for (const item of SEED_REQUESTER_OFFICES) {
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

  console.log(`Requester offices initialized (seeded: ${seededOfficesCount}, total: ${SEED_REQUESTER_OFFICES.length}).`);

  // Ensure default System Administrator exists if table is empty
  const adminEmail = process.env.ADMIN_EMAIL || "admin@camarinesnorte.gov.ph";
  const existingAdmin = await db.query.users.findFirst({
    where: (users, { eq }) => eq(users.role, "admin"),
  });

  if (!existingAdmin) {
    const defaultPasswordHash = await bcrypt.hash("password123", 10);
    await db.insert(schema.users).values({
      employeeId: "EMP-ADMIN-0001",
      fullName: "System Administrator",
      email: adminEmail,
      passwordHash: defaultPasswordHash,
      contactNumber: "0919-552-0001",
      officeId: null, // PGSO internal administrator, not assigned to requester office
      capitolOffice: "Provincial General Services Office (PGSO)",
      position: "IT Systems Administrator",
      role: "admin",
      isActive: true,
    });
    console.log(`Created initial administrator (${adminEmail}).`);
  } else {
    console.log(`Administrator already present (${existingAdmin.email}).`);
  }

  // Ensure default System Settings exist
  const existingRenewalSetting = await db.query.systemSettings.findFirst({
    where: (s, { eq }) => eq(s.settingKey, "renewal_window_months"),
  });
  if (!existingRenewalSetting) {
    await db.insert(schema.systemSettings).values({
      settingKey: "renewal_window_months",
      value: "3",
      description: "Advance window in months before expiry when document renewal is permitted",
    });
    console.log("Seeded default renewal_window_months: 3 months.");
  }

  const existingThresholdSetting = await db.query.systemSettings.findFirst({
    where: (s, { eq }) => eq(s.settingKey, "expiring_threshold_days"),
  });
  if (!existingThresholdSetting) {
    await db.insert(schema.systemSettings).values({
      settingKey: "expiring_threshold_days",
      value: "30",
      description: "Days remaining threshold when document status flags as expiring_soon",
    });
    console.log("Seeded default expiring_threshold_days: 30 days.");
  }

  console.log("Database seed complete without dummy test records.");
  await connection.end();
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
