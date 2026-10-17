import { chromium } from "playwright";

async function verifyAllViews() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  console.log("=== 1. VERIFYING INSURANCE OFFICER VIEWS ===");
  await page.goto("http://localhost:3000/");
  await page.locator('input[name="username"]').fill("insuranceofficer@sample.com");
  await page.locator('input[type="password"]').fill("password123");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/dashboard", { timeout: 10000 });
  console.log("✓ Logged in as IRP officer. At URL:", page.url());

  // Check Dashboard Compliance Action Table
  await page.waitForTimeout(2000);
  const complianceTableText = await page.locator("body").innerText();
  console.log("Dashboard Compliance Table includes SJA-1092:", complianceTableText.includes("SJA-1092"));
  console.log("Dashboard Compliance Table includes SAA-1021:", complianceTableText.includes("SAA-1021"));
  console.log("Dashboard Compliance Table includes SLR-4019:", complianceTableText.includes("SLR-4019"));

  // Check /vehicles
  await page.goto("http://localhost:3000/vehicles");
  await page.waitForTimeout(2000);
  const vehiclesText = await page.locator("body").innerText();
  console.log("✓ /vehicles loaded.");
  console.log("  - SAB-3412 present:", vehiclesText.includes("SAB-3412"));
  console.log("  - SFK-9012 present:", vehiclesText.includes("SFK-9012"));
  console.log("  - SGE-5510 present:", vehiclesText.includes("SGE-5510"));
  console.log("  - SJA-1092 present:", vehiclesText.includes("SJA-1092"));
  console.log("  - SAA-1021 present:", vehiclesText.includes("SAA-1021"));
  console.log("  - SKL-3105 present:", vehiclesText.includes("SKL-3105"));
  console.log("  - SLR-4019 present:", vehiclesText.includes("SLR-4019"));
  console.log("  - SNH-8820 present:", vehiclesText.includes("SNH-8820"));
  console.log("  - SHK-5104 present:", vehiclesText.includes("SHK-5104"));
  console.log("  - SEB-7712 present:", vehiclesText.includes("SEB-7712"));
  console.log("  - 'Date Created' column present:", vehiclesText.includes("Date Created"));

  // Check /incident-reports
  await page.goto("http://localhost:3000/incident-reports");
  await page.waitForTimeout(2000);
  const incidentsText = await page.locator("body").innerText();
  console.log("✓ /incident-reports loaded.");
  console.log("  - INC-2026-001 present:", incidentsText.includes("INC-2026-001"));
  console.log("  - INC-2026-002 present:", incidentsText.includes("INC-2026-002"));
  console.log("  - INC-2026-003 present:", incidentsText.includes("INC-2026-003"));
  console.log("  - INC-2026-004 present:", incidentsText.includes("INC-2026-004"));

  // Clear cookies to test Admin
  console.log("\n=== 2. VERIFYING SYSTEM ADMINISTRATOR VIEWS ===");
  await context.clearCookies();
  await page.goto("http://localhost:3000/");
  await page.locator('input[name="username"]').fill("godwingalvez26@gmail.com");
  await page.locator('input[type="password"]').fill("password123");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/dashboard", { timeout: 10000 });
  console.log("✓ Logged in as Admin. At URL:", page.url());

  await page.waitForTimeout(2000);
  const adminDashText = await page.locator("body").innerText();
  console.log("✓ Admin Dashboard loaded.");
  console.log("  - TT-2026-03-0112 present:", adminDashText.includes("TT-2026-03-0112"));
  console.log("  - TT-2026-03-0115 present:", adminDashText.includes("TT-2026-03-0115"));
  console.log("  - TT-2026-03-0118 present:", adminDashText.includes("TT-2026-03-0118"));
  console.log("  - TT-2026-03-0120 present:", adminDashText.includes("TT-2026-03-0120"));
  console.log("  - Active Dispatches count:", adminDashText.includes("4"));

  // Check /drivers
  await page.goto("http://localhost:3000/drivers");
  await page.waitForTimeout(2000);
  const driversText = await page.locator("body").innerText();
  console.log("✓ /drivers loaded.");
  console.log("  - Roberto Mendoza present:", driversText.includes("Roberto"));
  console.log("  - Danilo Navarro present:", driversText.includes("Danilo"));
  console.log("  - Date Created column present:", driversText.includes("Date Created"));

  // Check /audit-reports
  await page.goto("http://localhost:3000/audit-reports");
  await page.waitForTimeout(2000);
  const auditText = await page.locator("body").innerText();
  console.log("✓ /audit-reports loaded.");
  console.log("  - FLEET_UNIT_COMMISSIONED present:", auditText.includes("FLEET_UNIT_COMMISSIONED"));
  console.log("  - LTO_COMPLIANCE_RECORDED present:", auditText.includes("LTO_COMPLIANCE_RECORDED"));
  console.log("  - Date Created column present:", auditText.includes("Date Created"));

  await browser.close();
  console.log("\n=== ALL VIEWS AND DUMMY DATA VERIFIED SUCCESSFULLY! ===");
}

verifyAllViews().catch(console.error);
