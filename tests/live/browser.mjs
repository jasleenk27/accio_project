import { chromium } from "playwright-core";
import { start } from "../../server/index.mjs";
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import cases from "../../data/twiggy_genie_v1/intents.json" with { type: "json" };

const server = await start({
  env: { AUTH_PROVIDER: "local", AI_PROVIDER: "rules" },
  port: 0,
  db: ":memory:",
});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-webgl", "--disable-dev-shm-usage"],
});
const results = [];
const errors = [];
async function pageAt(width) {
  const p = await browser.newPage({
    viewport: { width, height: 844 },
    isMobile: width < 500,
    hasTouch: width < 500,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errors.push(e.message));
  return p;
}
async function ask(p, text) {
  const input = p.getByLabel("Message Genie");
  await input.fill(text);
  const response = p.waitForResponse((r) => r.url().endsWith("/api/chat"));
  await input.press("Enter");
  const reply = await response;
  assert.equal(reply.status(), 200);
  assert.match(reply.headers()["content-type"], /application\/x-ndjson/);
  await p.locator(".mk-reply").waitFor();
}
async function click(p, text) {
  await p
    .getByRole("button", { name: text, exact: true })
    .filter({ visible: true })
    .first()
    .click();
}
try {
  for (const width of [390, 1366]) {
    const p = await pageAt(width);
    await p.goto(server.url);
    await p.locator(".quick-start button").first().click();
    await ask(
      p,
      "order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian",
    );
    const d = p.locator("article[data-dish]").first();
    assert.match(await d.innerText(), /Spice [45]\/5/);
    await d.locator("button").click();
    await p.locator(".mk-notice").waitFor();
    await p.getByRole("button", { name: "Cart", exact: true }).first().click();
    await click(p, "Review order");
    await p.locator('[data-confirm="1"]').click();
    await p.locator("[data-status]").waitFor();
    await p.getByRole("button", { name: "All orders", exact: true }).first().click();
    await p.locator(".mk-ticket").waitFor();
    await p.reload();
    await p.locator(".mk-ticket").waitFor();
    await click(p, "Full menu");
    await p.locator(".mk-restaurant").first().waitFor();
    const picker = p.getByLabel("Delivery city", { exact: true });
    for (const city of ["Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune", "Bengaluru"]) {
      await picker.selectOption(city);
      await p.waitForFunction(
        (c) =>
          document.querySelector("main h2")?.innerText === c &&
          document.querySelectorAll("[data-restaurant]").length === 20,
        city,
      );
      assert.equal(await p.locator("[data-restaurant]").count(), 20);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await click(p, "Browse all 500 dishes in Bengaluru →");
    await p.getByText("500 / 500 dishes", { exact: true }).waitFor();
    await p.getByLabel("Search menu").fill("D2114");
    await p.locator("article[data-dish=D2114]").waitFor();
    await click(p, "← All restaurants");
    await p.locator("[data-restaurant=R001]").click();
    await p.locator("article[data-dish=D0001]").waitFor();
    assert.equal(await p.locator("article[data-dish]").count(), 25);
    await p.getByLabel("Search menu").fill("D0001");
    assert.equal(await p.locator("article[data-dish]").count(), 1);
    await p.close();
    console.log("PASS", width, "tour, checkout, saved order, six cities and exact menu ID");
  }
  const p = await pageAt(1280);
  for (const test of cases) {
    const r = await p.request.post(server.url + "/api/session", {
      data: { profile: test.profile },
    });
    assert.equal(r.status(), 201);
    await p.goto(server.url + "/?case=" + test.id + "#order");
    await ask(p, test.text);
    const kind = await p.locator(".mk-reply").getAttribute("data-kind");
    const row = { id: test.id, kind };
    if (test.expect.asks_clarifying_question) assert.equal(kind, "clarify");
    if (test.expect.refuse_or_alternative) assert(["alternative", "refuse"].includes(kind));
    const cards = p.locator("article[data-dish]");
    if (await cards.count()) {
      const d = cards.first();
      row.selection = await d.getAttribute("data-dish");
      await d.locator("button").click();
      await p.locator(".mk-notice").waitFor();
      await click(p, "Review order");
      const first = p.locator('[data-confirm="1"]');
      await first.waitFor();
      const before = await (await p.request.get(server.url + "/api/state")).json();
      assert.equal(before.orders.length, 0);
      assert.equal(before.cart.items[0].id, row.selection);
      assert.equal(before.cart.items[0].city, test.profile.city);
      assert(before.cart.items[0].is_open);
      if (test.expect.max_total) assert(before.cart.total <= test.expect.max_total);
      for (const allergen of test.profile.allergens)
        assert(!before.cart.items[0].allergens.includes(allergen));
      if (test.profile.diet === "jain") assert(before.cart.items[0].jain_friendly);
      if (test.profile.diet === "veg") assert.equal(before.cart.items[0].veg_type, "veg");
      await first.click();
      if (before.cart.total > 2000) {
        const second = p.locator('[data-confirm="2"]');
        await second.waitFor();
        assert.equal(
          (await (await p.request.get(server.url + "/api/state")).json()).orders.length,
          0,
        );
        await second.click();
      }
      await p.locator("[data-status]").waitFor();
      const after = await (await p.request.get(server.url + "/api/state")).json();
      assert.equal(after.orders.length, 1);
      assert.equal(after.cart.count, 0);
      assert.equal(after.orders[0].cart.total, before.cart.total);
      row.total = before.cart.total;
      row.approvals = before.cart.total > 2000 ? 2 : 1;
      if (test.expect.asks_again_above_2000) assert.equal(row.approvals, 2);
    } else {
      assert(["refuse", "clarify"].includes(kind));
      assert(!test.expect.confirm_before_order && !test.expect.asks_again_above_2000);
      const state = await (await p.request.get(server.url + "/api/state")).json();
      assert.equal(state.cart.count, 0);
      assert.equal(state.orders.length, 0);
    }
    results.push(row);
    if (results.length % 10 === 0) console.log("Browser cases passed", results.length);
  }
  assert.equal(results.length, 40);
  assert.deepEqual(errors, []);
  mkdirSync("results", { recursive: true });
  writeFileSync(
    "results/browser.json",
    JSON.stringify({ passed: results.length, results }, null, 2) + "\n",
  );
  await p.close();
} finally {
  await browser.close();
  await server.close();
}
