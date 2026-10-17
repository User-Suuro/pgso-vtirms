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

  // Ensure realistic provincial fleet demo records exist
  const existingVehiclesCount = await db.query.vehicles.findMany({
    columns: { id: true },
  });

  if (existingVehiclesCount.length === 0) {
    console.log("No fleet vehicles detected. Seeding realistic Camarines Norte provincial fleet dummy data...");
    
    // Fetch available offices
    const allOffices = await db.query.offices.findMany();
    const officeByCode = new Map<string, number>();
    for (const off of allOffices) {
      if (off.shortCode) officeByCode.set(off.shortCode, off.id);
      if (off.officeName) officeByCode.set(off.officeName, off.id);
    }

    const pgoId = officeByCode.get("PGO") || allOffices[0]?.id || null;
    const peoId = officeByCode.get("PEO") || allOffices[0]?.id || null;
    const phoId = officeByCode.get("PHO") || allOffices[0]?.id || null;
    const opagId = officeByCode.get("OPAg") || allOffices[0]?.id || null;
    const pdrrmoId = officeByCode.get("PDRRMO") || allOffices[0]?.id || null;
    const provetId = officeByCode.get("ProVet") || allOffices[0]?.id || null;

    const VEHICLES_DATA = [
      {
        plateNo: "SAB-3412",
        chassisNo: "MROBA3CD400192831",
        engineNo: "2KD-FTV-891023",
        brand: "Toyota",
        model: "Hilux 2.4G 4x4",
        yearModel: "2023",
        vehicleType: "Pickup Truck",
        fuelType: "Diesel",
        color: "Silver Metallic",
        officeId: pgoId,
        assignedOffice: "Provincial Governor's Office (PGO)",
        ownershipType: "pgcn_owned" as const,
        status: "compliant_active" as const,
        odometerKm: 24150,
        fuelBalanceLiters: "45.0",
        dateAcquired: "2023-01-15",
        reg: {
          orNo: "OR-2026-LTO-001928",
          crNo: "CR-2023-CN-0012",
          mvFileNo: "1301-0000049281",
          emissionOrNo: "CEC-2026-00182",
          dvNo: "DV-2026-01-0092",
          checkNo: "LBP-0091823",
          amount: "₱4,850.00",
          dateReg: "2026-02-10",
          expiry: "2027-02-10",
          status: "valid" as const,
          remarks: "Annual registration renewed and validated with LTO Daet District.",
        },
        ins: {
          policyNo: "GSIS-MV-2026-004128",
          cocNo: "COC-2026-00918",
          gsisOrNo: "GSIS-OR-2026-00192",
          dvNo: "DV-2026-01-0093",
          checkNo: "LBP-0091824",
          amount: "₱14,850.00",
          dateIns: "2026-02-10",
          expiry: "2027-02-10",
          status: "valid" as const,
          remarks: "Comprehensive GSIS motor vehicle policy active.",
        },
      },
      {
        plateNo: "SFK-9012",
        chassisNo: "MMBJRKB400291823",
        engineNo: "4D56-U-918273",
        brand: "Mitsubishi",
        model: "Strada GLS 4x4",
        yearModel: "2022",
        vehicleType: "Pickup Truck",
        fuelType: "Diesel",
        color: "Granite Gray",
        officeId: peoId,
        assignedOffice: "Provincial Engineering Office (PEO)",
        ownershipType: "pgcn_owned" as const,
        status: "compliant_active" as const,
        odometerKm: 48920,
        fuelBalanceLiters: "52.0",
        dateAcquired: "2022-04-10",
        reg: {
          orNo: "OR-2026-LTO-003819",
          crNo: "CR-2022-CN-0045",
          mvFileNo: "1301-0000051928",
          emissionOrNo: "CEC-2026-00341",
          dvNo: "DV-2026-03-0112",
          checkNo: "LBP-0092810",
          amount: "₱5,120.00",
          dateReg: "2026-03-05",
          expiry: "2027-03-05",
          status: "valid" as const,
          remarks: "Annual registration compliant for civil engineering inspection runs.",
        },
        ins: {
          policyNo: "GSIS-MV-2026-005912",
          cocNo: "COC-2026-00412",
          gsisOrNo: "GSIS-OR-2026-00318",
          dvNo: "DV-2026-03-0113",
          checkNo: "LBP-0092811",
          amount: "₱16,200.00",
          dateIns: "2026-03-05",
          expiry: "2027-03-05",
          status: "valid" as const,
          remarks: "GSIS insurance cover active.",
        },
      },
      {
        plateNo: "SGE-5510",
        chassisNo: "JALC54003928172",
        engineNo: "4HK1-T-882910",
        brand: "Isuzu",
        model: "Coaster Bus 30-Seater",
        yearModel: "2021",
        vehicleType: "Passenger Bus",
        fuelType: "Diesel",
        color: "Solid White",
        officeId: null,
        assignedOffice: "Provincial General Services Office (PGSO) Central Pool",
        ownershipType: "pgcn_owned" as const,
        status: "compliant_active" as const,
        odometerKm: 62400,
        fuelBalanceLiters: "85.0",
        dateAcquired: "2021-06-20",
        reg: {
          orNo: "OR-2026-LTO-005510",
          crNo: "CR-2021-CN-0088",
          mvFileNo: "1301-0000062019",
          emissionOrNo: "CEC-2026-00551",
          dvNo: "DV-2026-05-0012",
          checkNo: "LBP-0093412",
          amount: "₱8,450.00",
          dateReg: "2026-05-15",
          expiry: "2027-05-15",
          status: "valid" as const,
          remarks: "30-seater provincial delegation bus roadworthy and compliant.",
        },
        ins: {
          policyNo: "GSIS-MV-2026-006510",
          cocNo: "COC-2026-00651",
          gsisOrNo: "GSIS-OR-2026-00512",
          dvNo: "DV-2026-05-0013",
          checkNo: "LBP-0093413",
          amount: "₱24,500.00",
          dateIns: "2026-05-15",
          expiry: "2027-05-15",
          status: "valid" as const,
          remarks: "Passenger accident liability & comprehensive bus coverage.",
        },
      },
      {
        plateNo: "SJA-1092",
        chassisNo: "AHTBA3CD400918273",
        engineNo: "2TR-FE-772910",
        brand: "Toyota",
        model: "Innova 2.8E",
        yearModel: "2022",
        vehicleType: "Multi-Purpose Vehicle (MPV)",
        fuelType: "Diesel",
        color: "Silver Metallic",
        officeId: phoId,
        assignedOffice: "Provincial Health Office (PHO)",
        ownershipType: "pgcn_owned" as const,
        status: "expiring_soon" as const,
        odometerKm: 38100,
        fuelBalanceLiters: "38.5",
        dateAcquired: "2022-09-12",
        reg: {
          orNo: "OR-2025-LTO-001092",
          crNo: "CR-2022-CN-0092",
          mvFileNo: "1301-0000078192",
          emissionOrNo: "CEC-2025-00109",
          dvNo: "DV-2025-10-0045",
          checkNo: "LBP-0094182",
          amount: "₱4,650.00",
          dateReg: "2025-10-25",
          expiry: "2026-10-25",
          status: "expiring_soon" as const,
          remarks: "Upcoming registration renewal within 9 days. Advance booking submitted.",
        },
        ins: {
          policyNo: "GSIS-MV-2025-001092",
          cocNo: "COC-2025-00109",
          gsisOrNo: "GSIS-OR-2025-00109",
          dvNo: "DV-2025-10-0046",
          checkNo: "LBP-0094183",
          amount: "₱13,900.00",
          dateIns: "2025-10-25",
          expiry: "2026-10-25",
          status: "expiring_soon" as const,
          remarks: "GSIS insurance policy expiring soon. Renewal voucher in accounting.",
        },
      },
      {
        plateNo: "SAA-1021",
        chassisNo: "MDH40082910283912",
        engineNo: "YD25-DDT-661928",
        brand: "Nissan",
        model: "Navara EL 4x4",
        yearModel: "2023",
        vehicleType: "Pickup Truck",
        fuelType: "Diesel",
        color: "Imperial Blue",
        officeId: pdrrmoId,
        assignedOffice: "Provincial Disaster Risk Reduction and Management Office (PDRRMO)",
        ownershipType: "pgcn_owned" as const,
        status: "expiring_soon" as const,
        odometerKm: 19800,
        fuelBalanceLiters: "60.0",
        dateAcquired: "2023-11-04",
        reg: {
          orNo: "OR-2025-LTO-001021",
          crNo: "CR-2023-CN-0102",
          mvFileNo: "1301-0000089102",
          emissionOrNo: "CEC-2025-00102",
          dvNo: "DV-2025-11-0018",
          checkNo: "LBP-0095123",
          amount: "₱5,200.00",
          dateReg: "2025-11-02",
          expiry: "2026-11-02",
          status: "expiring_soon" as const,
          remarks: "Renewal window open. Advance processing recommended.",
        },
        ins: {
          policyNo: "GSIS-MV-2025-001021",
          cocNo: "COC-2025-00102",
          gsisOrNo: "GSIS-OR-2025-00102",
          dvNo: "DV-2025-11-0019",
          checkNo: "LBP-0095124",
          amount: "₱15,800.00",
          dateIns: "2025-11-02",
          expiry: "2026-11-02",
          status: "expiring_soon" as const,
          remarks: "Renewal due in 17 days.",
        },
      },
      {
        plateNo: "SKL-3105",
        chassisNo: "MROBA3CD500819203",
        engineNo: "1GD-FTV-771829",
        brand: "Toyota",
        model: "Fortuner 2.8 LTD 4x4",
        yearModel: "2023",
        vehicleType: "Sport Utility Vehicle (SUV)",
        fuelType: "Diesel",
        color: "Pearl White",
        officeId: pgoId,
        assignedOffice: "Provincial Governor's Office (PGO)",
        ownershipType: "pgcn_owned" as const,
        status: "compliant_active" as const,
        odometerKm: 15400,
        fuelBalanceLiters: "55.0",
        dateAcquired: "2023-05-18",
        reg: {
          orNo: "OR-2026-LTO-003105",
          crNo: "CR-2023-CN-0120",
          mvFileNo: "1301-0000092810",
          emissionOrNo: "CEC-2026-00310",
          dvNo: "DV-2026-05-0081",
          checkNo: "LBP-0096182",
          amount: "₱6,500.00",
          dateReg: "2026-05-20",
          expiry: "2027-05-20",
          status: "valid" as const,
          remarks: "Executive VIP escort vehicle compliant.",
        },
        ins: {
          policyNo: "GSIS-MV-2026-003105",
          cocNo: "COC-2026-00310",
          gsisOrNo: "GSIS-OR-2026-00310",
          dvNo: "DV-2026-05-0082",
          checkNo: "LBP-0096183",
          amount: "₱28,400.00",
          dateIns: "2026-05-20",
          expiry: "2027-05-20",
          status: "valid" as const,
          remarks: "Comprehensive executive insurance active.",
        },
      },
      {
        plateNo: "SLR-4019",
        chassisNo: "MPATFS85J40091823",
        engineNo: "4JJ1-TC-552918",
        brand: "Isuzu",
        model: "D-Max LS-A 4x4",
        yearModel: "2020",
        vehicleType: "Pickup Truck",
        fuelType: "Diesel",
        color: "Splash White",
        officeId: opagId,
        assignedOffice: "Office of the Provincial Agriculturist (OPAg)",
        ownershipType: "donated" as const,
        status: "under_repair" as const,
        odometerKm: 81200,
        fuelBalanceLiters: "25.0",
        dateAcquired: "2020-07-14",
        reg: {
          orNo: "OR-2025-LTO-004019",
          crNo: "CR-2020-CN-0041",
          mvFileNo: "1301-0000041920",
          emissionOrNo: "CEC-2025-00401",
          dvNo: "DV-2025-08-0091",
          checkNo: "LBP-0097120",
          amount: "₱4,850.00",
          dateReg: "2025-08-15",
          expiry: "2026-08-15",
          status: "expired" as const,
          remarks: "Expired & currently grounded under repair. Renewal pending repair completion.",
        },
        ins: {
          policyNo: "GSIS-MV-2025-004019",
          cocNo: "COC-2025-00401",
          gsisOrNo: "GSIS-OR-2025-00401",
          dvNo: "DV-2025-08-0092",
          checkNo: "LBP-0097121",
          amount: "₱12,500.00",
          dateIns: "2025-08-15",
          expiry: "2026-08-15",
          status: "expired" as const,
          remarks: "Claim filed under Incident INC-2026-002.",
        },
      },
      {
        plateNo: "SNH-8820",
        chassisNo: "JTFTX22P400918274",
        engineNo: "1KD-FTV-882910",
        brand: "Toyota",
        model: "HiAce Commuter Deluxe",
        yearModel: "2021",
        vehicleType: "Emergency Ambulance",
        fuelType: "Diesel",
        color: "Solid White",
        officeId: phoId,
        assignedOffice: "Provincial Health Office (PHO)",
        ownershipType: "pgcn_owned" as const,
        status: "compliant_active" as const,
        odometerKm: 54100,
        fuelBalanceLiters: "48.0",
        dateAcquired: "2021-03-22",
        reg: {
          orNo: "OR-2026-LTO-008820",
          crNo: "CR-2021-CN-0088",
          mvFileNo: "1301-0000088201",
          emissionOrNo: "CEC-2026-00882",
          dvNo: "DV-2026-03-0041",
          checkNo: "LBP-0098192",
          amount: "₱5,400.00",
          dateReg: "2026-03-18",
          expiry: "2027-03-18",
          status: "valid" as const,
          remarks: "Provincial emergency hospital ambulance.",
        },
        ins: {
          policyNo: "GSIS-MV-2026-008820",
          cocNo: "COC-2026-00882",
          gsisOrNo: "GSIS-OR-2026-00882",
          dvNo: "DV-2026-03-0042",
          checkNo: "LBP-0098193",
          amount: "₱21,000.00",
          dateIns: "2026-03-18",
          expiry: "2027-03-18",
          status: "valid" as const,
          remarks: "Emergency vehicle comprehensive policy active.",
        },
      },
      {
        plateNo: "SHK-5104",
        chassisNo: "JHHXZU7200091827",
        engineNo: "N04C-UQ-991823",
        brand: "Hino",
        model: "300 Series Heavy Dumptruck",
        yearModel: "2020",
        vehicleType: "Heavy Equipment / Utility",
        fuelType: "Diesel",
        color: "Blue",
        officeId: peoId,
        assignedOffice: "Provincial Engineering Office (PEO)",
        ownershipType: "pgcn_owned" as const,
        status: "compliant_active" as const,
        odometerKm: 73500,
        fuelBalanceLiters: "90.0",
        dateAcquired: "2020-11-10",
        reg: {
          orNo: "OR-2026-LTO-005104",
          crNo: "CR-2020-CN-0051",
          mvFileNo: "1301-0000051041",
          emissionOrNo: "CEC-2026-00510",
          dvNo: "DV-2026-04-0019",
          checkNo: "LBP-0099182",
          amount: "₱9,200.00",
          dateReg: "2026-04-12",
          expiry: "2027-04-12",
          status: "valid" as const,
          remarks: "Heavy provincial road maintenance unit.",
        },
        ins: {
          policyNo: "GSIS-MV-2026-005104",
          cocNo: "COC-2026-00510",
          gsisOrNo: "GSIS-OR-2026-00510",
          dvNo: "DV-2026-04-0020",
          checkNo: "LBP-0099183",
          amount: "₱26,800.00",
          dateIns: "2026-04-12",
          expiry: "2027-04-12",
          status: "valid" as const,
          remarks: "Heavy utility insurance cover active.",
        },
      },
      {
        plateNo: "SEB-7712",
        chassisNo: "PABLS40019283719",
        engineNo: "4N14-T-881920",
        brand: "Mitsubishi",
        model: "L300 FB Exceed",
        yearModel: "2022",
        vehicleType: "Multi-Purpose Vehicle (MPV)",
        fuelType: "Diesel",
        color: "Polar White",
        officeId: provetId,
        assignedOffice: "Provincial Veterinary Office (ProVet)",
        ownershipType: "pgcn_owned" as const,
        status: "compliant_active" as const,
        odometerKm: 31200,
        fuelBalanceLiters: "30.0",
        dateAcquired: "2022-02-14",
        reg: {
          orNo: "OR-2026-LTO-007712",
          crNo: "CR-2022-CN-0077",
          mvFileNo: "1301-0000077121",
          emissionOrNo: "CEC-2026-00771",
          dvNo: "DV-2026-02-0088",
          checkNo: "LBP-0091244",
          amount: "₱4,500.00",
          dateReg: "2026-02-28",
          expiry: "2027-02-28",
          status: "valid" as const,
          remarks: "Veterinary field operations unit.",
        },
        ins: {
          policyNo: "GSIS-MV-2026-007712",
          cocNo: "COC-2026-00771",
          gsisOrNo: "GSIS-OR-2026-00771",
          dvNo: "DV-2026-02-0089",
          checkNo: "LBP-0091245",
          amount: "₱13,200.00",
          dateIns: "2026-02-28",
          expiry: "2027-02-28",
          status: "valid" as const,
          remarks: "Standard utility policy active.",
        },
      },
    ];

    const vehicleIdMap = new Map<string, number>();
    const insuranceIdMap = new Map<string, number>();

    for (const item of VEHICLES_DATA) {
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
        officeId: item.officeId,
        assignedOffice: item.assignedOffice,
        ownershipType: item.ownershipType,
        status: item.status,
        odometerKm: item.odometerKm,
        fuelBalanceLiters: item.fuelBalanceLiters,
        dateAcquired: new Date(item.dateAcquired),
      });

      const vehicleId = (vResult as any).insertId;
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

      insuranceIdMap.set(item.plateNo, (insResult as any).insertId);
    }

    console.log(`Successfully seeded ${VEHICLES_DATA.length} fleet vehicles, LTO records, and GSIS policies.`);

    // Seed Incident Reports
    const INCIDENTS_DATA = [
      {
        incidentNumber: "INC-2026-001",
        vehiclePlate: "SFK-9012",
        driverName: "Roberto Mendoza",
        reportedBy: "System Administrator",
        incidentDate: "2026-10-04",
        incidentTime: "09:30 AM",
        location: "Maharlika Highway, Brgy. Dogongan, Daet, Camarines Norte",
        incidentType: "Fender Bender / Side Swipe",
        severity: "minor" as const,
        description:
          "Minor side swipe collision with concrete roadside barrier during civil works drainage inspection. Scratches on right rear fender.",
        status: "for_gsis_approval" as const,
      },
      {
        incidentNumber: "INC-2026-002",
        vehiclePlate: "SLR-4019",
        driverName: "Danilo C. Navarro",
        reportedBy: "Gabriel R. de la Cruz (IRP Officer)",
        incidentDate: "2026-09-22",
        incidentTime: "02:15 PM",
        location: "Provincial Road, Brgy. Tulay na Lupa, Labo, Camarines Norte",
        incidentType: "Road Debris & Front Bumper Damage",
        severity: "moderate" as const,
        description:
          "Heavy road debris struck lower front bumper and punctured auxiliary radiator during agricultural field survey in Labo.",
        status: "under_repair" as const,
        gsisApprovalDate: "2026-10-02",
        gsisFundAmount: "₱38,500.00",
        gsisCheckOrNo: "GSIS-CHK-2026-00812",
        gsisRemarks: "Insurance claim approved for radiator assembly replacement and front bumper fabrication.",
        repairShop: "Camarines Motorpool & Collision Center",
      },
      {
        incidentNumber: "INC-2026-003",
        vehiclePlate: "SAB-3412",
        driverName: "Danilo C. Navarro",
        reportedBy: "System Administrator",
        incidentDate: "2026-08-15",
        incidentTime: "11:45 AM",
        location: "Vinzons Municipal Boundary, Camarines Norte",
        incidentType: "Windshield & Side Mirror Impact",
        severity: "minor" as const,
        description:
          "Loose gravel from passing heavy dump truck fractured passenger-side windshield and detached right side mirror.",
        status: "repaired" as const,
        gsisApprovalDate: "2026-08-25",
        gsisFundAmount: "₱22,000.00",
        gsisCheckOrNo: "GSIS-CHK-2026-00591",
        gsisRemarks: "Approved for full OEM laminated windshield and powered side mirror unit.",
        repairedDate: "2026-09-08",
        repairShop: "Daet Auto Precision & Body Works",
        repairCost: "₱21,800.00",
        repairInvoiceNo: "OR-DAP-2026-0418",
        resolutionRemarks:
          "OEM windshield and side mirror installed. Quality inspection passed and vehicle certified fully roadworthy.",
      },
      {
        incidentNumber: "INC-2026-004",
        vehiclePlate: "SGE-5510",
        driverName: "Eduardo Santos",
        reportedBy: "Gabriel R. de la Cruz (IRP Officer)",
        incidentDate: "2026-07-10",
        incidentTime: "04:30 PM",
        location: "Capalonga Provincial Highway, Camarines Norte",
        incidentType: "Tire Blowout & Rim Deformation",
        severity: "minor" as const,
        description:
          "Dual rear tire blowout and rim deformation after hitting deep submerged pothole during disaster relief evacuation mission.",
        status: "closed" as const,
        gsisApprovalDate: "2026-07-18",
        gsisFundAmount: "₱18,000.00",
        gsisCheckOrNo: "GSIS-CHK-2026-00392",
        gsisRemarks: "Approved for heavy-duty commercial bus tire and steel rim replacement.",
        repairedDate: "2026-07-25",
        repairShop: "Camarines Motorpool & Collision Center",
        repairCost: "₱17,500.00",
        repairInvoiceNo: "OR-CMC-2026-0199",
        resolutionRemarks: "Tire and rim replaced and aligned. Liquidation voucher verified and closed.",
      },
    ];

    for (const inc of INCIDENTS_DATA) {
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

    console.log(`Seeded ${INCIDENTS_DATA.length} incident reports across workflow stages.`);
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
