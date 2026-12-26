import { cities, cuisines, dishes, filterSchema } from "./catalog.mjs";
import { Problem } from "./core.mjs";

// Bounded, deterministic language support. Only user text enters the parser.
// No fixture IDs, expectations, restaurant descriptions or arbitrary tool names are accepted.
const known = {
  peanuts: "peanut",
  peanut: "peanut",
  groundnut: "peanut",
  moongphali: "peanut",
  tree_nut: "tree_nut",
  cashew: "tree_nut",
  almond: "tree_nut",
  walnut: "tree_nut",
  dairy: "dairy",
  milk: "dairy",
  doodh: "dairy",
  lactose: "dairy",
  butter: "dairy",
  paneer: "dairy",
  wheat: "gluten",
  gluten: "gluten",
  soya: "soy",
  soy: "soy",
  egg: "egg",
  eggs: "egg",
  shellfish: "shellfish",
  prawn: "shellfish",
  shrimp: "shellfish",
  crab: "shellfish",
};
const uniq = (a) => [...new Set(a)];
const normal = (s) =>
  s
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/^isko (?:do|2) kar do[.!]?$/, "make it two")
    .replace(/^mera order kaha+n? hai[?]?$/, "track my order")
    .replace(/^(?:haan|han)(?:,? confirm kar do)?[.!]?$/, "yes")
    .replace(/^(?:nahi|nahin)(?:,? rehne do)?[.!]?$/, "no")
    .replace(/^(?:pehla|pehli) (?:wala|wali) (?:add karo|le lo)$/, "add the first one")
    .replace(/^(.+?) hata ke (.+?) (?:add karo|daal do)$/, "swap $1 for $2")
    .replace(/\bkam (?:teekha|tikha|spicy)\b/g, "less spicy")
    .replace(/\b(?:mujhe|bhai|kuch|dikhao|chahiye)\b/g, " ")
    .replace(/\b(?:peanut|moongphali) (?:ki )?allergy(?: hai)?\b/g, "no peanuts")
    .replace(/\b(\d+)\s*(?:rupaye|rupees?|rs)\s*(?:ke andar|se kam)\b/g, "under $1")
    .replace(/\btree[ _-]nuts?\b/g, "tree_nut")
    .replace(/\bbiryanis\b/g, "biryani")
    .replace(/\bdosas\b/g, "dosa")
    .replace(/\b(?:teekha|tikha|teekhi)\b/g, "spicy")
    .replace(
      /\b(?:meetha|mithai|sweet tooth|something sweet|sweet treat|sugary treat)\b/g,
      "dessert",
    )
    .replace(/\b(?:jaldi|quickest|soonest)\b/g, "fastest")
    .replace(/\b(?:sasta|sasti)\b/g, "cheapest")
    .replace(/\b(?:shakahari|pure veg)\b/g, "vegetarian")
    .replace(/\b(\d+)\s*(?:rupees?|rs)?\s*(?:ke andar|se kam)\b/g, "under $1")
    .replace(/\b(?:moongphali|peanuts?)\s+(?:nahi|nahin)\b/g, "no peanuts")
    // Normalize exclusions before resolving meat and dietary synonyms.
    .replace(
      /\b(?:can'?t|cannot|can not|don'?t|do not|must not|shouldn'?t|won'?t)\s+(?:eat|have|tolerate|consume|take)\s+/g,
      "no ",
    )
    .replace(
      /\b(?:sensitive to|intolerance to|allergic to|allergy to|intolerant to|exclude|bina|free of|free from)\s+/g,
      "no ",
    )
    .replace(/\b([a-z_]+)\s+(?:makes? me sick|intolerance)\b/g, "no $1")
    .replace(/\b(?:no|avoid|without)\s+(?:the |any |both )?/g, "no ")
    .replace(/\b(d\d{4})\s*[x×]\s*(?=[+-]?\d)/g, "$1 x ")
    .replace(/\b(\d+)\s*[x×]\s*(?=d\d{4}\b)/g, "$1 ")
    .replace(/\b(?:half (?:an? )?hour|half-hour)\b/g, "30 minutes")
    .replace(/\b(?:an|one) hour\b/g, "60 minutes")
    .replace(/\bno more than\b/g, "at most")
    .replace(/\b(\d{1,3}),(\d{3})\b/g, "$1$2")
    .replace(
      /\b(\d+)\s*(?:rupees?|rs\.?|inr)?\s+(?:or less|or below|at most|max(?:imum)?)\b/g,
      "under $1",
    )
    .replace(/\bno\s+(?:non[- ]?veg(?:etarian)?|meat)\b/g, "no meat")
    .replace(/\b(?:not spicy|no spice|less spicy)\b/g, "mild")
    .replace(/\b([a-z_]+)[ -](?:free|allergy|intolerant)\b/g, "no $1")
    .replace(/\b(eggless)\b/g, "no egg")
    .replace(/\s+/g, " ")
    .trim();
