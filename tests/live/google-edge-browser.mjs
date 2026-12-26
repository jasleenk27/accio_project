// Exercise the compiled Worker and React client through real browser cookies.
// Stub the Google popup and its public keys, never Twiggy's credential checks.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fixture } from "./edge-fixture.mjs";
import { googleFixture } from "./edge-google.mjs";
const app = await fixture();
const google = await googleFixture(app);
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-webgl", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => errors.push(e.message));
  app.env.TRUST_PLATFORM_IDENTITY = "1";
  app.env.MANAGED_MCP = "1";
  app.env.TWIGGY_OWNER_EMAIL = "owner@example.test";
  await page.exposeFunction("googleTestSign", async (client, nonce) => {
    assert.equal(client, google.client);
    return google.sign(nonce, "owner", "owner@example.test", { hd: "example.test" });
  });
  let blocked = true;
  await page.route("https://accounts.google.com/gsi/client", async (r) => {
    if (blocked) return r.abort();
    return r.fulfill({
      contentType: "text/javascript",
      body: `
   let opts;
   window.google={accounts:{id:{
     initialize(v){opts=v},
     renderButton(node){
       const b=document.createElement("button");
       b.textContent="Test Google";
       b.onclick=async()=>opts.callback({credential:await window.googleTestSign(opts.client_id,opts.nonce)});
       node.replaceChildren(b);
     }
   }}};
   `,
    });
  });
  await page.route(app.url + "/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.pathname.startsWith("/api/") || url.pathname === "/") {
      const headers = await req.allHeaders();
      headers["oai-authenticated-user-id"] = "unrelated";
      const r = await app.fetch(url, {
        headers,
        method: req.method(),
        body: req.postDataBuffer() ?? undefined,
      });
      return route.fulfill({
        status: r.status,
        headers: Object.fromEntries(r.headers),
        body: Buffer.from(await r.arrayBuffer()),
      });
    }
    assert.match(url.pathname, /^\/(?:assets|food|type)\/[\w.-]+$|^\/favicon.png$/);
    return route.fulfill({ path: "dist/client" + url.pathname });
  });
  const click = (name) => page.getByRole("button", { name, exact: true }).click();
  const account = app.url + "/#account";
  delete app.env.GOOGLE_CLIENT_ID;
  await page.goto(account);
  await page.getByText(/Google sign-in isn't set up/).waitFor();
  assert.equal(await page.locator('a[href*="chatgpt"]').count(), 0);
  await click("Order as guest");
  await page.locator("article[data-dish=D0001] button").click();
  await page.locator(".mk-dock").waitFor();
  app.env.GOOGLE_CLIENT_ID = google.client;
  await page.goto(account);
  await page.reload();
  await page.getByText("Retry Google sign-in").waitFor();
  blocked = false;
  await click("Retry Google sign-in");
  await click("Test Google");
  await page.getByLabel("Message Genie").waitFor();
  await click("Account");
  await page.getByText("owner@example.test").waitFor();
  assert(!/chatgpt/i.test(await page.locator("main").innerText()));
  await page.locator("button.mk-browse").click();
  await page.getByText("Manage restaurant admins").waitFor();
  await click("Account");
  await click("Sign out");
  await page.getByText("Test Google").waitFor();
  await click("Cart (0)");
  await click("Sign in");
  await click("Test Google");
  await page.getByLabel("Message Genie").waitFor();
  await click("Cart (1)");
  await page
    .getByText(/Mysore Masala Dosa/)
    .first()
    .waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, []);
  console.log(
    "PASS built hosted browser, guest checkout access, SDK retry, direct Google test sign-in, owner permissions, logout and returning cart",
  );
} finally {
  google.restore();
  await browser.close();
  await app.close();
}
