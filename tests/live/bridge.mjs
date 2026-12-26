import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { host } from "./bridge-host.mjs";

const app = await host(process.argv.includes("--live"));
try {
  const crossSite = await fetch(app.url + "/api/session", {
    method: "POST",
    headers: { origin: "https://other.example", "x-twiggy-browser": "1" },
  });
  assert.equal(crossSite.status, 403);
  assert.equal(crossSite.headers.has("set-cookie"), false);
  const tooBig = await fetch(app.url + "/api/chat", { method: "POST", body: "x".repeat(32769) });
  assert.equal(tooBig.status, 413);
  const health = await fetch(app.url + "/api/health");
  assert.match(health.headers.get("cache-control"), /no-store/);
  assert.equal((await health.json()).bearerMcpPath, "/mcp");
  console.log("PASS bridge origin, body limit, no-store and health checks");
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ["scripts/check-remote.mjs", app.url],
    {
      env: { ...process.env, SITE_SERVICE_TOKEN: "" },
      timeout: 100000,
    },
  );
  process.stdout.write(stdout);
} finally {
  await app.close();
}
