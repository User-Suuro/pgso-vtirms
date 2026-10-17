import mysql from "mysql2/promise";

async function main() {
  const c = await mysql.createConnection({
    host: "127.0.0.1",
    port: 3306,
    user: "root",
    password: "",
    database: "pgso_vtirms",
  });

  console.log("Connected to MySQL. Adding document pipeline columns to trip_tickets and trip_requests...");

  const queries = [
    "ALTER TABLE `trip_tickets` ADD COLUMN `trip_ticket_file_id` int NULL",
    "ALTER TABLE `trip_tickets` ADD COLUMN `ris_file_id` int NULL",
    "ALTER TABLE `trip_tickets` ADD COLUMN `disbursement_voucher_no` varchar(100) NULL",
    "ALTER TABLE `trip_tickets` ADD COLUMN `disbursement_voucher_file_id` int NULL",
    "ALTER TABLE `trip_tickets` ADD COLUMN `utilization_report_no` varchar(100) NULL",
    "ALTER TABLE `trip_tickets` ADD COLUMN `utilization_report_file_id` int NULL",
    "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`trip_ticket_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`ris_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`disbursement_voucher_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`utilization_report_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    "ALTER TABLE `trip_requests` ADD COLUMN `disbursement_voucher_no` varchar(100) NULL",
    "ALTER TABLE `trip_requests` ADD COLUMN `disbursement_voucher_file_id` int NULL",
    "ALTER TABLE `trip_requests` ADD FOREIGN KEY (`disbursement_voucher_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
  ];

  for (const q of queries) {
    try {
      await c.query(q);
      console.log("Applied:", q.slice(0, 60));
    } catch (e: any) {
      if (e.code === "ER_DUP_FIELDNAME" || e.code === "ER_FK_DUP_NAME") {
        console.log("Already exists, skipping.");
      } else {
        console.warn("Notice on query:", e.message);
      }
    }
  }

  const [cols] = await c.query("DESCRIBE `trip_tickets`");
  console.log("trip_tickets columns:", (cols as any[]).map((x) => x.Field));

  await c.end();
  console.log("Done.");
}

main().catch(console.error);
