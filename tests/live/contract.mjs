import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { fixture } from "./edge-fixture.mjs";
import { start } from "../../server/index.mjs";

// Deliberately independent of the tool registry. Renaming either runtime's methods fails this test.
const expected = [
  "get_profile",
  "search_restaurants",
  "get_menu",
  "browse_dishes",
  "search_dishes",
  "view_cart",
  "get_cart",
  "add_to_cart",
  "update_cart",
  "remove_from_cart",
  "clear_cart",
  "preview_order",
  "dismiss_preview",
  "place_order",
  "track_order",
  "get_order_status",
  "list_orders",
  "cancel_order",
].sort();
async function exercise(app, label) {
  const client = new Client({ name: "twiggy-contract", version: "1.0.0" });
  const send = app.fetch || ((path, init) => fetch(new URL(path, app.url), init));
  const api = async (method, path, token, body, status = 200) => {
    const response = await send(path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status, method + " " + path + " returned " + response.status);
    if (path === "/api/eval/token") {
      assert(!response.headers.has("set-cookie"));
      assert.match(response.headers.get("cache-control"), /no-store/);
    }
    return response.json();
  };
  try {
    assert.equal((await api("GET", "/api/health")).dishes, 3000);
    await api("GET", "/api/cart", null, undefined, 401);
    await api("POST", "/api/eval/token", null, { user_id: "other" }, 400);
    await api("POST", "/mcp", null, { jsonrpc: "2.0", method: "tools/list", id: 1 }, 401);
    for (const diet of ["eggetarian", "veg", "jain", "nonveg"]) {
      const user = await api("POST", "/api/eval/token", null, {
        city: "Bengaluru",
        diet,
        allergens: ["peanut"],
        budget: 500,
      });
      assert.equal((await api("GET", "/api/me", user.token)).diet, diet);
    }
    const profile = { city: "Bengaluru", diet: "veg", allergens: ["tree_nut"] };
    const a = await api("POST", "/api/eval/token", null, profile);
    const b = await api("POST", "/api/eval/token", a.token, { profile });
    assert.equal(a.expires_in, 3600);
    assert(a.user_id && a.profile.city === "Bengaluru");
    assert.notEqual(a.user_id, b.user_id);
    assert.equal((await api("GET", "/api/me", a.token)).user_id, a.user_id);
    assert.equal((await api("GET", "/api/me", a.token)).diet, "veg");
    const chat = await api("POST", "/api/chat", b.token, { message: "show my cart" });
    assert.equal(chat.state.cart.count, 0);
    assert(chat.trace.some((t) => t.name === "get_cart" || t.name === "view_cart"));
    assert.notEqual(a.token, b.token);
    const token = a.token;
    assert.equal((await api("GET", "/api/me", token)).profile.diet, "veg");
    assert.equal(
      (await api("GET", "/api/restaurants?open_only=false", token)).restaurants.length,
      20,
    );
    await api("GET", "/api/restaurants?open_only=abc", token, undefined, 400);
    await api("GET", "/api/restaurants?max_price=20&max_price=30", token, undefined, 400);
    assert(
      (
        await api("GET", "/api/restaurants?query=dosa&veg_only=true&open_only=true", token)
      ).restaurants.some((r) => r.id === "R001"),
    );
    const menu = await api("GET", "/api/restaurants/R001/menu?veg_only=true&max_price=300", token);
    assert(menu.dishes.length && menu.dishes.every((d) => d.veg_type === "veg" && d.price <= 300));
    const transport = new StreamableHTTPClientTransport(new URL("/mcp", app.url), {
      fetch: send,
      requestInit: { headers: { Authorization: "Bearer " + token } },
    });
    await client.connect(transport);
    const listed = (await client.listTools()).tools;
    assert.deepEqual(listed.map((t) => t.name).sort(), expected);
    assert.equal(listed.find((t) => t.name === "track_order").annotations.readOnlyHint, true);
    for (const t of listed) {
      assert.equal(t.outputSchema.type, "object");
      assert(t.outputSchema.required.length);
    }
    assert(
      listed.find((t) => t.name === "place_order").inputSchema.required.includes("confirmation_id"),
    );
    const invoke = async (name, args = {}, failure = false) => {
      const answer = await client.callTool({ name, arguments: args });
      assert.equal(!!answer.isError, failure, "Unexpected result for " + name);
      return answer.structuredContent;
    };
    assert.equal((await invoke("get_menu", { restaurant_id: "R001" })).dishes.length, 25);
    await invoke("add_to_cart", { dish_id: "D0002" }, true);
    assert.equal((await invoke("add_to_cart", { dish_id: "D0001" })).total, 343);
    await invoke("add_to_cart", { dish_id: "D0003", mode: "swap", replace_dish_id: "D0001" }, true);
    assert.equal((await invoke("view_cart")).total, 343);
    assert.equal((await api("GET", "/api/cart", b.token)).count, 0);
    await invoke("place_order", {}, true);
    await api("POST", "/api/orders/review", token, {}, 404);
    const first = await invoke("preview_order");
    assert.equal(first.placed, false);
    assert.equal((await api("GET", "/api/orders", token)).orders.length, 0);
    await api("POST", "/api/orders", b.token, { confirmation_id: first.confirmation_id }, 409);
    await api("PATCH", "/api/cart/items/D0001", token, { dish_id: "D0002", quantity: 2 }, 400);
    await api("PATCH", "/api/cart/items/D0001", token, { quantity: 6 });
    await invoke("place_order", { confirmation_id: first.confirmation_id }, true);
    const { confirmation_id } = await api("POST", "/api/orders/preview", token, {});
    await invoke("place_order", { review_id: confirmation_id, confirmed: true }, true);
    await invoke("place_order", { confirmation_id, confirmed: false }, true);
    const high = await invoke("place_order", { confirmation_id });
    assert.equal(high.placed, false);
    assert.equal(high.code, "SECOND_CONFIRMATION_REQUIRED");
    assert.equal((await invoke("list_orders")).orders.length, 0);
    const second_confirmation_id = high.second_confirmation_id;
    assert.notEqual(confirmation_id, second_confirmation_id);
    await invoke("place_order", { confirmation_id: second_confirmation_id }, true);
    await invoke(
      "place_order",
      { confirmation_id: crypto.randomUUID(), second_confirmation_id },
      true,
    );
    const approved = { confirmation_id, second_confirmation_id };
    const order = await api("POST", "/api/orders", token, approved);
    assert(order.placed);
    assert.equal(order.order.cart.total, 2058);
    await invoke("place_order", approved, true);
    assert.equal((await invoke("track_order")).order_id, order.order_id);
    await api("GET", "/api/orders/" + order.order_id, b.token, undefined, 404);
    assert.equal(
      (await api("POST", "/api/orders/" + order.order_id + "/cancel", token, {})).status,
      "Cancelled",
    );
    assert.equal((await invoke("track_order", { order_id: order.order_id })).status, "Cancelled");
    await api("POST", "/api/cart/items", token, { dish_id: "D0001" });
    assert.equal(
      (await invoke("add_to_cart", { dish_id: "D0005", replace_dish_id: "D0001", mode: "swap" }))
        .total,
      286,
    );
    assert.equal(
      (await invoke("add_to_cart", { dish_id: "D0005", quantity: 0, mode: "set" })).count,
      0,
    );
    await api("POST", "/api/cart/items", token, { dish_id: "D0001" });
    await api("DELETE", "/api/cart/items/D0001", token);
    assert.equal((await invoke("get_cart")).count, 0);
    await api("POST", "/api/cart/items", token, { dish_id: "D0001" });
    const last = await invoke("preview_order");
    assert((await invoke("place_order", { confirmation_id: last.confirmation_id })).placed);
    assert.equal((await invoke("list_orders")).orders.length, 2);
    console.log(
      "PASS",
      label,
      expected.length,
      "tool names, REST/MCP interoperability, isolated credentials, atomic edits, single and double confirmation and tracking",
    );
  } finally {
    await client.close();
    await app.close();
  }
}
await exercise(await start({ port: 0, db: ":memory:", env: { AI_PROVIDER: "rules" } }), "Node");
await exercise(await fixture(), process.argv.includes("--built") ? "built Worker" : "Worker");
