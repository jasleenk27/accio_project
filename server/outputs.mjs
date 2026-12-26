import { z } from "zod";
import { restaurant, dish, profileSchema, filterSchema, cities } from "./catalog.mjs";

const integer = z.int().nonnegative(),
  id = z.uuid(),
  city = z.enum(cities);
const travel = { distance_km: z.number().nonnegative(), travel_minutes: integer };
const kitchen = restaurant.omit({ description: true }).extend({ ...travel, dish_count: integer });
const item = dish.extend({
  ...travel,
  restaurant: z.string(),
  city,
  cuisine: z.string(),
  is_open: z.boolean(),
  eta_minutes: integer,
  blocked: z.string(),
});
const cart = z.strictObject({
  items: z.array(item.extend({ quantity: z.int().min(1).max(99) })),
  total: integer,
  count: integer,
  issue: z.string(),
  eta_minutes: integer,
  over_budget: z.boolean(),
  requires_second: z.boolean(),
});
const status = z.enum([
  "Placed",
  "Accepted",
  "Preparing",
  "Out for delivery",
  "Delivered",
  "Cancelled",
]);
const status_code = z.enum([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);
const order = z.strictObject({
  id,
  created: integer,
  profile: profileSchema,
  cart,
  cancelled: z.boolean(),
  cancellable: z.boolean().optional(),
  status,
  status_code,
});
const tracked = z.strictObject({ order, order_id: id, status, status_code });
const preview = z.strictObject({
  cart,
  profile: profileSchema,
  placed: z.literal(false),
  total: integer,
  eta_minutes: integer,
  address: z.string(),
  confirmation_id: id,
  stage: z.literal(1),
  expires: integer,
  message: z.string(),
});
const second = preview.extend({
  stage: z.literal(2),
  second_confirmation_id: id,
  code: z.literal("SECOND_CONFIRMATION_REQUIRED"),
});
const placed = tracked.extend({ placed: z.literal(true) });
// MCP advertises an object root. Validate the more exact discriminated variants before commit.
const placement = z.strictObject({
  ...second.partial().shape,
  ...placed.partial().shape,
  placed: z.boolean(),
});
export const outputs = {
  get_profile: z.strictObject({ profile: profileSchema, filters: filterSchema, version: integer }),
  search_restaurants: z.strictObject({ city, restaurants: z.array(kitchen) }),
  browse_dishes: z.strictObject({ city, dishes: z.array(item) }),
  get_menu: z.strictObject({ restaurant: kitchen, dishes: z.array(item) }),
  search_dishes: z.strictObject({ total: integer, items: z.array(item) }),
  view_cart: cart,
  get_cart: cart,
  add_to_cart: cart,
  update_cart: cart,
  remove_from_cart: cart,
  clear_cart: cart,
  preview_order: preview,
  dismiss_preview: z.strictObject({ dismissed: z.literal(true) }),
  place_order: placement,
  track_order: tracked,
  get_order_status: tracked,
  list_orders: z.strictObject({ orders: z.array(order) }),
  cancel_order: tracked,
};
export function validated(name, result) {
  const schema = name === "place_order" ? (result.placed ? placed : second) : outputs[name];
  if (schema && !schema.safeParse(result).success)
    throw Error("Invalid commerce response for " + name);
  return result;
}
