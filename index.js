import { chromium } from "patchright";
import { expect } from "patchright/test";
import { generate } from "otplib";

if (!process.env.EMAIL || !process.env.PASSWORD) {
  throw new Error("Missing required environment variables: EMAIL or PASSWORD");
}
const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
const page = await context.newPage();
try {
  await page.goto("https://dashboard.katabump.com/auth/login");
  await page.getByLabel("Email").fill(process.env.EMAIL);
  await page.getByLabel("Password").fill(process.env.PASSWORD);
  await expect(async () => {
    if (
      (await page.locator('input[name="cf-turnstile-response"]').inputValue())
        .length
    ) {
      return;
    }
    const { x, y, height } = await page
      .locator('iframe[src*="challenges.cloudflare.com"]')
      .boundingBox();
    await page.mouse.click(x + 30, y + height / 2);
    throw new Error();
  }).toPass({ timeout: 30000 });
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/auth/login");
  if (new URL(page.url()).pathname === "/auth/2fa") {
    if (!process.env.SECRET) {
      throw new Error(
        "2FA is required for this account, but SECRET environment variable is missing",
      );
    }
    await page
      .getByLabel("Code")
      .fill(await generate({ secret: process.env.SECRET }));
    await page.getByLabel("Code").press("Enter");
  }
  await page.getByRole("link", { name: "See", exact: true }).click();
  await expect(async () => {
    await page.getByRole("button", { name: "Renew", exact: true }).click();
    await expect(page.locator("#renew-modal")).toBeVisible();
  }).toPass();
  await page
    .locator("#renew-modal button")
    .filter({ hasText: "Renew" })
    .click();
  console.log(await page.locator(".alert-danger, .alert-success").innerText());
} catch (err) {
  throw err;
} finally {
  await context.close();
  await browser.close();
}
