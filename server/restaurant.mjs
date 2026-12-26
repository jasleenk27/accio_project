import { z } from "zod";
import { restaurants } from "./catalog.mjs";
import { kitchenStage, stages, requireValue } from "./core.mjs";

const restaurant = z.string().refine((id) => restaurants.has(id));
const commands = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("list") }),
  z.strictObject({ action: z.literal("join"), code: z.uuid() }),
  z.strictObject({ action: z.literal("queue"), restaurant }),
  z.strictObject({ action: z.literal("invite"), restaurant }),
  z.strictObject({ action: z.literal("revoke"), restaurant, id: z.uuid() }),
  z.strictObject({
    action: z.literal("advance"),
    restaurant,
    order: z.uuid(),
    from: z.enum(stages.slice(0, -1)),
  }),
]);
async function digest(value) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

function ticket(o, r, now) {
  const items = o.cart.items
    .filter((d) => d.restaurant_id === r)
    .map(({ name, price, quantity }) => ({ name, price, quantity }));
  const index = kitchenStage(o, r, now);
  return {
    id: o.id,
    created: o.created,
    items,
    total: items.reduce((sum, d) => sum + d.price * d.quantity, 0),
    status: o.cancelled ? "Cancelled" : stages[index],
    next: o.cancelled ? null : (stages[index + 1] ?? null),
  };
}

// This API is available only to interactive account sessions, never through MCP.
// On Sites the first owner sign-in pins the verified Google account ID. Invites
// also bind to account IDs. Changing an email cannot transfer membership.
export async function restaurantAction(db, actor, body, { edge = false, ownerEmail } = {}) {
  requireValue(actor?.id && actor?.email, "Sign in to access restaurant tools.", 403);
  const cmd = commands.parse(body);
  const run = async (q, ...v) =>
    edge
      ? (
          await db
            .prepare(q)
            .bind(...v)
            .run()
        ).meta.changes
      : db.prepare(q).run(...v).changes;
  const all = async (q, ...v) =>
    edge
      ? (
          await db
            .prepare(q)
            .bind(...v)
            .all()
        ).results
      : db.prepare(q).all(...v);
  const now = Date.now();
  const { id, email } = actor;
  if (
    edge &&
    ownerEmail &&
    email.toLowerCase() === ownerEmail.trim().toLowerCase() &&
    cmd.action === "list"
  ) {
    await run(
      "INSERT OR IGNORE INTO restaurant_access(id,restaurant,member,label) VALUES('owner','*',?,?)",
      id,
      email,
    );
  }
  if (cmd.action === "join") {
    const joined = await run(
      `UPDATE OR IGNORE restaurant_access SET member=?,label=?,invite=NULL,expires=NULL
       WHERE invite=? AND expires>? AND member IS NULL AND restaurant<>'*'`,
      id,
      email,
      await digest(cmd.code),
      now,
    );
    requireValue(joined, "This invite expired, was used, or you already have access.", 409);
  }
  const memberships = await all("SELECT restaurant FROM restaurant_access WHERE member=?", id);
  const owner = memberships.some((x) => x.restaurant === "*");
  const allowed = (r) => owner || memberships.some((x) => x.restaurant === r);
  if (cmd.action === "list" || cmd.action === "join") {
    return {
      owner,
      restaurants: Array.from(restaurants.values())
        .filter((r) => allowed(r.id))
        .map(({ id, name, city }) => ({ id, name, city })),
    };
  }
  const r = cmd.restaurant;
  requireValue(allowed(r), "You do not manage this restaurant.", 403);
  if (cmd.action === "invite" || cmd.action === "revoke") {
    requireValue(owner, "Only the site owner can manage access.", 403);
    if (cmd.action === "revoke") {
      await run("DELETE FROM restaurant_access WHERE id=? AND restaurant=?", cmd.id, r);
      return { ok: true };
    }
    const code = crypto.randomUUID();
    const expires = now + 86400000;
    await run("DELETE FROM restaurant_access WHERE expires<=?", now);
    await run(
      "INSERT INTO restaurant_access(id,restaurant,invite,expires) VALUES(?,?,?,?)",
      crypto.randomUUID(),
      r,
      await digest(code),
      expires,
    );
    return { code, expires };
  }
  // Read the authoritative order snapshot, so cancellations, guest transfers
  // and expiry never leave stale tickets in a separate admin database.
  const source = edge ? "twiggy_workspaces" : "sessions";
  const data = edge ? "body" : "data";
  const valid = edge
    ? "(w.expires IS NULL OR w.expires>?)"
    : "NOT EXISTS (SELECT 1 FROM guest_expiry WHERE id=w.id AND expires<=?)";
  const write = cmd.action === "advance";
  const matches = await all(
    `SELECT ${write ? `w.id, w.${data} AS state, ${edge ? "w.revision" : "0 AS revision"}` : "o.value AS payload"}
    FROM ${source} w, json_each(w.${data},'$.orders') o
    WHERE ${valid} AND EXISTS (SELECT 1 FROM json_each(o.value,'$.cart.items') d
     WHERE json_extract(d.value,'$.restaurant_id')=?)
    ${write ? "AND json_extract(o.value,'$.id')=?" : "ORDER BY json_extract(o.value,'$.created') DESC"} LIMIT ${write ? 1 : 50}`,
    now,
    r,
    ...(write ? [cmd.order] : []),
  );
  if (!write) {
    const members = owner
      ? await all(
          "SELECT id,label,expires FROM restaurant_access WHERE restaurant=? AND (expires IS NULL OR expires>?)",
          r,
          now,
        )
      : [];
    return { members, orders: matches.map((row) => ticket(JSON.parse(row.payload), r, now)) };
  }
  const row = matches[0];
  requireValue(row, "Order not found.", 404);
  const state = JSON.parse(row.state);
  const order = state.orders.find((o) => o.id === cmd.order);
  const current = ticket(order, r, Date.now());
  requireValue(
    current.status === cmd.from && current.next,
    "Order status changed. Refresh the queue.",
    409,
  );
  order.progress = { ...order.progress, [r]: stages.indexOf(current.next) };
  // Protect concurrent cart edits, cancellation and membership revocation.
  const updated = await run(
    `UPDATE ${source} SET ${data}=? ${edge ? ", revision=revision+1" : ""}
    WHERE id=? AND ${edge ? "revision" : "data"}=? AND EXISTS (SELECT 1 FROM restaurant_access
    WHERE member=? AND restaurant IN ('*',?))`,
    JSON.stringify(state),
    row.id,
    edge ? row.revision : row.state,
    id,
    r,
  );
  requireValue(updated, "The order or access changed. Refresh the queue.", 409);
  return { ok: true };
}
