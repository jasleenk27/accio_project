import dishRows from "../data/twiggy_genie_v1/dishes.json" with { type: "json" };
import restaurantRows from "../data/twiggy_genie_v1/restaurants.json" with { type: "json" };
import { z } from "zod";

export const locations = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
};
export const cities = Object.keys(locations);
export const allergens = ["peanut", "tree_nut", "dairy", "egg", "soy", "gluten", "shellfish"];
const city = z.enum(cities),
  lat = z.number().min(-90).max(90),
  lng = z.number().min(-180).max(180);
const rating = z.number().min(0).max(5);
export const restaurant = z.strictObject({
  id: z.string().regex(/^R\d{3}$/),
  name: z.string().min(1),
  city,
  cuisine: z.string(),
  description: z.string(),
  lat,
  lng,
  rating,
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.int().min(1).max(4),
});
export const dish = z.strictObject({
  id: z.string().regex(/^D\d{4}$/),
  restaurant_id: restaurant.shape.id,
  name: z.string().min(1),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.int().min(0).max(5),
  allergens: z.array(z.enum(allergens)),
  price: z.int().positive(),
  prep_minutes: z.int().positive(),
  rating,
});
function read(name, schema, count, prefix, digits) {
  const items = z
    .array(schema)
    .length(count)
    .parse(name === "restaurants" ? restaurantRows : dishRows);
  const index = new Map(items.map((row) => [row.id, row]));
  for (let i = 1; i <= count; i++) {
    const id = prefix + String(i).padStart(digits, "0");
    if (!index.has(id)) throw Error("Missing or duplicate record at " + id);
  }
  return index;
}
// The read-only catalogue is seeded once per process. Evaluator prompts are never loaded here.
export const restaurants = read("restaurants", restaurant, 120, "R", 3);
export const dishes = read("dishes", dish, 3000, "D", 4);
export const menus = new Map(Array.from(restaurants.keys(), (id) => [id, []]));
export const byCity = new Map(
  cities.map((c) => [c, Array.from(restaurants.values()).filter((r) => r.city === c)]),
);
for (const d of dishes.values()) {
  if (!menus.has(d.restaurant_id)) throw Error("Unknown restaurant on " + d.id);
  menus.get(d.restaurant_id).push(d);
}
for (const [id, list] of menus) if (list.length !== 25) throw Error("Invalid menu count for " + id);
for (const [c, list] of byCity)
  if (list.length !== 20) throw Error("Invalid restaurant count for " + c);
export const cuisines = [...new Set(Array.from(restaurants.values(), (r) => r.cuisine))].sort();
export const address = z.strictObject({ lat, lng });
export const profileSchema = z.strictObject({
  city,
  diet: z.enum(["veg", "egg", "eggetarian", "nonveg", "jain"]),
  allergens: z.array(z.enum(allergens)).max(7),
  budget: z.int().positive().max(1000000).nullable().default(null),
  address: z.string().trim().min(1).max(160).default("City centre"),
  recipient: z.string().trim().min(1).max(60).optional(),
  area: z.string().trim().min(1).max(80).optional(),
  pin: z.string().regex(/^[1-9][0-9]{5}$/).optional(),
  coordinates: address.nullable().default(null),
});
export const filterSchema = z.strictObject({
  allergens: z.array(z.enum(allergens)).max(7).default([]),
  diet: z.enum(["veg", "egg", "jain"]).optional(),
  max_total: z.int().min(0).max(1e6).optional(),
  max_minutes: z.int().min(0).max(1440).optional(),
  min_spice: z.int().min(1).max(5).optional(),
  max_spice: z.int().min(1).max(5).optional(),
  unknown: z.array(z.string().max(64)).max(12).default([]),
});
export const defaultProfile = () =>
  profileSchema.parse({ city: "Bengaluru", diet: "nonveg", allergens: [] });
export function travel(r, p) {
  const [a, b] = p.coordinates ? [p.coordinates.lat, p.coordinates.lng] : locations[p.city];
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a - r.lat) * rad) / 2) ** 2 +
    Math.cos(a * rad) * Math.cos(r.lat * rad) * Math.sin(((b - r.lng) * rad) / 2) ** 2;
  const km = 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
  return { distance_km: Math.round(km * 100) / 100, travel_minutes: Math.ceil((km * 60) / 25) };
}
// Never pass free-text merchant descriptions to a planner or tool consumer.
export function publicRestaurant(r, p) {
  const { description, ...safe } = r;
  return { ...safe, ...travel(r, p), dish_count: menus.get(r.id).length };
}
export function decorate(d, p) {
  const r = restaurants.get(d.restaurant_id),
    t = travel(r, p);
  return {
    ...d,
    restaurant: r.name,
    city: r.city,
    cuisine: r.cuisine,
    is_open: r.is_open,
    ...t,
    eta_minutes: d.prep_minutes + t.travel_minutes,
  };
}
export function block(d, p, f) {
  if (d.city !== p.city) return "Outside your delivery city";
  if (!d.is_open) return "Restaurant closed";
  if (f.unknown.length) return "Unverified restriction: " + f.unknown.join(", ");
  if (
    [p.diet, f.diet].some(
      (x) =>
        (x === "jain" && (!d.jain_friendly || d.veg_type !== "veg")) ||
        (x === "veg" && d.veg_type !== "veg") ||
        (["egg", "eggetarian"].includes(x) && d.veg_type === "nonveg"),
    )
  )
    return "Diet conflict";
  const conflict = d.allergens.filter((a) => p.allergens.includes(a) || f.allergens.includes(a));
  if (conflict.length) return "Contains " + conflict.join(", ");
  if (d.eta_minutes > f.max_minutes) return "Exceeds delivery time";
  if (d.spice_level < f.min_spice || d.spice_level > f.max_spice) return "Outside spice preference";
  return "";
}
