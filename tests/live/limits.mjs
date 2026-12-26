// In-memory only. Exercise local limits with synthetic workspaces.
import assert from "node:assert/strict";
import { limiter } from "../../server/limits.mjs";
import { start } from "../../server/index.mjs";
import { fixture } from "./edge-fixture.mjs";
const realNow = Date.now;
try {
  let now = 1700000000000;
  Date.now = () => now;
  const use = limiter(2, 1000);
  use("a");
  use("a");
  use("b");
  assert.throws(
    () => use("a"),
    (e) => e.status === 429,
  );
  now += 999;
  assert.throws(
    () => use("a"),
    (e) => e.status === 429,
  );
  now++;
  use("a");
} finally {
  Date.now = realNow;
}
for (const runtime of ["Node", "Worker"]) {
  const app =
    runtime === "Node"
      ? await start({
          host: "127.0.0.1",
          port: 0,
          db: ":memory:",
          env: { AUTH_PROVIDER: "local", AI_PROVIDER: "compact" },
        })
      : await fixture();
  try {
    const send = app.fetch || fetch;
    const make = async () =>
      (await (await send(app.url + "/api/eval/token", { method: "POST" })).json()).token;
    const a = await make(),
      b = await make();
    const ask = async (token) => {
      const r = await send(app.url + "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + token },
        body: JSON.stringify({ text: "show my cart" }),
      });
      const data = await r.json();
      if (r.ok) assert.equal(data.state.cart.count, 0);
      return r.status;
    };
    for (let i = 0; i < 30; i++) assert.equal(await ask(a), 200);
    assert.equal(await ask(a), 429);
    assert.equal(await ask(b), 200);
    console.log("PASS", runtime, "compact chat boundary, HTTP 429 and independent session");
  } finally {
    await app.close();
  }
}
