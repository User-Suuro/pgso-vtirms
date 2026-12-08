import {
  mysqlTable,
  int,
  double,
  varchar,
  text,
  timestamp,
  date,
  boolean,
  mysqlEnum,
  uniqueIndex,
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
  documentType: mysqlEnum("document_type", [
    "travel_order",
    "project_proposal",
    "request_letter",
  ])
    .notNull()
    .default("travel_order"),
  travelOrderGroupId: varchar("travel_order_group_id", { length: 64 }),
  issuanceDate: date("issuance_date"),
  allowanceBasis: mysqlEnum("allowance_basis", [
    "official_time_only",
    "per_diem",
  ])
    .notNull()
    .default("official_time_only"),
  returnTimeUponCompletion: boolean("return_time_upon_completion")
    .notNull()
    .default(false),
  chargeTo: varchar("charge_to", { length: 255 }),
  remarks: text("remarks"),
  trackingSlipNo: varchar("tracking_slip_no", { length: 100 }),
  approvalMode: mysqlEnum("approval_mode", ["digital", "paper"])
    .notNull()
    .default("digital"),
  isCivilianLending: boolean("is_civilian_lending").notNull().default(false),
  goEndorsementMemoFileId: int("go_endorsement_memo_file_id").references(() => files.id, { onDelete: "set null" }),
  officeHeadApprovedById: int("office_head_approved_by_id").references(() => users.id, { onDelete: "set null" }),
  officeHeadApprovedAt: timestamp("office_head_approved_at"),
  executiveApprovedById: int("executive_approved_by_id").references(() => users.id, { onDelete: "set null" }),
  executiveApprovedByTitle: varchar("executive_approved_by_title", { length: 120 }),
  executiveApprovedAt: timestamp("executive_approved_at"),
  travelOrderFileId: int("travel_order_file_id").references(() => files.id, { onDelete: "set null" }),
  additionalTravelOrderNo: varchar("additional_travel_order_no", { length: 100 }),
  additionalTravelOrderFileId: int("additional_travel_order_file_id").references(() => files.id, { onDelete: "set null" }),
  additionalTravelOrderReason: text("additional_travel_order_reason"),
  additionalTravelOrderAddedAt: timestamp("additional_travel_order_added_at"),
  tripTicketFileId: int("trip_ticket_file_id").references(() => files.id, { onDelete: "set null" }),
  risFileId: int("ris_file_id").references(() => files.id, { onDelete: "set null" }),
  borrowedAgreementFileId: int("borrowed_agreement_file_id").references(() => files.id, { onDelete: "set null" }),
  borrowedOrcrFileId: int("borrowed_orcr_file_id").references(() => files.id, { onDelete: "set null" }),
  borrowedDriverLicenseFileId: int("borrowed_driver_license_file_id").references(() => files.id, { onDelete: "set null" }),
  irpVerificationStatus: mysqlEnum("irp_verification_status", [
    "pending",
    "cleared",
    "rejected",
  ]),
  irpVerifiedById: int("irp_verified_by_id").references(() => users.id, { onDelete: "set null" }),
  irpVerifiedAt: timestamp("irp_verified_at"),
  irpVerificationRemarks: text("irp_verification_remarks"),
  estimatedFuelLiters: varchar("estimated_fuel_liters", { length: 20 }).default("0.0"),
  fuelType: varchar("fuel_type", { length: 50 }).default("Diesel"),
  isWalkIn: boolean("is_walk_in").notNull().default(false),
  isEmergency: boolean("is_emergency").notNull().default(false),
  status: mysqlEnum("status", [
    "draft",
    "pending_office_head",
    "pending_executive",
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

export const tripTickets = mysqlTable(
  "trip_tickets",
  {
    id: int("id").autoincrement().primaryKey(),
    officeId: int("office_id").references(() => offices.id, { onDelete: "set null" }),
    ticketYear: int("ticket_year").notNull().default(2026),
    tripTicketNumber: varchar("trip_ticket_number", { length: 50 }).notNull(),
    tripRequestId: int("trip_request_id")
      .notNull()
      .references(() => tripRequests.id, { onDelete: "cascade" }),
    continuationOfTicketId: int("continuation_of_ticket_id"),
    isEmergency: boolean("is_emergency").notNull().default(false),
    emergencyOverdueAt: timestamp("emergency_overdue_at"),
    signedCopyReceivedAt: timestamp("signed_copy_received_at"),
    paperReturnedAt: timestamp("paper_returned_at"),
    paperReturnedByUserId: int("paper_returned_by_user_id").references(
      () => users.id,
      { onDelete: "set null" }
    ),
    chargeTo: varchar("charge_to", { length: 255 }),
    remarks: text("remarks"),
    physicalTicketFileId: int("physical_ticket_file_id").references(() => files.id, { onDelete: "set null" }),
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
  },
  (table) => [
    uniqueIndex("uq_trip_ticket_office_year_num").on(
      table.officeId,
      table.tripTicketNumber,
      table.ticketYear
    ),
  ]
);

export const risIssuances = mysqlTable("ris_issuances", {
  id: int("id").autoincrement().primaryKey(),
  risSequenceNo: int("ris_sequence_no").unique(),
  risNumber: varchar("ris_number", { length: 50 }).notNull().unique(),
  tripTicketId: int("trip_ticket_id")
    .notNull()
    .references(() => tripTickets.id, { onDelete: "cascade" }),
  issuedByUserId: int("issued_by_user_id").references(() => users.id, { onDelete: "set null" }),
  fuelType: varchar("fuel_type", { length: 50 }).notNull().default("Diesel"),
  allocatedLiters: varchar("allocated_liters", { length: 20 }).notNull(),
  depotSource: varchar("depot_source", { length: 100 }).notNull().default("Partner Gas Station"),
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
  fuelVariancePercent: varchar("fuel_variance_percent", { length: 20 }),
  driverRatingOverall: int("driver_rating_overall"),
  driverRatingPunctuality: int("driver_rating_punctuality"),
  driverRatingSafety: int("driver_rating_safety"),
  driverRatingProfessionalism: int("driver_rating_professionalism"),
  driverRatingRemarks: text("driver_rating_remarks"),
  boardedPassengersJson: text("boarded_passengers_json"),
  liquidatedBy: varchar("liquidated_by", { length: 150 }),
  liquidatedAt: timestamp("liquidated_at").defaultNow().notNull(),
  originalSnapshotJson: text("original_snapshot_json"),
  amendmentNote: text("amendment_note"),
  amendedBy: varchar("amended_by", { length: 150 }),
  amendedAt: timestamp("amended_at"),
});

export const itineraryStops = mysqlTable("itinerary_stops", {
  id: int("id").autoincrement().primaryKey(),
  tripTicketId: int("trip_ticket_id")
    .references(() => tripTickets.id, { onDelete: "cascade" }),
  tripRequestId: int("trip_request_id")
    .references(() => tripRequests.id, { onDelete: "cascade" }),
  orderIndex: int("order_index").notNull().default(1),
  tripDate: varchar("trip_date", { length: 20 }),
  fromPlace: varchar("from_place", { length: 255 }).notNull(),
  toPlace: varchar("to_place", { length: 255 }).notNull(),
  departureTime: varchar("departure_time", { length: 20 }),
  arrivalTime: varchar("arrival_time", { length: 20 }),
  kmsTravelled: double("kms_travelled").notNull().default(0),
  purpose: text("purpose"),
});

export const tripRequestActivityLogs = mysqlTable("trip_request_activity_logs", {
  id: int("id").autoincrement().primaryKey(),
  tripRequestId: int("trip_request_id")
    .notNull()
    .references(() => tripRequests.id, { onDelete: "cascade" }),
  actionType: varchar("action_type", { length: 50 }).notNull(),
  actorName: varchar("actor_name", { length: 150 }).notNull(),
  actorRole: varchar("actor_role", { length: 50 }).notNull(),
  summary: varchar("summary", { length: 255 }).notNull(),
  detailsJson: text("details_json"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const driverFieldLogs = mysqlTable("driver_field_logs", {
  id: int("id").autoincrement().primaryKey(),
  tripTicketId: int("trip_ticket_id")
    .notNull()
    .unique()
    .references(() => tripTickets.id, { onDelete: "cascade" }),
  driverId: int("driver_id").references(() => users.id, { onDelete: "set null" }),
  departureOdometer: int("departure_odometer").notNull().default(0),
  arrivalOdometer: int("arrival_odometer"),
  odometerDamaged: boolean("odometer_damaged").notNull().default(false),
  estimatedDistanceKm: int("estimated_distance_km"),
  odometerPhotoId: int("odometer_photo_id").references(() => files.id, { onDelete: "set null" }),
  fuelConsumedLiters: varchar("fuel_consumed_liters", { length: 20 }),
  fuelReceiptNo: varchar("fuel_receipt_no", { length: 100 }),
  fuelReceiptFileId: int("fuel_receipt_file_id").references(() => files.id, { onDelete: "set null" }),
  passengerSignoffsJson: text("passenger_signoffs_json"),
  notes: text("notes"),
  submittedAt: timestamp("submitted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});
