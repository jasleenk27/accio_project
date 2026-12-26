import { z } from "zod";
import { operate, requireValue, invalidate, Problem } from "./core.mjs";

const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("open") }),
  z.strictObject({ action: z.literal("close") }),
  z.strictObject({
    action: z.literal("add"),
    invite: z.uuid(),
    dish_id: z.string().regex(/^D\d{4}$/),
    quantity: z.int().min(1).max(5).default(1),
  }),
]);
export async function groupCommand(input) {
  const args = command.parse(input);
  const invite = args.action === "add" ? args.invite : crypto.randomUUID();
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(invite));
  const digest = Array.from(new Uint8Array(bytes), (v) => v.toString(16).padStart(2, "0")).join("");
  return { ...args, invite, digest };
}
export function configureGroup(s, cmd) {
  invalidate(s);
  s.group =
    cmd.action === "open"
      ? { digest: cmd.digest, expires: Date.now() + 900000, remaining: 20 }
      : null;
  return s.group ? { invite: cmd.invite, expires: s.group.expires } : { closed: true };
}
// The invitation permits a bounded contribution only. No host state leaves this function.
export function contribute(host, guest, { dish_id, quantity, digest }) {
  requireValue(
    host?.group?.digest === digest &&
      host.group.expires > Date.now() &&
      host.group.remaining >= quantity,
    "Invite expired or unavailable.",
    409,
  );
  try {
    operate({ ...guest, lines: {} }, "add_to_cart", { dish_id, quantity });
    operate(host, "add_to_cart", { dish_id, quantity });
  } catch {
    throw new Problem(
      "Dish unavailable for this group. Check city, quantity and dietary limits.",
      409,
    );
  }
  host.group.remaining -= quantity;
  return { added: quantity, dish_id };
}
