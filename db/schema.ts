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

export const officesRelations = relations(offices, ({ many }) => ({
  users: many(users),
}));

export const usersRelations = relations(users, ({ one }) => ({
  office: one(offices, {
    fields: [users.officeId],
    references: [offices.id],
  }),
}));

export type Office = typeof offices.$inferSelect;
export type InsertOffice = typeof offices.$inferInsert;

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
