import assert from "node:assert/strict";
import { start } from "../../server/index.mjs";
import { operate, fresh, status } from "../../server/core.mjs";
import { fixture } from "./edge-fixture.mjs";
const profile = { city: "Bengaluru", diet: "eggetarian", allergens: ["tree_nut"], budget: 300 };
const sample = fresh(profile);
assert.throws(() => operate(sample, "add_to_cart", { dish_id: "D0002" }), /Diet conflict/);
assert.throws(() => operate(sample, "add_to_cart", { dish_id: "D0003" }), /Contains/);
operate(sample, "add_to_cart", { dish_id: "D0001" });
const expired = operate(sample, "preview_order");
sample.review.expires = Date.now() - 1;
assert.throws(
  () => operate(sample, "place_order", { confirmation_id: expired.confirmation_id }),
  /expired/,
);
assert.throws(() =>
  operate(sample, "place_order", { review_id: expired.confirmation_id, confirmed: true }),
);
const second = operate(sample, "preview_order");
operate(sample, "set_profile", { profile: { ...profile, address: "Corner" } });
assert.throws(
  () => operate(sample, "place_order", { confirmation_id: second.confirmation_id }),
  /expired/,
);
assert.deepEqual(
  [0, 9, 18, 27, 36].map((t) => status({ created: 0 }, t * 1000).status_code),
  ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"],
);
async function run(app, label) {
  const send = app.fetch ?? fetch;
  const request = (path, token, body) =>
    send(new URL("/api/" + path, app.url), {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    });
  async function api(path, token, body, expected = 200) {
    const r = await request(path, token, body);
    const data = await r.json();
    assert.equal(r.status, expected, path + " " + (data.error ?? r.status));
    return data;
  }
  const create = async (p) => (await api("eval/token", null, p)).token;
  try {
    const a = await create(profile),
      b = await create({ ...profile, diet: "veg", budget: 900 });
    const chat = (t, text) => api("chat", t, { text });
    const add = (t, dish_id, quantity = 1, status = 200) =>
      api("cart", t, { dish_id, quantity }, status);
    await add(a, "D0002", 1, 409);
    await add(a, "D0003", 1, 409);
    await add(a, "D0001");
    const p = await chat(a, "checkout");
    assert.match(p.result.message, /343.*saved budget/);
    const first = await chat(a, "yes");
    assert.equal(first.result.review.stage, 2);
    assert(!first.state.orders.length);
    assert(!(await chat(a, "no")).state.orders.length);
    await api(
      "orders",
      a,
      {
        confirmation_id: p.result.review.confirmation_id,
        second_confirmation_id: first.result.review.second_confirmation_id,
      },
      409,
    );
    assert(!(await chat(a, "yes")).state.orders.length);
    await chat(a, "no");
    const swapped = await chat(a, "swap the dosa for something less spicy");
    assert.equal(swapped.result.kind, "swap");
    assert(
      swapped.result.items.every(
        (d) => d.spice_level < 4 && d.price <= 300 && !d.allergens.includes("tree_nut"),
      ),
    );
    const selected = await chat(a, "add the first one");
    assert.equal(selected.state.cart.count, 1);
    assert.notEqual(selected.state.cart.items[0].id, "D0001");
    assert.equal((await chat(a, "isko do kar do")).state.cart.count, 2);
    const saved = await chat(a, "checkout");
    assert.equal(saved.result.review.stage, 1);
    let done = await chat(a, "haan, confirm kar do");
    if (done.result.review) done = await chat(a, "yes");
    assert.equal(done.state.orders.length, 1);
    const id = done.result.order_id;
    assert(id);
    assert.equal((await request("orders/" + id + "/events", b)).status, 404);
    const feed = await request("orders/" + id + "/events", a);
    assert.match(feed.headers.get("content-type"), /text\/event-stream/);
    const reader = feed.body.pipeThrough(new TextDecoderStream()).getReader();
    assert.match((await reader.read()).value, /PLACED/);
    assert.equal((await chat(a, "my usual")).result.kind, "usual");
    assert.equal((await chat(a, "cancel it")).state.orders[0].status_code, "CANCELLED");
    assert.match((await reader.read()).value, /CANCELLED/);
    assert((await reader.read()).done);
    const spicy = await chat(b, "bhai kuch spicy veg 300 ke andar no peanuts");
    assert.equal(spicy.state.filters.max_total, 300);
    assert(
      spicy.result.items.length &&
        spicy.result.items.every(
          (d) => d.price <= 300 && d.veg_type === "veg" && !d.allergens.includes("peanut"),
        ),
    );
    await add(b, "D0001", 1, 409);
    await chat(b, "reset");
    await add(b, "D0001");
    await chat(b, "checkout");
    const changed = await chat(b, "make it two");
    assert.equal(changed.state.cart.count, 2);
    const unapproved = await chat(b, "yes");
    assert.equal(unapproved.state.orders.length, 0);
    assert.equal(unapproved.result.kind, "review");
    await chat(b, "no");
    const invite = (await api("group", b, { action: "open" })).invite;
    const contribute = (dish_id, expected = 200) =>
      api("group", a, { action: "add", invite, dish_id }, expected);
    await contribute("D0003", 409);
    assert.deepEqual(await contribute("D0005"), { added: 1, dish_id: "D0005" });
    assert.equal((await api("cart", b)).count, 3);
    assert.equal((await api("cart", a)).count, 0);
    await api("orders/preview", b, {});
    await contribute("D0005", 409);
    const mixed = await chat(b, "make it two");
    assert.equal(mixed.result.kind, "clarify");
    assert.equal(mixed.state.cart.count, 3);
    const remaining = await chat(b, "remove the second dish");
    assert.equal(remaining.state.cart.count, 2);
    assert.equal(remaining.state.cart.items[0].id, "D0001");
    const weather = await chat(a, "suggest something for a rainy day");
    assert(weather.result.items.length);
    assert.match(weather.result.message, /weather/);
    const time = await chat(a, "suggest something now");
    assert(time.result.items.length);
    assert.match(time.result.message, /breakfast|lunch|snack|dinner/);
    console.log(
      "PASS",
      label,
      "expiry, diet, hard and saved budgets, swaps, conversational consent, SSE, usual, Hinglish, group isolation and time suggestions",
    );
  } finally {
    await app.close();
  }
}
await run(await start({ port: 0, db: ":memory:", env: { AI_PROVIDER: "rules" } }), "Node");
await run(await fixture(), "Worker");
