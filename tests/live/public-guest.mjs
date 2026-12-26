// Opt-in. A new browser context on your HTTPS site opens a disposable guest cart.
// Stop at preview, dismiss the review and clear the test basket. No placement.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const app =
  process.argv[2] === "--bridge" ? await (await import("./bridge-host.mjs")).host(true) : null;
const target = new URL(app?.url ?? process.argv[2]);
if (
  (!app && target.protocol !== "https:") ||
  target.pathname !== "/" ||
  target.username ||
  target.password ||
  target.search ||
  target.hash
)
  throw Error("Supply the plain HTTPS website origin.");
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-dev-shm-usage"],
});
try {
  const context = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    reducedMotion: "reduce",
  });
  assert.equal((await context.cookies()).length, 0);
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  const root = await page.goto(target.href, { waitUntil: "domcontentloaded" });
  assert.equal(root.status(), 200);
  assert.equal(new URL(page.url()).origin, target.origin);
  await page.locator(".quick-start button").first().click();
  await page.getByLabel("Message Genie").waitFor();
  console.log("PASS clean browser, home and Genie");
  const state = () =>
    page.evaluate(async () => {
      const res = await fetch("/api/state");
      if (!res.ok) throw Error("No guest state");
      const { sessionId, account, cart, orders, googleClientId } = await res.json();
      return {
        sessionId,
        account: !!account,
        cart: { count: cart.count, total: cart.total },
        orders: { length: orders.length },
        googleClientId: !!googleClientId,
      };
    });
  const initial = await state();
  assert(!initial.account && !initial.cart.count && !initial.orders.length);
  console.log("Guest online, Google option configured:", Boolean(initial.googleClientId));
  await page.goto(target.origin + "/#dishes");
  await page.getByLabel("Search menu").fill("D0001");
  await page.locator('article[data-dish="D0001"] button').click();
  await page.getByRole("button", { name: "Cart (1)", exact: true }).click();
  const click = (name) => page.getByRole("button", { name, exact: true }).first().click();
  await click("Review order");
  await page.locator('[data-confirm="1"]').waitFor();
  assert.equal((await state()).cart.total, 343);
  await click("Back to cart");
  await click("Clear cart");
  await page.getByText("Choose a dish and tap Add to get started.").waitFor();
  await page.reload();
  await page.getByText("Choose a dish and tap Add to get started.").waitFor();
  const after = await state();
  assert(!after.orders.length && !after.cart.count);
  assert.equal(after.sessionId, initial.sessionId);
  assert.deepEqual(errors, []);
  console.log(
    "PASS menu, D0001, cart, ₹343 preview, dismissal, clear cart and reload. Zero orders.",
  );
} finally {
  await browser.close();
  await app?.close();
}
