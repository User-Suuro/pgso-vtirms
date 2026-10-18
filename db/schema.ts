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

export const tripRequestsRelations = relations(tripRequests, ({ one, many }) => ({
  office: one(offices, {
    fields: [tripRequests.officeId],
    references: [offices.id],
  }),
  requestedVehicle: one(vehicles, {
    fields: [tripRequests.requestedVehicleId],
    references: [vehicles.id],
  }),
  requestedDriver: one(users, {
    fields: [tripRequests.requestedDriverId],
    references: [users.id],
  }),
  travelOrderFile: one(files, {
    fields: [tripRequests.travelOrderFileId],
    references: [files.id],
    relationName: "trTravelOrderDoc",
  }),
  borrowedAgreementFile: one(files, {
    fields: [tripRequests.borrowedAgreementFileId],
    references: [files.id],
    relationName: "trBorrowedAgreementDoc",
  }),
  borrowedOrcrFile: one(files, {
    fields: [tripRequests.borrowedOrcrFileId],
    references: [files.id],
    relationName: "trBorrowedOrcrDoc",
  }),
  tripTickets: many(tripTickets),
  itineraryStops: many(itineraryStops),
}));

export const tripTicketsRelations = relations(tripTickets, ({ one, many }) => ({
  tripRequest: one(tripRequests, {
    fields: [tripTickets.tripRequestId],
    references: [tripRequests.id],
  }),
  vehicle: one(vehicles, {
    fields: [tripTickets.vehicleId],
    references: [vehicles.id],
  }),
  driver: one(users, {
    fields: [tripTickets.driverId],
    references: [users.id],
    relationName: "assignedDriver",
  }),
  relayDriver: one(users, {
    fields: [tripTickets.relayDriverId],
    references: [users.id],
    relationName: "relayDriver",
  }),
  risIssuance: one(risIssuances),
  liquidation: one(tripLiquidations),
  itineraryStops: many(itineraryStops),
}));

export const risIssuancesRelations = relations(risIssuances, ({ one }) => ({
  tripTicket: one(tripTickets, {
    fields: [risIssuances.tripTicketId],
    references: [tripTickets.id],
  }),
}));

export const tripLiquidationsRelations = relations(tripLiquidations, ({ one }) => ({
  tripTicket: one(tripTickets, {
    fields: [tripLiquidations.tripTicketId],
    references: [tripTickets.id],
  }),
  odometerPhoto: one(files, {
    fields: [tripLiquidations.odometerPhotoId],
    references: [files.id],
  }),
}));

export const itineraryStopsRelations = relations(itineraryStops, ({ one }) => ({
  tripTicket: one(tripTickets, {
    fields: [itineraryStops.tripTicketId],
    references: [tripTickets.id],
  }),
  tripRequest: one(tripRequests, {
    fields: [itineraryStops.tripRequestId],
    references: [tripRequests.id],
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

export type TripRequest = typeof tripRequests.$inferSelect;
export type InsertTripRequest = typeof tripRequests.$inferInsert;

export type TripTicket = typeof tripTickets.$inferSelect;
export type InsertTripTicket = typeof tripTickets.$inferInsert;

export type RisIssuance = typeof risIssuances.$inferSelect;
export type InsertRisIssuance = typeof risIssuances.$inferInsert;

export type TripLiquidation = typeof tripLiquidations.$inferSelect;
export type InsertTripLiquidation = typeof tripLiquidations.$inferInsert;

export type ItineraryStop = typeof itineraryStops.$inferSelect;
export type InsertItineraryStop = typeof itineraryStops.$inferInsert;

export type GeoLocation = typeof geoLocations.$inferSelect;
export type InsertGeoLocation = typeof geoLocations.$inferInsert;

export type GeoRoute = typeof geoRoutes.$inferSelect;
export type InsertGeoRoute = typeof geoRoutes.$inferInsert;
