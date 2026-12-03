export interface SystemSettings {
  renewalWindowMonths: number;
  expiringThresholdDays: number;
  userInactivityThresholdDays?: number;
  maxConvoyVehicles?: number;
  fuelPriceDiesel?: string;
  fuelPriceGasoline?: string;
  fuelPriceUpdatedAt?: string;
  nextRisCounter?: number;
  liquidationVariancePercent?: number;
  emergencyGraceDays?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface EmailSettingsSummary {
  smtpUser: string;
  smtpFromName: string;
  hasPassword: boolean;
  source: "database" | "env" | "unconfigured";
  updatedAt?: string;
}

export const DEFAULT_PGSO_SMTP_EMAIL = "pgso.camnorte20@gmail.com";
export const DEFAULT_PGSO_SMTP_FROM_NAME = "PGSO-VTIRMS";

export const DEFAULT_RENEWAL_WINDOW_MONTHS = 3;
export const DEFAULT_EXPIRING_THRESHOLD_DAYS = 30;
export const DEFAULT_USER_INACTIVITY_THRESHOLD_DAYS = 7;
export const DEFAULT_MAX_CONVOY_VEHICLES = 5;
export const MIN_CONVOY_VEHICLES_LIMIT = 1;
export const MAX_CONVOY_VEHICLES_LIMIT = 15;
export const DEFAULT_FUEL_PRICE_DIESEL = "68.50";
export const DEFAULT_FUEL_PRICE_GASOLINE = "66.20";
export const DEFAULT_NEXT_RIS_COUNTER = 3206;
export const DEFAULT_LIQUIDATION_VARIANCE_PERCENT = 20;
export const DEFAULT_EMERGENCY_GRACE_DAYS = 1;
