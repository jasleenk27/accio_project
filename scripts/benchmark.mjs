// Local in-process benchmark of the actual built Worker. Includes request validation,
// authorization, SQLite fixture reads and both directions of JSON conversion. No WAN.
import assert from "node:assert/strict";
import { fixture } from "../tests/live/edge-fixture.mjs";
const app = await fixture();
const n = 100,
  warmup = 20;
try {
  const { token } = await (await app.fetch("/api/eval/token", { method: "POST" })).json();
  assert(token);
  const headers = {
    authorization: "Bearer " + token,
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  };
  const rpc = (name, args) =>
    app.fetch("/api/mcp", {
      method: "POST",
      headers,
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    });
  for (const [label, run, check] of [
    [
      "REST menu R001",
      () => app.fetch("/api/restaurants/R001/menu", { headers }),
      (d) => d.dishes.length === 25,
    ],
    [
      "MCP get_menu",
      () => rpc("get_menu", { restaurant_id: "R001" }),
      (d) => d.result.structuredContent.dishes.length === 25,
    ],
    [
      "MCP search_dishes",
      () => rpc("search_dishes", { veg_only: true, max_price: 300 }),
      (d) => d.result.structuredContent.total > 0,
    ],
  ]) {
    const times = [];
    for (let i = -warmup; i < n; i++) {
      const before = performance.now();
      const response = await run();
      const data = await response.json();
      const elapsed = performance.now() - before;
      assert(response.ok && check(data));
      if (i >= 0) times.push(elapsed);
    }
    times.sort((a, b) => a - b);
    const ms = (q) => Number(times[Math.ceil(q * n) - 1].toFixed(3));
    console.log({ label, requests: n, p50_ms: ms(0.5), p95_ms: ms(0.95) });
  }
} finally {
  await app.close();
}
