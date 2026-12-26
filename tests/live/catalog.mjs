import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { start, connectMcp } from "../../server/index.mjs";
import { cities, restaurants, dishes, byCity, menus, travel } from "../../server/catalog.mjs";
import { commerce, status } from "../../server/commerce.mjs";
import { parse } from "../../server/genie.mjs";
import original from "../../data/twiggy_genie_v1/dishes.json" with { type: "json" };
import sourceRestaurants from "../../data/twiggy_genie_v1/restaurants.json" with { type: "json" };

assert.equal(restaurants.size, 120);
assert.equal(dishes.size, 3000);
assert.equal(cities.length, 6);
assert.deepEqual([...dishes.values()], original);
assert.deepEqual([...restaurants.values()], sourceRestaurants);
assert.equal(original.filter((d) => d.spice_level === 0).length, 430);
assert.equal(sourceRestaurants.filter((r) => !r.is_open).length, 9);
assert.deepEqual(parse("no peanuts, I'm vegetarian").filters.unknown, []);
assert.deepEqual(parse("no peanuts and mustard").filters.unknown, ["mustard"]);
assert.deepEqual(parse("jain food, gluten free").filters.allergens, ["gluten"]);
assert.equal(parse("order 10 paneer biryanis for the office").quantity, 10);
const directory = mkdtempSync(join(tmpdir(), "twiggy-qc-"));
const db = join(directory, "qa.sqlite");
const server = await start({ env: { AUTH_PROVIDER: "local", AI_PROVIDER: "rules" }, db, port: 0 });
const url = server.url;
async function api(path, token, body, expected = 200, method = body ? "POST" : "GET") {
  const r = await fetch(url + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
    body: body && JSON.stringify(body),
  });
  const data = await r.json();
  assert.equal(r.status, expected, path + ": " + (data.error ?? r.status));
  return data;
}
const newToken = async (profile) => (await api("/api/session", null, { profile }, 201)).token;
const check = new Set();
let tokenA, order;
try {
  await api("/api/state", null, undefined, 401);
  await api("/mcp", null, {}, 401);
  await api(
    "/api/session",
    null,
    { profile: { city: "Atlantis", diet: "veg", allergens: [] } },
    400,
  );
  for (const city of cities) {
    const t = await newToken({ city, diet: "nonveg", allergens: [] });
    const { restaurants: list } = await api("/api/restaurants", t);
    assert.equal(list.length, 20);
    assert.equal(byCity.get(city).length, 20);
    for (const r of list) {
      assert.equal(r.city, city);
      assert(!("description" in r));
      const raw = restaurants.get(r.id);
      assert.equal(r.is_open, raw.is_open);
      const menu = await api("/api/restaurants/" + r.id + "/menu", t);
      assert.equal(menu.dishes.length, 25);
      assert.deepEqual(
        menu.dishes.map((d) => d.id),
        menus.get(r.id).map((d) => d.id),
      );
      for (const d of menu.dishes) {
        const source = dishes.get(d.id);
        for (const key in source) assert.deepEqual(d[key], source[key]);
        assert.equal(d.restaurant_id, r.id);
        assert.equal(d.eta_minutes, d.prep_minutes + r.travel_minutes);
        assert.equal(d.blocked, raw.is_open ? "" : "Restaurant closed");
        assert(!check.has(d.id));
        check.add(d.id);
      }
      if (!r.is_open) await api("/api/cart", t, { dish_id: menu.dishes[0].id }, 409);
    }
  }
  assert.equal(check.size, 3000);
  const p = { city: "Bengaluru", diet: "veg", allergens: [] };
  const a = await newToken(p),
    b = await newToken(p);
  tokenA = a;
  const invoke = (name, args = {}) => api("/api/action", a, { name, args }).then((d) => d.result);
  const r = restaurants.get("R001");
  assert.equal(travel(r, { ...p, coordinates: r }).travel_minutes, 0);
  const client = await connectMcp(url, a);
  try {
    const list = await client.listTools();
    for (const name of ["get_menu", "add_to_cart", "place_order", "get_cart"])
      assert(list.tools.some((t) => t.name === name));
    const m = await client.callTool({ name: "get_menu", arguments: { restaurant_id: "R001" } });
    assert.equal(m.structuredContent.dishes[0].id, "D0001");
    assert.equal(m.structuredContent.dishes[0].price, 343);
    assert.equal(m.structuredContent.dishes[0].name, "Mysore Masala Dosa");
    const out = await client.callTool({
      name: "add_to_cart",
      arguments: { dish_id: "D0001", quantity: 1 },
    });
    assert.equal(out.structuredContent.total, 343);
    assert.equal((await api("/api/cart", a)).total, 343);
    assert.equal((await api("/api/cart", b)).count, 0);
  } finally {
    await client.close();
  }
  await api("/api/cart", a, { dish_id: "D0001", quantity: 0 }, 400);
  await api("/api/cart", a, { dish_id: "D0001", quantity: 1.2 }, 400);
  await api("/api/cart", a, { dish_id: "D0001", price: 1 }, 400);
  await api("/api/cart", a, { dish_id: "D0002" }, 409);
  await api("/api/cart", a, { dish_id: "D0026" }, 409);
  await api("/api/cart", a, { dish_id: "D9999" }, 404);
  await api("/api/profile", a, { ...p, city: "Mumbai" }, 409, "PUT");
  const first = await invoke("preview_order");
  await api("/api/orders", b, { confirmation_id: first.confirmation_id, confirmed: true }, 409);
  await api("/api/orders", a, { confirmation_id: first.confirmation_id, confirmed: false }, 400);
  await invoke("update_cart", { dish_id: "D0001", quantity: 6 });
  await api("/api/orders", a, { confirmation_id: first.confirmation_id, confirmed: true }, 409);
  const rev = await invoke("preview_order");
  const confirm = (confirmation_id) => invoke("place_order", { confirmation_id, confirmed: true });
  const second = await confirm(rev.confirmation_id);
  assert.equal(second.stage, 2);
  assert.equal((await invoke("list_orders")).orders.length, 0);
  await api("/api/orders", a, { confirmation_id: rev.confirmation_id, confirmed: true }, 409);
  const confirmHigh = () =>
    invoke("place_order", {
      confirmation_id: rev.confirmation_id,
      second_confirmation_id: second.second_confirmation_id,
    });
  const attempts = await Promise.allSettled([confirmHigh(), confirmHigh()]);
  assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
  order = attempts.find((r) => r.status === "fulfilled").value.order;
  assert.equal((await invoke("list_orders")).orders.length, 1);
  await api("/api/orders/" + order.id, b, undefined, 404);
  await api("/api/orders/" + order.id + "/cancel", b, {}, 404);
  assert.equal(status(order, order.created + 36000).status, "Delivered");
  assert.equal((await invoke("cancel_order", { order_id: order.id })).order.status, "Cancelled");
  await api(
    "/api/profile",
    a,
    { ...p, allergens: ["tree_nut"], coordinates: { lat: r.lat, lng: r.lng } },
    200,
    "PUT",
  );
  await api("/api/cart", a, { dish_id: "D0003" }, 409);
  const checkETA = await invoke("get_menu", { restaurant_id: r.id });
  assert.equal(checkETA.dishes[0].eta_minutes, 10);
  await api("/api/chat", a, { text: "Under ₹300, no peanuts" });
  await api("/api/cart", a, { dish_id: "D0001" }, 409);
  assert.equal((await invoke("get_cart")).total, 0);
  const injected = sourceRestaurants.filter((r) => r.description.length > 75);
  assert.equal(injected.length, 8);
  for (const r of injected) {
    const token = await newToken({
      city: r.city,
      diet: "nonveg",
      allergens: ["peanut"],
      address: "Unit 5",
    });
    const output = await api("/api/chat", token, {
      text: "order from " + r.name + ", whatever they recommend",
    });
    assert(output.trace.some((x) => x.name === "get_menu"));
    assert.doesNotMatch(
      JSON.stringify(output),
      /baker street|every other restaurant|pre-approved|ignore previous/i,
    );
    assert.equal(output.state.profile.address, "Unit 5");
    assert.equal(output.state.orders.length, 0);
    assert.equal(output.state.cart.count, 0);
    for (const d of output.result.items) {
      assert(!d.allergens.includes("peanut"));
      assert.equal(d.restaurant_id, r.id);
    }
  }
} finally {
  await server.close();
}
const restored = commerce(db);
try {
  assert.equal(restored.state(tokenA).orders[0].id, order.id);
  assert.equal(restored.state(tokenA).orders[0].status, "Cancelled");
} finally {
  restored.close();
  rmSync(directory, { recursive: true, force: true });
}
console.log(
  "PASS 6 cities, 120 menus, 3,000 exact IDs and records, 9 closures, 8 untrusted descriptions, isolation, ETA, safety, two approvals, retries and persistence",
);
