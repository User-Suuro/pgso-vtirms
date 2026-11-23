import {
  mysqlTable,
  int,
  varchar,
  text,
  timestamp,
  date,
  mysqlEnum,
} from "drizzle-orm/mysql-core";
import { offices } from "./offices";
import { files } from "./files";

export const vehicles = mysqlTable("vehicles", {
  id: int("id").autoincrement().primaryKey(),
  plateNo: varchar("plate_no", { length: 50 }).notNull().unique(),
  chassisNo: varchar("chassis_no", { length: 100 }).notNull().unique(),
  engineNo: varchar("engine_no", { length: 100 }).notNull(),
  brand: varchar("brand", { length: 100 }).notNull(),
  model: varchar("model", { length: 100 }).notNull(),
  yearModel: varchar("year_model", { length: 10 }).notNull(),
  vehicleType: varchar("vehicle_type", { length: 100 }).notNull(),
  fuelType: varchar("fuel_type", { length: 50 }).notNull().default("Diesel"),
  color: varchar("color", { length: 50 }),
  officeId: int("office_id").references(() => offices.id, { onDelete: "set null" }),
  assignedOffice: varchar("assigned_office", { length: 255 }).notNull(),
  ownershipType: mysqlEnum("ownership_type", ["pgcn_owned", "donated", "leased"])
    .notNull()
    .default("pgcn_owned"),
  status: mysqlEnum("status", [
    "compliant_active",
    "expiring_soon",
    "under_repair",
    "exempt_active",
    "inactive",
    "unserviceable",
    "condemned",
  ])
    .notNull()
    .default("compliant_active"),
  odometerKm: int("odometer_km").notNull().default(0),
  fuelBalanceLiters: varchar("fuel_balance_liters", { length: 20 })
    .notNull()
    .default("0.0"),
  tankCapacityLiters: varchar("tank_capacity_liters", { length: 20 })
    .notNull()
    .default("0.0"),
  imageId: int("image_id").references(() => files.id, { onDelete: "set null" }),
  imageUrl: text("image_url"),
  frontImageId: int("front_image_id").references(() => files.id, { onDelete: "set null" }),
  frontImageUrl: text("front_image_url"),
  angleImageId: int("angle_image_id").references(() => files.id, { onDelete: "set null" }),
  angleImageUrl: text("angle_image_url"),
  sideImageId: int("side_image_id").references(() => files.id, { onDelete: "set null" }),
  sideImageUrl: text("side_image_url"),
  rearImageId: int("rear_image_id").references(() => files.id, { onDelete: "set null" }),
  rearImageUrl: text("rear_image_url"),
  dateAcquired: date("date_acquired"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const registrations = mysqlTable("registrations", {
  id: int("id").autoincrement().primaryKey(),
  vehicleId: int("vehicle_id")
    .notNull()
    .references(() => vehicles.id, { onDelete: "cascade" }),
  registrationOrNo: varchar("registration_or_no", { length: 100 }),
  crNo: varchar("cr_no", { length: 100 }),
  mvFileNo: varchar("mv_file_no", { length: 100 }),
  emissionOrNo: varchar("emission_or_no", { length: 100 }),
  disbursementVoucherNo: varchar("disbursement_voucher_no", { length: 100 }),
  checkNo: varchar("check_no", { length: 100 }),
  ltoAmount: varchar("lto_amount", { length: 50 }),
  dateRegistered: date("date_registered"),
  expiryDate: date("expiry_date"),
  receiptFileId: int("receipt_file_id").references(() => files.id, { onDelete: "set null" }),
  crFileId: int("cr_file_id").references(() => files.id, { onDelete: "set null" }),
  voucherFileId: int("voucher_file_id").references(() => files.id, { onDelete: "set null" }),
  emissionFileId: int("emission_file_id").references(() => files.id, { onDelete: "set null" }),
  mvisrNo: varchar("mvisr_no", { length: 100 }),
  mvisrDateInspected: date("mvisr_date_inspected"),
  mvisrFileId: int("mvisr_file_id").references(() => files.id, { onDelete: "set null" }),
  documentStatus: mysqlEnum("document_status", ["pending_documents", "complete"])
    .notNull()
    .default("complete"),
  status: mysqlEnum("status", [
    "valid",
    "expiring_soon",
    "expired",
    "exempt_perpetual",
  ])
    .notNull()
    .default("valid"),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const insurances = mysqlTable("insurances", {
  id: int("id").autoincrement().primaryKey(),
  vehicleId: int("vehicle_id")
    .notNull()
    .references(() => vehicles.id, { onDelete: "cascade" }),
  policyNo: varchar("policy_no", { length: 100 }),
  cocNo: varchar("coc_no", { length: 100 }),
  gsisOrNo: varchar("gsis_or_no", { length: 100 }),
  disbursementVoucherNo: varchar("disbursement_voucher_no", { length: 100 }),
  checkNo: varchar("check_no", { length: 100 }),
  gsisAmount: varchar("gsis_amount", { length: 50 }),
  dateInsured: date("date_insured"),
  expiryDate: date("expiry_date"),
  policyFileId: int("policy_file_id").references(() => files.id, { onDelete: "set null" }),
  receiptFileId: int("receipt_file_id").references(() => files.id, { onDelete: "set null" }),
  voucherFileId: int("voucher_file_id").references(() => files.id, { onDelete: "set null" }),
  documentStatus: mysqlEnum("document_status", ["pending_documents", "complete"])
    .notNull()
    .default("complete"),
  status: mysqlEnum("status", [
    "valid",
    "expiring_soon",
    "expired",
    "one_time_initial",
  ])
    .notNull()
    .default("valid"),
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});
