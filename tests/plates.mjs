import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--enable-unsafe-swiftshader"],
});
const plates = ["macaroni", "sandwich", "momos", "rolls", "skewers", "waffle"];
const issues = [];
async function suite(width, height, motion) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: motion ? "no-preference" : "reduce",
  });
  page.on("pageerror", (error) => issues.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") issues.push(msg.text().slice(0, 110));
  });
  page.setDefaultTimeout(45000);
  const loc = (s) => page.locator(s);
  try {
    const fixture = "https://twiggy.test/standalone.html?scene=18";
    await page.route(fixture, (route) =>
      route.fulfill({
        path: fileURLToPath(new URL("../../Twiggy-Night-Kitchen.html", import.meta.url)),
        contentType: "text/html",
      }),
    );
    await page.goto(fixture);
    for (const [i, name] of plates.entries()) {
      if (i) await loc(".flow-nav button").nth(i).click();
      const stage = loc('.plate-stage[data-dish="' + name + '"][data-live="' + motion + '"]');
      await stage.waitFor();
      await stage.locator("img").evaluate((i) => i.decode());
      await page.waitForFunction(
        () => getComputedStyle(document.querySelector(".flow-body")).opacity === "1",
      );
      await page.evaluate(() => document.fonts.ready);
      if (motion) {
        await stage.hover({ position: { x: 30, y: 45 } });
        await page.waitForTimeout(610);
      }
      const r = await stage.boundingBox(),
        panel = await loc(".flow-panel").boundingBox();
      assert.ok(r.width > 90 && r.y > 0 && r.x >= -3);
      assert.ok(
        r.x + r.width <= panel.x + 2 || r.y + r.height <= panel.y + 2,
        JSON.stringify({ r, panel }),
      );
      assert.equal(
        await stage.locator("img").evaluate((el) => el.naturalWidth),
        width === 3840 ? 3840 : 1672,
      );
      if (process.env.SLIDE_SHOTS && width < 3000)
        await page.screenshot({
          path: process.env.SLIDE_SHOTS + "/" + (18 + i) + "-" + name + "-" + width + ".png",
        });
      console.log(width, 18 + i, name, motion ? "WebGL" : "still");
    }
    if (width === 390 && !motion) {
      await loc(".flow-nav button").nth(2).click();
      for (const [i, alias] of [
        "macroni",
        "sandwitch",
        "moms",
        "spring roll",
        "paneer skewers",
        "waffles",
      ].entries()) {
        await loc(".flow-composer input").fill(alias);
        await loc(".flow-composer button[type=submit]").click();
        await loc('.plate-stage[data-dish="' + plates[i] + '"]').waitFor();
        assert.ok(await loc(".chat-dish").isVisible());
      }
    }
  } finally {
    await page.close();
  }
}
try {
  await suite(1366, 820, true);
  await suite(390, 844, false);
  await suite(3840, 2160, false);
  await suite(390, 844, true);
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
