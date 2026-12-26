import { chromium } from "playwright-core";
import { start } from "../../server/index.mjs";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
const firebase = process.argv.includes("--firebase");
const ai = process.argv.includes("--local-ai");
const env = {
  AUTH_PROVIDER: firebase ? "firebase" : "local",
  AI_PROVIDER: ai ? "local" : "rules",
  ...(firebase
    ? { FIREBASE_PROJECT_ID: "demo-twiggy", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" }
    : {}),
};
const server = await start({ port: 0, env, db: ":memory:" });
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-webgl", "--disable-dev-shm-usage"],
});
const errors = [];
try {
  for (const width of [390, 1366]) {
    const context = await browser.newContext({
      viewport: { width, height: 855 },
      isMobile: width < 500,
      hasTouch: width < 500,
      reducedMotion: "reduce",
    });
    const p = await context.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(ai ? 75000 : 30000);
    const email = randomUUID() + "@example.test",
      password = randomUUID() + "D4!";
    const button = (name) => p.getByRole("button", { name, exact: true });
    const input = (name) => p.getByLabel(name, { exact: true });
    const submit = () => p.locator('form button[type="submit"]').click();
    const state = async () => await (await p.request.get(server.url + "/api/state")).json();
    await p.goto(server.url);
    await p.locator(".tour-login").click();
    await button("Sign up").click();
    await input("Email address").fill(email);
    await input("Password").fill(password);
    await input("Confirm password").fill("different");
    await submit();
    await p.getByText("The passwords do not match.").waitFor();
    await input("Confirm password").fill(password);
    if (process.env.SCREENSHOTS)
      await p.screenshot({ path: process.env.SCREENSHOTS + "/signup" + width + ".png" });
    await submit();
    await input("Message Genie").waitFor();
    assert.equal((await state()).account.email, email);
    const secondary = await context.newPage();
    await secondary.goto(server.url + "/#account");
    await secondary.locator("[data-account-email]").waitFor();
    await input("Message Genie").fill("Spicy vegetarian under ₹300 in 30 minutes, no peanuts");
    await input("Message Genie").press("Enter");
    await p.locator(".mk-reply").waitFor();
    if (ai) assert.match(await p.locator("[data-engine]").innerText(), /Qwen/);
    assert.equal((await state()).orders.length, 0);
    const dish = await p.locator("[data-dish]").first().getAttribute("data-dish");
    await input("Message Genie").fill("add the first one");
    await input("Message Genie").press("Enter");
    await p.locator('[data-kind="cart"]').waitFor();
    assert.equal((await state()).cart.items[0].id, dish);
    await button("Account").click();
    await p.getByText("Connect an MCP assistant").click();
    await button("Create token").click();
    assert.equal((await input("Bearer token").inputValue()).length, 64);
    await button("Revoke token").click();
    await p.getByText("MCP access revoked.").waitFor();
    await button("Sign out").click();
    await input("Email address").waitFor();
    await secondary.getByLabel("Email address").waitFor();
    assert.equal((await state()).account, null);
    assert.equal((await state()).cart.count, 0);
    await input("Email address").fill(email);
    await input("Password").fill("invalid");
    await submit();
    await p.getByText("Invalid email or password.").waitFor();
    await input("Password").fill(password);
    await submit();
    await input("Message Genie").waitFor();
    assert.equal((await state()).cart.items[0].id, dish);
    await button("Account").click();
    await p.getByText(email).waitFor();
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert(
      await p.evaluate(
        (pw) =>
          ![...Object.values(localStorage), ...Object.values(sessionStorage)].join("").includes(pw),
        password,
      ),
    );
    await context.close();
    console.log(
      "PASS",
      width,
      env.AUTH_PROVIDER,
      env.AI_PROVIDER,
      "signup, login, recommendation, follow-up, saved cart, MCP token, cross-tab sign-out",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
