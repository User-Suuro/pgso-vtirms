import { relations } from "drizzle-orm";
import { files } from "./files";
import { offices } from "./offices";
import {
  users,
  officeHeadDelegations,
  passwordResetTokens,
  userActivityLogs,
} from "./users";
import { vehicles, registrations, insurances, vehicleActivityLogs } from "./vehicles";
import { incidentReports } from "./incidents";
import {
  tripRequests,
  tripTickets,
  risIssuances,
  tripLiquidations,
  itineraryStops,
} from "./trip-tickets";

export const officesRelations = relations(offices, ({ one, many }) => ({
  users: many(users),
  vehicles: many(vehicles),
  logoFile: one(files, {
    fields: [offices.logoId],
    references: [files.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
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
  avatarImage: one(files, {
    fields: [users.avatarImageId],
    references: [files.id],
    relationName: "userAvatarImage",
  }),
  signatureImage: one(files, {
    fields: [users.signatureImageId],
    references: [files.id],
    relationName: "userSignatureStamp",
  }),
  passwordResetTokens: many(passwordResetTokens),
  activityLogs: many(userActivityLogs),
}));

export const userActivityLogsRelations = relations(userActivityLogs, ({ one }) => ({
  user: one(users, {
    fields: [userActivityLogs.userId],
    references: [users.id],
  }),
}));

export const passwordResetTokensRelations = relations(passwordResetTokens, ({ one }) => ({
  user: one(users, {
    fields: [passwordResetTokens.userId],
    references: [users.id],
  }),
}));

export const officeHeadDelegationsRelations = relations(officeHeadDelegations, ({ one }) => ({
  office: one(offices, {
    fields: [officeHeadDelegations.officeId],
    references: [offices.id],
  }),
  delegatedBy: one(users, {
    fields: [officeHeadDelegations.delegatedByUserId],
    references: [users.id],
    relationName: "delegatedHeadOwner",
  }),
  oicUser: one(users, {
    fields: [officeHeadDelegations.oicUserId],
    references: [users.id],
    relationName: "actingOfficeHeadOic",
  }),
}));

export const filesRelations = relations(files, ({ many }) => ({
  vehicles: many(vehicles),
  offices: many(offices),
  registrationsAsReceipt: many(registrations, { relationName: "regReceipt" }),
  registrationsAsCr: many(registrations, { relationName: "regCr" }),
  registrationsAsVoucher: many(registrations, { relationName: "regVoucher" }),
  registrationsAsObr: many(registrations, { relationName: "regObr" }),
  registrationsAsQuotation: many(registrations, { relationName: "regQuotation" }),
  registrationsAsEmission: many(registrations, { relationName: "regEmission" }),
  registrationsAsMvisr: many(registrations, { relationName: "regMvisr" }),
  insurancesAsPolicy: many(insurances, { relationName: "insPolicy" }),
  insurancesAsReceipt: many(insurances, { relationName: "insReceipt" }),
  insurancesAsVoucher: many(insurances, { relationName: "insVoucher" }),
  insurancesAsObr: many(insurances, { relationName: "insObr" }),
  insurancesAsTransmittal: many(insurances, { relationName: "insTransmittal" }),
  insurancesAsQuotation: many(insurances, { relationName: "insQuotation" }),
  insurancesAsBankTransfer: many(insurances, { relationName: "insBankTransfer" }),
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
  activityLogs: many(vehicleActivityLogs),
}));

export const vehicleActivityLogsRelations = relations(vehicleActivityLogs, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [vehicleActivityLogs.vehicleId],
    references: [vehicles.id],
  }),
  actor: one(users, {
    fields: [vehicleActivityLogs.actorId],
    references: [users.id],
  }),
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
  obrFile: one(files, {
    fields: [registrations.obrFileId],
    references: [files.id],
    relationName: "regObr",
  }),
  quotationFile: one(files, {
    fields: [registrations.quotationFileId],
    references: [files.id],
    relationName: "regQuotation",
  }),
  emissionFile: one(files, {
    fields: [registrations.emissionFileId],
    references: [files.id],
    relationName: "regEmission",
  }),
  mvisrFile: one(files, {
    fields: [registrations.mvisrFileId],
    references: [files.id],
    relationName: "regMvisr",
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
  obrFile: one(files, {
    fields: [insurances.obrFileId],
    references: [files.id],
    relationName: "insObr",
  }),
  transmittalFile: one(files, {
    fields: [insurances.transmittalFileId],
    references: [files.id],
    relationName: "insTransmittal",
  }),
  quotationFile: one(files, {
    fields: [insurances.quotationFileId],
    references: [files.id],
    relationName: "insQuotation",
  }),
  bankTransferFile: one(files, {
    fields: [insurances.bankTransferFileId],
    references: [files.id],
    relationName: "insBankTransfer",
  }),
}));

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
  office: one(offices, {
    fields: [tripTickets.officeId],
    references: [offices.id],
  }),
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
