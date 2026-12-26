import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const width of [1280, 390]) {
    const p = await b.newPage({ viewport: { width, height: 844 }, reducedMotion: "reduce" });
    p.setDefaultTimeout(12000);
    p.on("pageerror", console.error);
    const l = (s) => p.locator(s).first();
    const capture = async (name) => {
      if (!process.env.SLIDE_SHOTS) return;
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({
        path: process.env.SLIDE_SHOTS + "/" + name + "-" + width + ".png",
        animations: "disabled",
      });
    };
    const fixture = "https://twiggy.test/standalone.html";
    await p.route(fixture, (route) =>
      route.fulfill({
        path: fileURLToPath(new URL("../../Twiggy-Night-Kitchen.html", import.meta.url)),
        contentType: "text/html",
      }),
    );
    await p.goto(fixture);
    await l(".quick-start button").click();
    await l(".flow-match").waitFor();
    await capture("01-ask");
    const ask = async (q) => {
      await l(".flow-composer input").fill(q);
      await l(".flow-composer button[type=submit]").click();
      await p.waitForTimeout(120);
    };
    const check = async (s, r) => assert.match(await l(s).innerText(), r);
    await ask("noodles");
    await l(".flow-add").click();
    await check(".flow-primary", /229/);
    await ask("Make it two.");
    await check(".flow-primary", /458/);
    await check(".flow-match", /Chilli Garlic Noodles/);
    await check(".flow-qty b", /2/);
    await capture("02-quantity");
    await ask("replace noodles with dosa");
    await check(".flow-primary", /338/);
    await check(".flow-match", /Masala Dosa/);
    await ask("remove dosa");
    await ask("Only vegan food please");
    await ask("Under ₹300");
    await check(".flow-tags", /Vegan/);
    await check(".flow-match", /Chana/);
    assert.doesNotMatch(await l(".flow-match").innerText(), /paneer/i);
    await capture("03-vegan");
    await p.getByRole("button", { name: "Next dish", exact: true }).click();
    await check(".flow-match", /Kachumber/);
    await p.getByRole("button", { name: "Previous dish", exact: true }).click();
    await check(".flow-match", /Crunch Bowl/);
    await l(".chat-activity").focus();
    await p.keyboard.press("Space");
    await check("#genie-steps", /Vegan/);
    await capture("04-activity");
    await p.keyboard.press("Space");
    assert.equal(await l("#genie-steps").isVisible(), false);
    await ask("no peanuts");
    await ask("Under ₹210");
    await check(".flow-tags", /Peanuts/);
    await p.getByRole("button", { name: "Chat settings", exact: true }).click();
    await l(".k-memory input").check();
    await p.getByRole("button", { name: "Close panel" }).click();
    await p.reload();
    await l(".quick-start button").click();
    await check(".flow-tags", /Vegan.*Peanuts/);
    await ask("gluten free");
    await ask("under 300");
    await check(".flow-reply", /cannot verify/);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
