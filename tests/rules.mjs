import assert from "node:assert/strict";
import { menu } from "../src/menu.ts";
import {
  parse,
  mergeSearch,
  resetSearch,
  restrictions,
  cartCommand,
  cartTotal,
  menuSearch,
  dishIssues,
  canAdd,
  emptyProfile,
  alternatives,
  intent,
} from "../src/genie.ts";
const dish = (id) => menu.find((d) => d.id === id);
const rule = (text = "", stock = []) => restrictions(null, parse(text), stock);
const change = (text, cart = {}, old = "", shown = []) =>
  cartCommand(
    text,
    cart,
    restrictions(null, mergeSearch(parse(old), parse(text))),
    undefined,
    undefined,
    shown,
  );
const match = (q) => menuSearch(q, restrictions(null, q)).results.map((d) => d.id);
for (const s of [
  "I can’t have dairy",
  "I cannot have milk",
  "I am lactose intolerant",
  "dairy-free",
  "milk allergy",
  "bina doodh",
  "allergic to yogurt",
]) {
  const q = parse(s);
  assert.deepEqual(q.allergens, ["Milk"], s);
  assert.ok(!match(q).includes("dosa"), s);
  assert.equal(canAdd(dish("dosa"), {}, rule(s)), "Allergen conflict");
}
for (const text of [
  "no milk and no peanuts",
  "avoid both dairy and peanuts",
  "milk and peanuts nahi",
  "peanuts aur doodh nahi",
  "without milk, avoid peanuts",
  "no peanuts / milk",
]) {
  assert.deepEqual(parse(text).allergens.sort(), ["Milk", "Peanuts"], text);
}
assert.deepEqual(parse("No nuts").allergens.sort(), ["Peanuts", "Tree nuts"]);
assert.deepEqual(parse("no milk, no eggs or sesame").allergens, ["Milk", "Eggs", "Sesame"]);
const unresolved = resetSearch(mergeSearch(parse("no peanuts and mustard"), parse("under ₹500")));
assert.deepEqual(unresolved.unknown, ["mustard"]);
assert.deepEqual(unresolved.allergens, ["Peanuts"]);
assert.deepEqual(match(unresolved), []);
assert.equal(change("Add noodles", {}, "gluten free").cart, undefined);
const saved = restrictions(
  { ...emptyProfile, allergens: ["Milk"], diet: "Vegetarian" },
  parse("Non-veg please"),
);
assert.ok(dishIssues(dish("dosa"), saved).length > 0);
assert.ok(dishIssues(dish("keema"), saved).length > 0);
assert.equal(canAdd(dish("dessert"), {}, rule()), "Missing allergen information");
assert.equal(canAdd(dish("curry"), {}, rule()), "Restaurant closed");
assert.equal(canAdd(dish("burger"), {}, rule("", ["burger"])), "Item unavailable");
assert.deepEqual(match(mergeSearch(parse("Only vegan food please"), parse("Under ₹300"))), [
  "salad",
  "kachumber",
  "chaat",
]);
assert.deepEqual(match(mergeSearch(parse("Noodles under ₹350"), parse("Under ₹250"))), ["noodles"]);
assert.equal(cartTotal(change("Add noodles in 30 minutes").cart), 229);
assert.equal(cartTotal(change("Add two noodles in 30 minutes under ₹500").cart), 458);
assert.deepEqual(change("remove one serving of noodles", { noodles: 2 }).cart, { noodles: 1 });
assert.deepEqual(change("remove noodles", { noodles: 2 }).cart, {});
assert.deepEqual(change("Replace noodles with dosa", { noodles: 2 }).cart, { dosa: 2 });
assert.equal(change("replace noodles with dosa", { noodles: 2 }, "no milk").cart, undefined);
assert.equal(change("add pizza", {}, "Within 15 minutes").cart, undefined);
assert.equal(change("make it two", { noodles: 1 }, "Under ₹250").cart, undefined);
assert.equal(change("add 100 noodles").cart, undefined);
assert.equal(change("add 1.5 noodles").cart, undefined);
assert.equal(change("add pizza and dosa").cart, undefined);
assert.equal(change("add ramen", {}, "", [dish("pizza")]).cart, undefined);
assert.equal(change("remove ramen", { dosa: 1 }).cart, undefined);
assert.ok(change("make it two", { pizza: 1, dosa: 2 }).choices.length === 2);
const choices = alternatives(
  dish("noodles"),
  { noodles: 2 },
  rule("No milk under ₹500", ["noodles"]),
);
assert.ok(choices.length);
assert.ok(
  choices.every((d) => !d.allergens.includes("Milk") && d.price * 2 <= 500 && d.id !== "noodles"),
);
assert.equal(intent("confirm order"), "review");
assert.equal(intent("yes"), "review");
assert.equal(intent("cart dikhao"), "cart");
assert.equal(intent("I am hungry"), "clarify");
assert.deepEqual(match(parse("within 15 minutes")), []);
assert.deepEqual(match(parse("no peanuts and mustard")), []);
console.log(
  "PASS dietary constraints, unknowns, quantity, timing, clarification, replacements, stock and review intent",
);
