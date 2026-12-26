import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { start, connectMcp } from "../../server/index.mjs";

const firebase = process.argv.includes("--firebase");
const env = firebase
  ? {
      AUTH_PROVIDER: "firebase",
      FIREBASE_PROJECT_ID: "demo-twiggy",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
    }
  : { AUTH_PROVIDER: "local" };
const directory = mkdtempSync(join(tmpdir(), "twiggy-"));
const db = join(directory, "test.sqlite");
let now = Date.now();
const launch = () => start({ port: 0, db, clock: () => now, env });
let server = await launch();
const user = { email: randomUUID() + "@example.test", password: randomUUID() + "aA2!" };
async function api(
  path,
  body,
  cookie = "",
  code = 200,
  headers = {},
  method = body ? "POST" : "GET",
) {
  const response = await fetch(server.url + "/api/" + path, {
    method,
    headers: { "content-type": "application/json", cookie, ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  assert.equal(response.status, code, path + " " + response.status + " " + (data.error || ""));
  const set = response.headers.get("set-cookie");
  if (set) assert.match(set, /HttpOnly; SameSite=Strict/i);
  return { data, cookie: set?.split(";")[0] };
}
try {
  await api("auth/signup", user, "", 403, { origin: "https://elsewhere.invalid" });
  await api("auth/signup", { ...user, password: "short" }, "", 400);
  await api("auth/signup", { ...user, uid: "fake" }, "", 400);
  const guest = await api("session", {}, "", 201);
  const { data: d } = await api("chat", { text: "veg lunch under ₹400" }, guest.cookie);
  const dish = d.result.items[0].id;
  await api("cart", { dish_id: dish }, guest.cookie);
  const review = await api("orders/preview", {}, guest.cookie);
  const a = await api("auth/signup", user, guest.cookie, 201);
  assert.equal(a.data.authProvider, env.AUTH_PROVIDER);
  assert.equal(a.data.account.provider, env.AUTH_PROVIDER);
  assert.equal(a.data.cart.count, 1);
  assert.equal(a.data.account.email, user.email);
  assert(!/password|idToken|refreshToken|verifier|\"token\"/.test(JSON.stringify(a.data)));
  assert.notEqual(a.cookie, guest.cookie);
  await api("state", null, guest.cookie, 401);
  await api("state", null, a.cookie, 401, { "x-twiggy-session": guest.data.sessionId });
  await api(
    "orders",
    { confirmation_id: review.data.confirmation_id, confirmed: true },
    a.cookie,
    409,
  );
  await api("auth/signup", user, "", 409);
  const { data: grant } = await api("auth/mcp-token", {}, a.cookie, 201);
  const mcp = await connectMcp(server.url, grant.token);
  try {
    assert.equal(
      (await mcp.callTool({ name: "get_cart", arguments: {} })).structuredContent.count,
      1,
    );
  } finally {
    await mcp.close();
  }
  await api("auth/mcp-token", null, a.cookie, 200, {}, "DELETE");
  await api("state", null, "", 401, { authorization: "Bearer " + grant.token });
  const renewed = await api("auth/mcp-token", {}, a.cookie, 201);
  const validReview = await api("orders/preview", {}, a.cookie);
  await api(
    "orders",
    { confirmation_id: validReview.data.confirmation_id, confirmed: true },
    a.cookie,
  );
  await api("cart", { dish_id: dish }, a.cookie);
  await api("auth/logout", {}, a.cookie);
  await api("state", null, a.cookie, 401);
  await api("state", null, "", 401, { authorization: "Bearer " + renewed.data.token });
  const b = await api("auth/signup", { ...user, email: "b" + user.email }, "", 201);
  assert.equal(b.data.cart.count, 0);
  assert.equal(b.data.orders.length, 0);
  await server.close();
  server = await launch();
  await api("auth/login", { ...user, password: "nope" }, "", 401);
  const again = await api("auth/login", { ...user, email: user.email.toUpperCase() });
  assert.equal(again.data.cart.items[0].id, dish);
  assert.equal(again.data.orders.length, 1);
  assert.notEqual(a.cookie, again.cookie);
  assert(!readFileSync(db).includes(user.password));
  assert(!readFileSync(db).includes(a.cookie.split("=")[1]));
  now += 13 * 3600000;
  await api("state", null, again.cookie, 401);
  await api("auth/reset", { email: user.email }, "", firebase ? 200 : 400);
  if (firebase) {
    const r = await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-twiggy/oobCodes");
    assert(
      (await r.json()).oobCodes.some(
        (c) => c.email === user.email && c.requestType === "PASSWORD_RESET",
      ),
    );
  }
  console.log(
    env.AUTH_PROVIDER +
      " passed: signup, login, wrong password, reset policy, user isolation, restart, cart, history, MCP, revocation, expiry",
  );
} finally {
  await server.close();
  rmSync(directory, { recursive: true, force: true });
}
