/**
 * Shared Philippine PGSO / LTO input validation helpers and patterns
 * used across Requesting Office, Walk-In Trip Ticket, Driver, Vehicle,
 * Office, and User Provisioning schemas.
 */

export const PLATE_NUMBER_REGEX = /^[A-Z0-9][A-Z0-9\s-]{2,13}[A-Z0-9]$/i;

export const LTO_LICENSE_NO_REGEX =
  /^[A-Z](?:\d{2}|[A-Z0-9]\d)-\d{2}-\d{5,7}(?:\s*(?:\([A-Za-z0-9,\s./-]+\)|Codes?\s*[A-Za-z0-9,\s./-]+|[A-Za-z0-9,\s./-]{1,24}))?$/i;

/**
 * Auto-formats a Philippine LTO driver's license number into `XXX-XX-XXXXXX(X)` uppercase standard format.
 */
export function formatPhLtoLicenseNo(rawValue: string): string {
  const cleaned = rawValue
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);

  if (cleaned.length <= 3) return cleaned;
  if (cleaned.length <= 5) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
  }
  return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(5, 12)}`;
}

export const PERSON_NAME_ALLOWED_REGEX = /^[\p{L}][\p{L}\s.,'-]{1,}$/u;

export const VEHICLE_MODEL_ALLOWED_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s.,/&()-]{2,99}$/;

export const PHONE_ALLOWED_REGEX = /^[0-9+()-\s]{7,20}$/;

export const DECIMAL_AMOUNT_REGEX = /^\d+(\.\d{1,2})?$/;

export function isValidPlateNumber(value: string): boolean {
  const clean = value.trim().toUpperCase();
  if (!PLATE_NUMBER_REGEX.test(clean)) return false;
  if (/(.)\1{3,}/.test(clean.replace(/[\s-]/g, ""))) return false;
  const hasDigit = /\d/.test(clean);
  const hasLetter = /[A-Z]/.test(clean);
  const isGovNumericProtocol = /^\d{3,4}-\d{4,6}$/.test(clean);
  return (hasDigit && hasLetter) || isGovNumericProtocol;
}

export function isValidLtoLicenseNo(value: string): boolean {
  const clean = value.trim();
  return LTO_LICENSE_NO_REGEX.test(clean);
}

export function isValidPersonName(value: string): boolean {
  const clean = value.trim().replace(/\s+/g, " ");
  if (clean.length < 4 || !PERSON_NAME_ALLOWED_REGEX.test(clean)) return false;
  const parts = clean.split(" ").filter((p) => p.replace(/[^A-Za-z\p{L}]/gu, "").length >= 1);
  if (parts.length < 2) return false;
  const letterTokens = parts.filter((p) => /[\p{L}]{2,}/u.test(p));
  return letterTokens.length >= 1;
}

export function isValidVehicleModel(value: string): boolean {
  const clean = value.trim().replace(/\s+/g, " ");
  if (clean.length < 4 || !VEHICLE_MODEL_ALLOWED_REGEX.test(clean)) return false;
  if (/(.)\1{3,}/i.test(clean.replace(/\s+/g, ""))) return false;
  return clean.includes(" ") || /\d/.test(clean);
}

export function isValidOfficeOrAgencyName(value: string): boolean {
  const clean = value.trim().replace(/\s+/g, " ");
  if (clean.length < 4) return false;
  if (!/^[A-Za-z0-9][A-Za-z0-9\s.,/&()-]+$/.test(clean)) return false;
  return !/(.)\1{3,}/i.test(clean.replace(/\s+/g, ""));
}

export function isValidPhoneNumber(value: string): boolean {
  const clean = value.trim();
  if (!PHONE_ALLOWED_REGEX.test(clean)) return false;
  if (!clean.includes("-")) return false;
  const digits = clean.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 13;
}

export function isPositiveFuelLiters(value: string): boolean {
  const clean = value.trim();
  if (!DECIMAL_AMOUNT_REGEX.test(clean)) return false;
  const num = parseFloat(clean);
  return Number.isFinite(num) && num > 0 && num <= 5000;
}

export function hasControlDigits(value: string): boolean {
  return /\d/.test(value.trim());
}
