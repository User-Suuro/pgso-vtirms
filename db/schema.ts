import {
  mysqlTable,
  int,
  varchar,
  text,
  timestamp,
  date,
  boolean,
  mysqlEnum,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";

export const offices = mysqlTable("offices", {
  id: int("id").autoincrement().primaryKey(),
  officeName: varchar("office_name", { length: 255 }).notNull(),
  shortCode: varchar("short_code", { length: 50 }),
  contactPerson: varchar("contact_person", { length: 255 }),
  contactNumber: varchar("contact_number", { length: 50 }),
  description: text("description"),
  logoId: int("logo_id").references(() => files.id, { onDelete: "set null" }),
  logoUrl: text("logo_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  employeeId: varchar("employee_id", { length: 50 }).notNull().unique(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  contactNumber: varchar("contact_number", { length: 50 }),
  officeId: int("office_id").references(() => offices.id, { onDelete: "set null" }),
  capitolOffice: varchar("capitol_office", { length: 255 }).notNull(),
  position: varchar("position", { length: 100 }),
  role: mysqlEnum("role", ["admin", "ro", "ttp", "irp", "driver"])
    .notNull()
    .default("ro"),
  licenseNo: varchar("license_no", { length: 50 }),
  licenseType: varchar("license_type", { length: 50 }),
  licenseExpiry: date("license_expiry"),
  licenseFrontImageId: int("license_front_image_id").references(() => files.id, { onDelete: "set null" }),
  licenseBackImageId: int("license_back_image_id").references(() => files.id, { onDelete: "set null" }),
  dutyStatus: mysqlEnum("duty_status", ["on_duty", "standby", "on_leave"])
    .notNull()
    .default("standby"),
  leavePurpose: text("leave_purpose"),
  leaveStartDate: date("leave_start_date"),
  leaveReturnDate: date("leave_return_date"),
  employmentType: varchar("employment_type", { length: 100 }).default("Regular / Plantilla"),
  yearsOfService: varchar("years_of_service", { length: 50 }),
  assignedVehicleId: int("assigned_vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  medicalStatus: varchar("medical_status", { length: 100 }).default("Annual Physical Passed"),
  isActive: boolean("is_active").notNull().default(true),
  lastActiveAt: timestamp("last_active_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const files = mysqlTable("files", {
  id: int("id").autoincrement().primaryKey(),
  fileType: mysqlEnum("file_type", ["images", "documents"]).notNull(),
  relativePath: varchar("relative_path", { length: 500 }).notNull(),
  originalFilename: varchar("original_filename", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  sizeBytes: int("size_bytes").notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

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
  ])
    .notNull()
    .default("compliant_active"),
  odometerKm: int("odometer_km").notNull().default(0),
  fuelBalanceLiters: varchar("fuel_balance_liters", { length: 20 })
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

export const systemSettings = mysqlTable("system_settings", {
  id: int("id").autoincrement().primaryKey(),
  settingKey: varchar("setting_key", { length: 100 }).notNull().unique(),
  value: text("value").notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const incidentReports = mysqlTable("incident_reports", {
  id: int("id").autoincrement().primaryKey(),
  incidentNumber: varchar("incident_number", { length: 50 }).notNull().unique(),
  vehicleId: int("vehicle_id")
    .notNull()
    .references(() => vehicles.id, { onDelete: "cascade" }),
  insuranceId: int("insurance_id")
    .references(() => insurances.id, { onDelete: "set null" }),
  driverName: text("driver_name").notNull(), // Multiple drivers involved (comma-separated or list)
  reportedBy: varchar("reported_by", { length: 150 }).notNull(), // From login session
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
  repairInvoiceNo: varchar("repair_invoice_no", { length: 100 }), // Shop Official Receipt (OR) No.
  repairReceiptFileId: int("repair_receipt_file_id").references(() => files.id, { onDelete: "set null" }), // Shop Official Receipt (OR) document
  completionDocFileId: int("completion_doc_file_id").references(() => files.id, { onDelete: "set null" }),
  resolutionRemarks: text("resolution_remarks"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const officesRelations = relations(offices, ({ one, many }) => ({
  users: many(users),
  vehicles: many(vehicles),
  logoFile: one(files, {
    fields: [offices.logoId],
    references: [files.id],
  }),
}));

export const usersRelations = relations(users, ({ one }) => ({
  office: one(offices, {
    fields: [users.officeId],
    references: [offices.id],
  }),
  licenseFrontImage: one(files, {
    fields: [users.licenseFrontImageId],
    references: [files.id],
    relationName: "driverLicenseFront",
  }),
  licenseBackImage: one(files, {
    fields: [users.licenseBackImageId],
    references: [files.id],
    relationName: "driverLicenseBack",
  }),
  assignedVehicle: one(vehicles, {
    fields: [users.assignedVehicleId],
    references: [vehicles.id],
  }),
}));

export const filesRelations = relations(files, ({ many }) => ({
  vehicles: many(vehicles),
  offices: many(offices),
  registrationsAsReceipt: many(registrations, { relationName: "regReceipt" }),
  registrationsAsCr: many(registrations, { relationName: "regCr" }),
  registrationsAsVoucher: many(registrations, { relationName: "regVoucher" }),
  registrationsAsEmission: many(registrations, { relationName: "regEmission" }),
  insurancesAsPolicy: many(insurances, { relationName: "insPolicy" }),
  insurancesAsReceipt: many(insurances, { relationName: "insReceipt" }),
  insurancesAsVoucher: many(insurances, { relationName: "insVoucher" }),
}));

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  office: one(offices, {
    fields: [vehicles.officeId],
    references: [offices.id],
  }),
  imageFile: one(files, {
    fields: [vehicles.imageId],
    references: [files.id],
  }),
  registrations: many(registrations),
  insurances: many(insurances),
  incidentReports: many(incidentReports),
}));

export const incidentReportsRelations = relations(incidentReports, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [incidentReports.vehicleId],
    references: [vehicles.id],
  }),
  insurance: one(insurances, {
    fields: [incidentReports.insuranceId],
    references: [insurances.id],
  }),
  reportFile: one(files, {
    fields: [incidentReports.reportFileId],
    references: [files.id],
    relationName: "incReportDoc",
  }),
  damageImage: one(files, {
    fields: [incidentReports.damageImageId],
    references: [files.id],
    relationName: "incDamage1",
  }),
  damageImage2: one(files, {
    fields: [incidentReports.damageImage2Id],
    references: [files.id],
    relationName: "incDamage2",
  }),
  gsisReceiptFile: one(files, {
    fields: [incidentReports.gsisReceiptFileId],
    references: [files.id],
    relationName: "incGsisReceipt",
  }),
  repairReceiptFile: one(files, {
    fields: [incidentReports.repairReceiptFileId],
    references: [files.id],
    relationName: "incRepairReceipt",
  }),
  completionDocFile: one(files, {
    fields: [incidentReports.completionDocFileId],
    references: [files.id],
    relationName: "incCompletionDoc",
  }),
}));

export const registrationsRelations = relations(registrations, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [registrations.vehicleId],
    references: [vehicles.id],
  }),
  receiptFile: one(files, {
    fields: [registrations.receiptFileId],
    references: [files.id],
    relationName: "regReceipt",
  }),
  crFile: one(files, {
    fields: [registrations.crFileId],
    references: [files.id],
    relationName: "regCr",
  }),
  voucherFile: one(files, {
    fields: [registrations.voucherFileId],
    references: [files.id],
    relationName: "regVoucher",
  }),
  emissionFile: one(files, {
    fields: [registrations.emissionFileId],
    references: [files.id],
    relationName: "regEmission",
  }),
}));

