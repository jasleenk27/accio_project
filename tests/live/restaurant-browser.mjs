import { strict as assert } from "node:assert";
import { chromium } from "playwright-core";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { start } from "../../server/index.mjs";

const folder = mkdtempSync(join(tmpdir(), "twiggy-restaurant-"));
const file = join(folder, "orders.sqlite");
const app = await start({
  port: 0,
  db: file,
  env: { AI_PROVIDER: "rules", AUTH_PROVIDER: "local" },
});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-webgl", "--disable-dev-shm-usage"],
});
const errors = [];
const pageAt = async (width) => {
  const p = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: "reduce" });
  p.setDefaultTimeout(9000);
  p.on("pageerror", (err) => errors.push(err.message));
  return p;
};
const button = (p, name) => p.getByRole("button", { name, exact: true });
const snap = async (p, name) => {
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    name + " exceeds viewport",
  );
  if (process.env.SCREENSHOTS)
    await p.screenshot({ path: join(process.env.SCREENSHOTS, name + ".png") });
};
async function register(page, email) {
  const r = await page.request.post(app.url + "/api/auth/signup", {
    data: { email, password: crypto.randomUUID() },
  });
  assert.equal(r.status(), 201);
  return r.json();
}
try {
  const owner = await pageAt(1280),
    manager = await pageAt(390),
    diner = await pageAt(390);
  await register(owner, "owner@example.test");
  await register(manager, "chef@example.test");
  const db = new DatabaseSync(file);
  const row = db.prepare("SELECT workspace FROM accounts WHERE email=?").get("owner@example.test");
  db.close();
  execFileSync(
    process.execPath,
    ["scripts/owner.mjs", "local", "owner@example.test", row.workspace],
    { env: { ...process.env, TWIGGY_DB: file } },
  );
  await owner.goto(app.url + "/#restaurant");
  await owner.getByText("Manage restaurant admins").click();
  await button(owner, "Create invite code").click();
  const code = await owner.getByLabel("One-time code").inputValue();
  await manager.goto(app.url + "/#restaurant");
  await manager.getByLabel("Restaurant invite code").fill(code);
  await button(manager, "Join restaurant").click();
  await manager.getByText("No active orders").waitFor();
  assert.equal(await manager.locator("select").last().locator("option").count(), 1);
  await snap(manager, "restaurant");
  await diner.goto(app.url + "/#dishes");
  await diner.getByText("How to order").click();
  await snap(diner, "menu");
  await diner.locator("[data-dish=D0001] button").click();
  await diner.locator(".mk-dock").click();
  await button(diner, "Add delivery address").click();
  assert.equal(await diner.getByText(/Latitude|Longitude/i).count(), 0);
  await diner.getByLabel("Recipient name").fill("Sample Diner");
  await diner.getByLabel(/House or flat/).fill("Flat 4, Sample Lane");
  await diner.getByLabel("Area or landmark").fill("Central");
  const pin = diner.getByLabel("PIN code");
  await pin.fill("000000");
  assert.equal(await pin.evaluate((el) => el.checkValidity()), false);
  await pin.fill("560001");
  await snap(diner, "address");
  await button(diner, "Save and return to cart").click();
  await diner.getByText(/Sample Diner.*560001/).waitFor();
  await snap(diner, "basket");
  await button(diner, "Review order").click();
  await diner.getByText(/Sample Diner.*560001/).waitFor();
  await diner.locator("[data-confirm]").click();
  await diner.locator("[data-status]").waitFor();
  await button(manager, "Refresh").click();
  await button(manager, "Accept order").click();
  await button(manager, "Start preparing").waitFor();
  await snap(manager, "ticket");
  await button(manager, "Start preparing").click();
  await diner.locator('[data-status="Preparing"]').waitFor();
  await button(manager, "Send for delivery").click();
  await button(manager, "Mark delivered").click();
  await diner.locator('[data-status="Delivered"]').waitFor();
  await diner.reload();
  await diner.getByText(/Sample Diner.*560001/).waitFor();
  await snap(diner, "delivered");
  await button(owner, "Refresh").click();
  await owner.getByText("chef@example.test").waitFor();
  await snap(owner, "owner");
  owner.on("dialog", (dialog) => dialog.accept());
  await button(owner, "Revoke").click();
  await owner.getByText("chef@example.test").waitFor({ state: "detached" });
  await button(manager, "Refresh").click();
  await manager.getByText(/do not manage/).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS mobile address, PIN, checkout, owner invite, manager progress, customer tracking, persistence and revocation",
  );
} finally {
  await browser.close();
  await app.close();
  rmSync(folder, { recursive: true, force: true });
}
