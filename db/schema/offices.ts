import {
  mysqlTable,
  int,
  varchar,
  text,
  timestamp,
} from "drizzle-orm/mysql-core";
import { files } from "./files";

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
