import mysql from "mysql2/promise";

async function main() {
  const host = process.env.SQL_SERVER || process.env.DB_HOST || "127.0.0.1";
  const port = Number(process.env.SQL_PORT || process.env.DB_PORT || 3306);
  const user = process.env.SQL_USER || process.env.DB_USER || "root";
  const password = process.env.SQL_PASS ?? process.env.DB_PASSWORD ?? "";
  const database = process.env.SQL_DB || process.env.DB_NAME || "pgso_vtirms";

  const c = await mysql.createConnection({
    host,
    port,
    user,
    password,
    database,
  });

  const [existingRows] = (await c.query(
    "SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN ('trip_tickets', 'trip_requests', 'vehicles')",
    [database]
  )) as [Array<{ TABLE_NAME: string; COLUMN_NAME: string }>, unknown];

  const existing = new Set(
    existingRows.map(
      (r) => `${String(r.TABLE_NAME).toLowerCase()}.${String(r.COLUMN_NAME).toLowerCase()}`
    )
  );

  const additions: Array<{
    table: "trip_tickets" | "trip_requests" | "vehicles";
    column: string;
    alterSql: string;
    fkSql?: string;
  }> = [
    {
      table: "vehicles",
      column: "seating_capacity",
      alterSql: "ALTER TABLE `vehicles` ADD COLUMN `seating_capacity` int NOT NULL DEFAULT 5",
    },
    {
      table: "trip_tickets",
      column: "trip_ticket_file_id",
      alterSql: "ALTER TABLE `trip_tickets` ADD COLUMN `trip_ticket_file_id` int NULL",
      fkSql:
        "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`trip_ticket_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    },
    {
      table: "trip_tickets",
      column: "ris_file_id",
      alterSql: "ALTER TABLE `trip_tickets` ADD COLUMN `ris_file_id` int NULL",
      fkSql:
        "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`ris_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    },
    {
      table: "trip_tickets",
      column: "disbursement_voucher_no",
      alterSql:
        "ALTER TABLE `trip_tickets` ADD COLUMN `disbursement_voucher_no` varchar(100) NULL",
    },
    {
      table: "trip_tickets",
      column: "disbursement_voucher_file_id",
      alterSql:
        "ALTER TABLE `trip_tickets` ADD COLUMN `disbursement_voucher_file_id` int NULL",
      fkSql:
        "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`disbursement_voucher_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    },
    {
      table: "trip_tickets",
      column: "utilization_report_no",
      alterSql:
        "ALTER TABLE `trip_tickets` ADD COLUMN `utilization_report_no` varchar(100) NULL",
    },
    {
      table: "trip_tickets",
      column: "utilization_report_file_id",
      alterSql:
        "ALTER TABLE `trip_tickets` ADD COLUMN `utilization_report_file_id` int NULL",
      fkSql:
        "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`utilization_report_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    },
    {
      table: "trip_requests",
      column: "disbursement_voucher_no",
      alterSql:
        "ALTER TABLE `trip_requests` ADD COLUMN `disbursement_voucher_no` varchar(100) NULL",
    },
    {
      table: "trip_requests",
      column: "disbursement_voucher_file_id",
      alterSql:
        "ALTER TABLE `trip_requests` ADD COLUMN `disbursement_voucher_file_id` int NULL",
      fkSql:
        "ALTER TABLE `trip_requests` ADD FOREIGN KEY (`disbursement_voucher_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    },
    {
      table: "trip_requests",
      column: "trip_ticket_file_id",
      alterSql: "ALTER TABLE `trip_requests` ADD COLUMN `trip_ticket_file_id` int NULL",
      fkSql:
        "ALTER TABLE `trip_requests` ADD FOREIGN KEY (`trip_ticket_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    },
    {
      table: "trip_requests",
      column: "ris_file_id",
      alterSql: "ALTER TABLE `trip_requests` ADD COLUMN `ris_file_id` int NULL",
      fkSql:
        "ALTER TABLE `trip_requests` ADD FOREIGN KEY (`ris_file_id`) REFERENCES `files`(`id`) ON DELETE SET NULL",
    },
    {
      table: "trip_requests",
      column: "document_type",
      alterSql:
        "ALTER TABLE `trip_requests` ADD COLUMN `document_type` enum('travel_order','project_proposal','request_letter') NOT NULL DEFAULT 'travel_order'",
    },
    {
      table: "trip_requests",
      column: "travel_order_group_id",
      alterSql:
        "ALTER TABLE `trip_requests` ADD COLUMN `travel_order_group_id` varchar(64) NULL",
    },
    {
      table: "trip_requests",
      column: "issuance_date",
      alterSql: "ALTER TABLE `trip_requests` ADD COLUMN `issuance_date` date NULL",
    },
    {
      table: "trip_requests",
      column: "allowance_basis",
      alterSql:
        "ALTER TABLE `trip_requests` ADD COLUMN `allowance_basis` enum('official_time_only','per_diem') NOT NULL DEFAULT 'official_time_only'",
    },
    {
      table: "trip_requests",
      column: "return_time_upon_completion",
      alterSql:
        "ALTER TABLE `trip_requests` ADD COLUMN `return_time_upon_completion` tinyint(1) NOT NULL DEFAULT 0",
    },
    {
      table: "trip_requests",
      column: "charge_to",
      alterSql: "ALTER TABLE `trip_requests` ADD COLUMN `charge_to` varchar(255) NULL",
    },
    {
      table: "trip_requests",
      column: "remarks",
      alterSql: "ALTER TABLE `trip_requests` ADD COLUMN `remarks` text NULL",
    },
    {
      table: "trip_tickets",
      column: "paper_returned_at",
      alterSql:
        "ALTER TABLE `trip_tickets` ADD COLUMN `paper_returned_at` timestamp NULL",
    },
    {
      table: "trip_tickets",
      column: "paper_returned_by_user_id",
      alterSql:
        "ALTER TABLE `trip_tickets` ADD COLUMN `paper_returned_by_user_id` int NULL",
      fkSql:
        "ALTER TABLE `trip_tickets` ADD FOREIGN KEY (`paper_returned_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL",
    },
    {
      table: "trip_tickets",
      column: "charge_to",
      alterSql: "ALTER TABLE `trip_tickets` ADD COLUMN `charge_to` varchar(255) NULL",
    },
    {
      table: "trip_tickets",
      column: "remarks",
      alterSql: "ALTER TABLE `trip_tickets` ADD COLUMN `remarks` text NULL",
    },
  ];

  let applied = 0;
  for (const item of additions) {
    const key = `${item.table}.${item.column}`;
    if (existing.has(key)) continue;

    await c.query(item.alterSql);
    applied += 1;
    console.log(`Added missing column: ${key}`);

    if (item.fkSql) {
      try {
        await c.query(item.fkSql);
      } catch (fkErr) {
        console.warn(`Notice adding FK for ${key}:`, (fkErr as Error).message);
      }
    }
  }

  await c.end();
  console.log(
    applied > 0
      ? `Synced ${applied} missing document column(s).`
      : "Document columns already up to date."
  );
}

main().catch((err) => {
  console.error("Failed to sync document columns:", err);
  process.exit(1);
});
