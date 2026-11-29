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
import { offices } from "./offices";
import { files } from "./files";
import { vehicles } from "./vehicles";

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
  role: mysqlEnum("role", ["admin", "ro", "ttp", "irp", "driver", "go"])
    .notNull()
    .default("ro"),
  isDriver: boolean("is_driver").notNull().default(false),
  isOfficeHead: boolean("is_office_head").notNull().default(false),
  avatarImageId: int("avatar_image_id").references(() => files.id, { onDelete: "set null" }),
  signatureImageId: int("signature_image_id").references(() => files.id, { onDelete: "set null" }),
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

export const officeHeadDelegations = mysqlTable("office_head_delegations", {
  id: int("id").autoincrement().primaryKey(),
  officeId: int("office_id")
    .notNull()
    .references(() => offices.id, { onDelete: "cascade" }),
  delegatedByUserId: int("delegated_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  oicUserId: int("oic_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  reason: varchar("reason", { length: 120 }).notNull(),
  status: mysqlEnum("status", ["scheduled", "active", "completed", "revoked"])
    .notNull()
    .default("scheduled"),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const passwordResetTokens = mysqlTable("password_reset_tokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  remarks: varchar("remarks", { length: 160 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userActivityLogs = mysqlTable("user_activity_logs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  module: mysqlEnum("module", [
    "users",
    "offices",
    "vehicles",
    "registration",
    "security",
  ])
    .notNull()
    .default("security"),
  action: varchar("action", { length: 80 }).notNull(),
  performedBy: varchar("performed_by", { length: 150 }).notNull(),
  targetEntity: varchar("target_entity", { length: 180 }).notNull(),
  details: text("details").notNull(),
  severity: mysqlEnum("severity", ["info", "success", "warning", "critical"])
    .notNull()
    .default("info"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
