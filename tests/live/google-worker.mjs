import assert from "node:assert/strict";
import { fixture } from "./edge-fixture.mjs";
import { googleFixture } from "./edge-google.mjs";

const app = await fixture();
app.env.TRUST_PLATFORM_IDENTITY = "1";
const google = await googleFixture(app);
const { guest, login, sign, post } = google;
const read = (headers) => app.fetch("/api/state", { headers });
const state = async (headers) => (await read(headers)).json();
try {
  const platform = {
    "oai-authenticated-user-id": "owner",
    "oai-authenticated-user-email": "owner@example.test",
  };
  const h = await guest(platform);
  const nonce = h["x-twiggy-session"];
  const credential = await sign(nonce, "tester");
  delete app.env.GOOGLE_CLIENT_ID;
  assert.equal((await post("auth/google", h, { credential })).status, 503);
  assert.equal((await state(h)).googleClientId, undefined);
  app.env.GOOGLE_CLIENT_ID = google.client;
  assert.equal(
    (await post("auth/google", { ...h, origin: "https://other.test" }, { credential })).status,
    403,
  );
  assert.equal((await post("auth/google", await guest(), { credential })).status, 401);
  assert.equal(
    (
      await post("auth/google", h, {
        credential: await sign(nonce, "unverified", undefined, { email_verified: false }),
      })
    ).status,
    401,
  );
  assert.equal((await post("auth/google", h, { credential: "invalid" })).status, 401);
  assert.equal((await post("cart", h, { dish_id: "D0001" })).status, 200);
  const preview = await (await post("orders/preview", h)).json();
  const a = await login("tester", undefined, {}, h);
  assert.notEqual(a.cookie, h.cookie);
  assert.equal((await state(a)).cart.count, 1);
  assert.equal((await post("auth/google", h, { credential })).status, 401);
  assert.equal((await read(h)).status, 401);
  assert.equal(
    (await post("orders/place", a, { confirmation_id: preview.confirmation_id })).status,
    409,
  );
  const review = await (await post("orders/preview", a)).json();
  const order = await (
    await post("orders/place", a, { confirmation_id: review.confirmation_id })
  ).json();
  assert(order.placed);
  const b = await login("another", "tester@example.test");
  assert.equal((await state(b)).orders.length, 0);
  const { token } = await (await post("auth/mcp-token", a)).json();
  assert.equal((await post("auth/logout", a)).status, 200);
  assert.equal((await read(a)).status, 401);
  assert.equal(
    (
      await post(
        "mcp",
        { authorization: "Bearer " + token },
        { jsonrpc: "2.0", id: 1, method: "tools/list" },
      )
    ).status,
    401,
  );
  const again = await login("tester", "changed@example.test");
  assert.equal((await state(again)).orders[0].id, order.order_id);
  assert.equal((await state(again)).account.email, "changed@example.test");
  assert.equal((await read({ ...again, "x-twiggy-session": a["x-twiggy-session"] })).status, 401);
  app.sql.exec("UPDATE twiggy_browser_sessions SET expires=0");
  assert.equal((await read(again)).status, 401);
  console.log(
    "PASS Worker Google sessions, nonce, replay, origin, guest upgrade, preview invalidation, isolation, order history, logout and expiry",
  );
} finally {
  google.restore();
  await app.close();
}
