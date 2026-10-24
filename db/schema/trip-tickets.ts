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
import { vehicles } from "./vehicles";
import { users } from "./users";
import { files } from "./files";

export const tripRequests = mysqlTable("trip_requests", {
  id: int("id").autoincrement().primaryKey(),
  requestNumber: varchar("request_number", { length: 50 }).notNull().unique(),
  requestType: mysqlEnum("request_type", [
    "pgso_pool",
    "own_vehicle",
    "borrowed_unit",
    "convoy",
    "emergency",
  ])
    .notNull()
    .default("pgso_pool"),
  officeId: int("office_id").references(() => offices.id, { onDelete: "set null" }),
  requestingOffice: varchar("requesting_office", { length: 255 }).notNull(),
  requesterName: varchar("requester_name", { length: 255 }).notNull(),
  purpose: text("purpose").notNull(),
  destination: varchar("destination", { length: 255 }).notNull(),
  departureDate: date("departure_date").notNull(),
  departureTime: varchar("departure_time", { length: 20 }),
  returnDate: date("return_date").notNull(),
  returnTime: varchar("return_time", { length: 20 }),
  passengerCount: int("passenger_count").notNull().default(1),
  passengerNames: text("passenger_names"),
  requestedVehicleId: int("requested_vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  requestedDriverId: int("requested_driver_id").references(() => users.id, { onDelete: "set null" }),
  borrowedLendingOffice: varchar("borrowed_lending_office", { length: 255 }),
  borrowedPlateNo: varchar("borrowed_plate_no", { length: 50 }),
  borrowedModel: varchar("borrowed_model", { length: 100 }),
  borrowedDriverName: varchar("borrowed_driver_name", { length: 255 }),
  travelOrderNo: varchar("travel_order_no", { length: 100 }),
  travelOrderFileId: int("travel_order_file_id").references(() => files.id, { onDelete: "set null" }),
  borrowedAgreementFileId: int("borrowed_agreement_file_id").references(() => files.id, { onDelete: "set null" }),
  borrowedOrcrFileId: int("borrowed_orcr_file_id").references(() => files.id, { onDelete: "set null" }),
  estimatedFuelLiters: varchar("estimated_fuel_liters", { length: 20 }).default("0.0"),
  fuelType: varchar("fuel_type", { length: 50 }).default("Diesel"),
  isWalkIn: boolean("is_walk_in").notNull().default(false),
  isEmergency: boolean("is_emergency").notNull().default(false),
  status: mysqlEnum("status", [
    "pending_dispatch",
    "approved",
    "dispatched",
    "completed",
    "liquidated",
    "cancelled",
    "deficiency_flagged",
  ])
    .notNull()
    .default("pending_dispatch"),
  deficiencyReason: varchar("deficiency_reason", { length: 255 }),
  deficiencyRemarks: text("deficiency_remarks"),
  disbursementVoucherNo: varchar("disbursement_voucher_no", { length: 100 }),
  disbursementVoucherFileId: int("disbursement_voucher_file_id").references(() => files.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const tripTickets = mysqlTable("trip_tickets", {
  id: int("id").autoincrement().primaryKey(),
  tripTicketNumber: varchar("trip_ticket_number", { length: 50 }).notNull().unique(),
  tripRequestId: int("trip_request_id")
    .notNull()
    .references(() => tripRequests.id, { onDelete: "cascade" }),
  vehicleId: int("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  driverId: int("driver_id").references(() => users.id, { onDelete: "set null" }),
  relayDriverId: int("relay_driver_id").references(() => users.id, { onDelete: "set null" }),
  travelOrderNo: varchar("travel_order_no", { length: 100 }),
  destination: varchar("destination", { length: 255 }).notNull(),
  purpose: text("purpose").notNull(),
  departureDateTime: timestamp("departure_date_time"),
  returnDateTime: timestamp("return_date_time"),
  passengerCount: int("passenger_count").notNull().default(1),
  passengerNames: text("passenger_names"),
  status: mysqlEnum("status", [
    "scheduled",
    "in_transit",
    "completed_awaiting_liquidation",
    "liquidated_closed",
    "cancelled_pre_issuance",
    "voided_post_issuance",
  ])
    .notNull()
    .default("scheduled"),
  cancellationReason: text("cancellation_reason"),
  cancelledAt: timestamp("cancelled_at"),
  tripTicketFileId: int("trip_ticket_file_id").references(() => files.id, { onDelete: "set null" }),
  risFileId: int("ris_file_id").references(() => files.id, { onDelete: "set null" }),
  disbursementVoucherNo: varchar("disbursement_voucher_no", { length: 100 }),
  disbursementVoucherFileId: int("disbursement_voucher_file_id").references(() => files.id, { onDelete: "set null" }),
  utilizationReportNo: varchar("utilization_report_no", { length: 100 }),
  utilizationReportFileId: int("utilization_report_file_id").references(() => files.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export const risIssuances = mysqlTable("ris_issuances", {
  id: int("id").autoincrement().primaryKey(),
  risNumber: varchar("ris_number", { length: 50 }).notNull().unique(),
  tripTicketId: int("trip_ticket_id")
    .notNull()
    .references(() => tripTickets.id, { onDelete: "cascade" }),
  fuelType: varchar("fuel_type", { length: 50 }).notNull().default("Diesel"),
  allocatedLiters: varchar("allocated_liters", { length: 20 }).notNull(),
  depotSource: varchar("depot_source", { length: 100 }).notNull().default("Motorpool Fuel Depot"),
  tankDeductionLiters: varchar("tank_deduction_liters", { length: 20 }).default("0.0"),
  netIssuedLiters: varchar("net_issued_liters", { length: 20 }).notNull(),
  issuedAt: timestamp("issued_at").defaultNow().notNull(),
  remarks: text("remarks"),
});

export const tripLiquidations = mysqlTable("trip_liquidations", {
  id: int("id").autoincrement().primaryKey(),
  tripTicketId: int("trip_ticket_id")
    .notNull()
    .unique()
    .references(() => tripTickets.id, { onDelete: "cascade" }),
  startingOdometer: int("starting_odometer").notNull(),
  endingOdometer: int("ending_odometer").notNull(),
  totalDistanceKm: int("total_distance_km").notNull(),
  odometerPhotoId: int("odometer_photo_id").references(() => files.id, { onDelete: "set null" }),
  actualFuelConsumedLiters: varchar("actual_fuel_consumed_liters", { length: 20 }).notNull(),
  fuelCost: varchar("fuel_cost", { length: 50 }),
  excessFuelCreditedLiters: varchar("excess_fuel_credited_liters", { length: 20 }).default("0.0"),
  actualReturnDate: date("actual_return_date"),
  remarks: text("remarks"),
  hasOdometerOverride: boolean("has_odometer_override").default(false),
  odometerDiscrepancyRemarks: text("odometer_discrepancy_remarks"),
  liquidatedBy: varchar("liquidated_by", { length: 150 }),
  liquidatedAt: timestamp("liquidated_at").defaultNow().notNull(),
});

export const itineraryStops = mysqlTable("itinerary_stops", {
  id: int("id").autoincrement().primaryKey(),
  tripTicketId: int("trip_ticket_id")
    .references(() => tripTickets.id, { onDelete: "cascade" }),
  tripRequestId: int("trip_request_id")
    .references(() => tripRequests.id, { onDelete: "cascade" }),
  orderIndex: int("order_index").notNull().default(1),
  fromPlace: varchar("from_place", { length: 255 }).notNull(),
  toPlace: varchar("to_place", { length: 255 }).notNull(),
  departureTime: varchar("departure_time", { length: 20 }),
  arrivalTime: varchar("arrival_time", { length: 20 }),
  kmsTravelled: int("kms_travelled").notNull().default(0),
  purpose: text("purpose"),
});
