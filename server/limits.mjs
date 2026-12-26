import { Problem } from "./core.mjs";
export const limited = () =>
  new Problem("Too many attempts. Please wait a few minutes and try again.", 429);
export function limiter(max, windowMs) {
  const used = new Map();
  return (key) => {
    const now = Date.now();
    for (const [k, v] of used) {
      if (v.until > now) break;
      used.delete(k);
    }
    const v = used.get(key) || { count: 0, until: now + windowMs };
    if (!used.has(key) && used.size >= 10000) throw limited();
    used.set(key, v);
    if (++v.count > max) throw limited();
  };
}