export const insurancesRelations = relations(insurances, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [insurances.vehicleId],
    references: [vehicles.id],
  }),
  policyFile: one(files, {
    fields: [insurances.policyFileId],
    references: [files.id],
    relationName: "insPolicy",
  }),
  receiptFile: one(files, {
    fields: [insurances.receiptFileId],
    references: [files.id],
    relationName: "insReceipt",
  }),
  voucherFile: one(files, {
    fields: [insurances.voucherFileId],
    references: [files.id],
    relationName: "insVoucher",
  }),
}));

export type Office = typeof offices.$inferSelect;
export type InsertOffice = typeof offices.$inferInsert;

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export type FileRecord = typeof files.$inferSelect;
export type InsertFileRecord = typeof files.$inferInsert;

export type Vehicle = typeof vehicles.$inferSelect;
export type InsertVehicle = typeof vehicles.$inferInsert;

export type Registration = typeof registrations.$inferSelect;
export type InsertRegistration = typeof registrations.$inferInsert;

export type Insurance = typeof insurances.$inferSelect;
export type InsertInsurance = typeof insurances.$inferInsert;

export type SystemSetting = typeof systemSettings.$inferSelect;
export type InsertSystemSetting = typeof systemSettings.$inferInsert;

export type IncidentReport = typeof incidentReports.$inferSelect;
export type InsertIncidentReport = typeof incidentReports.$inferInsert;
