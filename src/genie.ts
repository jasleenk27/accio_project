import { menu, namedDish, normalizeDishNames } from "./menu.ts";

export type Dish = (typeof menu)[number];
export const diets = ["Vegan", "Vegetarian", "Jain", "Eggetarian", "Non-vegetarian"] as const;
export type Diet = (typeof diets)[number];
export const commonAllergens = [
  "Peanuts",
  "Milk",
  "Wheat",
  "Soy",
  "Tree nuts",
  "Eggs",
  "Sesame",
  "Fish",
  "Shellfish",
];
export const emptyProfile = {
  name: "",
  address: "",
  city: "",
  diet: "" as Diet | "",
  allergens: [] as string[],
  budget: "",
};
export type Profile = typeof emptyProfile;
export type Cart = Record<string, number>;
export type Search = {
  text: string;
  dish?: string;
  category?: string;
  spicy: boolean;
  mild?: boolean;
  budget?: number;
  minutes?: number;
  allergens: string[];
  diet?: Diet;
  carried: Diet[];
  unknown: string[];
  unsupported: boolean;
};
export type Rules = {
  limit?: number;
  minutes?: number;
  diets: Diet[];
  allergens: string[];
  unsupported: boolean;
  stock: string[];
  unknown: string[];
};
export type Issue = { title: string; message: string };
export type Turn = {
  request: string;
  answer: string;
  snapshot?: Search;
  edit?: { status: "updated" | "blocked"; dishId?: string };
  clarify?: string[];
  action?: string;
};
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export const dishList = (cart: Cart) => menu.filter((d) => cart[d.id] > 0);
export const cartTotal = (cart: Cart) =>
  dishList(cart).reduce((sum, d) => sum + cart[d.id] * d.price, 0);
