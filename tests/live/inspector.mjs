import { start } from "../../server/index.mjs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
const app = await start({
  port: 0,
  db: ":memory:",
  env: { AUTH_PROVIDER: "local", AI_PROVIDER: "compact" },
});
try {
  const { token } = await (
    await fetch(app.url + "/api/eval/token", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ city: "Bengaluru", diet: "eggetarian", budget: 500, allergens: [] }),
    })
  ).json();
  async function inspect(...args) {
    try {
      const { stdout } = await promisify(execFile)(
        "npx",
        [
          "--yes",
          "@modelcontextprotocol/inspector@2.20.0",
          "--cli",
          app.url + "/mcp",
          "--header",
          "Authorization: Bearer " + token,
          ...args,
        ],
        { timeout: 120000, maxBuffer: 4000000 },
      );
      return stdout;
    } catch (e) {
      throw Error((e.stderr || "Inspector failed").replaceAll(token, "[redacted]"));
    }
  }
  const inventory = await inspect("--method", "tools/list");
  for (const name of [
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
  ])
    assert(inventory.includes(name));
  assert(inventory.includes("outputSchema"));
  const menu = await inspect(
    "--method",
    "tools/call",
    "--tool-name",
    "get_menu",
    "--tool-arg",
    "restaurant_id=R001",
  );
  assert(menu.includes("Mysore Masala Dosa"));
  console.log("PASS real MCP Inspector CLI, bearer at /mcp, discovery and menu retrieval");
} finally {
  await app.close();
}
