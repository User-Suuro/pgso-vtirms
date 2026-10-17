import mysql from "mysql2/promise";

async function main() {
  const c = await mysql.createConnection({
    host: "127.0.0.1",
    port: 3306,
    user: "root",
    password: "",
    database: "pgso_vtirms",
  });

  console.log("Connected to MySQL. Creating tables...");

  await c.query(`
    CREATE TABLE IF NOT EXISTS \`trip_requests\` (
      \`id\` int AUTO_INCREMENT PRIMARY KEY,
      \`request_number\` varchar(50) NOT NULL UNIQUE,
      \`request_type\` enum('pgso_pool','own_vehicle','borrowed_unit','convoy','emergency') NOT NULL DEFAULT 'pgso_pool',
      \`office_id\` int,
      \`requesting_office\` varchar(255) NOT NULL,
      \`requester_name\` varchar(255) NOT NULL,
      \`purpose\` text NOT NULL,
      \`destination\` varchar(255) NOT NULL,
      \`departure_date\` date NOT NULL,
      \`departure_time\` varchar(20),
      \`return_date\` date NOT NULL,
      \`return_time\` varchar(20),
      \`passenger_count\` int NOT NULL DEFAULT 1,
      \`passenger_names\` text,
      \`requested_vehicle_id\` int,
      \`requested_driver_id\` int,
      \`borrowed_lending_office\` varchar(255),
      \`borrowed_plate_no\` varchar(50),
      \`borrowed_model\` varchar(100),
      \`borrowed_driver_name\` varchar(255),
      \`travel_order_no\` varchar(100),
      \`travel_order_file_id\` int,
      \`borrowed_agreement_file_id\` int,
      \`borrowed_orcr_file_id\` int,
      \`estimated_fuel_liters\` varchar(20) DEFAULT '0.0',
      \`fuel_type\` varchar(50) DEFAULT 'Diesel',
      \`is_walk_in\` boolean NOT NULL DEFAULT false,
      \`is_emergency\` boolean NOT NULL DEFAULT false,
      \`status\` enum('pending_dispatch','approved','dispatched','completed','liquidated','cancelled','deficiency_flagged') NOT NULL DEFAULT 'pending_dispatch',
      \`deficiency_reason\` varchar(255),
      \`deficiency_remarks\` text,
      \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (\`office_id\`) REFERENCES \`offices\`(\`id\`) ON DELETE SET NULL,
      FOREIGN KEY (\`requested_vehicle_id\`) REFERENCES \`vehicles\`(\`id\`) ON DELETE SET NULL,
      FOREIGN KEY (\`requested_driver_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL,
      FOREIGN KEY (\`travel_order_file_id\`) REFERENCES \`files\`(\`id\`) ON DELETE SET NULL,
      FOREIGN KEY (\`borrowed_agreement_file_id\`) REFERENCES \`files\`(\`id\`) ON DELETE SET NULL,
      FOREIGN KEY (\`borrowed_orcr_file_id\`) REFERENCES \`files\`(\`id\`) ON DELETE SET NULL
    );
  `);

  await c.query(`
    CREATE TABLE IF NOT EXISTS \`trip_tickets\` (
      \`id\` int AUTO_INCREMENT PRIMARY KEY,
      \`trip_ticket_number\` varchar(50) NOT NULL UNIQUE,
      \`trip_request_id\` int NOT NULL,
      \`vehicle_id\` int,
      \`driver_id\` int,
      \`relay_driver_id\` int,
      \`travel_order_no\` varchar(100),
      \`destination\` varchar(255) NOT NULL,
      \`purpose\` text NOT NULL,
      \`departure_date_time\` timestamp NULL DEFAULT NULL,
      \`return_date_time\` timestamp NULL DEFAULT NULL,
      \`passenger_count\` int NOT NULL DEFAULT 1,
      \`passenger_names\` text,
      \`status\` enum('scheduled','in_transit','completed_awaiting_liquidation','liquidated_closed','cancelled_pre_issuance','voided_post_issuance') NOT NULL DEFAULT 'scheduled',
      \`cancellation_reason\` text,
      \`cancelled_at\` timestamp NULL DEFAULT NULL,
      \`created_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`updated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (\`trip_request_id\`) REFERENCES \`trip_requests\`(\`id\`) ON DELETE CASCADE,
      FOREIGN KEY (\`vehicle_id\`) REFERENCES \`vehicles\`(\`id\`) ON DELETE SET NULL,
      FOREIGN KEY (\`driver_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL,
      FOREIGN KEY (\`relay_driver_id\`) REFERENCES \`users\`(\`id\`) ON DELETE SET NULL
    );
  `);

  await c.query(`
    CREATE TABLE IF NOT EXISTS \`ris_issuances\` (
      \`id\` int AUTO_INCREMENT PRIMARY KEY,
      \`ris_number\` varchar(50) NOT NULL UNIQUE,
      \`trip_ticket_id\` int NOT NULL,
      \`fuel_type\` varchar(50) NOT NULL DEFAULT 'Diesel',
      \`allocated_liters\` varchar(20) NOT NULL,
      \`depot_source\` varchar(100) NOT NULL DEFAULT 'Motorpool Fuel Depot',
      \`tank_deduction_liters\` varchar(20) DEFAULT '0.0',
      \`net_issued_liters\` varchar(20) NOT NULL,
      \`issued_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      \`remarks\` text,
      FOREIGN KEY (\`trip_ticket_id\`) REFERENCES \`trip_tickets\`(\`id\`) ON DELETE CASCADE
    );
  `);

  await c.query(`
    CREATE TABLE IF NOT EXISTS \`trip_liquidations\` (
      \`id\` int AUTO_INCREMENT PRIMARY KEY,
      \`trip_ticket_id\` int NOT NULL UNIQUE,
      \`starting_odometer\` int NOT NULL,
      \`ending_odometer\` int NOT NULL,
      \`total_distance_km\` int NOT NULL,
      \`odometer_photo_id\` int,
      \`actual_fuel_consumed_liters\` varchar(20) NOT NULL,
      \`fuel_cost\` varchar(50),
      \`excess_fuel_credited_liters\` varchar(20) DEFAULT '0.0',
      \`actual_return_date\` date,
      \`remarks\` text,
      \`liquidated_by\` varchar(150),
      \`liquidated_at\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (\`trip_ticket_id\`) REFERENCES \`trip_tickets\`(\`id\`) ON DELETE CASCADE,
      FOREIGN KEY (\`odometer_photo_id\`) REFERENCES \`files\`(\`id\`) ON DELETE SET NULL
    );
  `);

  await c.query(`
    CREATE TABLE IF NOT EXISTS \`itinerary_stops\` (
      \`id\` int AUTO_INCREMENT PRIMARY KEY,
      \`trip_ticket_id\` int NOT NULL,
      \`order_index\` int NOT NULL DEFAULT 1,
      \`from_place\` varchar(255) NOT NULL,
      \`to_place\` varchar(255) NOT NULL,
      \`departure_time\` varchar(20),
      \`arrival_time\` varchar(20),
      \`kms_travelled\` int NOT NULL DEFAULT 0,
      \`purpose\` text,
      FOREIGN KEY (\`trip_ticket_id\`) REFERENCES \`trip_tickets\`(\`id\`) ON DELETE CASCADE
    );
  `);

  console.log("All trip tables created successfully!");
  await c.end();
}

main().catch(console.error);
