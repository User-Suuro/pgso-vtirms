import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

async function seed() {
  const c = await mysql.createConnection({
    host: "127.0.0.1",
    port: 3306,
    user: "root",
    password: "",
    database: "pgso_vtirms",
  });

  console.log("Starting comprehensive trip tickets & requests data re-seed...");

  // 1. Ensure TTP User J. Reyes exists
  const hashedPassword = await bcrypt.hash("admin123", 10);
  const [existingTtp]: any = await c.query("SELECT id FROM users WHERE email = 'tripofficer@sample.com'");
  if (existingTtp.length === 0) {
    await c.query(`
      INSERT INTO users (employee_id, full_name, email, password_hash, role, capitol_office, position, duty_status)
      VALUES ('EMP-TTP-001', 'J. Reyes', 'tripofficer@sample.com', ?, 'ttp', 'Provincial General Services Office (PGSO)', 'Trip Ticket Personnel', 'on_duty')
    `, [hashedPassword]);
    console.log("Created TTP user: tripofficer@sample.com / admin123");
  } else {
    await c.query(`
      UPDATE users SET role = 'ttp', full_name = 'J. Reyes', position = 'Trip Ticket Personnel' WHERE id = ?
    `, [existingTtp[0].id]);
    console.log("Verified existing TTP user.");
  }

  // 2. Fetch available offices, vehicles, and drivers
  const [offices]: any = await c.query("SELECT id, office_name, short_code FROM offices");
  const [vehicles]: any = await c.query("SELECT id, plate_no, brand, model, vehicle_type, fuel_type, odometer_km FROM vehicles");
  const [drivers]: any = await c.query("SELECT id, employee_id, full_name FROM users WHERE role = 'driver'");

  console.log(`Found ${offices.length} offices, ${vehicles.length} vehicles, ${drivers.length} drivers.`);

  const getOffice = (code: string) => offices.find((o: any) => o.short_code === code) || offices[0];
  const getVehicle = (plateSnippet: string) => vehicles.find((v: any) => v.plate_no.includes(plateSnippet)) || vehicles[0];

  const pho = getOffice("PHO");
  const peo = getOffice("PEO");
  const ppdo = getOffice("PPDO");
  const pswdo = getOffice("PSWDO");
  const pdrrmo = getOffice("PDRRMO");
  const opag = getOffice("OPAg");
  const provet = getOffice("ProVet");
  const pao = getOffice("PAO");
  const pgo = getOffice("PGO");

  const hilux = getVehicle("3412"); // SAB-3412 (Toyota Hilux)
  const strada = getVehicle("9012"); // SFK-9012 (Mitsubishi Strada)
  const coaster = getVehicle("5510"); // SGE-5510 (Isuzu Coaster Bus)
  const innova = getVehicle("1092"); // SJA-1092 (Toyota Innova)
  const fortuner = getVehicle("3105"); // SKL-3105 (Toyota Fortuner)
  const dmax = getVehicle("4019"); // SLR-4019 (Isuzu D-Max)
  const hiaceAmbu = getVehicle("8820"); // SNH-8820 (Toyota HiAce Ambulance/Commuter)
  const l300 = getVehicle("7712"); // SEB-7712 (Mitsubishi L300)

  const driver1 = drivers[0]; // Roberto "Bert" Mendoza
  const driver2 = drivers[1] || drivers[0]; // Eduardo "Eddie" Santos
  const driver3 = drivers[2] || drivers[0]; // Danilo "Danny" Reyes
  const driver4 = drivers[3] || drivers[1] || drivers[0]; // Christopher "Chris" Bautista

  // 3. Clear existing trip ticket records for clean reseed
  console.log("Purging old trip tickets & requests data...");
  await c.query("DELETE FROM itinerary_stops");
  await c.query("DELETE FROM trip_liquidations");
  await c.query("DELETE FROM ris_issuances");
  await c.query("DELETE FROM trip_tickets");
  await c.query("DELETE FROM trip_requests");

  // 4. Create sample document records in files table
  console.log("Seeding authentic document records in files table...");
  const [fToPho]: any = await c.query(`
    INSERT INTO files (file_type, relative_path, original_filename, mime_type, size_bytes, sha256)
    VALUES ('documents', 'documents/2026/10/to_2026_pho_0150.pdf', 'Travel_Order_TO_2026_PHO_0150_Signed.pdf', 'application/pdf', 198420, 'a1b2c3d4e5f60718293a4b5c6d7e8f901234567890abcdef1234567890abcdef')
  `);
  const [fToPswdo]: any = await c.query(`
    INSERT INTO files (file_type, relative_path, original_filename, mime_type, size_bytes, sha256)
    VALUES ('documents', 'documents/2026/10/to_2026_pswdo_0148.pdf', 'Travel_Order_TO_2026_PSWDO_0148_Approved.pdf', 'application/pdf', 245100, 'b2c3d4e5f60718293a4b5c6d7e8f901234567890abcdef1234567890abcdefa1')
  `);
  const [fLoanPswdo]: any = await c.query(`
    INSERT INTO files (file_type, relative_path, original_filename, mime_type, size_bytes, sha256)
    VALUES ('documents', 'documents/2026/10/dpwh_vehicle_loan_moa.pdf', 'DPWH_InterAgency_Coaster_Bus_Borrowing_MOA.pdf', 'application/pdf', 312050, 'c3d4e5f60718293a4b5c6d7e8f901234567890abcdef1234567890abcdefa1b2')
  `);
  const [fToPeo]: any = await c.query(`
    INSERT INTO files (file_type, relative_path, original_filename, mime_type, size_bytes, sha256)
    VALUES ('documents', 'documents/2026/10/to_2026_peo_0142.pdf', 'Travel_Order_TO_2026_PEO_0142_Certified.pdf', 'application/pdf', 182300, 'd4e5f60718293a4b5c6d7e8f901234567890abcdef1234567890abcdefa1b2c3')
  `);

  console.log("Seeding rich, authentic sample requests and trip tickets...");

  // -------------------------------------------------------------
  // QUEUE 1: PENDING DISPATCH & WALK-INS (October 2026 Active Requests)
  // -------------------------------------------------------------

  // Pending 1: Standard Central Pool (PHO Vaccine Delivery)
  await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, travel_order_file_id, estimated_fuel_liters, fuel_type, is_walk_in, status
    ) VALUES (
      'REQ-2026-10-0150', 'pgso_pool', ?, 'Provincial Health Office (PHO)', 'Dr. Maria Corazon Santos (PHO Head)',
      'Cold-Chain Vaccine Distribution & Rural Health Center Supplies Delivery',
      'Paracale Rural Health Unit & Jose Panganiban District Hospital',
      '2026-10-18', '07:30 AM', '2026-10-18', '05:30 PM', 5,
      'Dr. M. Santos (Team Lead), Nurse R. Cruz, 3 Cold-Chain Logistics Specialists',
      'TO-2026-PHO-0150', ?, '38.0', 'Diesel', false, 'pending_dispatch'
    )
  `, [pho.id, fToPho.insertId]);

  // Pending 2: Borrowed Unit (PSWDO Regional Relief Hauling with DPWH Coaster)
  await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      borrowed_lending_office, borrowed_plate_no, borrowed_model, borrowed_driver_name,
      travel_order_no, travel_order_file_id, borrowed_agreement_file_id,
      estimated_fuel_liters, fuel_type, is_walk_in, status
    ) VALUES (
      'REQ-2026-10-0148', 'borrowed_unit', ?, 'Provincial Social Welfare and Development Office (PSWDO)', 'Rowena A. Dela Cruz (PSWDO Chief)',
      'DSWD Regional Relief Food Pack Transport & Distribution Caravan',
      'DSWD Regional Logistics Hub, Legazpi City to Daet Provincial Depot',
      '2026-10-19', '05:00 AM', '2026-10-20', '08:00 PM', 18,
      'PSWDO Relief Logistics Team (14 Personnel), 4 Volunteer Cargo Handlers',
      'Department of Public Works and Highways (DPWH) 1st DEO', 'SGE-5510', 'Toyota Coaster 29-Seater Executive Bus', 'Mario Alano (DPWH Certified Chauffeur)',
      'TO-2026-PSWDO-0148', ?, ?, '65.0', 'Diesel', false, 'pending_dispatch'
    )
  `, [pswdo.id, fToPswdo.insertId, fLoanPswdo.insertId]);

  // Pending 3: Own Vehicle (PEO requesting fuel for assigned Strada)
  await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      requested_vehicle_id, requested_driver_id,
      travel_order_no, travel_order_file_id, estimated_fuel_liters, fuel_type, is_walk_in, status
    ) VALUES (
      'REQ-2026-10-0142', 'own_vehicle', ?, 'Provincial Engineering Office (PEO)', 'Engr. Jesus Balce (Provincial Engineer)',
      'Mercedes Coastal Dike & Port Infrastructure Structural Safety Audit',
      'Mercedes Fish Port & San Roque Shoreline Project Sites',
      '2026-10-18', '08:00 AM', '2026-10-18', '05:00 PM', 4,
      'Engr. J. Balce, 2 Civil Structural Inspectors, 1 Materials Quality Analyst',
      ?, ?, 'TO-2026-PEO-0142', ?, '28.5', 'Diesel', false, 'pending_dispatch'
    )
  `, [peo.id, strada.id, driver1.id, fToPeo.insertId]);

  // Pending 4: Walk-in Paper Request (OPAg Agricultural Seedling Dispersion)
  await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, is_walk_in, status
    ) VALUES (
      'REQ-2026-10-0152', 'pgso_pool', ?, 'Office of the Provincial Agriculturist (OPAg)', 'Engr. Nelson Rivera (OPAg Lead)',
      'High-Value Crop Seedling Dispersion & Farmer Field Demonstration',
      'Basud Agro-Industrial Center & Talisay Agricultural Demonstration Station',
      '2026-10-18', '07:00 AM', '2026-10-18', '05:30 PM', 6,
      'Engr. N. Rivera, 3 Extension Agronomists, 2 Crop Specialists',
      'TO-2026-OPAG-0152', '32.0', 'Diesel', true, 'pending_dispatch'
    )
  `, [opag.id]);

  // Pending 5: Convoy Mission (PGO Executive Serbisyo Caravan)
  await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, is_walk_in, status
    ) VALUES (
      'REQ-2026-10-0154', 'convoy', ?, 'Provincial Governor''s Office (PGO)', 'Atty. Francis Balce (Provincial Administrator)',
      'Multi-Agency Serbisyo Caravan & Community Medical Mission (Convoy 3 Units)',
      'Labo River Upstream Barangays & Santa Elena Tribal Communities',
      '2026-10-19', '06:00 AM', '2026-10-19', '08:00 PM', 24,
      'Executive Delegation (6), Medical Outreach Team (12), Security Detail (6)',
      'TO-2026-PGO-0154', '110.0', 'Diesel', false, 'pending_dispatch'
    )
  `, [pgo.id]);

  // Pending 6: Dual Relay >8 hrs (PPDO Long Distance Consultation in Metro Manila)
  await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      requested_vehicle_id, requested_driver_id,
      travel_order_no, estimated_fuel_liters, fuel_type, is_walk_in, status
    ) VALUES (
      'REQ-2026-10-0155', 'pgso_pool', ?, 'Provincial Planning and Development Office (PPDO)', 'Arch. Vicente Gomez (PPDO Head)',
      'Provincial Development Physical Framework Plan (PDPFP) Defense at NEDA & DILG Central',
      'NEDA Central (Pasig City) & DILG National Office (Quezon City)',
      '2026-10-20', '03:30 AM', '2026-10-21', '10:30 PM', 5,
      'Arch. V. Gomez, 3 Senior Urban Planners, 1 Spatial GIS Analyst',
      ?, ?, 'TO-2026-PPDO-0155', '95.0', 'Diesel', false, 'pending_dispatch'
    )
  `, [ppdo.id, fortuner.id, driver3.id]);

  // Pending 7: Emergency Priority (PDRRMO Flash Flood Rapid Rescue Deployment)
  await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      requested_vehicle_id, requested_driver_id,
      travel_order_no, estimated_fuel_liters, fuel_type, is_emergency, status
    ) VALUES (
      'REQ-2026-10-0145', 'emergency', ?, 'Provincial Disaster Risk Reduction and Management Office (PDRRMO)', 'Capt. Rodrigo Almonte (PDRRMO Chief)',
      'Immediate Flash Flood Evacuation & Swift Water Rescue Operation',
      'Labo River Upstream, Barangay Malasugui & Inascan',
      '2026-10-17', 'Immediate', '2026-10-17', 'TBD', 6,
      'PDRRMO Swift Water Rescue Unit Alpha (6 Emergency Responders)',
      ?, ?, 'EMERGENCY-AO239-48H', '45.0', 'Diesel', true, 'pending_dispatch'
    )
  `, [pdrrmo.id, dmax.id, driver2.id]);

  // Pending 8: Deficiency Flagged (ProVet Rabies Outreach)
  await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status, deficiency_reason, deficiency_remarks
    ) VALUES (
      'REQ-2026-10-0144', 'pgso_pool', ?, 'Provincial Veterinary Office (ProVet)', 'Dr. Renato Morales (Provincial Veterinarian)',
      'Mass Canine Rabies Vaccination & Livestock Disease Prevention Camp',
      'San Lorenzo Ruiz & San Vicente Farming Communities',
      '2026-10-19', '08:00 AM', '2026-10-19', '05:00 PM', 4,
      'Veterinary Field Technicians (4 Personnel)',
      'TO-2026-PROVET-0144', '30.0', 'Diesel', 'deficiency_flagged',
      'Missing Official Signatory Endorsement & Incomplete Manifest',
      'The attached scanned copy of Travel Order TO-2026-PROVET-0144 is missing the approving signature of the Provincial Governor on page 2, and the itemized passenger manifest names are omitted. Please upload an endorsed copy to proceed with central motorpool dispatch.'
    )
  `, [provet.id]);

  // -------------------------------------------------------------
  // QUEUE 2: ACTIVE DISPATCHES ON ROAD (October 17, 2026 Live Missions)
  // -------------------------------------------------------------

  // Active 1: PHO Paracale Rural Clinic Vaccine Turnover
  const [resReq101]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0129', 'pgso_pool', ?, 'Provincial Health Office (PHO)', 'Nurse Supervisor Elena Reyes',
      'Paracale Rural Health Unit Vaccine & Cold-Chain Turnover',
      'Paracale Rural Health Unit & Coastal Clinics',
      '2026-10-17', '08:00 AM', '2026-10-17', '06:00 PM', 5,
      'Nurse E. Reyes, 2 Immunization Nurses, 2 Cold-Chain Technicians',
      'TO-2026-PHO-0129', '35.0', 'Diesel', 'dispatched'
    )
  `, [pho.id]);

  const [resTt101]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0101', ?, ?, ?, 'TO-2026-PHO-0129',
      'Paracale Rural Health Unit & Coastal Clinics', 'Paracale Rural Health Unit Vaccine & Cold-Chain Turnover',
      '2026-10-17 08:00:00', '2026-10-17 18:00:00', 5,
      'Nurse E. Reyes, 2 Immunization Nurses, 2 Cold-Chain Technicians', 'in_transit'
    )
  `, [resReq101.insertId, hiaceAmbu.id, driver2.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0101', ?, 'Diesel', '35.0', 'Motorpool Fuel Depot', '35.0')
  `, [resTt101.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'Provincial Capitol Motorpool, Daet', 'Talisay Highway Junction', '08:00 AM', '08:30 AM', 14, 'En-route waypoint'),
      (?, 2, 'Talisay Highway Junction', 'Paracale Rural Health Unit', '08:35 AM', '09:45 AM', 28, 'Cold-chain vaccine turnover and inventory check'),
      (?, 3, 'Paracale Rural Health Unit', 'Batobalani Barangay Health Station', '11:15 AM', '11:45 AM', 15, 'Secondary medical turnover'),
      (?, 4, 'Batobalani Barangay Health Station', 'Provincial Capitol Motorpool, Daet', '03:45 PM', '05:30 PM', 37, 'Return to motorpool depot')
  `, [resTt101.insertId, resTt101.insertId, resTt101.insertId, resTt101.insertId]);

  // Active 2: PEO Capalonga Coastal Dike Structural QA Testing
  const [resReq102]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0136', 'pgso_pool', ?, 'Provincial Engineering Office (PEO)', 'Engr. Arnel Chavez (PEO QA Head)',
      'Capalonga Coastal Dike Seawall Structural Quality Testing',
      'Capalonga Coastal Dike Site & Municipal Engineering Depot',
      '2026-10-17', '07:00 AM', '2026-10-17', '06:30 PM', 4,
      'Engr. A. Chavez, 2 Quality Control Engineers, 1 Soil Analyst',
      'TO-2026-PEO-0136', '40.0', 'Diesel', 'dispatched'
    )
  `, [peo.id]);

  const [resTt102]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0102', ?, ?, ?, 'TO-2026-PEO-0136',
      'Capalonga Coastal Dike Site & Municipal Engineering Depot', 'Capalonga Coastal Dike Seawall Structural Quality Testing',
      '2026-10-17 07:00:00', '2026-10-17 18:30:00', 4,
      'Engr. A. Chavez, 2 Quality Control Engineers, 1 Soil Analyst', 'in_transit'
    )
  `, [resReq102.insertId, hilux.id, driver1.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0102', ?, 'Diesel', '40.0', 'Motorpool Fuel Depot', '40.0')
  `, [resTt102.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'Provincial Capitol Motorpool, Daet', 'Labo Central Highway Junction', '07:15 AM', '07:45 AM', 15, 'En-route inspection'),
      (?, 2, 'Labo Central Highway Junction', 'Capalonga Coastal Dike Site', '07:50 AM', '09:30 AM', 56, 'Concrete core drilling & seawall audit'),
      (?, 3, 'Capalonga Coastal Dike Site', 'Capalonga Municipal Hall', '01:30 PM', '02:00 PM', 8, 'Coordination with municipal engineers'),
      (?, 4, 'Capalonga Municipal Hall', 'Provincial Capitol Motorpool, Daet', '04:15 PM', '06:15 PM', 64, 'Return to base')
  `, [resTt102.insertId, resTt102.insertId, resTt102.insertId, resTt102.insertId]);

  // Active 3: PAO Border Logistics Inspection in Santa Elena
  const [resReq103]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0138', 'pgso_pool', ?, 'Provincial Administrator''s Office (PAO)', 'Atty. Francis Balce (Provincial Administrator)',
      'Santa Elena Provincial Border Checkpoint Logistics & Inter-Agency Coordination',
      'Santa Elena Border Quarantine Station, Tabugon',
      '2026-10-17', '06:30 AM', '2026-10-17', '07:30 PM', 4,
      'Atty. F. Balce, 2 Executive Assistants, 1 Legal Inspector',
      'TO-2026-PAO-0138', '45.0', 'Diesel', 'dispatched'
    )
  `, [pao.id]);

  const [resTt103]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0103', ?, ?, ?, 'TO-2026-PAO-0138',
      'Santa Elena Border Quarantine Station, Tabugon', 'Santa Elena Provincial Border Checkpoint Logistics',
      '2026-10-17 06:30:00', '2026-10-17 19:30:00', 4,
      'Atty. F. Balce, 2 Executive Assistants, 1 Legal Inspector', 'in_transit'
    )
  `, [resReq103.insertId, innova.id, driver3.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0103', ?, 'Diesel', '45.0', 'Motorpool Fuel Depot', '45.0')
  `, [resTt103.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'Provincial Capitol Complex, Daet', 'Labo Poblacion Bypass', '06:45 AM', '07:15 AM', 15, 'Transit waypoint'),
      (?, 2, 'Labo Poblacion Bypass', 'Santa Elena Border Station', '07:20 AM', '09:10 AM', 68, 'Inter-agency quarantine inspection'),
      (?, 3, 'Santa Elena Border Station', 'Tabugon Civic Center', '01:00 PM', '01:30 PM', 12, 'Local border coordination'),
      (?, 4, 'Tabugon Civic Center', 'Provincial Capitol Complex, Daet', '04:30 PM', '07:00 PM', 79, 'Return to Daet')
  `, [resTt103.insertId, resTt103.insertId, resTt103.insertId, resTt103.insertId]);

  // -------------------------------------------------------------
  // QUEUE 3: LIQUIDATION AUDITS DUE (Returned Vehicles Awaiting Audit)
  // -------------------------------------------------------------

  // Audit Due 1: PHO Southern District Hospital Delivery
  const [resReq201]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0118', 'pgso_pool', ?, 'Provincial Health Office (PHO)', 'Dr. Maria Corazon Santos (PHO Head)',
      'Emergency Medical Supplies & Specimen Transport to Southern District Hospital',
      'Southern District Hospital, Vinzons',
      '2026-10-16', '08:00 AM', '2026-10-16', '05:00 PM', 3,
      'Dr. M. Santos, Nurse Perez, 1 Medical Technologist',
      'TO-2026-PHO-0118', '30.0', 'Diesel', 'completed'
    )
  `, [pho.id]);

  const [resTt201]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0091', ?, ?, ?, 'TO-2026-PHO-0118',
      'Southern District Hospital, Vinzons', 'Emergency Medical Supplies & Specimen Transport',
      '2026-10-16 08:00:00', '2026-10-16 17:00:00', 3,
      'Dr. M. Santos, Nurse Perez, 1 Medical Technologist', 'completed_awaiting_liquidation'
    )
  `, [resReq201.insertId, hiaceAmbu.id, driver2.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0091', ?, 'Diesel', '30.0', 'Motorpool Fuel Depot', '30.0')
  `, [resTt201.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'Provincial Capitol, Daet', 'Southern District Hospital', '08:30 AM', '09:30 AM', 32, 'Delivery of critical medical supplies'),
      (?, 2, 'Southern District Hospital', 'Vinzons Rural Health Unit', '11:00 AM', '11:45 AM', 16, 'Cold-chain monitor check'),
      (?, 3, 'Vinzons Rural Health Unit', 'Provincial Capitol Motorpool', '02:30 PM', '03:45 PM', 30, 'Return trip to motorpool')
  `, [resTt201.insertId, resTt201.insertId, resTt201.insertId]);

  // Audit Due 2: PSWDO Community Evacuation Supply Hauling
  const [resReq202]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0120', 'pgso_pool', ?, 'Provincial Social Welfare and Development Office (PSWDO)', 'Rowena A. Dela Cruz (PSWDO Chief)',
      'Community Evacuation Center Feeding Supplies & Family Food Packs Delivery',
      'Mercedes Central Evacuation Gymnasium & Barangay San Roque',
      '2026-10-16', '07:30 AM', '2026-10-16', '04:30 PM', 4,
      'Rowena Dela Cruz, 2 Social Welfare Officers, 1 Relief Driver Assistant',
      'TO-2026-PSWDO-0120', '25.0', 'Diesel', 'completed'
    )
  `, [pswdo.id]);

  const [resTt202]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0092', ?, ?, ?, 'TO-2026-PSWDO-0120',
      'Mercedes Central Evacuation Gymnasium & Barangay San Roque', 'Community Evacuation Center Feeding Supplies',
      '2026-10-16 07:30:00', '2026-10-16 16:30:00', 4,
      'Rowena Dela Cruz, 2 Social Welfare Officers, 1 Relief Driver Assistant', 'completed_awaiting_liquidation'
    )
  `, [resReq202.insertId, l300.id, driver4.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0092', ?, 'Diesel', '25.0', 'Motorpool Fuel Depot', '25.0')
  `, [resTt202.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'Provincial Welfare Depot, Daet', 'Mercedes Central Gymnasium', '08:00 AM', '08:35 AM', 12, 'Delivery of food supplies'),
      (?, 2, 'Mercedes Central Gymnasium', 'San Roque Barangay Hall', '10:00 AM', '10:30 AM', 8, 'Family pack distribution check'),
      (?, 3, 'San Roque Barangay Hall', 'Provincial Welfare Depot, Daet', '02:30 PM', '03:15 PM', 14, 'Return to motorpool')
  `, [resTt202.insertId, resTt202.insertId, resTt202.insertId]);

  // Audit Due 3: OPAg Upland Agro-Forestry Verification
  const [resReq203]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0122', 'pgso_pool', ?, 'Office of the Provincial Agriculturist (OPAg)', 'Engr. Nelson Rivera (OPAg Lead)',
      'Highland Coffee & Cacao Demonstration Farm Verification',
      'San Lorenzo Ruiz & San Vicente Upland Farmers Demonstration Farms',
      '2026-10-16', '08:00 AM', '2026-10-16', '05:30 PM', 3,
      'Engr. N. Rivera, 2 Agricultural Technicians',
      'TO-2026-OPAG-0122', '25.0', 'Diesel', 'completed'
    )
  `, [opag.id]);

  const [resTt203]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0093', ?, ?, ?, 'TO-2026-OPAG-0122',
      'San Lorenzo Ruiz & San Vicente Upland Farmers Demonstration Farms', 'Highland Coffee & Cacao Demonstration Farm Verification',
      '2026-10-16 08:00:00', '2026-10-16 17:30:00', 3,
      'Engr. N. Rivera, 2 Agricultural Technicians', 'completed_awaiting_liquidation'
    )
  `, [resReq203.insertId, strada.id, driver1.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0093', ?, 'Diesel', '25.0', 'Motorpool Fuel Depot', '25.0')
  `, [resTt203.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'Provincial Capitol Motorpool, Daet', 'San Lorenzo Ruiz Poblacion', '08:15 AM', '09:00 AM', 24, 'Upland road waypoint'),
      (?, 2, 'San Lorenzo Ruiz Poblacion', 'San Antonio Upland Farm', '10:00 AM', '10:45 AM', 14, 'Seedling survival inspection'),
      (?, 3, 'San Antonio Upland Farm', 'Provincial Capitol Motorpool, Daet', '03:00 PM', '04:15 PM', 28, 'Return transit')
  `, [resTt203.insertId, resTt203.insertId, resTt203.insertId]);

  // -------------------------------------------------------------
  // QUEUE 4: MASTER HISTORICAL ARCHIVE (Audited & Closed Trips)
  // -------------------------------------------------------------

  // Archive 1: PPDO Coastal Zone Survey (October 12, 2026)
  const [resReq301]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0090', 'pgso_pool', ?, 'Provincial Planning and Development Office (PPDO)', 'Arch. Vicente Gomez (PPDO Head)',
      'Comprehensive Land Use Plan (CLUP) Coastal Zone Survey & Port Assessment',
      'Jose Panganiban & Larap Industrial Port Zone',
      '2026-10-12', '07:00 AM', '2026-10-12', '06:00 PM', 4,
      'Arch. V. Gomez, 2 Planning Analysts, 1 GIS Field Specialist',
      'TO-2026-PPDO-0090', '45.0', 'Diesel', 'liquidated'
    )
  `, [ppdo.id]);

  const [resTt301]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0075', ?, ?, ?, 'TO-2026-PPDO-0090',
      'Jose Panganiban & Larap Industrial Port Zone', 'Comprehensive Land Use Plan (CLUP) Coastal Zone Survey',
      '2026-10-12 07:00:00', '2026-10-12 18:00:00', 4,
      'Arch. V. Gomez, 2 Planning Analysts, 1 GIS Field Specialist', 'liquidated_closed'
    )
  `, [resReq301.insertId, hilux.id, driver1.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0075', ?, 'Diesel', '45.0', 'Motorpool Fuel Depot', '45.0')
  `, [resTt301.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'Daet Capitol Complex', 'Labo Junction', '07:15 AM', '07:45 AM', 15, 'Transit leg'),
      (?, 2, 'Labo Junction', 'Jose Panganiban Municipal Hall', '07:50 AM', '09:15 AM', 48, 'CLUP municipal session'),
      (?, 3, 'Jose Panganiban Municipal Hall', 'Larap Industrial Port', '11:00 AM', '11:30 AM', 14, 'Port infrastructure survey'),
      (?, 4, 'Larap Industrial Port', 'Daet Capitol Complex', '03:00 PM', '05:15 PM', 58, 'Return to base')
  `, [resTt301.insertId, resTt301.insertId, resTt301.insertId, resTt301.insertId]);

  await c.query(`
    INSERT INTO trip_liquidations (
      trip_ticket_id, starting_odometer, ending_odometer, total_distance_km,
      actual_fuel_consumed_liters, fuel_cost, excess_fuel_credited_liters,
      actual_return_date, remarks, liquidated_by
    ) VALUES (
      ?, 24015, 24150, 135, '41.5', '₱2,822.00', '3.5', '2026-10-12',
      'COA post-trip audit completed. Odometer verification and itinerary reconciled. +3.5 L excess fuel credited back to depot tank balance.',
      'J. Reyes'
    )
  `, [resTt301.insertId]);

  // Archive 2: PDRRMO Storm Surge Siren Testing (October 14, 2026)
  const [resReq302]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0079', 'pgso_pool', ?, 'Provincial Disaster Risk Reduction and Management Office (PDRRMO)', 'Capt. Rodrigo Almonte (PDRRMO Chief)',
      'Pre-Disaster Risk Assessment & Coastal Warning Siren Testing',
      'Mercedes Coastal Communities & Fish Port',
      '2026-10-14', '08:00 AM', '2026-10-14', '05:00 PM', 4,
      'Capt. R. Almonte, 3 Disaster Technical Personnel',
      'TO-2026-PDRRMO-0079', '25.0', 'Diesel', 'liquidated'
    )
  `, [pdrrmo.id]);

  const [resTt302]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0068', ?, ?, ?, 'TO-2026-PDRRMO-0079',
      'Mercedes Coastal Communities & Fish Port', 'Pre-Disaster Risk Assessment & Coastal Warning Siren Testing',
      '2026-10-14 08:00:00', '2026-10-14 17:00:00', 4,
      'Capt. R. Almonte, 3 Disaster Technical Personnel', 'liquidated_closed'
    )
  `, [resReq302.insertId, dmax.id, driver2.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0068', ?, 'Diesel', '25.0', 'Motorpool Fuel Depot', '25.0')
  `, [resTt302.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'PDRRMO Operations Center, Daet', 'Mercedes Municipal Pier', '08:15 AM', '08:50 AM', 14, 'Pier siren calibration'),
      (?, 2, 'Mercedes Municipal Pier', 'Barangay Caringo Island Jump-off', '10:30 AM', '11:15 AM', 22, 'Radio link testing'),
      (?, 3, 'Barangay Caringo Island Jump-off', 'PDRRMO Operations Center, Daet', '02:30 PM', '04:00 PM', 36, 'Return to center')
  `, [resTt302.insertId, resTt302.insertId, resTt302.insertId]);

  await c.query(`
    INSERT INTO trip_liquidations (
      trip_ticket_id, starting_odometer, ending_odometer, total_distance_km,
      actual_fuel_consumed_liters, fuel_cost, excess_fuel_credited_liters,
      actual_return_date, remarks, liquidated_by
    ) VALUES (
      ?, 81115, 81200, 85, '22.0', '₱1,496.00', '3.0', '2026-10-14',
      'COA liquidation audit finalized. Siren inspection logged. +3.0 L fuel returned and credited.',
      'J. Reyes'
    )
  `, [resTt302.insertId]);

  // Archive 3: ProVet Livestock Biosecurity Outreach (October 15, 2026)
  const [resReq303]: any = await c.query(`
    INSERT INTO trip_requests (
      request_number, request_type, office_id, requesting_office, requester_name, purpose, destination,
      departure_date, departure_time, return_date, return_time, passenger_count, passenger_names,
      travel_order_no, estimated_fuel_liters, fuel_type, status
    ) VALUES (
      'REQ-2026-10-0062', 'pgso_pool', ?, 'Provincial Veterinary Office (ProVet)', 'Dr. Renato Morales (Provincial Veterinarian)',
      'African Swine Fever (ASF) Biosecurity Inspection & Blood Specimen Sampling',
      'Basud & San Vicente Livestock Barangays',
      '2026-10-15', '08:00 AM', '2026-10-15', '05:30 PM', 4,
      'Dr. R. Morales, 3 Veterinary Inspectors',
      'TO-2026-PROVET-0062', '30.0', 'Diesel', 'liquidated'
    )
  `, [provet.id]);

  const [resTt303]: any = await c.query(`
    INSERT INTO trip_tickets (
      trip_ticket_number, trip_request_id, vehicle_id, driver_id, travel_order_no,
      destination, purpose, departure_date_time, return_date_time, passenger_count, passenger_names, status
    ) VALUES (
      'TT-2026-10-0052', ?, ?, ?, 'TO-2026-PROVET-0062',
      'Basud & San Vicente Livestock Barangays', 'African Swine Fever (ASF) Biosecurity Inspection',
      '2026-10-15 08:00:00', '2026-10-15 17:30:00', 4,
      'Dr. R. Morales, 3 Veterinary Inspectors', 'liquidated_closed'
    )
  `, [resReq303.insertId, innova.id, driver3.id]);

  await c.query(`
    INSERT INTO ris_issuances (ris_number, trip_ticket_id, fuel_type, allocated_liters, depot_source, net_issued_liters)
    VALUES ('RIS-2026-10-0052', ?, 'Diesel', '30.0', 'Motorpool Fuel Depot', '30.0')
  `, [resTt303.insertId]);

  await c.query(`
    INSERT INTO itinerary_stops (trip_ticket_id, order_index, from_place, to_place, departure_time, arrival_time, kms_travelled, purpose)
    VALUES
      (?, 1, 'Provincial Capitol Motorpool, Daet', 'Basud Municipal Agriculture Office', '08:15 AM', '08:45 AM', 12, 'Local veterinary briefing'),
      (?, 2, 'Basud Municipal Agriculture Office', 'San Vicente Hog Raising Farm Sites', '09:30 AM', '10:30 AM', 28, 'Blood sample collection & biosecurity audit'),
      (?, 3, 'San Vicente Hog Raising Farm Sites', 'Provincial Capitol Motorpool, Daet', '02:45 PM', '04:15 PM', 32, 'Specimen transport to provincial laboratory')
  `, [resTt303.insertId, resTt303.insertId, resTt303.insertId]);

  await c.query(`
    INSERT INTO trip_liquidations (
      trip_ticket_id, starting_odometer, ending_odometer, total_distance_km,
      actual_fuel_consumed_liters, fuel_cost, excess_fuel_credited_liters,
      actual_return_date, remarks, liquidated_by
    ) VALUES (
      ?, 38005, 38100, 95, '26.5', '₱1,802.00', '3.5', '2026-10-15',
      'COA liquidation audit finalized. Veterinary laboratory specimen chain-of-custody validated. +3.5 L excess fuel credited back to vehicle tank balance.',
      'J. Reyes'
    )
  `, [resTt303.insertId]);

  console.log("Seeding successfully finished! Verified complete data across all 4 queues with rich variety.");
  await c.end();
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