const unique = <T>(a: T[]) => [...new Set(a)];
const known: Record<string, string[]> = {
  dairy: ["Milk"],
  milk: ["Milk"],
  doodh: ["Milk"],
  lactose: ["Milk"],
  paneer: ["Milk"],
  cheese: ["Milk"],
  ghee: ["Milk"],
  butter: ["Milk"],
  peanut: ["Peanuts"],
  peanuts: ["Peanuts"],
  groundnut: ["Peanuts"],
  groundnuts: ["Peanuts"],
  moongphali: ["Peanuts"],
  moongfali: ["Peanuts"],
  mungfali: ["Peanuts"],
  soy: ["Soy"],
  soya: ["Soy"],
  soyafoods: ["Soy"],
  egg: ["Eggs"],
  eggs: ["Eggs"],
  wheat: ["Wheat"],
  sesame: ["Sesame"],
  til: ["Sesame"],
  fish: ["Fish"],
  shellfish: ["Shellfish"],
  "tree nuts": ["Tree nuts"],
  "tree nut": ["Tree nuts"],
  nut: ["Tree nuts", "Peanuts"],
  nuts: ["Tree nuts", "Peanuts"],
};
// Keep unresolved terms. Dropping one unknown word from an otherwise recognised
// exclusion list would silently change what the customer requested.
function exclusions(value: string) {
  const tags: string[] = [],
    unknown: string[] = [];
  function record(raw: string) {
    const w = raw.trim().replace(/^(any |the |all |added )/, "");
    if (
      !w ||
      /^(?:under|in|within|below|please|vegetarian|vegan|spicy|jain|mild|veg|a|an|something)$/.test(
        w,
      )
    )
      return;
    const labels = Object.hasOwn(known, w)
      ? known[w]
      : /^(?:almond|cashew|pistachio|walnut|hazelnut|pecan|macadamia)s?$/.test(w)
        ? ["Tree nuts"]
        : undefined;
    if (labels) tags.push(...labels);
    else unknown.push(w);
  }
  const normalized = value
    .replace(/,\s*(?=i(?:\s|\x27))/g, " ")
    .replace(/\b(?:aur|ya)\b/g, "and")
    .replace(
      /\b((?:tree nuts?|\w+)(?: (?:and|or) (?:tree nuts?|\w+))+)\s+(?:mat|nahi|nahin|bina)\b/g,
      "no $1",
    )
    .replace(/\b(?:anda|ande)\b/g, "eggs")
    .replace(/\b(?:dahi|curd|yoghurt|yogurt)\b/g, "milk")
    .replace(/\b(?:non[- ]dairy|lactose[- ]intolerant|lactose[- ]intolerance)\b/g, "no milk")
    .replace(/\b(?:eggless)\b/g, "no eggs")
    .replace(
      /\b(?:i(?:'m| am) )?(?:allergic to|allerg(?:y|ies) (?:to|with)|sensitive to|intolerant to|exclude|excluding|bina|(?:can't|cannot|can not|don't|do not|cant|must not|shouldn't) (?:eat|have|consume|tolerate|include)|free (?:of|from))\s+/g,
      "no ",
    )
    .replace(/\b([\w]+(?: nuts?)?)\s+(?:mat|nahi|nahin|bina)\b/g, "no $1")
    .replace(/\b(no|without|avoid)\s+(?:any|all|added|both)\s+/g, "$1 ")
    .replace(/\b(?:no|without|avoid)\s+(?:non[- ]?veg(?:etarian)?|meat|spice|chilli)\b/g, " ")
    .replace(/\b(?:chilli|spice)[ -]free\b/g, "mild")
    .replace(/\b(?:plant[- ]based)\b/g, "vegan")
    .replace(/(?:,\s*(?:(?:and|or)\s+)?|\s+(?:and|or)\s+)(?=(?:no|without|avoid)\s+)/g, " ");
  const list = String.raw`(?:tree[ -]nuts?|[a-z]+)(?:\s*(?:,\s*(?:(?:and|or)\s+)?|\/|&|\band\b|\bor\b)\s*(?:tree[ -]nuts?|[a-z]+))*`;
  const split = (words: string) =>
    words.split(/\s*(?:,|\/|&|\band\b|\bor\b)\s*/).forEach((w) => record(w.replace("-", " ")));
  for (const m of normalized.matchAll(
    new RegExp(String.raw`\b(?:no|avoid|without)\s+(${list})\b`, "g"),
  ))
    split(m[1]);
  for (const m of normalized.matchAll(
    new RegExp(String.raw`\b(${list})[ -](?:free|allerg(?:y|ies)|intoleran(?:ce|t))\b`, "g"),
  ))
    split(m[1]);
  for (const m of normalized.matchAll(
    /\b(gluten|halal|kosher|keto|celiac|coeliac|pescatarian|diabetic|low[- ]sodium|seafood|mutton|sugar[- ]free|dairyless|satvik|sattvic)\b/g,
  ))
    unknown.push(m[1]);
  if (
    /\b(allerg(?:y|ies|ic|en|ens)|intolerance|intolerant|avoid|without|exclude|no)\b/.test(
      normalized,
    ) &&
    !tags.length &&
    !unknown.length
  )
    unknown.push("unspecified exclusion");
  return { allergens: unique(tags), unknown: unique(unknown) };
}
function norm(text: string) {
  return normalizeDishNames(text)
    .replace(/[’‘]/g, "'")
    .replace(/[–‑‐]/g, "-")
    .replace(
      /(?:₹\s*)?(\d+)\s*(?:rupaye|rupees|rs)?\s*(?:ke|se)\s*(?:andar|kam|neeche|niche)/g,
      "under $1",
    )
    .replace(/(\d+)\s*(?:minutes?|mins?)\s*(?:mein|me|ke andar)/g, "in $1 minutes")
    .replace(/\b(?:shakahari|shaakahari)\b/g, "vegetarian")
    .replace(/\b(?:kam (?:teekha|tikha)|less spicy|not spicy|no spice|without chilli)\b/g, "mild")
    .replace(/\b(?:teekha|tikha|teekhi|tikhi|chatpata|masaledar)\b/g, "spicy")
    .replace(/\b(?:no|without|avoid)\s+(?:non[- ]?veg(?:etarian)?|meat)\b/g, "vegetarian")
    .replace(/\bplant[- ]based\b/g, "vegan")
    .replace(/half an hour/g, "30 minutes")
    .replace(/\s+/g, " ")
    .trim();
}
const duration = /\b(\d+)\s*(?:minutes?|mins?|hours?|hrs?)\b/i;
const amount =
  /(?:under|below|within|up to|at most|less than|max(?:imum)?|budget(?: of)?)\s*(?:₹|rs\.?|inr)?\s*([\d,]+)(?![\d,]|\s*(?:mins?|minutes?|hours?|hrs?)\b)/;