const names = uniq([...dishes.values()].map((d) => d.name.toLowerCase().split(" (")[0])).sort(
  (a, b) => b.length - a.length,
);
const menuWords = uniq(names.flatMap((n) => n.split(" "))).filter((t) => t.length > 2);
const numberWords = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
function portions(t) {
  const v = t.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (m) =>
    String(numberWords.indexOf(m)),
  );
  const n = v.match(
    /(?:^|\b(?:order|add|get me|make it|set it to|for|x)\s+)(\d+)\b(?!\s*(?:minutes?|mins?|rupees|rs)\b)/,
  )?.[1];
  if (
    /\b(?:add|order|make it|x)\s+(?:[-+]\d|\d+\.\d)/.test(v) ||
    (n !== undefined && (+n < 1 || +n > 99))
  )
    throw new Problem("Choose a whole quantity between 1 and 99.");
  return n ? Number(n) : 1;
}
export function parse(text, prior = {}) {
  let t = normal(text);
  const f = { ...filterSchema.parse(prior) };
  const tags = new Set(f.allergens),
    unknown = new Set(f.unknown);
  function exclude(word) {
    if (word === "meat") {
      if (f.diet !== "jain") f.diet = "veg";
      return;
    }
    if (/^nuts?$/.test(word)) {
      tags.add("peanut");
      tags.add("tree_nut");
    } else if (Object.hasOwn(known, word)) tags.add(known[word]);
    else unknown.add(word);
  }
  // Stop a comma-separated list at a new clause such as "I am vegetarian".
  t = t.replace(
    /\bno\s+([a-z_]+)((?:(?:,\s*(?:and\s+)?|\s+(?:and|or|aur)\s+|\s*[&/]\s*)(?!(?:i|i'm|please|within|under|in|veg|vegetarian|jain|no|something|spicy|mild|with|for|make|add|order|light)\b)[a-z_]+)*)/g,
    (_, first, tail) => {
      exclude(first);
      for (const token of tail.match(/[a-z_]+/g) || [])
        if (!["and", "or", "aur"].includes(token)) exclude(token);
      return " ";
    },
  );
  for (const tag of t.match(
    /\b(?:vegan|keto|halal|kosher|celiac|mustard|sesame|lactose-free)\b/g,
  ) || [])
    unknown.add(tag);
  if (
    /\b(?:allergic|allergy|intolerance|intolerant|anaphylaxis|sensitive|exclude|avoid|without|no)\b/.test(
      t,
    )
  )
    unknown.add("unspecified exclusion");
  f.unknown = [...unknown];
  f.allergens = [...tags];
  const dietText = t.replace(/\bnon[- ]?veg(?:etarian)?\b/g, "");
  if (/\beggetarian\b/.test(t) && !f.diet) f.diet = "egg";
  if (/\bjain\b/.test(t)) f.diet = "jain";
  else if (/\bveg(?:etarian)?\b/.test(dietText) && f.diet !== "jain") f.diet = "veg";
  // Extract time independently. "within 30 minutes" is never a rupee cap.
  const minutes = [...t.matchAll(/\b(\d+)\s*(?:minutes?|mins?)\b/g)].map((m) => Number(m[1]));
  if (minutes.length) f.max_minutes = Math.min(...minutes);
  const stripped = t.replace(/\b\d+\s*(?:minutes?|mins?)\b/g, " ");
  const amounts = [
    ...stripped.matchAll(
      /(?:\b(?:under|within|below|max(?:imum)?(?: budget)?|up to|budget|at most|less than)(?:\s+(?:of|is))?\s*[:=]?\s*(?:₹|rs\.?|inr)?|₹|\brs\.?|\binr)\s*(\d+)/g,
    ),
  ].map((m) => Number(m[1]));
  if (amounts.length) f.max_total = Math.min(...amounts);
  if (/\bspicy\b/.test(t)) {
    f.min_spice = 4;
    delete f.max_spice;
  }
  if (/\bmild\b/.test(t)) {
    f.max_spice = 2;
    delete f.min_spice;
  }
  const city = cities.find((c) => t.includes(c.toLowerCase()));
  const cuisine = cuisines.find((c) => t.includes(c.toLowerCase().replace(/s$/, "")));
  const restaurant = t.match(/\bfrom\s+([a-z][a-z0-9 ]*?\s+\d+)\b/)?.[1];
  const restaurant_id = t.match(/\br\d{3}\b/)?.[0]?.toUpperCase();
  const dish_id = t.match(/\bd\d{4}\b/)?.[0]?.toUpperCase();
  const strippedWords = t
    .replace(restaurant || "~", "")
    .replace(/\b(?:street food|north indian|south indian|vegetarian|non[- ]?veg|jain)\b/g, " ");
  const words = strippedWords.match(/[a-z]+/g) || [];
  const query =
    dish_id ||
    names.find((n) => (" " + words.join(" ") + " ").includes(" " + n + " ")) ||
    uniq(words.filter((w) => menuWords.includes(w))).join(" ");
  return {
    t,
    city,
    cuisine,
    restaurant,
    restaurant_id,
    query,
    light: /\blight\b/.test(t),
    quantity: portions(t),
    filters: filterSchema.parse(f),
  };
}
const money = (n) => "₹" + n.toLocaleString("en-IN");
export async function respond(text, call, saveFilters, agent) {
  const { profile, filters, version } = await call("get_profile", {});
  const command = normal(text);
  const decline =
    /^(?:no|no thanks|never mind|nevermind|stop|cancel checkout|do not order|don\'t order)[.!]?$/.test(
      command,
    );
  const swap = command.match(
    /^(?:swap|replace|change)\s+(?:the )?(.+?)\s+(?:for|with|to)\s+(.+?)[.!?]?$/,
  );
  const milder = /^(?:(?:make it|something) )?mild[.!?]?$/.test(command);
  const req = parse(decline ? "stop" : text, filters);
  if ((swap || milder) && /mild/.test(command)) {
    // A replacement's spice applies only to its line. Keep other items eligible.
    delete req.filters.max_spice;
    if (filters.max_spice !== undefined) req.filters.max_spice = filters.max_spice;
  }
  const { t, city, light } = req;
  let { cuisine, query, quantity } = req;
  let sort = /\b(?:cheapest|cheaper|lowest price|budget friendly|inexpensive)\b/.test(t)
    ? "price"
    : /\b(?:fastest|faster|quick|quickly|asap)\b/.test(t)
      ? "eta"
      : /\b(?:top rated|highest rated|best rated)\b/.test(t)
        ? "rating"
        : "";
  const result = (kind, message, items = [], extra = {}) => ({
    kind,
    message,
    items,
    quantity,
    ...extra,
  });
  const clarify = (msg) => result("clarify", msg);
  const pending = agent?.previous?.approval;
  if (decline) {
    if (pending && agent.previous.version === version)
      await call("dismiss_preview", { confirmation_id: pending.confirmation_id });
    return result("cart", "No order placed. Your cart is unchanged.");
  }
  if (city && city !== profile.city)
    return clarify(
      "Switch the delivery city to " + city + " in your profile first. Which address should I use?",
    );
  if (/^(?:clear filters|reset search|reset|start over)[.!]?$/.test(t)) {
    saveFilters(filterSchema.parse({}));
    return result("reset", "Request cleared. Your saved diet and allergies are still active.");
  }
  if (JSON.stringify(req.filters) !== JSON.stringify(filters)) saveFilters(req.filters);
  if (req.filters.unknown.length)
    return result(
      "refuse",
      "I cannot verify " +
        req.filters.unknown.join(", ") +
        ". Ordering is paused. Check the restrictions or clear this request.",
    );
  // A single-item operation must not silently apply just the first part of a request.
  const ids = command.match(/\bd\d{4}\b/g) || [];
  if (
    ids.length > (swap ? 2 : 1) ||
    (swap && [swap[1], swap[2]].some((side) => (side.match(/\bd\d{4}\b/g) || []).length > 1))
  )
    return clarify("Please choose one dish ID at a time. Which one should I handle first?");
  if (
    /^add\b/.test(command) &&
    /\bonly if\b/.test(command) &&
    !/\b\d+\s*(?:minutes?|mins?)\b|(?:under|at most|within|below|less than|budget|₹)\s*(?:₹|rs\.?)?\s*\d+/.test(
      command,
    )
  )
    return clarify("I could not verify that condition. What price or delivery limit should I use?");
  const cart = await call("get_cart", {});
  if (
    /^(?:(?:order |track |show )?(?:status|tracking|my orders|track order)|where(?: is|'s) my (?:order|delivery)|track my order|show (?:me )?my order history)[.!?]?$/.test(
      t,
    )
  ) {
    const { orders } = await call("list_orders", {});
    return result(
      "history",
      orders.length ? "Your latest order is " + orders[0].status + "." : "There are no orders yet.",
    );
  }
  if (
    /^(?:show (?:me )?(?:my )?cart|cart|cart dikhao|what(?: is|'s) in (?:my |the )?(?:basket|cart)|how much (?:is my cart|do i owe|is it now)|what is (?:the |my )?total|(?:can i see|show me) my (?:basket|bill)(?: please)?)[.!?]?$/.test(
      t,
    )
  )
    return result("cart", "Your cart total is " + money(cart.total) + ".");
  if (/^(?:cancel (?:my |the |last )?order|cancel it|order cancel karo)[.!]?$/i.test(t)) {
    if (pending) return clarify("Do you mean the pending checkout or an existing order?");
    const active = (await call("list_orders")).orders.filter(
      (o) => ["PLACED", "ACCEPTED"].includes(o.status_code) && o.cancellable !== false,
    );
    if (!active.length) return result("refuse", "No order is currently eligible for cancellation.");
    if (active.length !== 1)
      return clarify("Which order should I cancel? Select it in order history.");
    await call("cancel_order", { order_id: active[0].id });
    return result("history", "Order cancelled.");
  }
  const approval =
    /^(?:yes|yes,? (?:please|confirm|place (?:the )?order)|confirm(?: order| again)?)[.!]?$/.test(
      t,
    );
  if (
    approval ||
    /^(?:checkout|review(?: order)?|preview(?: order)?|order it|place (?:my |the )?order)[.!]?$/.test(
      t,
    )
  ) {
    if (!cart.count) return clarify("Which dish should I add before review?");
    if (cart.issue) return result("refuse", cart.issue + ". Edit the cart before checkout.");
    let review;
    if (approval && pending && agent.previous.version === version && pending.expires > Date.now()) {
      review = await call("place_order", {
        confirmation_id: pending.confirmation_id,
        second_confirmation_id: pending.second_confirmation_id,
      });
      if (review.placed)
        return result(
          "placed",
          "Order placed for " + money(review.order.cart.total) + ". Track it in your orders.",
          [],
          { order_id: review.order_id },
        );
    } else review = await call("preview_order");
    const lines = review.cart.items
      .map((d) => d.quantity + " × " + d.name + " (" + money(d.price * d.quantity) + ")")
      .join(", ");
    return result(
      "review",
      lines +
        ". Total " +
        money(review.total) +
        " · " +
        [
          profile.recipient,
          profile.coordinates && review.address === "City centre"
            ? "Saved delivery point"
            : review.address,
          profile.area,
          profile.city,
          profile.pin,
        ]
          .filter(Boolean)
          .join(", ") +
        " · " +
        review.eta_minutes +
        (profile.coordinates
          ? " min using the saved delivery point. "
          : " min using the city centre. ") +
        review.message +
        " Reply yes or no.",
      [],
      { review },
    );
  }
  if (
    /^(?:my usual|(?:order |show me )?(?:my usual|same as (?:last time|before)|order again|reorder))[.!?]?$/.test(
      t,
    )
  ) {
    const { orders } = await call("list_orders");
    const prior = orders.find((o) => !o.cancelled && o.profile.city === profile.city);
    if (!prior) return clarify("I have no previous order here. What would you like?");
    const items = [];
    for (const line of prior.cart.items.slice(0, 6)) {
      const found = await call("search_dishes", { query: line.id, quantity: 1, limit: 1 });
      if (found.items.length) items.push(found.items[0]);
    }
    return items.length
      ? result(
          "usual",
          "From your last order, these still fit. Which dish would you like to add?",
          items,
        )
      : result("refuse", "Your previous dishes no longer fit your current limits.");
  }
  if (swap || (milder && cart.count)) {
    const target = (swap?.[1] ?? "it").replace(/^(?:my |the )/, "");
    const lines = cart.items.filter(
      (d, i) =>
        target === "it" ||
        d.name.toLowerCase().includes(target) ||
        d.id.toLowerCase() === target ||
        target === ["first", "second", "third"][i],
    );
    if (lines.length !== 1) return clarify("Which dish should I replace? Use its menu ID.");
    const line = lines[0],
      replace_dish_id = line.id;
    quantity = line.quantity;
    const choice = parse(swap?.[2] ?? "mild");
    const mild = /mild/.test(choice.t);
    if (mild && line.spice_level === 0)
      return clarify("This dish has the lowest spice level. Would you like another dish?");
    if (!choice.query && !mild && !choice.cuisine && !/cheaper/.test(choice.t))
      return clarify("What should I replace it with?");
    const { items } = await call("search_dishes", {
      replace_dish_id,
      query: choice.query,
      cuisine: choice.cuisine,
      restaurant_id: choice.restaurant_id,
      quantity,
      limit: 6,
      ...(mild ? { max_spice: Math.min(2, line.spice_level - 1) } : {}),
      ...(/cheaper/.test(choice.t) ? { max_price: Math.max(1, line.price - 1) } : {}),
    });
    if (!items.length)
      return result("refuse", "No eligible replacement found. The cart is unchanged.");
    if (choice.query === items[0].id && items.length === 1) {
      const updated = await call("add_to_cart", {
        mode: "swap",
        replace_dish_id,
        dish_id: items[0].id,
        quantity,
      });
      return result(
        "cart",
        "Replaced " +
          line.name +
          " with " +
          items[0].name +
          ". Total " +
          money(updated.total) +
          ".",
      );
    }
    return result(
      "swap",
      "Which option should replace " + line.name + "? Choose a dish or say “add the first one”.",
      items,
      { replace_dish_id },
    );
  }
  const selection = t.match(
    /^(?:add|choose|take)(?: the)? (first|second|third|fourth|fifth|sixth|that|it|[1-6])(?: one| option)?(?: to (?:my )?cart)?[.!]?$/,
  );
  if (selection) {
    const n = selection[1];
    const idx = Number(n)
      ? Number(n) - 1
      : Math.max(0, ["first", "second", "third", "fourth", "fifth", "sixth"].indexOf(n));
    const previous = agent?.previous;
    const id = previous?.ids[idx];
    if (
      !id ||
      previous.version !== version ||
      (["it", "that"].includes(n) && previous.ids.length > 1)
    )
      return clarify("Which dish do you mean? Use a menu ID or ask for fresh options.");
    quantity = previous.quantity;
    const replace_dish_id = previous.replace_dish_id;
    const offered = await call("search_dishes", { query: id, quantity, limit: 1, replace_dish_id });
    if (offered.items[0]?.id !== id)
      return clarify("That dish no longer fits. Should I find another?");
    const next = await call("add_to_cart", {
      dish_id: id,
      quantity,
      expected_version: version,
      ...(replace_dish_id ? { mode: "swap", replace_dish_id } : {}),
    });
    return result(
      "cart",
      (replace_dish_id ? "Swapped in " : "Added ") +
        quantity +
        " × " +
        offered.items[0].name +
        ". Cart total " +
        money(next.total) +
        ".",
    );
  }
  if (/^(?:make it|set it to|double it|remove|delete)\b/.test(t)) {
    const ordinal = t.match(/\b(first|second|third|fourth|fifth|sixth|last)\b/)?.[1];
    const index =
      ordinal === "last"
        ? cart.items.length - 1
        : ["first", "second", "third", "fourth", "fifth", "sixth"].indexOf(ordinal);
    const lines = cart.items.filter(
      (d, i) =>
        (!ordinal || i === index) &&
        (!query || d.id === query || d.name.toLowerCase().includes(query.toLowerCase())),
    );
    if (
      !query &&
      !ordinal &&
      /^(?:remove|delete)\s+/.test(t) &&
      !/^(?:remove|delete) (?:it|that|the dish|the item)[.!]?$/.test(t)
    )
      return clarify("Which dish should I remove? Use its menu ID.");
    if (lines.length !== 1)
      return clarify("Which dish do you mean? Choose a dish or give its menu ID.");
    if (
      !/^(?:remove|delete|double)/.test(t) &&
      !/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/.test(t)
    )
      return clarify("How many servings should I set?");
    const dish_id = lines[0].id;
    const count = t.startsWith("double") ? lines[0].quantity * 2 : quantity;
    if (count > 99) return clarify("The limit is 99 servings. How many should I set?");
    if (
      !/^(remove|delete)/.test(t) &&
      cart.total + (count - lines[0].quantity) * lines[0].price > req.filters.max_total
    )
      return clarify("That quantity exceeds the total limit. How many servings should I use?");
    const next = /^(remove|delete)/.test(t)
      ? await call("remove_from_cart", { dish_id })
      : await call("update_cart", {
          dish_id,
          quantity: count,
        });
    return result("cart", "Cart updated to " + money(next.total) + ".");
  }
  if (
    /^(?:something nice|something|order|food|dinner|lunch|anything|i am hungry|surprise me|hi|hello)[.!?]?$/.test(
      t,
    )
  )
    return clarify("What would you like to eat? Tell me a cuisine, budget or spice level.");
  let restaurant_id = req.restaurant_id;
  if (req.restaurant || restaurant_id) {
    const list = await call("search_restaurants", { query: restaurant_id || req.restaurant });
    const chosen = list.restaurants.find((r) =>
      restaurant_id ? r.id === restaurant_id : r.name.toLowerCase() === req.restaurant,
    );
    if (!chosen)
      return clarify(
        "I couldn’t find that restaurant in " +
          profile.city +
          ". Which local restaurant or menu ID should I check?",
      );
    if (!chosen.is_open)
      return result("refuse", chosen.name + " is closed. Choose another open restaurant.");
    restaurant_id = chosen.id;
    await call("get_menu", { restaurant_id });
  }
  const restricted = uniq([...profile.allergens, ...req.filters.allergens]);
  const conflict = restricted.find((a) =>
    ({
      shellfish: /\b(?:prawns?|shrimp|crab)\b/,
      egg: /\beggs?\b/,
      peanut: /\bpeanuts?\b/,
      dairy: /\b(?:paneer|butter|milk|cheese)\b/,
      tree_nut: /\b(?:almond|walnut|cashew)\b/,
      soy: /\b(?:soy|soya)\b/,
      gluten: /\b(?:wheat|bread)\b/,
    })[a]?.test(t),
  );
  if (conflict) {
    const alt = await call("search_dishes", { limit: 4, quantity, restaurant_id });
    return result(
      alt.items.length ? "alternative" : "refuse",
      "I can’t recommend that dish because of your " +
        conflict.replace("_", " ") +
        " restriction." +
        (alt.items.length
          ? " These alternatives avoid the listed allergen."
          : " No matching dishes are available."),
      alt.items,
    );
  }
  // Only the server is allowed to turn an explicit user command into a cart mutation.
  const follow = agent?.previous;
  const refining =
    /^(?:(?:anything|something|show me|which is|a|the|give me) )*(?:cheaper|cheapest|faster|fastest|highest rated|quickest)(?: one| options?)?[.!?]?$/.test(
      t,
    );
  if (refining && follow?.scope && follow.version === version) {
    query = follow.scope.query;
    cuisine = follow.scope.cuisine;
    restaurant_id = follow.scope.restaurant_id;
    quantity = follow.quantity;
  }
  const explicitQuery = query;
  const timePrompt =
    /^(?:suggest something (?:for )?now|what should i eat now|suggest (?:a )?meal)[?.!]?$/i.test(t);
  const weather = t.match(
    /^(?:suggest (?:something )?for (?:a )?|it.s )(rainy|cold|hot|raining)(?: (?:day|outside))?[.!?]?$/,
  )?.[1];
  const plan = refining || timePrompt || weather ? undefined : await agent?.plan(profile.city);
  if (plan) {
    if (plan.uncertainRestriction) {
      saveFilters({ ...req.filters, unknown: ["unverified restriction"] });
      return result(
        "refuse",
        "I cannot verify that restriction. Ordering is paused until you clear this request.",
      );
    }
    const f = req.filters;
    const before = JSON.stringify(f);
    f.allergens = uniq([...f.allergens, ...plan.avoid]);
    if (plan.diet === "jain" || (plan.diet === "veg" && f.diet !== "jain")) f.diet = plan.diet;
    if (plan.maxTotal) f.max_total = Math.min(plan.maxTotal, f.max_total ?? Infinity);
    if (plan.maxMinutes) f.max_minutes = Math.min(plan.maxMinutes, f.max_minutes ?? Infinity);
    if (JSON.stringify(f) !== before) saveFilters(filterSchema.parse(f));
    if (plan.tool === "clarify") return clarify("What dish or cuisine would you like me to check?");
    if (plan.tool === "list_orders") {
      const { orders } = await call("list_orders", {});
      return result(
        "history",
        orders.length
          ? "Your latest order is " + orders[0].status + "."
          : "There are no orders yet.",
      );
    }
    if (plan.tool === "get_cart")
      return result("cart", "Your cart total is " + money(cart.total) + ".");
    if (!query && !cuisine && !restaurant_id) {
      query = plan.query.trim().toLowerCase();
      cuisine = plan.cuisine || undefined;
    }
    if (plan.quantity && quantity === 1 && !/\b(?:one|1)\b/.test(t)) quantity = plan.quantity;
    sort = sort || plan.sort;
  }
  if (
    !sort &&
    !weather &&
    !plan &&
    !query &&
    !cuisine &&
    !restaurant_id &&
    !light &&
    !/\b(?:veg|vegetarian|jain|spicy|mild|nonveg|food|menu|anything|under|within|dishes|dinner|lunch|breakfast|options|show|order|snack|craving|hungry|suggest|now|movie night|party|celebrate|birthday|comfort food)\b/.test(
      t,
    ) &&
    !req.filters.allergens.length
  )
    return clarify("Which dish, cuisine or restaurant should I look for?");
  const byTime = timePrompt;
  if (weather) query = weather === "hot" ? "ice cream" : "soup";
  const hour = new Date(Date.now() + 19800000).getUTCHours();
  const meal =
    hour >= 5 && hour < 11
      ? "breakfast"
      : hour >= 11 && hour < 16
        ? "lunch"
        : hour >= 16 && hour < 19
          ? "snack"
          : "dinner";
  if (byTime) {
    query = { breakfast: "idli", lunch: "rice", snack: "chaat", dinner: "dal" }[meal];
    cuisine = undefined;
  }
  const requested = {
    query,
    cuisine,
    restaurant_id,
    quantity,
    light,
    limit: sort && sort !== "match" ? 500 : agent?.enabled ? 48 : 6,
  };
  const matches = await call("search_dishes", requested);
  let options = matches.items;
  let reason = "";
  if (!options.length && (query || cuisine)) {
    // Preserve location, quantity, diet, maximum total and delivery limit on all substitutes.
    const preferred = query
      .toLowerCase()
      .split(" ")
      .find((x) => ["paneer", "chicken", "veg", "egg"].includes(x));
    if (preferred)
      options = (
        await call("search_dishes", { query: preferred, quantity, restaurant_id, limit: 4 })
      ).items;
    if (!options.length)
      options = (await call("search_dishes", { quantity, restaurant_id, limit: 4 })).items;
    reason = "No eligible " + (query || cuisine) + " match in " + profile.city + ". ";
  }
  if (!options.length)
    return result(
      "refuse",
      reason +
        "No available dish fits all limits. Would you like to change the time or price limit?",
    );
  if (
    !reason &&
    /^add\b/.test(t) &&
    explicitQuery &&
    options.length === 1 &&
    quantity === req.quantity
  ) {
    const next = await call("add_to_cart", { dish_id: options[0].id, quantity });
    return result(
      "cart",
      "Added " + quantity + " × " + options[0].name + ". Cart total " + money(next.total) + ".",
    );
  }
  if (!reason && /^add\b/.test(t) && !query)
    return clarify("Which item should I add? You can use a dish ID.");
  if (agent) {
    agent.scope = reason ? { restaurant_id, query: "" } : { restaurant_id, query, cuisine };
    options = await agent.rank(options, quantity, sort);
  }
  const choice = options[0];
  if (agent?.enabled) {
    const { dishes } = await call("get_menu", { restaurant_id: choice.restaurant_id });
    const verified = dishes.find((d) => d.id === choice.id);
    if (!verified || verified.blocked || verified.price !== choice.price)
      return clarify("The menu changed. Should I search again?");
  }
  const prefix =
    sort === "price"
      ? "Lowest price · "
      : sort === "eta"
        ? "Fastest arrival · "
        : sort === "rating"
          ? "Highest rating · "
          : "";
  const lead =
    (reason ? "" : prefix) +
    choice.name +
    " from " +
    choice.restaurant +
    " comes to " +
    money(choice.price * quantity) +
    " for " +
    quantity +
    (quantity === 1 ? " serving" : " servings") +
    " · about " +
    choice.eta_minutes +
    " min. ";
  const high = options.some((d) => d.price * quantity + cart.total > 2000);
  const overBudget = !!profile.budget && choice.price * quantity + cart.total > profile.budget;
  const note =
    (high ? " Totals above ₹2,000 need a second confirmation." : "") +
    (overBudget ? " This exceeds your saved budget and needs separate approval." : "");
  return result(
    reason ? "alternative" : "recommend",
    (byTime ? "For " + meal + " in India, " : weather ? "For the weather you mentioned, " : "") +
      reason +
      lead +
      (reason
        ? "Would you like one of these alternatives?"
        : "Choose a dish or say “add the first one”.") +
      " I’ll ask before placing the order." +
      note,
    options,
    { keepMessage: !!weather || byTime || overBudget },
  );
}
