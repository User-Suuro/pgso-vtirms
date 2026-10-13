export interface SystemSettings {
  renewalWindowMonths: number;
  expiringThresholdDays: number;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_RENEWAL_WINDOW_MONTHS = 3;
export const DEFAULT_EXPIRING_THRESHOLD_DAYS = 30;
