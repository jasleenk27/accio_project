import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { start } from "../../server/index.mjs";
import { dishPhotoKey } from "../../src/dishPhoto.ts";
import dishes from "../../data/twiggy_genie_v1/dishes.json" with { type: "json" };
import restaurants from "../../data/twiggy_genie_v1/restaurants.json" with { type: "json" };

const server = await start({
  env: { AUTH_PROVIDER: "local", AI_PROVIDER: "compact" },
  port: 0,
  db: ":memory:",
});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-webgl", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({
  viewport: { width: 1366, height: 900 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push([r.status(), r.url()]);
});
const cityOf = new Map(restaurants.map((r) => [r.id, r.city]));
const source = new Map(dishes.map((d) => [d.id, d]));
const photos = new Set(),
  seen = new Set();
try {
  await page.goto(server.url + "/#dishes");
  await page.getByText("500 / 500 dishes", { exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1366, 920, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page
      .locator(".mk-dish-photo")
      .first()
      .evaluate((img) => img.decode());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.PHOTO_CAPTURE_DIR) {
      await page.screenshot({ path: process.env.PHOTO_CAPTURE_DIR + "/menu-" + width + ".png" });
    }
  }
  await page.setViewportSize({ width: 1366, height: 900 });
  for (const city of ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"]) {
    if (city !== "Bengaluru")
      await page.getByLabel("Delivery city", { exact: true }).selectOption(city);
    await page.getByRole("heading", { name: city + " dishes", exact: true }).waitFor();
    const more = page.getByRole("button", { name: /Show more/ });
    for (let i = 0; i < 17 && (await more.count()); i++) await more.click();
    const rows = await page.locator(".mk-dish").evaluateAll((cards) =>
      cards.map((card) => {
        const image = card.querySelector("img");
        return {
          id: card.dataset.dish,
          name: image.alt,
          path: new URL(image.src).pathname,
          overflow: card.scrollWidth > card.clientWidth + 1,
        };
      }),
    );
    assert.equal(rows.length, 500);
    for (const row of rows) {
      assert(!seen.has(row.id));
      const d = source.get(row.id);
      assert.equal(cityOf.get(d.restaurant_id), city);
      assert.equal(row.name, d.name);
      assert.equal(row.path, "/food/" + dishPhotoKey(d) + ".webp");
      assert(!row.overflow);
      photos.add(row.path);
      seen.add(row.id);
    }
  }
  await page.evaluate(
    async (files) =>
      Promise.all(
        files.map(async (file) => {
          const img = new Image();
          img.src = file;
          await img.decode();
          if (!img.naturalWidth || img.naturalWidth !== img.naturalHeight) throw Error(file);
        }),
      ),
    [...photos],
  );
  assert.equal(seen.size, 3000);
  assert.deepEqual(errors, []);
  console.log(
    "PASS browser",
    seen.size,
    "cards across six city menus,",
    photos.size,
    "decoded images, mobile and desktop",
  );
} finally {
  await browser.close();
  await server.close();
}
