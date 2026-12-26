import { googleFixture } from "./edge-google.mjs";
import assert from "node:assert/strict";
import { fixture } from "./edge-fixture.mjs";
import { generateKeyPair, SignJWT } from "jose";
import { googleIdentity } from "../../server/google.mjs";

const app = await fixture();
app.env.TRUST_PLATFORM_IDENTITY = "1";
app.env.TWIGGY_OWNER_EMAIL = "owner@example.test";
async function send(headers, path, value, expected = 200, method = "POST") {
  const r = await app.fetch("/api/" + path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(value),
  });
  const data = await r.json();
  assert.equal(r.status, expected, path + " " + JSON.stringify(data).slice(0, 150));
  return data;
}
const google = await googleFixture(app);
const login = (id, email = id + "@example.test") => google.login(id, email, { hd: "example.test" });
try {
  const external = await google.login("external", "owner@example.test");
  assert.equal((await send(external, "restaurant", { action: "list" })).owner, false);
  const owner = await login("owner"),
    manager = await login("chef"),
    customer = await login("diner");
  const call = (h, args, expected) => send(h, "restaurant", args, expected);
  const list = { action: "list" },
    venue = { restaurant: "R001" },
    queue = { ...venue, action: "queue" };
  const guest = await send({}, "session", {}, 201);
  await call(
    { authorization: "Bearer " + guest.token, "x-twiggy-session": guest.sessionId },
    list,
    403,
  );
  assert.equal((await call(owner, list)).restaurants.length, 120);
  assert.equal((await call(await login("other", "owner@example.test"), list)).owner, false);
  await call(customer, queue, 403);
  await call(manager, { ...venue, action: "invite" }, 403);
  const expired = await call(owner, { ...venue, action: "invite" });
  app.sql.exec("UPDATE restaurant_access SET expires=0 WHERE invite IS NOT NULL");
  await call(manager, { action: "join", code: expired.code }, 409);
  const { code } = await call(owner, { ...venue, action: "invite" });
  assert.equal((await call(manager, { action: "join", code })).restaurants.length, 1);
  await call(customer, { action: "join", code }, 409);
  await call(manager, { ...queue, restaurant: "R007" }, 403);
  await call(manager, { ...venue, action: "invite" }, 403);
  const profile = {
    city: "Bengaluru",
    diet: "nonveg",
    allergens: [],
    address: "42 Sample Street",
    recipient: "Demo Recipient",
    area: "Central",
    pin: "560001",
  };
  const buy = (path, body, status, method) => send(customer, path, body, status, method);
  await buy("profile", { ...profile, pin: "999" }, 400, "PUT");
  await buy("profile", profile, 200, "PUT");
  await buy("cart", { dish_id: "D0001" });
  const stale = await buy("orders/preview", {});
  await buy("profile", { ...profile, area: "Updated area" }, 200, "PUT");
  await buy("orders/place", { confirmation_id: stale.confirmation_id }, 409);
  await buy("cart", { dish_id: "D0151" });
  async function place() {
    const { confirmation_id } = await buy("orders/preview", {});
    return (await buy("orders/place", { confirmation_id })).order;
  }
  const order = await place();
  assert.equal(order.profile.area, "Updated area");
  const q = await call(manager, queue);
  assert.equal(q.orders.length, 1);
  assert.deepEqual(q.members, []);
  assert.equal(q.orders[0].items.length, 1);
  assert.equal(q.orders[0].total, order.cart.items[0].price);
  for (const secret of [
    profile.address,
    profile.area,
    profile.pin,
    profile.recipient,
    "Updated area",
    "diner@example.test",
    order.cart.items[1].name,
  ])
    assert(!JSON.stringify(q).includes(secret), secret);
  const change = { ...venue, action: "advance", order: order.id, from: "Placed" };
  const track = async () => (await buy("orders", undefined, 200, "GET")).orders[0];
  await call(manager, change);
  assert.equal((await track()).status, "Placed");
  await call(manager, change, 409);
  await call(owner, { ...change, restaurant: "R007" });
  assert.equal((await track()).status, "Accepted");
  assert(!Object.hasOwn(await track(), "progress"));
  await call(manager, { ...change, from: "Accepted" });
  await buy("action", { name: "cancel_order", args: { order_id: order.id } }, 409);
  await buy("cart", { dish_id: "D0001" });
  const next = await place();
  await buy("action", { name: "cancel_order", args: { order_id: next.id } });
  await call(manager, { ...change, order: next.id }, 409);
  assert.equal((await call(manager, queue)).orders[0].status, "Cancelled");
  const { members } = await call(owner, queue);
  await call(owner, { action: "revoke", ...venue, id: members[0].id });
  await call(manager, queue, 403);
  console.log(
    "PASS restaurant access, expiring invites, cross-kitchen privacy, address validation, re-approval, tracking, cancellation and revocation",
  );
} finally {
  google.restore();
  await app.close();
}

const { publicKey, privateKey } = await generateKeyPair("RS256");
const audience = "123-example.apps.googleusercontent.com";
const nonce = crypto.randomUUID();
const claims = { email: "test@example.test", email_verified: true, nonce };
async function sign(extra = {}, expires = "1h") {
  return new SignJWT({ ...claims, ...extra })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer("https://accounts.google.com")
    .setSubject("sample-account")
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(privateKey);
}
const good = await sign();
assert.equal((await googleIdentity(good, audience, nonce, publicKey)).subject, "sample-account");
for (const args of [
  [good, audience, "different"],
  [good, "wrong-audience", nonce],
  [await sign({ email_verified: false }), audience, nonce],
  [await sign({}, 1), audience, nonce],
  ["invalid", audience, nonce],
]) {
  await assert.rejects(googleIdentity(...args, publicKey), { status: 401 });
}
console.log(
  "PASS Google test credentials, session binding, audience, verified email, expiration and invalid token rejection",
);
