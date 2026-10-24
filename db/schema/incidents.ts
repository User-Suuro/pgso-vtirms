import {
  mysqlTable,
  int,
  varchar,
  text,
  timestamp,
  date,
  mysqlEnum,
} from "drizzle-orm/mysql-core";
import { vehicles, insurances } from "./vehicles";
import { files } from "./files";

export const incidentReports = mysqlTable("incident_reports", {
  id: int("id").autoincrement().primaryKey(),
  incidentNumber: varchar("incident_number", { length: 50 }).notNull().unique(),
  vehicleId: int("vehicle_id")
    .notNull()
    .references(() => vehicles.id, { onDelete: "cascade" }),
  insuranceId: int("insurance_id")
    .references(() => insurances.id, { onDelete: "set null" }),
  driverName: text("driver_name").notNull(),
  reportedBy: varchar("reported_by", { length: 150 }).notNull(),
  incidentDate: date("incident_date").notNull(),
  incidentTime: varchar("incident_time", { length: 20 }),
  location: varchar("location", { length: 255 }).notNull(),
  incidentType: varchar("incident_type", { length: 100 }).notNull(),
  severity: mysqlEnum("severity", ["minor", "moderate", "severe"])
    .notNull()
    .default("moderate"),
  description: text("description").notNull(),
  status: mysqlEnum("status", [
    "for_gsis_approval",
    "under_repair",
    "repaired",
    "closed",
  ])
    .notNull()
    .default("for_gsis_approval"),

  // Stage 1: Incident submission backing files
  reportFileId: int("report_file_id").references(() => files.id, { onDelete: "set null" }),
  damageImageId: int("damage_image_id").references(() => files.id, { onDelete: "set null" }),
  damageImage2Id: int("damage_image_2_id").references(() => files.id, { onDelete: "set null" }),

  // Stage 2: GSIS Insurance Approval & Repair Funds Released
  gsisApprovalDate: date("gsis_approval_date"),
  gsisFundAmount: varchar("gsis_fund_amount", { length: 50 }),
  gsisCheckOrNo: varchar("gsis_check_or_no", { length: 100 }),
  gsisReceiptFileId: int("gsis_receipt_file_id").references(() => files.id, { onDelete: "set null" }),
  gsisRemarks: text("gsis_remarks"),

  // Stage 3: Vehicle Repaired - Shop Official Receipt & Roadworthiness Certification
  repairedDate: date("repaired_date"),
  repairShop: varchar("repair_shop", { length: 200 }),
  repairCost: varchar("repair_cost", { length: 50 }),
  repairInvoiceNo: varchar("repair_invoice_no", { length: 100 }),
  repairReceiptFileId: int("repair_receipt_file_id").references(() => files.id, { onDelete: "set null" }),
  completionDocFileId: int("completion_doc_file_id").references(() => files.id, { onDelete: "set null" }),
  resolutionRemarks: text("resolution_remarks"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});
