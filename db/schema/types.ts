import type { files } from "./files";
import type { offices } from "./offices";
import type { users, officeHeadDelegations } from "./users";
import type { vehicles, registrations, insurances } from "./vehicles";
import type { incidentReports } from "./incidents";
import type {
  tripRequests,
  tripTickets,
  risIssuances,
  tripLiquidations,
  itineraryStops,
  driverFieldLogs,
} from "./trip-tickets";
import type { geoLocations, geoRoutes } from "./geo";
import type { systemSettings } from "./system-settings";

export type Office = typeof offices.$inferSelect;
export type InsertOffice = typeof offices.$inferInsert;

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export type OfficeHeadDelegation = typeof officeHeadDelegations.$inferSelect;
export type InsertOfficeHeadDelegation = typeof officeHeadDelegations.$inferInsert;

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

export type DriverFieldLog = typeof driverFieldLogs.$inferSelect;
export type InsertDriverFieldLog = typeof driverFieldLogs.$inferInsert;

export type GeoLocation = typeof geoLocations.$inferSelect;
export type InsertGeoLocation = typeof geoLocations.$inferInsert;

export type GeoRoute = typeof geoRoutes.$inferSelect;
export type InsertGeoRoute = typeof geoRoutes.$inferInsert;
