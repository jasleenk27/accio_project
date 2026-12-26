import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { start } from "../../server/index.mjs";
const app = await start({
  port: 0,
  db: ":memory:",
  env: { AUTH_PROVIDER: "local", AI_PROVIDER: "compact" },
});
try {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ["scripts/check-remote.mjs", app.url],
    { env: { ...process.env, SITE_SERVICE_TOKEN: "" } },
  );
  assert.match(stdout, /"ok":true/);
  console.log("PASS built assets, /mcp bearer, external SDK and streaming on loopback");
} finally {
  await app.close();
}
const origin = "https://twiggy.example.test";
const prod = await start({
  port: 0,
  db: ":memory:",
  env: {
    NODE_ENV: "production",
    PUBLIC_ORIGIN: origin,
    AUTH_PROVIDER: "local",
    AI_PROVIDER: "compact",
  },
});
try {
  const session = (o) =>
    fetch(prod.url + "/api/session", {
      method: "POST",
      headers: { origin: o, "x-twiggy-browser": "1" },
    });
  assert.equal((await session("https://other.example.test")).status, 403);
  const r = await session(origin);
  assert.equal(r.status, 201);
  assert.match(r.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Strict/);
  assert(!(await r.json()).token);
  console.log("PASS production cookie and origin checks");
} finally {
  await prod.close();
}
