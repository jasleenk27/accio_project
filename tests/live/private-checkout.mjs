// A fresh Chromium context has no shared cookies, disk cache or account.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { start } from "../../server/index.mjs";
import { restaurants } from "../../server/catalog.mjs";
const app = process.argv.includes("--bridge")
  ? await (await import("./bridge-host.mjs")).host()
  : await start({
      port: 0,
      host: "127.0.0.1",
      db: ":memory:",
      env: { AUTH_PROVIDER: "local", AI_PROVIDER: "compact" },
    });
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-webgl", "--disable-dev-shm-usage"],
});
try {
  const privatePage = async () => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(app.url + "/#profile");
    await page.getByLabel("Latitude").waitFor();
    return page;
  };
  const p = await privatePage();
  const state = async (page) => (await page.request.get(app.url + "/api/state")).json();
  const button = (name) => p.getByRole("button", { name, exact: true }).first().click();
  const { lat, lng } = restaurants.get("R001");
  await p.getByLabel("Latitude").fill(String(lat));
  assert.equal(await p.getByLabel("Longitude").evaluate((el) => el.checkValidity()), false);
  await p.getByLabel("Longitude").fill(String(lng));
  await button("Save profile");
  const input = p.getByLabel("Message Genie");
  await input.waitFor();
  assert.deepEqual((await state(p)).profile.coordinates, { lat, lng });
  await input.fill("add 6 D0001");
  await input.press("Enter");
  await p.locator('[data-kind="cart"]').waitFor();
  const cart = (await state(p)).cart;
  assert.equal(cart.eta_minutes, 10);
  assert.equal(cart.total, 2058);
  await p.goto(app.url + "/#cart");
  await button("Add delivery address");
  await p.getByLabel("Recipient name").fill("Demo Diner");
  await p.getByLabel(/House or flat/).fill("Sample Street");
  await button("Save and return to cart");
  await p
    .getByText(/10 min · saved point/)
    .first()
    .waitFor();
  assert.deepEqual((await state(p)).profile.coordinates, { lat, lng });
  await button("Review order");
  await p.locator('[data-confirm="1"]').click();
  await p.locator('[data-confirm="2"]').waitFor();
  assert.equal((await state(p)).orders.length, 0);
  await p.locator('[data-confirm="2"]').click();
  await p.locator("[data-status]").waitFor();
  assert.equal((await state(p)).orders.length, 1);
  await button("Cancel order");
  await p.locator('[data-status="Cancelled"]').waitFor();
  await p.reload();
  await p.locator('[data-status="Cancelled"]').waitFor();
  const other = await privatePage();
  assert.equal((await state(other)).orders.length, 0);
  assert.equal((await state(other)).profile.coordinates, null);
  console.log(
    "PASS private Chromium checkout, delivery point, address edit, second approval, tracking, cancellation, reload and fresh visitor",
  );
} finally {
  await browser.close();
  await app.close();
}