export function identify(text: string) {
  const v = norm(text);
  const exact = namedDish(v);
  if (exact) return exact;
  const terms: [RegExp, string][] = [
    [/\bdouble cheese\b/, "double"],
    [/\b(?:burger|burgers|tikki)\b/, "burger"],
    [/\b(?:pizza|pizzas|margherita)\b/, "pizza"],
    [/\bdosas?\b/, "dosa"],
    [/\bnoodles?\b/, "noodles"],
    [/\b(?:chicken|keema)\b/, "keema"],
    [/\begg samosas?\b/, "egg-samosa"],
    [/\bbiryani\b/, "biryani"],
    [/\bsamosas?\b/, "samosa"],
    [/\bchaat\b/, "chaat"],
    [/\bkachumber\b/, "kachumber"],
    [/\bsalads?\b/, "salad"],
    [/\b(?:gulab|jamun)\b/, "dessert"],
    [/\bbutter paneer\b/, "curry"],
    [/\btikka\b/, "tikka"],
  ];
  return menu.find((d) => d.id === terms.find(([r]) => r.test(v))?.[1]);
}
export function parse(text: string, category?: string): Search {
  const value = norm(text);
  const { allergens, unknown } = exclusions(value);
  const t = duration.exec(value),
    minutes = t ? Number(t[1]) * (/h/.test(t[0]) ? 60 : 1) : undefined;
  const sum = amount.exec(value)?.[1] ?? /(?:₹|rs\.?\s*|inr\s*)([\d,]+)/.exec(value)?.[1];
  const budget = sum ? Number(sum.replaceAll(",", "")) : undefined;
  const requested = identify(value);
  const found =
    category ??
    requested?.category ??
    menu.find(
      (d) =>
        value.includes(d.category.toLowerCase()) || (d.id === "dessert" && /dessert/.test(value)),
    )?.category;
  const diet = /\bvegan\b/.test(value)
    ? "Vegan"
    : /\bjain\b/.test(value)
      ? "Jain"
      : /\beggetarian\b/.test(value)
        ? "Eggetarian"
        : /\bnon[ -]?veg/.test(value)
          ? "Non-vegetarian"
          : /\bveg(etarian)?\b/.test(value)
            ? "Vegetarian"
            : undefined;
  const carried = diets.filter(
    (d) =>
      d !== "Non-vegetarian" &&
      new RegExp("\\b" + d + "\\b", "i").test(value.replace(/non[ -]?vegetarian/g, "")),
  );
  const specific =
    namedDish(value)?.id ??
    (/\b(?:double cheese|chicken|keema|egg samosas?|kachumber|chaat|butter paneer)\b/.test(value)
      ? requested?.id
      : undefined);
  const mild = /\bmild(er)?\b/.test(value);
  return {
    text,
    category: found,
    dish: specific,
    diet,
    carried,
    budget,
    minutes,
    spicy: /\bspicy\b/.test(value) && !mild,
    mild,
    allergens,
    unknown,
    unsupported: !!unknown.length,
  };
}
export const menuPrompt = "Show me the menu.";
export function resetSearch(q: Search): Search {
  return {
    ...parse(menuPrompt),
    diet: q.diet,
    carried: q.carried,
    allergens: q.allergens,
    unknown: q.unknown,
    unsupported: q.unsupported,
  };
}
export function mergeSearch(old: Search, n: Search): Search {
  const broad =
    /\b(?:alternatives|all dishes|food please|only (?:vegan|vegetarian|jain) food|show me the menu|anything else|other dishes|something else)\b/i.test(
      n.text,
    );
  const refine = !broad && !n.dish && !n.category;
  const unknown = unique([...old.unknown, ...n.unknown]);
  return {
    ...n,
    dish: refine ? old.dish : n.dish,
    category: refine ? old.category : n.category,
    budget: n.budget ?? old.budget,
    minutes: n.minutes ?? old.minutes,
    spicy: n.spicy || !!(refine && old.spicy && !n.mild),
    mild: n.mild || !!(refine && old.mild && !n.spicy),
    diet: n.diet ?? old.diet,
    carried: unique([...old.carried, ...n.carried, ...(old.diet ? [old.diet] : [])]),
    allergens: unique([...old.allergens, ...n.allergens]),
    unknown,
    unsupported: !!unknown.length,
  };
}
export function restrictions(profile: Profile | null, q: Search, stock: string[] = []): Rules {
  const allergens = unique(
    [...(profile?.allergens ?? []), ...q.allergens].map(
      (a) => commonAllergens.find((x) => x.toLowerCase() === a.toLowerCase()) ?? a,
    ),
  );
  const unknown = unique([...q.unknown, ...allergens.filter((a) => !commonAllergens.includes(a))]);
  return {
    limit: q.budget,
    minutes: q.minutes,
    diets: unique([profile?.diet, ...q.carried, q.diet].filter((d): d is Diet => !!d)),
    allergens,
    unknown,
    unsupported: !!unknown.length,
    stock,
  };
}
export function dishIssues(d: Dish, r: Rules): Issue[] {
  const out: Issue[] = [];
  const fail = (title: string, message: string) => out.push({ title, message });
  if (r.stock.includes(d.id))
    fail("Item unavailable", d.name + " is sold out. Replace it or remove it.");
  if (!d.open)
    fail("Restaurant closed", d.restaurant + " is closed in the demo. Try another kitchen.");
  if (r.unsupported)
    fail(
      "Unverified restriction",
      "I cannot verify " + r.unknown.join(", ") + " against the demo menu. Ordering is paused.",
    );
  if (!d.allergens)
    fail(
      "Missing allergen information",
      "The ingredients for " + d.name + " are incomplete. This item is blocked.",
    );
  const conflicts = r.allergens.filter((a) => d.allergens?.includes(a));
  if (conflicts.length)
    fail(
      "Allergen conflict",
      d.name + " lists " + conflicts.join(", ") + ". This item is blocked.",
    );
  if (
    r.diets.some((k) =>
      k === "Vegan"
        ? !d.vegan
        : k === "Vegetarian"
          ? d.kind !== "Veg"
          : k === "Jain"
            ? !d.jain || d.kind !== "Veg"
            : k === "Eggetarian" && d.kind === "Non-veg",
    )
  )
    fail("Diet conflict", d.name + " does not match all your dietary requirements.");
  if (r.minutes !== undefined && d.minutes > r.minutes)
    fail(
      "Outside delivery time",
      d.name + " takes " + d.eta + ". Your limit is " + r.minutes + " minutes.",
    );
  return out;
}
export function menuSearch(query: Search, rules: Rules) {
  const candidates = menu.filter(
    (d) =>
      (query.diet !== "Non-vegetarian" || d.kind === "Non-veg") &&
      (!query.dish || query.dish === d.id) &&
      (!query.category || query.category === d.category) &&
      (!query.spicy || d.spicy) &&
      (!query.mild || !d.spicy),
  );
  return {
    candidates,
    results: candidates.filter(
      (d) => !dishIssues(d, rules).length && (rules.limit === undefined || d.price <= rules.limit),
    ),
  };
}
export function canAdd(d: Dish, cart: Cart, r: Rules) {
  const issue = dishIssues(d, r)[0];
  if (issue) return issue.title;
  if ((cart[d.id] || 0) >= 99) return "Maximum 99 per dish";
  if (r.limit !== undefined && cartTotal(cart) + d.price > r.limit)
    return "Over the " + money(r.limit) + " limit. Edit limits in Genie.";
  return "";
}
export function alternatives(d: Dish, cart: Cart, r: Rules, mild = false) {
  const n = cart[d.id] || 1;
  return menu
    .filter(
      (a) =>
        a.id !== d.id &&
        !dishIssues(a, r).length &&
        (!mild || a.spice < d.spice) &&
        (cart[a.id] || 0) + n <= 99 &&
        (r.limit === undefined || cartTotal(cart) + (a.price - d.price) * n <= r.limit),
    )
    .sort(
      (a, b) =>
        Number(b.category === d.category) - Number(a.category === d.category) ||
        Number(b.restaurant === d.restaurant) - Number(a.restaurant === d.restaurant) ||
        Math.abs(d.price - a.price) - Math.abs(d.price - b.price),
    );
}
export function intent(text: string) {
  const t = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, "")
    .trim();
  if (
    /^(?:yes|confirm(?: order)?|place (?:my |the )?order|haan|ha|order karo|checkout|review(?: order)?|preview(?: order)?)$/.test(
      t,
    )
  )
    return "review";
  if (/^(?:show (?:me )?(?:my )?cart|cart dikhao|view cart|cart)$/.test(t)) return "cart";
  if (/^(?:reset(?: search)?|clear filters|start over|clear limits|reset price and time)$/.test(t))
    return "reset";
  if (
    /^(?:order|food|dinner|lunch|something|kuch|kuch bhi|khana|surprise me|i am hungry|i'm hungry|order food|order something|hi|hello)$/.test(
      t,
    )
  )
    return "clarify";
  return "ask";
}
export type Change = { answer: string; cart?: Cart; dishId?: string; choices?: Dish[] };
export function cartCommand(
  text: string,
  cart: Cart,
  r: Rules,
  selected?: Dish,
  output?: Dish,
  results: Dish[] = [],
): Change | undefined {
  const q = norm(text)
    .replace(/[.!?]+$/, "")
    .trim();
  const mild = /less spicy|mild(?:er)?|kam (?:teekha|tikha)/i.test(text);
  const remove = /^(remove|delete|take out|minus|decrease|one less)\b/.test(q);
  const add = /^(add|one more|another)\b/.test(q);
  const swap =
    /^(swap|replace|switch)\b/.test(q) ||
    (/^change\b.+\bto [a-z]/.test(q) && Boolean(identify(q.split(" to ")[1] || ""))) ||
    (mild && /^(?:make it|kam |milder)/i.test(text));
  const change = /^(?:make |set |change |double it|do kar do|do chahiye)/.test(q);
  if (!add && !remove && !swap && !change) return;
  const reject = (answer: string) => ({ answer: answer + " Cart unchanged." });
  // Erase price/time spans before interpreting a count. Never infer quantity from ETA.
  const counted = q
    .replace(duration, " ")
    .replace(amount, " ")
    .replace(/(?:₹|rs\.?|inr)\s*[\d,]+|\d+\s*(?:rupees|rs|rupaye)\b/g, " ");
  const words = "zero one two three four five six seven eight nine ten".split(" ");
  const tokens =
    counted.match(/\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b/g) ?? [];
  const n =
    tokens[0] === undefined
      ? undefined
      : /^\d+$/.test(tokens[0])
        ? Number(tokens[0])
        : words.indexOf(tokens[0]);
  if (tokens.length > 1 || /-\d|\d\.\d/.test(counted))
    return reject("Please specify one whole quantity for one dish.");
  if (change && n === undefined && !swap && !/double it|do kar do|do chahiye/.test(q)) return;
  const items = dishList(cart);
  const [src, dest] = q.split(/\s+(?:with|for|to|instead of)\s+/);
  if (
    !selected &&
    !swap &&
    q.split(/\s+(?:and|or|plus)\s+|,\s*/).filter((part) => identify(part)).length > 1
  )
    return reject("Please choose one dish at a time.");
  const requested = identify(src);
  let old =
    selected ??
    (requested
      ? items.find((d) => d.id === requested.id)
      : items.length === 1
        ? items[0]
        : undefined);
  if (
    !selected &&
    !requested &&
    remove &&
    !/^(?:remove|delete|take out|minus|decrease|one less)(?: (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+|it|that|this|all|items?|servings?|please|from|the|cart|of|portions?))*$/.test(
      q,
    )
  )
    old = undefined;
  let target = old;
  if (add) {
    const specified = identify(q);
    const index = /\bfirst\b/.test(q) ? 0 : /\bsecond\b/.test(q) ? 1 : -1;
    target =
      selected ??
      specified ??
      (index >= 0
        ? results[index]
        : /one more|another/.test(q)
          ? old
          : /^add (?:it|that|this|one|this one|that one)(?: please)?$/.test(q) &&
              results.length === 1
            ? results[0]
            : undefined);
    if (!target) return { answer: "Which dish should I add?", choices: results.slice(0, 6) };
  } else if (!old) {
    return {
      answer: items.length
        ? "Which cart item do you mean?"
        : "Your cart is empty. Add a dish first.",
      choices: items,
    };
  }
  if (swap && old) {
    const options = alternatives(old, cart, r, mild);
    target = output ?? (dest && !mild ? identify(dest) : mild ? options[0] : undefined);
    if (!target || target.id === old.id)
      return reject("Choose a different dish that fits your preferences.");
  }
  if (!target) return reject("Please choose a dish.");
  if (!remove) {
    const issue = dishIssues(target, r)[0];
    if (issue) return reject(issue.message);
  }
  const next = { ...cart };
  const qty = cart[target.id] || 0;
  if (swap && old) delete next[old.id];
  const count = remove
    ? Math.max(0, qty - (n ?? (/one less|decrease|minus/.test(q) ? 1 : qty)))
    : swap && old
      ? qty + cart[old.id]
      : add
        ? qty + (n ?? 1)
        : (n ?? 2);
  if (!Number.isInteger(count) || count > 99 || (!remove && count < 1) || n === 0)
    return reject("Choose a quantity from 1 to 99.");
  if (count) next[target.id] = count;
  else delete next[target.id];
  const cost = cartTotal(next);
  if (!remove && r.limit !== undefined && cost > r.limit && cost >= cartTotal(cart))
    return reject("That would cost " + money(cost) + ", above your " + money(r.limit) + " limit.");
  return {
    cart: next,
    dishId: target.id,
    answer:
      (count ? count + " × " + target.name : target.name + " removed") + " · Cart " + money(cost),
  };
}
