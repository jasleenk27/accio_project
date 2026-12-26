import { z } from "zod";
import { defaultProfile, profileSchema } from "./catalog.mjs";
import { Problem } from "./core.mjs";

export const evaluationTTL = 60 * 60 * 1000;
const partialProfile = profileSchema.partial();
const evaluationInput = z.union([partialProfile, z.strictObject({ profile: partialProfile })]);
export function evaluationProfile(input = {}) {
  const data = evaluationInput.parse(input);
  return profileSchema.parse({ ...defaultProfile(), ...(data.profile ?? data) });
}
export function evaluationReply(token, user_id, profile) {
  return {
    token,
    user_id,
    profile,
    access_token: token,
    token_type: "Bearer",
    expires_in: evaluationTTL / 1000,
  };
}

const messageText = z.string().trim().min(1).max(1200);
export const chatInput = z.union([
  z.strictObject({ text: messageText }),
  z.strictObject({ message: messageText }).transform(({ message }) => ({ text: message })),
]);
export function restReply(url, operation, result, view, sessionId) {
  const data = operation === "set_profile" ? view() : result;
  return url.pathname === "/api/me" ? { ...data, ...data.profile, user_id: sessionId } : data;
}

// URLs and tools share the same validated argument types on Node and the edge.
function filters(search) {
  const out = Object.create(null);
  for (const [key, value] of search) {
    if (Object.hasOwn(out, key)) throw new Problem("Duplicate query parameter.");
    if (["open_only", "veg_only", "jain_friendly"].includes(key)) {
      if (!["true", "false"].includes(value)) throw new Problem("Expected true or false.");
      out[key] = value === "true";
    } else if (
      ["min_rating", "max_price", "max_eta_minutes", "min_spice", "max_spice", "limit"].includes(
        key,
      )
    ) {
      if (!/^\d+(\.\d+)?$/.test(value)) throw new Problem("Expected a positive number.");
      out[key] = Number(value);
    } else out[key] = value;
  }
  return out;
}
const update = z.strictObject({ dish_id: z.string().optional(), quantity: z.int().min(0).max(99) });
export function commerceRoute(method, url, body = {}) {
  const path = url.pathname;
  switch (method + " " + path) {
    case "GET /api/me":
    case "GET /api/profile":
      return ["get_profile", {}];
    case "PUT /api/me":
    case "PUT /api/profile":
      return ["set_profile", { profile: body }];
    case "GET /api/restaurants":
      return ["search_restaurants", filters(url.searchParams)];
    case "GET /api/dishes":
      return ["search_dishes", filters(url.searchParams)];
    case "GET /api/cart":
      return ["view_cart", {}];
    case "POST /api/cart/items":
    case "POST /api/cart":
      return ["add_to_cart", body];
    case "PATCH /api/cart":
    case "PATCH /api/cart/items": {
      const line = update.parse(body);
      return line.quantity === 0
        ? ["remove_from_cart", { dish_id: line.dish_id }]
        : ["update_cart", line];
    }
    case "DELETE /api/cart/items":
      return ["remove_from_cart", body];
    case "DELETE /api/cart":
      return ["clear_cart", {}];
    case "GET /api/orders":
      return ["list_orders", {}];
    case "POST /api/orders/preview":
      return ["preview_order", {}];
    case "POST /api/orders/place":
    case "POST /api/orders":
      return ["place_order", body];
  }
  const menu = path.match(/^\/api\/restaurants\/([^/]+)\/menu$/);
  if (menu && method === "GET") {
    const query = filters(url.searchParams);
    if ("restaurant_id" in query) throw new Problem("Use the restaurant ID in the path.");
    return ["get_menu", { ...query, restaurant_id: menu[1] }];
  }
  const item = path.match(/^\/api\/cart\/(?:items\/)?(D\d{4})$/);
  if (item) {
    const dish_id = item[1];
    if (method === "DELETE") return ["remove_from_cart", { dish_id }];
    if (method === "PUT" || method === "PATCH") {
      const line = update.parse(body);
      if (line.dish_id !== undefined && line.dish_id !== dish_id)
        throw new Problem("Dish ID mismatch.");
      return line.quantity === 0
        ? ["remove_from_cart", { dish_id }]
        : ["update_cart", { dish_id, quantity: line.quantity }];
    }
  }
  const order = path.match(/^\/api\/orders\/([^/]+)(?:\/(cancel|track))?$/);
  if (order && method === (order[2] === "cancel" ? "POST" : "GET"))
    return [order[2] === "cancel" ? "cancel_order" : "track_order", { order_id: order[1] }];
  return null;
}
