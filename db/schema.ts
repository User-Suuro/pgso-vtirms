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
  isActive: boolean("is_active").notNull().default(true),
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
  dateAcquired: date("date_acquired"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const registrations = mysqlTable("registrations", {
  id: int("id").autoincrement().primaryKey(),
  vehicleId: int("vehicle_id")
    .notNull()
    .references(() => vehicles.id, { onDelete: "cascade" }),
  registrationOrNo: varchar("registration_or_no", { length: 100 }).notNull(),
  crNo: varchar("cr_no", { length: 100 }),
  mvFileNo: varchar("mv_file_no", { length: 100 }),
  emissionOrNo: varchar("emission_or_no", { length: 100 }),
  checkNo: varchar("check_no", { length: 100 }),
  ltoAmount: varchar("lto_amount", { length: 50 }),
  dateRegistered: date("date_registered"),
  expiryDate: date("expiry_date"),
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
  policyNo: varchar("policy_no", { length: 100 }).notNull(),
  cocNo: varchar("coc_no", { length: 100 }),
  gsisOrNo: varchar("gsis_or_no", { length: 100 }),
  checkNo: varchar("check_no", { length: 100 }),
  gsisAmount: varchar("gsis_amount", { length: 50 }),
  dateInsured: date("date_insured"),
  expiryDate: date("expiry_date"),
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

export const officesRelations = relations(offices, ({ many }) => ({
  users: many(users),
  vehicles: many(vehicles),
}));

export const usersRelations = relations(users, ({ one }) => ({
  office: one(offices, {
    fields: [users.officeId],
    references: [offices.id],
  }),
}));

export const filesRelations = relations(files, ({ many }) => ({
  vehicles: many(vehicles),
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
}));

export const registrationsRelations = relations(registrations, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [registrations.vehicleId],
    references: [vehicles.id],
  }),
}));

export const insurancesRelations = relations(insurances, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [insurances.vehicleId],
    references: [vehicles.id],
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
