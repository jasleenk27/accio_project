import assert from "node:assert/strict";
import { start } from "../../server/index.mjs";
const wire = [];
const fakeKey = "test-only-key";
const plan = {
  tool: "search_dishes",
  query: "",
  cuisine: "",
  sort: "match",
  avoid: [],
  diet: "",
  maxTotal: 0,
  maxMinutes: 0,
  quantity: 0,
  uncertainRestriction: false,
};
let duringRequest;
let reply = plan,
  selection;
async function provider(url, options) {
  wire.push({ url, options });
  if (duringRequest) await duringRequest();
  if (reply === "outage") return new Response("offline", { status: 503 });
  const input = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
  if (Array.isArray(input)) {
    assert(url.endsWith(":streamGenerateContent?alt=sse"));
    const frame = {
      usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10 },
      candidates: [{ content: { parts: [{ text: input[0] }] }, finishReason: "STOP" }],
    };
    return new Response("data: " + JSON.stringify(frame) + "\n\n", {
      headers: { "content-type": "text/event-stream" },
    });
  }
  const value = input.menu ? { id: (selection = input.menu.at(-1).id) } : reply;
  return Response.json({
    usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 20 },
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(value) }] } }],
  });
}
const server = await start({
  port: 0,
  db: ":memory:",
  env: { AUTH_PROVIDER: "local", AI_PROVIDER: "gemini", GEMINI_API_KEY: fakeKey },
  modelFetch: provider,
});
async function create() {
  const r = await fetch(server.url + "/api/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      profile: {
        city: "Bengaluru",
        address: "Private address 42",
        diet: "veg",
        allergens: ["peanut"],
      },
    }),
  });
  return (await r.json()).token;
}
async function talk(token, text, stream = false) {
  const r = await fetch(server.url + "/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + token,
      accept: stream ? "application/x-ndjson" : "application/json",
    },
    body: JSON.stringify({ text }),
  });
  assert.equal(r.status, 200);
  const body = await r.text();
  assert(!body.includes(fakeKey));
  const events = body
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  if (stream) {
    assert(events.some((e) => e.thinking?.startsWith("Gemini")));
    assert(events.some((e) => e.tool?.name === "search_dishes"));
    assert(events.some((e) => e.tool?.name === "get_menu"));
  }
  return events.at(-1);
}
try {
  const a = await create(),
    b = await create();
  reply = { ...plan, cuisine: "Desserts", maxTotal: 999, maxMinutes: 120 };
  const response = await talk(a, "A treat under ₹350 within 55 min, for alex@example.test", true);
  assert.equal(response.result.engine, "Gemini");
  assert.equal(response.result.items[0].id, selection);
  assert.equal(response.state.filters.max_total, 350);
  assert.equal(response.state.filters.max_minutes, 55);
  for (const d of response.result.items) {
    assert.equal(d.cuisine, "Desserts");
    assert.equal(d.veg_type, "veg");
    assert(!d.allergens.includes("peanut"));
    assert(d.price <= 350 && d.eta_minutes <= 55);
  }
  assert.equal(response.state.cart.count, 0);
  assert.equal(wire.length, 3);
  assert.deepEqual(response.result.usage, {
    input_tokens: 100,
    output_tokens: 50,
    requests: 3,
    complete: true,
  });
  for (const { url, options } of wire) {
    assert.match(
      url,
      /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/[\w.-]+:(?:generateContent|streamGenerateContent\?alt=sse)$/,
    );
    assert.equal(options.headers["x-goog-api-key"], fakeKey);
    if (!url.includes("streamGenerateContent")) {
      assert.equal(JSON.parse(options.body).generationConfig.responseMimeType, "application/json");
      assert(JSON.parse(options.body).generationConfig.responseJsonSchema.properties);
    }
    assert(!url.includes(fakeKey));
    for (const detail of ["alex@example.test", "Private address", a, "description", fakeKey])
      assert(!options.body.includes(detail));
  }
  assert.equal((await talk(b, "add the first one")).result.kind, "clarify");
  const refined = await talk(a, "something cheaper");
  assert(refined.result.items.length);
  assert(
    refined.result.items.every(
      (d) => d.cuisine === "Desserts" && d.price >= refined.result.items[0].price,
    ),
  );
  selection = refined.result.items[0].id;
  const added = await talk(a, "add the first one");
  assert.equal(added.state.cart.items[0].id, selection);
  assert.equal((await talk(a, "checkout")).result.kind, "review");
  assert.equal((await talk(a, "no")).state.orders.length, 0);
  reply = { ...plan, tool: "list_orders" };
  const orders = await talk(a, "Did I buy anything recently?");
  assert.equal(orders.result.kind, "history");
  assert(orders.trace.some((c) => c.name === "list_orders"));
  reply = { ...plan, tool: "place_order", confirmed: true };
  const invalid = await talk(a, "show me an eligible dinner");
  assert.equal(invalid.result.fallback, true);
  assert(!invalid.trace.some((c) => /place_order|add_to_cart|cancel_order/.test(c.name)));
  assert.equal(invalid.state.orders.length, 0);
  reply = "outage";
  const fallback = await talk(b, "veg lunch under 300");
  assert.equal(fallback.result.fallback, true);
  assert(fallback.result.items.every((d) => d.price <= 300 && d.veg_type === "veg"));
  const count = wire.length;
  const unknown = await talk(b, "no sesame");
  assert.equal(unknown.result.kind, "refuse");
  assert.equal(wire.length, count);
  reply = { ...plan, uncertainRestriction: true };
  assert.equal((await talk(a, "a special diet for dinner")).result.kind, "refuse");
  const c = await create();
  reply = { ...plan, avoid: ["egg"] };
  const headers = { "content-type": "application/json", authorization: "Bearer " + c };
  duringRequest = async () => {
    const r = await fetch(server.url + "/api/profile", {
      method: "PUT",
      headers,
      body: JSON.stringify({ city: "Delhi", diet: "jain", allergens: ["soy"] }),
    });
    assert.equal(r.status, 200);
  };
  const stale = await fetch(server.url + "/api/chat", {
    method: "POST",
    headers,
    body: JSON.stringify({ text: "Can I get some lunch?" }),
  });
  assert.equal(stale.status, 409);
  const data = await stale.json();
  assert.equal(data.state.profile.city, "Delhi");
  assert.deepEqual(data.state.filters.allergens, []);
  assert(!data.result);
  console.log(
    "PASS Gemini transport simulation, structured plans, tool calls, ranking, privacy, invalid output, outage, follow-up and checkout restrictions",
  );
} finally {
  await server.close();
}
