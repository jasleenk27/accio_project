import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dishPhotoKey } from "../../src/dishPhoto.ts";
import dishes from "../../data/twiggy_genie_v1/dishes.json" with { type: "json" };
import restaurants from "../../data/twiggy_genie_v1/restaurants.json" with { type: "json" };

const photos = new Set();
const cityOf = new Map(restaurants.map((r) => [r.id, r.city]));
const cities = new Map();
for (const d of dishes) {
  const filename = dishPhotoKey(d) + ".webp";
  assert.match(filename, /^dish-[a-z0-9-]+\.webp$/);
  const city = cityOf.get(d.restaurant_id);
  assert.ok(city);
  cities.set(city, (cities.get(city) || 0) + 1);
  photos.add(filename);
}
assert.equal(cities.size, 6);
for (const [city, count] of cities) assert.equal(count, 500, city);
const root = new URL("../../public/food/", import.meta.url);
assert.deepEqual(photos, new Set(readdirSync(root).filter((x) => x.startsWith("dish-"))));
for (const file of photos) {
  const bytes = readFileSync(new URL(file, root));
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP", file);
  assert(bytes.length > 1000 && bytes.length < 100000, file);
}
console.log(
  "PASS",
  photos.size,
  "WebP thumbnails covering",
  dishes.length,
  "dishes in",
  cities.size,
  "cities",
);
