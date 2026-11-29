/**
 * Formats Philippine mobile and landline contact numbers automatically with dashes.
 * - Mobile (`09...`): `09XX-XXX-XXXX`
 * - Mobile without leading zero (`9...`): `9XX-XXX-XXXX`
 * - International mobile (`+639...` / `639...`): `+63-9XX-XXX-XXXX`
 * - Regional landline (`0...` non-09, e.g. `054...`): `0XX-XXX-XXXX`
 * - 7-digit local landline: `XXX-XXXX`
 */
export function formatPhContactNumber(rawValue: string): string {
  const trimmed = rawValue.trimStart();
  const digits = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+") || digits.startsWith("639")) {
    if (!digits) return "+";
    if (digits.startsWith("63")) {
      const localDigits = digits.slice(2, 12);
      const part1 = localDigits.slice(0, 3);
      const part2 = localDigits.slice(3, 6);
      const part3 = localDigits.slice(6, 10);
      return ["+63", part1, part2, part3].filter(Boolean).join("-");
    }
    return `+${digits.slice(0, 15)}`;
  }

  if (digits.startsWith("09")) {
    const capped = digits.slice(0, 11);
    const part1 = capped.slice(0, 4);
    const part2 = capped.slice(4, 7);
    const part3 = capped.slice(7, 11);
    return [part1, part2, part3].filter(Boolean).join("-");
  }

  if (digits.startsWith("9")) {
    const capped = digits.slice(0, 10);
    const part1 = capped.slice(0, 3);
    const part2 = capped.slice(3, 6);
    const part3 = capped.slice(6, 10);
    return [part1, part2, part3].filter(Boolean).join("-");
  }

  if (digits.startsWith("0") && digits.length >= 2 && digits[1] !== "9") {
    const capped = digits.slice(0, 10);
    const part1 = capped.slice(0, 3);
    const part2 = capped.slice(3, 6);
    const part3 = capped.slice(6, 10);
    return [part1, part2, part3].filter(Boolean).join("-");
  }

  if (digits.length > 3) {
    const capped = digits.slice(0, 11);
    return `${capped.slice(0, 3)}-${capped.slice(3)}`;
  }

  return trimmed.replace(/[^0-9+()-]/g, "").slice(0, 20);
}
