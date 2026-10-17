/**
 * Utility to convert verbose provincial office and department names into concise acronyms.
 */
export function getOfficeShortcut(officeName: string | null | undefined): string {
  if (!officeName) return "PGSO";
  const str = officeName.trim();
  const parenMatch = str.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) return parenMatch[1].trim();
  const lower = str.toLowerCase();
  if (lower.includes("govern") || lower.includes("pgo")) return "PGO";
  if (lower.includes("admin") || lower.includes("pao")) return "PAO";
  if (lower.includes("plan") || lower.includes("ppdo")) return "PPDO";
  if (lower.includes("engineer") || lower.includes("peo")) return "PEO";
  if (lower.includes("health") || lower.includes("pho")) return "PHO";
  if (lower.includes("agricult") || lower.includes("fisher") || lower.includes("opag")) return "OPAg";
  if (lower.includes("disaster") || lower.includes("drrm") || lower.includes("pdrrmo")) return "PDRRMO";
  if (lower.includes("welfare") || lower.includes("pswdo") || lower.includes("social")) return "PSWDO";
  if (lower.includes("treasur") || lower.includes("pto")) return "PTO";
  if (lower.includes("account") || lower.includes("pacco")) return "PACCO";
  if (lower.includes("budget") || lower.includes("pbo")) return "PBO";
  if (lower.includes("assessor") || lower.includes("passo")) return "PASSO";
  if (lower.includes("legal") || lower.includes("plo")) return "PLO";
  if (lower.includes("veterin") || lower.includes("provet")) return "ProVet";
  if (lower.includes("pool")) return "Central Pool";
  if (lower.includes("general services") || lower.includes("pgso")) return "PGSO";
  return str.length > 20 ? `${str.slice(0, 18)}...` : str;
}
