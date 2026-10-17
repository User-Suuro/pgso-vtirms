import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

const host = process.env.SQL_SERVER || "127.0.0.1";
const port = Number(process.env.SQL_PORT || "3306");
const user = process.env.SQL_USER || "root";
const password = process.env.SQL_PASS || "";
const database = process.env.SQL_DB || "pgso_vtirms";

async function seedDummyData() {
  console.log(`Connecting to ${database} on ${host}:${port}...`);
  const connection = await mysql.createConnection({ host, port, user, password, database });

  try {
    // 1. Fetch available offices to link vehicles
    const [offices]: any = await connection.query("SELECT id, office_name, short_code FROM offices");
    const officeByCode = new Map<string, number>();
    for (const off of offices) {
      if (off.short_code) {
        officeByCode.set(off.short_code, off.id);
      }
      if (off.office_name) {
        officeByCode.set(off.office_name, off.id);
      }
    }

    const pgoId = officeByCode.get("PGO") || offices[0]?.id;
    const peoId = officeByCode.get("PEO") || offices[0]?.id;
    const phoId = officeByCode.get("PHO") || offices[0]?.id;
    const opagId = officeByCode.get("OPAg") || offices[0]?.id;
    const pdrrmoId = officeByCode.get("PDRRMO") || offices[0]?.id;
    const provetId = officeByCode.get("ProVet") || offices[0]?.id;

    // 2. Ensure driver users have realistic duty statuses
    console.log("Updating driver duty statuses...");
    await connection.query(
      `UPDATE users SET duty_status = 'on_duty', is_active = 1 WHERE employee_id IN ('DRV-2024-001', 'PGSO-DRV-009', 'DRV-2024-002')`
    );
    await connection.query(
      `UPDATE users SET duty_status = 'standby', is_active = 1 WHERE employee_id IN ('DRV-2024-003', 'DRV-2024-004')`
    );
    await connection.query(
      `UPDATE users SET duty_status = 'on_leave', is_active = 0, leave_purpose = 'Official Paternity Leave', leave_start_date = '2026-10-12', leave_return_date = '2026-10-23' WHERE employee_id = 'DRV-TEST-1329'`
    );

    // 3. Vehicles seed definition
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
        ownershipType: "pgcn_owned",
        status: "compliant_active",
        odometerKm: 24150,
        fuelBalanceLiters: "45.0",
        dateAcquired: "2023-01-15",
        // LTO Registration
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
          status: "valid",
          remarks: "Annual registration renewed and validated with LTO Daet District.",
        },
        // GSIS Insurance
        ins: {
          policyNo: "GSIS-MV-2026-004128",
          cocNo: "COC-2026-00918",
          gsisOrNo: "GSIS-OR-2026-00192",
          dvNo: "DV-2026-01-0093",
          checkNo: "LBP-0091824",
          amount: "₱14,850.00",
          dateIns: "2026-02-10",
          expiry: "2027-02-10",
          status: "valid",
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
        ownershipType: "pgcn_owned",
        status: "compliant_active",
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
          status: "valid",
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
          status: "valid",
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
        ownershipType: "pgcn_owned",
        status: "compliant_active",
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
          status: "valid",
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
          status: "valid",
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
        ownershipType: "pgcn_owned",
        status: "expiring_soon",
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
          status: "expiring_soon",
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
          status: "expiring_soon",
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
        ownershipType: "pgcn_owned",
        status: "expiring_soon",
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
          status: "expiring_soon",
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
          status: "expiring_soon",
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
        ownershipType: "pgcn_owned",
        status: "compliant_active",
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
          status: "valid",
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
          status: "valid",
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
        ownershipType: "donated",
        status: "under_repair",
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
          status: "expired",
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
          status: "expired",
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
        ownershipType: "pgcn_owned",
        status: "compliant_active",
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
          status: "valid",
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
          status: "valid",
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
        ownershipType: "pgcn_owned",
        status: "compliant_active",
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
          status: "valid",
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
          status: "valid",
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
        ownershipType: "pgcn_owned",
        status: "compliant_active",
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
          status: "valid",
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
          status: "valid",
          remarks: "Standard utility policy active.",
        },
      },
    ];

    console.log(`Seeding ${VEHICLES_DATA.length} fleet vehicles...`);
    const vehicleIdMap = new Map<string, number>();
    const insuranceIdMap = new Map<string, number>();

    for (const item of VEHICLES_DATA) {
      // Check if vehicle plate already exists
      const [existing]: any = await connection.query("SELECT id FROM vehicles WHERE plate_no = ?", [
        item.plateNo,
      ]);

      let vehicleId: number;
      if (existing.length > 0) {
        vehicleId = existing[0].id;
        console.log(`  = Vehicle ${item.plateNo} already exists (id: ${vehicleId})`);
      } else {
        const [result]: any = await connection.query(
          `INSERT INTO vehicles (plate_no, chassis_no, engine_no, brand, model, year_model, vehicle_type, fuel_type, color, office_id, assigned_office, ownership_type, status, odometer_km, fuel_balance_liters, date_acquired, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            item.plateNo,
            item.chassisNo,
            item.engineNo,
            item.brand,
            item.model,
            item.yearModel,
            item.vehicleType,
            item.fuelType,
            item.color,
            item.officeId,
            item.assignedOffice,
            item.ownershipType,
            item.status,
            item.odometerKm,
            item.fuelBalanceLiters,
            item.dateAcquired,
          ]
        );
        vehicleId = result.insertId;
        console.log(`  + Seeded vehicle ${item.plateNo} (${item.model}) [id: ${vehicleId}]`);
      }

      vehicleIdMap.set(item.plateNo, vehicleId);

      // Check/Insert LTO Registration
      const [existingReg]: any = await connection.query(
        "SELECT id FROM registrations WHERE vehicle_id = ?",
        [vehicleId]
      );
      if (existingReg.length === 0 && item.reg) {
        await connection.query(
          `INSERT INTO registrations (vehicle_id, registration_or_no, cr_no, mv_file_no, emission_or_no, disbursement_voucher_no, check_no, lto_amount, date_registered, expiry_date, document_status, status, remarks, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'complete', ?, ?, NOW(), NOW())`,
          [
            vehicleId,
            item.reg.orNo,
            item.reg.crNo,
            item.reg.mvFileNo,
            item.reg.emissionOrNo,
            item.reg.dvNo,
            item.reg.checkNo,
            item.reg.amount,
            item.reg.dateReg,
            item.reg.expiry,
            item.reg.status,
            item.reg.remarks,
          ]
        );
        console.log(`    + Seeded registration for ${item.plateNo} (status: ${item.reg.status})`);
      }

      // Check/Insert GSIS Insurance
      const [existingIns]: any = await connection.query(
        "SELECT id FROM insurances WHERE vehicle_id = ?",
        [vehicleId]
      );
      let insuranceId: number;
      if (existingIns.length === 0 && item.ins) {
        const [insResult]: any = await connection.query(
          `INSERT INTO insurances (vehicle_id, policy_no, coc_no, gsis_or_no, disbursement_voucher_no, check_no, gsis_amount, date_insured, expiry_date, document_status, status, remarks, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'complete', ?, ?, NOW(), NOW())`,
          [
            vehicleId,
            item.ins.policyNo,
            item.ins.cocNo,
            item.ins.gsisOrNo,
            item.ins.dvNo,
            item.ins.checkNo,
            item.ins.amount,
            item.ins.dateIns,
            item.ins.expiry,
            item.ins.status,
            item.ins.remarks,
          ]
        );
        insuranceId = insResult.insertId;
        console.log(`    + Seeded insurance for ${item.plateNo} (policy: ${item.ins.policyNo})`);
      } else {
        insuranceId = existingIns[0]?.id;
      }

      if (insuranceId) {
        insuranceIdMap.set(item.plateNo, insuranceId);
      }
    }

    // 4. Seed realistic incident reports
    console.log("Seeding Incident Reports...");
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
        severity: "minor",
        description:
          "Minor side swipe collision with concrete roadside barrier during civil works drainage inspection. Scratches on right rear fender.",
        status: "for_gsis_approval",
        gsisApprovalDate: null,
        gsisFundAmount: null,
        gsisCheckOrNo: null,
        gsisRemarks: null,
        repairedDate: null,
        repairShop: null,
        repairCost: null,
        repairInvoiceNo: null,
        resolutionRemarks: null,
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
        severity: "moderate",
        description:
          "Heavy road debris struck lower front bumper and punctured auxiliary radiator during agricultural field survey in Labo.",
        status: "under_repair",
        gsisApprovalDate: "2026-10-02",
        gsisFundAmount: "₱38,500.00",
        gsisCheckOrNo: "GSIS-CHK-2026-00812",
        gsisRemarks:
          "Insurance claim approved for radiator assembly replacement and front bumper fabrication.",
        repairedDate: null,
        repairShop: "Camarines Motorpool & Collision Center",
        repairCost: null,
        repairInvoiceNo: null,
        resolutionRemarks: null,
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
        severity: "minor",
        description:
          "Loose gravel from passing heavy dump truck fractured passenger-side windshield and detached right side mirror.",
        status: "repaired",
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
        severity: "minor",
        description:
          "Dual rear tire blowout and rim deformation after hitting deep submerged pothole during disaster relief evacuation mission.",
        status: "closed",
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
      const [existingInc]: any = await connection.query(
        "SELECT id FROM incident_reports WHERE incident_number = ?",
        [inc.incidentNumber]
      );

      const vehicleId = vehicleIdMap.get(inc.vehiclePlate);
      const insuranceId = insuranceIdMap.get(inc.vehiclePlate) || null;

      if (!vehicleId) {
        console.warn(`Could not find vehicle ${inc.vehiclePlate} for incident ${inc.incidentNumber}`);
        continue;
      }

      if (existingInc.length === 0) {
        await connection.query(
          `INSERT INTO incident_reports (incident_number, vehicle_id, insurance_id, driver_name, reported_by, incident_date, incident_time, location, incident_type, severity, description, status, gsis_approval_date, gsis_fund_amount, gsis_check_or_no, gsis_remarks, repaired_date, repair_shop, repair_cost, repair_invoice_no, resolution_remarks, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            inc.incidentNumber,
            vehicleId,
            insuranceId,
            inc.driverName,
            inc.reportedBy,
            inc.incidentDate,
            inc.incidentTime,
            inc.location,
            inc.incidentType,
            inc.severity,
            inc.description,
            inc.status,
            inc.gsisApprovalDate,
            inc.gsisFundAmount,
            inc.gsisCheckOrNo,
            inc.gsisRemarks,
            inc.repairedDate,
            inc.repairShop,
            inc.repairCost,
            inc.repairInvoiceNo,
            inc.resolutionRemarks,
          ]
        );
        console.log(`  + Seeded incident ${inc.incidentNumber} (${inc.status})`);
      } else {
        console.log(`  = Incident ${inc.incidentNumber} already present.`);
      }
    }

    console.log("=== Dummy data seeding successfully completed! ===");
  } finally {
    await connection.end();
  }
}

seedDummyData().catch((err) => {
  console.error("Seeding dummy data failed:", err);
  process.exit(1);
});
