import { chromium } from "playwright";

async function debug() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on("console", (msg) => console.log(`[Browser Console] ${msg.type()}: ${msg.text()}`));
  page.on("pageerror", (err) => console.log(`[Browser Page Error] ${err.message}`));

  await page.goto("http://localhost:3000/");
  console.log("Initial URL:", page.url());

  const usernameInput = page.locator('input[name="username"]');
  const passwordInput = page.locator('input[type="password"]');
  const loginButton = page.getByRole("button", { name: "Log in" });

  await usernameInput.fill("insuranceofficer@sample.com");
  await passwordInput.fill("password123");

  console.log("Form values filled. Clicking Log in...");
  await loginButton.click();

  await page.waitForTimeout(4000);

  console.log("URL after 4 seconds:", page.url());
  const bodyText = await page.locator("body").innerText();
  console.log("Body snippet:\n", bodyText.substring(0, 400));

  const cookies = await context.cookies();
  console.log("Cookies present:", cookies.map((c) => ({ name: c.name, domain: c.domain, path: c.path })));

  await browser.close();
}

debug().catch(console.error);
