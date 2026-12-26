import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { start } from "../../server/index.mjs";
const app = await start({
  port: 0,
  db: ":memory:",
  env: { AUTH_PROVIDER: "local", AI_PROVIDER: "compact" },
});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-webgl", "--disable-dev-shm-usage"],
});
const errors = [];
async function page(url) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({ results: [[{ transcript: "add D0001" }]] });
        this.onend();
      }
      abort() {}
    };
  });
  await p.goto(url);
  await p.getByLabel("Message Genie").waitFor();
  return p;
}
async function send(p, text) {
  const input = p.getByLabel("Message Genie");
  await input.fill(text);
  await input.press("Enter");
}
async function chat(p, text, kind) {
  const ready = p.waitForResponse((r) => r.url().endsWith("/api/chat"));
  await send(p, text);
  assert((await ready).ok());
  await p.locator('[data-kind="' + kind + '"]').waitFor();
  await p.waitForFunction(
    (value) => document.querySelector(".mk-user")?.textContent === value,
    text,
  );
}
const state = async (p) => (await p.request.get(app.url + "/api/state")).json();
try {
  const host = await page(app.url + "/#order");
  await send(host, "/voice");
  assert.equal(await host.getByLabel("Message Genie").inputValue(), "add D0001");
  assert.equal((await state(host)).cart.count, 0);
  await chat(host, "add D0001", "cart");
  await chat(host, "swap the dosa for something less spicy", "swap");
  await host.locator("article[data-dish] button").first().click();
  await host.locator(".mk-notice").waitFor();
  assert((await state(host)).cart.items[0].spice_level < 4);
  await send(host, "/group open");
  const link = await host.getByText(/Share privately/).innerText();
  const guest = await page(link.slice(link.indexOf("http")));
  await send(guest, "/group add D0005");
  await guest.getByText(/to the host’s cart/).waitFor();
  assert.equal((await state(host)).cart.count, 2);
  assert.equal((await state(guest)).cart.count, 0);
  await chat(host, "checkout", "review");
  assert.equal((await state(host)).orders.length, 0);
  await chat(host, "yes", "placed");
  assert.equal((await state(host)).orders.length, 1);
  await host.getByText(/Your order · Placed/).waitFor();
  await host.getByText(/Your order · Accepted/).waitFor({ timeout: 15000 });
  assert(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log(
    "PASS mobile chat, mocked dictation, atomic swap, isolated group link, confirmation and live updates",
  );
} finally {
  await browser.close();
  await app.close();
}
