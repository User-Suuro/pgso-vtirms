import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import bcrypt from "bcryptjs";
import * as schema from "./schema";

const host = process.env.SQL_SERVER || "127.0.0.1";
const port = Number(process.env.SQL_PORT || "3306");
const user = process.env.SQL_USER || "root";
const password = process.env.SQL_PASS || "";
const database = process.env.SQL_DB || "pgso_vtirms";

const SEED_OFFICES = [
  { name: "Provincial Governor's Office (PGO) — [Office #1 of 15]", shortCode: "PGO", contactPerson: "Office of the Governor", contactNumber: "054-721-0001" },
  { name: "Provincial Administrator's Office (PAO) — [Office #2 of 15]", shortCode: "PAO", contactPerson: "Provincial Administrator", contactNumber: "054-721-0002" },
  { name: "Provincial General Services Office (PGSO) — [Office #3 of 15]", shortCode: "PGSO", contactPerson: "PGSO Department Head", contactNumber: "054-721-0003" },
  { name: "Provincial Planning & Development Office (PPDO) — [Office #4 of 15]", shortCode: "PPDO", contactPerson: "Planning Coordinator", contactNumber: "054-721-0004" },
  { name: "Provincial Engineering Office (PEO) — [Office #5 of 15]", shortCode: "PEO", contactPerson: "Provincial Engineer", contactNumber: "054-721-0005" },
  { name: "Provincial Health Office (PHO) — [Office #6 of 15]", shortCode: "PHO", contactPerson: "Provincial Health Officer", contactNumber: "054-721-0006" },
  { name: "Provincial Agriculture Office (OPAg) — [Office #7 of 15]", shortCode: "OPAg", contactPerson: "Provincial Agriculturist", contactNumber: "054-721-0007" },
  { name: "Provincial Disaster Risk Reduction & Management Office (PDRRMO) — [Office #8 of 15]", shortCode: "PDRRMO", contactPerson: "PDRRMO Officer", contactNumber: "054-721-0008" },
  { name: "Provincial Social Welfare & Development Office (PSWDO) — [Office #9 of 15]", shortCode: "PSWDO", contactPerson: "Social Welfare Officer", contactNumber: "054-721-0009" },
  { name: "Provincial Treasurer's Office (PTO) — [Office #10 of 15]", shortCode: "PTO", contactPerson: "Provincial Treasurer", contactNumber: "054-721-0010" },
  { name: "Provincial Accounting Office (PACCO) — [Office #11 of 15]", shortCode: "PACCO", contactPerson: "Provincial Accountant", contactNumber: "054-721-0011" },
  { name: "Provincial Budget Office (PBO) — [Office #12 of 15]", shortCode: "PBO", contactPerson: "Provincial Budget Officer", contactNumber: "054-721-0012" },
  { name: "Provincial Assessor's Office (PASSO) — [Office #13 of 15]", shortCode: "PASSO", contactPerson: "Provincial Assessor", contactNumber: "054-721-0013" },
  { name: "Provincial Legal Office (PLO) — [Office #14 of 15]", shortCode: "PLO", contactPerson: "Provincial Legal Officer", contactNumber: "054-721-0014" },
  { name: "Provincial Veterinary Office (ProVet) — [Office #15 of 15]", shortCode: "ProVet", contactPerson: "Provincial Veterinarian", contactNumber: "054-721-0015" },
];

async function seed() {
  console.log(`Connecting to ${database} on ${host}:${port}...`);
  const connection = await mysql.createConnection({ host, port, user, password, database });
  const db = drizzle(connection, { schema, mode: "default" });

  console.log("Seeding Capitol Offices...");
  const officeMap = new Map<string, number>();

  for (const item of SEED_OFFICES) {
    const existing = await db.query.offices.findFirst({
      where: (offices, { eq }) => eq(offices.officeName, item.name),
    });

    if (existing) {
      officeMap.set(item.name, existing.id);
    } else {
      const [result] = await db.insert(schema.offices).values({
        officeName: item.name,
        shortCode: item.shortCode,
        contactPerson: item.contactPerson,
        contactNumber: item.contactNumber,
        description: `Official Provincial Department of Camarines Norte: ${item.name}`,
      });
      officeMap.set(
        item.name,
        (result as unknown as { insertId: number }).insertId
      );
    }
  }

  console.log(`Ensured ${officeMap.size} offices in database.`);

  const defaultPasswordHash = await bcrypt.hash("password123", 10);

  const SEED_USERS = [
    {
      employeeId: "EMP-ADMIN-0001",
      fullName: "System Administrator",
      email: "admin@camarinesnorte.gov.ph",
      contactNumber: "0919-552-0001",
      capitolOffice: "Provincial General Services Office (PGSO) — [Office #3 of 15]",
      role: "admin" as const,
      position: "IT Systems Administrator",
    },
    {
      employeeId: "EMP-PHO-0192",
      fullName: "Dr. Arlene G. Mendoza, MD",
      email: "arlene.mendoza@camarinesnorte.gov.ph",
      contactNumber: "0919-552-3341",
      capitolOffice: "Provincial Health Office (PHO) — [Office #6 of 15]",
      role: "ro" as const,
      position: "Provincial Medical Officer",
    },
    {
      employeeId: "EMP-PGSO-0045",
      fullName: "Reynaldo D. Santos",
      email: "reynaldo.santos@camarinesnorte.gov.ph",
      contactNumber: "0919-552-1188",
      capitolOffice: "Provincial General Services Office (PGSO) — [Office #3 of 15]",
      role: "ttp" as const,
      position: "Trip Ticket Dispatcher",
    },
    {
      employeeId: "EMP-MOTOR-0082",
      fullName: "Efren R. Ramirez",
      email: "efren.ramirez@camarinesnorte.gov.ph",
      contactNumber: "0919-552-4412",
      capitolOffice: "Provincial General Services Office (PGSO) — [Office #3 of 15]",
      role: "driver" as const,
      position: "Plantilla Heavy/Pool Driver",
    },
    {
      employeeId: "EMP-PGSO-0077",
      fullName: "Maricel V. Ramos",
      email: "maricel.ramos@camarinesnorte.gov.ph",
      contactNumber: "0919-552-9901",
      capitolOffice: "Provincial General Services Office (PGSO) — [Office #3 of 15]",
      role: "irp" as const,
      position: "Insurance & LTO Officer",
    },
  ];

  console.log("Seeding system users...");
  for (const u of SEED_USERS) {
    const existing = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.employeeId, u.employeeId),
    });

    const officeId = officeMap.get(u.capitolOffice);

    if (!existing) {
      await db.insert(schema.users).values({
        employeeId: u.employeeId,
        fullName: u.fullName,
        email: u.email,
        passwordHash: defaultPasswordHash,
        contactNumber: u.contactNumber,
        officeId: officeId,
        capitolOffice: u.capitolOffice,
        position: u.position,
        role: u.role,
        isActive: true,
      });
      console.log(`  + Seeded user ${u.fullName} (${u.email}) [Role: ${u.role}]`);
    } else {
      console.log(`  = User ${u.employeeId} already exists.`);
    }
  }

  console.log("Database seeding completed successfully!");
  await connection.end();
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
