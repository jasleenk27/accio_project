// Read-only catalogue, streaming and isolation probe. Only disposable guest workspaces are created.
// Supply a domain only. Never pass credentials as command-line arguments.
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { tools } from "../server/core.mjs";
const apiOnly = process.argv.includes("--api-only");
const origin = new URL(process.argv.slice(2).find((value) => value !== "--api-only"));
if (origin.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(origin.hostname))
  throw Error("Use HTTPS");
if (origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/")
  throw Error("Use a plain origin only");
const siteAccess = process.env.SITE_SERVICE_TOKEN;
async function send(path, options = {}) {
  const url = new URL(path, origin);
  if (url.origin !== origin.origin) throw Error("Unexpected destination");
  const h = new Headers(options.headers);
  if (siteAccess) h.set("OAI-Sites-Authorization", "Bearer " + siteAccess);
  const start = performance.now();
  const r = await fetch(url, {
    ...options,
    redirect: "manual",
    headers: h,
    signal: AbortSignal.any([
      AbortSignal.timeout(45000),
      ...(options.signal ? [options.signal] : []),
    ]),
  });
  console.log(
    options.method || "GET",
    url.pathname,
    r.status,
    Math.round(performance.now() - start) + "ms to headers",
  );
  if (r.status >= 300 && r.status < 400)
    throw Error("The endpoint redirected. Verify the deployment's access policy.");
  return r;
}
async function post(path, payload, token, headers = {}) {
  return send(path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...headers,
    },
    body: JSON.stringify(payload),
  });
}
const client = new Client({ name: "twiggy-remote-check", version: "1.0.0" });
try {
  const health = await (await send("/health")).json();
  assert(health.ok && health.dishes === 3000 && health.cities === 6);
  const endpoint = health.bearerMcpPath === "/api/mcp" ? "/api/mcp" : "/mcp";
  // The evaluator origin redirects the web root and deliberately strips browser cookies.
  if (apiOnly) assert.equal(endpoint, "/mcp");
  else {
    const root = await send("/");
    const html = await root.text();
    assert(root.ok && html.includes('id="root"'));
    const assets = Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (m) => m[1]);
    assert(assets.length >= 2);
    for (const path of assets) {
      const resource = await send(path);
      assert(resource.ok);
      assert.match(
        resource.headers.get("content-type"),
        path.endsWith(".js") ? /javascript/ : /css/,
      );
      await resource.body.cancel();
    }
  }
  assert.equal((await post(endpoint, { jsonrpc: "2.0", method: "tools/list", id: 1 })).status, 401);
  // Test the hosted browser bootstrap separately from the API bearer flow.
  if (!apiOnly) {
    const guestHeaders = { "x-twiggy-browser": "1", origin: origin.origin };
    const boot = await send("/api/session", { method: "POST", headers: guestHeaders });
    assert.equal(boot.status, 201);
    const cookie = boot.headers.get("set-cookie")?.split(";")[0];
    const anon = await boot.json();
    assert(cookie && anon.sessionId && !anon.token);
    const resumed = await post("/api/session", {}, undefined, { ...guestHeaders, cookie });
    assert.equal((await resumed.json()).sessionId, anon.sessionId);
  }
  const a = await (
    await post("/api/eval/token", { city: "Bengaluru", diet: "veg", allergens: ["peanut"] })
  ).json();
  assert(a.user_id && a.profile.diet === "veg" && a.expires_in === 3600);
  const b = await (await post(apiOnly ? "/api/eval/token" : "/api/session", {})).json();
  assert(a.token && b.token && a.token !== b.token);
  const transport = new StreamableHTTPClientTransport(new URL(endpoint, origin), {
    fetch: send,
    requestInit: { headers: { authorization: "Bearer " + a.token }, redirect: "manual" },
  });
  await client.connect(transport);
  const inventory = (await client.listTools()).tools;
  assert.deepEqual(inventory.map((t) => t.name).sort(), Object.keys(tools).sort());
  for (const t of inventory) assert(t.inputSchema && t.outputSchema?.type === "object");
  const menu = await client.callTool({ name: "get_menu", arguments: { restaurant_id: "R001" } });
  assert(menu.structuredContent?.dishes?.length === 25);
  assert.equal(menu.structuredContent.dishes[0].id, "D0001");
  const cart = await client.callTool({ name: "view_cart", arguments: {} });
  const rest = await (
    await send("/api/cart", { headers: { authorization: "Bearer " + a.token } })
  ).json();
  assert.deepEqual(cart.structuredContent, rest);
  assert.equal(rest.count, 0);
  const r = await post(
    "/api/chat",
    { text: "Spicy vegetarian under ₹300 in 30 minutes, no peanuts" },
    a.token,
    { accept: "application/x-ndjson" },
  );
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /ndjson/);
  let text = "",
    chunks = 0;
  for await (const segment of r.body.pipeThrough(new TextDecoderStream())) {
    text += segment;
    chunks++;
  }
  const frames = text
      .trim()
      .split("\n")
      .map((x) => JSON.parse(x)),
    last = frames.at(-1);
  const deltas = frames.filter((p) => p.delta);
  assert.equal(deltas.map((p) => p.delta).join(""), last.result.message);
  assert(
    last.result.items.length > 0 &&
      last.result.items.every(
        (d) =>
          d.veg_type === "veg" &&
          d.eta_minutes <= 30 &&
          d.price <= 300 &&
          !d.allergens.includes("peanut"),
      ),
  );
  assert.equal(last.state.cart.count, 0);
  assert.equal(last.state.orders.length, 0);
  const other = await (
    await send("/api/state", { headers: { authorization: "Bearer " + b.token } })
  ).json();
  assert.notEqual(other.sessionId, last.state.sessionId);
  assert(!other.filters.max_total);
  console.log(
    JSON.stringify({
      ok: true,
      tools: inventory.length,
      engine: last.result.engine,
      deltas: deltas.length,
      chunks,
    }),
  );
} finally {
  await client.close();
}
