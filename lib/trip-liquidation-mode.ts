/**
 * Decides who handles trip arrival and liquidation.
 *
 * - Single pass (PGSO TTP): PGSO's own office trips and Civilian lending trips.
 *   TTP marks the trip returned and records the full liquidation in one go.
 * - Two step (RO then TTP): every other Capitol office. The office's RO marks the trip
 *   returned and submits the initial liquidation; PGSO TTP then does the final audit.
 */
export interface LiquidationModeInput {
  requestingOffice?: string | null;
  isCivilianLending?: boolean | null;
}

export function isPgsoRequestingOffice(officeName: string | null | undefined): boolean {
  const value = (officeName || "").toLowerCase();
  return (
    value.includes("general services") ||
    value.includes("pgso") ||
    value.includes("central pool")
  );
}

export function isSinglePassLiquidation(input: LiquidationModeInput): boolean {
  if (input.isCivilianLending) return true;
  const office = (input.requestingOffice || "").toLowerCase();
  if (office.includes("civilian")) return true;
  return isPgsoRequestingOffice(office);
}
