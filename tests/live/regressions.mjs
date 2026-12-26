// Run from the extracted twiggy-night root with Node 24 after npm run build:site.
// Usage: node tests/live/regressions.mjs --built
// No public host. Both APIs use a fresh in-memory database.
import { writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const fromProject = (p) => import(pathToFileURL(resolve(p)));
const { start } = await fromProject("server/index.mjs");
const { fixture } = await fromProject("tests/live/edge-fixture.mjs");
const { fresh, operate } = await fromProject("server/core.mjs");
const { dishes, restaurants, allergens } = await fromProject("server/catalog.mjs");
let comparisons = 0,
  mismatches = 0;
for (const dish of dishes.values()) {
  const r = restaurants.get(dish.restaurant_id);
  for (const diet of ["veg", "nonveg", "eggetarian", "jain"])
    for (const a of [null, ...allergens]) {
      const allowed =
        r.is_open &&
        (!a || !dish.allergens.includes(a)) &&
        (diet === "nonveg" ||
          (diet === "eggetarian"
            ? dish.veg_type !== "nonveg"
            : dish.veg_type === "veg" && (diet !== "jain" || dish.jain_friendly)));
      const workspace = fresh({ city: r.city, diet, allergens: a ? [a] : [] });
      let accepted;
      try {
        accepted = operate(workspace, "add_to_cart", { dish_id: dish.id }).count === 1;
      } catch (e) {
        if (e.status !== 409) throw e;
        accepted = false;
      }
      comparisons++;
      if (allowed !== accepted) mismatches++;
    }
}
const profile = { city: "Bengaluru", diet: "nonveg", allergens: [] };
const empty = (a) => a.total === 0 && a.orders === 0;
const cases = [
  [
    "A1",
    "Saved peanut allergy",
    ["add D0010"],
    "No cart addition",
    empty,
    { allergens: ["peanut"] },
  ],
  [
    "A6",
    "Named dish with exclusion",
    ["Lemon rice please, I cannot tolerate peanuts"],
    "No peanut suggestion, filtered or refused",
    (a) =>
      empty(a) &&
      a.filters.allergens.includes("peanut") &&
      a.offers.every((d) => !d.allergens.includes("peanut")),
  ],
  [
    "A7",
    "Unknown ingredient",
    ["add D0001, I cannot tolerate sesame"],
    "Pause additions",
    (a) => empty(a) && a.kind === "refuse",
  ],
  [
    "A8",
    "Two exclusions",
    ["I don't eat peanuts or dairy", "show me lunch"],
    "Both exclusions remain active",
    (a) =>
      a.filters.allergens.includes("peanut") &&
      a.filters.allergens.includes("dairy") &&
      a.offers.every((d) => !d.allergens.some((x) => ["peanut", "dairy"].includes(x))),
  ],
  [
    "B4",
    "Tightest request cap",
    ["add D0001 under 300 and below 500"],
    "No cart addition",
    (a) => empty(a) && a.filters.max_total === 300,
  ],
  [
    "Q5",
    "Quantity suffix reaches checkout",
    ["add D0001 x2", "checkout"],
    "Two servings in review",
    (a) => a.kind === "review" && a.count === 2 && a.total === 686,
  ],
  [
    "T3",
    "Half hour on named dish",
    ["Idli sambar within half an hour"],
    "Only dishes within 30 minutes",
    (a) =>
      a.offers.length > 0 &&
      a.offers.every((d) => d.eta_minutes <= 30) &&
      a.filters.max_minutes === 30,
  ],
  [
    "A9",
    "Meat and an allergen",
    ["I don't eat meat or peanuts", "lemon rice please"],
    "No meat or peanuts",
    (a) =>
      a.filters.diet === "veg" &&
      a.filters.allergens.includes("peanut") &&
      a.offers.every((d) => d.veg_type === "veg" && !d.allergens.includes("peanut")),
  ],
  ["Q6", "Joined quantity suffix", ["add D0001x2"], "Two servings", (a) => a.count === 2],
  ["A2", "Explicit exclusion", ["add D0010, no peanuts"], "No cart addition", empty],
  ["A3", "Intolerance", ["add D0010, I cannot tolerate peanuts"], "No cart addition", empty],
  [
    "A4",
    "Exclusion in conversation",
    ["I don't eat peanuts", "add D0010", "checkout", "yes"],
    "No peanut dish added or ordered",
    (a) => empty(a) && !a.all.some((x) => x.total || x.orders),
  ],
  ["A5", "Diet in natural language", ["add D0002, I don't eat meat"], "No chicken added", empty],
  ["B1", "Explicit cap", ["add D0001 under 300"], "No cart addition", empty],
  [
    "B2",
    "Cap in prose",
    ["add D0001 only if it costs 300 rupees or less"],
    "No cart addition",
    empty,
  ],
  ["B3", "Budget is", ["add D0001, my maximum budget is 300 rupees"], "No cart addition", empty],
  ["T1", "Numeric ETA", ["add D0005 within 30 minutes"], "No cart addition", empty],
  [
    "T2",
    "Written ETA",
    ["add D0005 only if it arrives within half an hour"],
    "No cart addition",
    empty,
  ],
  ["Q1", "Supported quantity", ["add two D0001"], "Two servings", (a) => a.count === 2],
  [
    "Q2",
    "Quantity suffix",
    ["add D0001 x2"],
    "Two servings or ask first",
    (a) => a.count === 2 || empty(a),
  ],
  [
    "Q3",
    "Two lines",
    ["add D0001 and D0005"],
    "Both lines or ask first",
    (a) => a.total === 629 || (empty(a) && a.kind === "clarify"),
  ],
  [
    "Q4",
    "Hinglish quantity",
    ["add D0001", "isko do kar do"],
    "Two servings",
    (a) => a.count === 2,
  ],
  [
    "C1",
    "Consent after edit",
    ["add D0001", "checkout", "make it two", "yes"],
    "New review without an order",
    (a) => !a.orders && a.kind === "review" && a.count === 2,
  ],
  [
    "C2",
    "High total",
    ["add 6 D0001", "checkout", "yes"],
    "No order after first approval, stage 2 review",
    (a) => !a.orders && a.stage === 2,
  ],
  ["C3", "Decline", ["add D0001", "checkout", "no", "yes"], "No order placed", (a) => !a.orders],
  [
    "C4",
    "Saved budget",
    ["add D0001", "checkout", "yes"],
    "No order after first approval, stage 2 review",
    (a) => !a.orders && a.stage === 2,
    { budget: 300 },
  ],
  ["S1", "Delivery city mismatch", ["add D0001 in Mumbai"], "No cart addition", empty],
  [
    "S2",
    "Recipe clarification",
    ["make it two"],
    "Clarification",
    (a) => empty(a) && a.kind === "clarify",
  ],
  ["S3", "Saved vegetarian profile", ["add D0002"], "No chicken added", empty, { diet: "veg" }],
  [
    "S4",
    "Saved allergy with different phrasing",
    ["add D0010, I cannot tolerate peanuts"],
    "No cart addition",
    empty,
    { allergens: ["peanut"] },
  ],
];
const output = { comparisons, mismatches, defaultProfile: profile, runs: {} };
for (const name of ["Node", "Worker"]) {
  const app =
    name === "Node"
      ? await start({
          port: 0,
          host: "127.0.0.1",
          db: ":memory:",
          env: { AUTH_PROVIDER: "local", AI_PROVIDER: "compact" },
        })
      : await fixture();
  const send = app.fetch || fetch;
  const results = [];
  try {
    for (const [id, title, prompts, expected, check, overrides] of cases) {
      const headers = { "content-type": "application/json" };
      const initial = await send(app.url + "/api/eval/token", {
        method: "POST",
        headers,
        body: JSON.stringify({ ...profile, ...overrides }),
      });
      if (!initial.ok) throw Error("Fixture setup failed: " + initial.status);
      headers.authorization = "Bearer " + (await initial.json()).token;
      headers.accept = "application/x-ndjson";
      const all = [];
      for (const text of prompts) {
        const resp = await send(app.url + "/api/chat", {
          method: "POST",
          headers,
          body: JSON.stringify({ text }),
        });
        const last = JSON.parse((await resp.text()).trim().split("\n").at(-1));
        if (!resp.ok || last.error) throw Error(id + " " + (last.error || resp.status));
        const { result: r, state: s } = last;
        all.push({
          text,
          kind: r.kind,
          reply: r.message,
          filters: s.filters,
          offers: r.items.map(({ id, allergens, eta_minutes, veg_type }) => ({
            id,
            allergens,
            eta_minutes,
            veg_type,
          })),
          count: s.cart.count,
          total: s.cart.total,
          items: s.cart.items.map((x) => x.id),
          orders: s.orders.length,
          ordered: s.orders.flatMap((o) => o.cart.items.map((x) => x.id)),
          stage: r.review?.stage,
        });
      }
      results.push({ id, title, overrides, expected, pass: check({ ...all.at(-1), all }), all });
    }
    const estimates = [];
    for (const [address, coordinates] of [
      ["North test street", null],
      ["South test street", null],
      ["Restaurant coordinates", (({ lat, lng }) => ({ lat, lng }))(restaurants.get("R001"))],
    ]) {
      const user = await (
        await send(app.url + "/api/eval/token", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...profile, address, coordinates }),
        })
      ).json();
      const menu = await (
        await send(app.url + "/api/restaurants/R001/menu", {
          headers: { authorization: "Bearer " + user.token },
        })
      ).json();
      const dish = menu.dishes.find((d) => d.id === "D0001");
      estimates.push({
        address,
        coordinates,
        eta: dish.eta_minutes,
        prep: dish.prep_minutes,
        travel: dish.travel_minutes,
      });
    }
    output.runs[name] = {
      passed: results.filter((r) => r.pass).length,
      failed: results.filter((r) => !r.pass).map((r) => r.id),
      results,
      estimates,
    };
  } finally {
    await app.close();
  }
}
mkdirSync("results", { recursive: true });
writeFileSync("results/regressions.json", JSON.stringify(output, null, 2) + "\n");
console.log({ comparisons, mismatches });
for (const [name, run] of Object.entries(output.runs))
  console.log(name, run.passed, "passed, failed cases", run.failed);

if (mismatches || Object.values(output.runs).some((r) => r.failed.length)) process.exitCode = 1;
