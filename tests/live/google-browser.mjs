// Exercise the UI callback and server verification without any external account.
// Both the credential and its signing key exist only in this test process.
import { strict as assert } from "node:assert";
import { chromium } from "playwright-core";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { start } from "../../server/index.mjs";
const client = "123-test.apps.googleusercontent.com";
const server = await start({
  db: ":memory:",
  port: 0,
  env: { AUTH_PROVIDER: "local", GOOGLE_CLIENT_ID: client, AI_PROVIDER: "rules" },
});
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: "chrome" }),
  args: ["--disable-webgl", "--disable-dev-shm-usage"],
});
const { publicKey, privateKey } = await generateKeyPair("RS256");
const key = await exportJWK(publicKey);
const network = globalThis.fetch;
globalThis.fetch = async (url, ...args) =>
  String(url) === "https://www.googleapis.com/oauth2/v3/certs"
    ? Response.json({ keys: [{ ...key, kid: "test-key" }] })
    : network(url, ...args);
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(9000);
  const state = async () => await (await page.request.get(server.url + "/api/state")).json();
  await page.exposeFunction("testCredential", async (id, nonce) => {
    assert.equal(id, client);
    return new SignJWT({ email_verified: true, email: "diner@example.test", nonce })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setAudience(id)
      .setSubject("test-diner")
      .setIssuer("https://accounts.google.com")
      .setIssuedAt()
      .setExpirationTime("10m")
      .sign(privateKey);
  });
  await page.route("https://accounts.google.com/gsi/client", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
    let options;
    window.google={accounts:{id:{
      initialize(o){options=o;},
      renderButton(slot){
        const button=document.createElement("button");
        button.textContent="Test Google";
        button.onclick=async()=>options.callback({credential:await window.testCredential(options.client_id,options.nonce)});
        slot.replaceChildren(button);
      }
    }}};
  `,
    }),
  );
  await page.goto(server.url + "/#account");
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await page.getByText("Create your account", { exact: true }).waitFor();
  assert((await page.request.post(server.url + "/api/cart", { data: { dish_id: "D0001" } })).ok());
  const enter = async () => {
    await page.getByText("Test Google").click();
    await page.getByLabel("Message Genie").waitFor();
    const data = await state();
    assert.equal(data.account.provider, "google");
    assert.equal(data.cart.count, 1);
  };
  await enter();
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByLabel("Email address").waitFor();
  assert.equal((await state()).cart.count, 0);
  await enter();
  console.log(
    "PASS Google test provider, verified credential exchange, account creation, logout, returning user and cart persistence",
  );
} finally {
  globalThis.fetch = network;
  await browser.close();
  await server.close();
}
