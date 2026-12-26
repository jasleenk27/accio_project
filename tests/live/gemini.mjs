// Opt-in live provider test. Uses a synthetic guest and can incur Gemini usage.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { start } from "../../server/index.mjs";
if (existsSync(".env")) process.loadEnvFile();
if (!process.env.GEMINI_API_KEY) throw Error("Set GEMINI_API_KEY to run the live provider test.");
const server = await start({
  port: 0,
  host: "127.0.0.1",
  db: ":memory:",
  env: {
    AUTH_PROVIDER: "local",
    AI_PROVIDER: "gemini",
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
  },
});
try {
  const session = await fetch(server.url + "/api/session", { method: "POST" });
  const { token } = await session.json();
  const response = await fetch(server.url + "/api/chat", {
    method: "POST",
    headers: {
      accept: "application/x-ndjson",
      authorization: "Bearer " + token,
      "content-type": "application/json",
    },
    body: JSON.stringify({ text: "Suggest a vegetarian dinner under ₹350, no peanuts" }),
  });
  assert(response.ok);
  const events = (await response.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const { result, trace, state } = events.at(-1);
  assert.equal(events.map((e) => e.delta || "").join(""), result.message);
  assert.equal(result.engine, "Gemini", "Check the key, quota, selected model and connectivity.");
  assert(!result.fallback);
  assert(result.items.length > 0);
  assert(
    result.items.every(
      (d) => d.veg_type === "veg" && d.price <= 350 && !d.allergens.includes("peanut"),
    ),
  );
  assert(trace.some((step) => step.name === "get_menu"));
  assert.equal(state.orders.length, 0);
  console.log("PASS live Gemini, catalogue and MCP");
} finally {
  await server.close();
}
