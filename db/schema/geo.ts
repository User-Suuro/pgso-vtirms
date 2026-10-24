import {
  mysqlTable,
  int,
  varchar,
  text,
  timestamp,
  boolean,
} from "drizzle-orm/mysql-core";

export const geoLocations = mysqlTable("geo_locations", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  normalizedName: varchar("normalized_name", { length: 255 }).notNull(),
  fullAddress: text("full_address").notNull(),
  municipality: varchar("municipality", { length: 100 }).notNull().default("Daet"),
  province: varchar("province", { length: 100 }).notNull().default("Camarines Norte"),
  latitude: varchar("latitude", { length: 50 }).notNull(),
  longitude: varchar("longitude", { length: 50 }).notNull(),
  locationType: varchar("location_type", { length: 50 }).notNull().default("landmark"),
  isPreloaded: boolean("is_preloaded").notNull().default(false),
  searchCount: int("search_count").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const geoRoutes = mysqlTable("geo_routes", {
  id: int("id").autoincrement().primaryKey(),
  routeKey: varchar("route_key", { length: 255 }).notNull().unique(),
  originName: varchar("origin_name", { length: 255 }),
  destinationName: varchar("destination_name", { length: 255 }),
  distanceKm: varchar("distance_km", { length: 20 }).notNull(),
  durationMinutes: int("duration_minutes").notNull().default(0),
  calculationMethod: varchar("calculation_method", { length: 50 }).notNull().default("osrm_driving"),
  hitCount: int("hit_count").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});
