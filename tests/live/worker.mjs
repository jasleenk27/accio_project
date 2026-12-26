import { googleFixture } from "./edge-google.mjs";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { tools } from "../../server/core.mjs";
import { workspace } from "../../worker/store.mjs";
import { fixture } from "./edge-fixture.mjs";
const app = await fixture();
app.env.TRUST_PLATFORM_IDENTITY = "1";
const google = await googleFixture(app);
const headersA = await google.login("visitor-a");
const headersB = await google.login("visitor-b");
const platform = { "oai-authenticated-user-id": "visitor-a" };
const post = async (path, body = {}, headers = {}) =>
  app.fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const get = async (path, headers) => (await app.fetch(path, { headers })).json();
const request = (method, params = {}) => ({ jsonrpc: "2.0", id: 2, method, params });
const bearer = (token) => ({ Authorization: "Bearer " + token });
const call = (name, args = {}) => request("tools/call", { name, arguments: args });
const token = async () => (await (await post("/api/auth/mcp-token", {}, headersA)).json()).token;
const client = new Client({ name: "external-test", version: "1.0.0" });
try {
  const r = await post("/api/mcp", request("tools/list"));
  assert.equal(r.status, 401);
  assert.match(r.headers.get("www-authenticate"), /Bearer/);
  assert.equal((await post("/mcp", request("tools/list"))).status, 401);
  assert.equal((await post("/mcp", call("get_cart"), headersA)).status, 401);
  const testUser = await (await post("/api/eval/token", { city: "Bengaluru", diet: "veg" })).json();
  assert.equal((await post("/mcp", call("get_cart"), bearer(testUser.token))).status, 200);
  assert.equal((await get("/health")).bearerMcpPath, "/mcp");
  app.env.MANAGED_MCP = "1";
  assert.equal((await get("/health")).bearerMcpPath, "/api/mcp");
  assert.equal((await post("/mcp", call("get_profile"))).status, 401);
  assert.equal((await post("/api/session", {}, { origin: "https://other.test" })).status, 403);
  assert.equal((await app.fetch("/api/mcp")).status, 405);
  const browser = { "x-twiggy-browser": "1", origin: app.url };
  const empty = await app.fetch("/api/session", {
    method: "POST",
    headers: browser,
    body: new Uint8Array(0),
  });
  assert.equal(empty.status, 201);
  const anon = await empty.json();
  assert(!anon.token && anon.sessionId);
  const cookiePair = empty.headers.get("set-cookie").split(";")[0];
  const reopened = await post("/api/session", {}, { ...browser, cookie: cookiePair });
  assert.equal((await reopened.json()).sessionId, anon.sessionId);
  const invalidType = await app.fetch("/api/session", {
    method: "POST",
    headers: browser,
    body: "plain text",
  });
  assert.equal(invalidType.status, 415);
  const guest = await post("/api/session");
  const g = await guest.json();
  assert.equal(g.account, null);
  const cookie = guest.headers.get("set-cookie");
  assert.equal((await post("/api/mcp", call("get_cart"), { cookie })).status, 401);
  assert.equal((await post("/api/mcp", call("get_cart"), bearer(g.token))).status, 200);
  const a = await get("/api/state", headersA);
  assert.equal(a.authProvider, "site");
  assert.equal(a.cart.count, 0);
  assert.notEqual(a.sessionId, g.sessionId);
  assert.equal(
    (
      await post(
        "/api/cart",
        { dish_id: "D0001" },
        { ...headersB, "x-twiggy-session": a.sessionId },
      )
    ).status,
    401,
  );
  const grant = await token();
  assert.equal(grant.length, 64);
  assert.equal((await app.fetch("/api/state", { headers: bearer(grant) })).status, 401);
  const discovery = await (await post("/mcp", request("server/discover"), platform)).json();
  assert(discovery.result.supportedVersions.includes("2026-07-28"));
  const transport = new StreamableHTTPClientTransport(new URL("/api/mcp", app.url), {
    fetch: app.fetch,
    requestInit: { headers: bearer(grant) },
  });
  await client.connect(transport);
  const listed = (await client.listTools()).tools;
  assert.deepEqual(listed.map((t) => t.name).sort(), Object.keys(tools).sort());
  const invoke = async (name, args = {}) => {
    const res = await client.callTool({ name, arguments: args });
    assert(!res.isError, res.content[0].text);
    return res.structuredContent;
  };
  assert.equal((await invoke("get_menu", { restaurant_id: "R001" })).dishes.length, 25);
  const rejected = await client.callTool({
    name: "add_to_cart",
    arguments: { dish_id: "D0001", user: "another-account" },
  });
  assert.equal(rejected.isError, true);
  assert.equal((await invoke("add_to_cart", { dish_id: "D0001" })).count, 1);
  assert.equal((await get("/api/cart", headersA)).count, 1);
  assert.equal((await get("/api/cart", headersB)).count, 0);
  // Website authentication and managed MCP identity are isolated.
  assert.equal((await post("/mcp", call("get_cart"), headersA)).status, 401);
  assert.equal((await app.fetch("/api/state", { headers: platform })).status, 401);
  const fromApp = await (await post("/mcp", call("get_cart"), platform)).json();
  assert.equal(fromApp.result.structuredContent.count, 0);
  const managedAdd = await (
    await post("/mcp", call("add_to_cart", { dish_id: "D0005" }), platform)
  ).json();
  assert.equal(managedAdd.result.structuredContent.total, 286);
  assert.equal((await get("/api/cart", headersA)).total, 343);
  assert.equal((await get("/api/cart", bearer(g.token))).count, 0);
  assert.equal((await invoke("list_orders")).orders.length, 0);
  await invoke("clear_cart");
  const pt = await post(
    "/api/chat",
    { text: "spicy vegetarian under 300 in 30 minutes, no peanuts" },
    { ...headersA, accept: "application/x-ndjson" },
  );
  const stream = (await pt.text())
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
  assert(stream.filter((p) => p.delta).length > 8);
  assert.equal(
    stream
      .filter((p) => p.delta)
      .map((p) => p.delta)
      .join(""),
    stream.at(-1).result.message,
  );
  assert.equal(
    (await (await post("/api/chat", { text: "add the first one" }, headersA)).json()).state.cart
      .count,
    1,
  );
  assert.equal((await invoke("get_cart")).count, 1);
  const next = await token();
  assert.equal((await post("/api/mcp", call("get_cart"), bearer(grant))).status, 401);
  await app.fetch("/api/auth/mcp-token", { method: "DELETE", headers: headersA });
  assert.equal((await post("/api/mcp", call("get_cart"), bearer(next))).status, 401);
  const expires = await token();
  app.sql.exec("UPDATE twiggy_workspaces SET grant_until=0");
  assert.equal((await post("/api/mcp", call("get_cart"), bearer(expires))).status, 401);
  const req = new Request(app.url, { headers: headersA });
  const one = await workspace(req, app.env.DB),
    two = await workspace(req, app.env.DB);
  one.execute("clear_cart");
  two.execute("clear_cart");
  await one.save();
  await assert.rejects(two.save(), /Session or cart changed/);
  console.log(
    "PASS Worker SQL migration, " +
      listed.length +
      " MCP tools, SDK negotiation, two visitors, guest isolation, cart sync, streaming, conflicts, revoke, replace, expiry",
  );
} finally {
  await client.close();
  google.restore();
  await app.close();
}
