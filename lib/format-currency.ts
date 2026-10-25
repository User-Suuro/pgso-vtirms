/**
 * Utility functions for parsing and formatting Philippine Peso currency values.
 * Handles messy database strings containing duplicate currency symbols, commas, or prefixes.
 */

/**
 * Normalizes any currency string or number to a numeric value.
 * Handles inputs with existing currency symbols (₱, PHP, P), commas, or whitespace.
 */
export function parseCurrencyAmount(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "number") return isNaN(val) ? null : val;
  const cleaned = String(val).replace(/[^0-9.-]/g, "").trim();
  if (!cleaned) return null;
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? null : parsed;
}

/**
 * Formats a currency value as a standardized number string (e.g. "5,200.00").
 * Strips any pre-existing currency symbols to prevent duplicate prefixes.
 */
export function formatCurrencyNumber(val: string | number | null | undefined): string | null {
  const num = parseCurrencyAmount(val);
  if (num === null) return null;
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Formats a currency value with the Unicode Philippine Peso symbol (e.g. "₱5,200.00").
 * Guarantees exactly one peso symbol with properly formatted commas and decimals.
 */
export function formatPeso(val: string | number | null | undefined, fallback: string = "None"): string {
  const formatted = formatCurrencyNumber(val);
  return formatted ? `₱${formatted}` : fallback;
}
