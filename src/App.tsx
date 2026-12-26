import Tour from "./Tour";
import { Journey } from "./Journey";
import { food } from "./FoodMotion";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

const paths: Record<string, ReactNode> = {
  sparkle: (
    <>
      <path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z" />
      <path d="M20 2v5m-2.5-2.5h5" />
    </>
  ),
  arrow: (
    <>
      <path d="M4 12h15m-6-6 6 6-6 6" />
    </>
  ),
  diagonal: <path d="M6 18 18 6M8 6h10v10" />,
  pin: (
    <>
      <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  chevron: <path d="m6 9 6 6 6-6" />,
  bag: (
    <>
      <rect x="4" y="8" width="16" height="13" rx="2" />
      <path d="M8 9V6a4 4 0 0 1 8 0v3" />
    </>
  ),
  chat: <path d="M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-3.5-.7L4 20l1.2-4.2A8 8 0 1 1 20 11.5Z" />,
  sliders: (
    <>
      <path d="M5 3v18M12 3v18m7-18v18M2 8h6m1 7h6m1-8h6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  leaf: (
    <>
      <path d="M20 4C12 4 5 6 5 13a6 6 0 0 0 6 6c7 0 9-7 9-15ZM4 20l10-10" />
    </>
  ),
  shield: (
    <>
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="M12 8v5m0 3h.01" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M21 10h-5a2 2 0 1 0 0 4h5m-5-2h.01" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  home: (
    <>
      <path d="m3 11 9-8 9 8M5 10v10h14V10M10 20v-6h4v6" />
    </>
  ),
};
function Icon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

// Restaurant discovery
import { menu, exploreKitchens, namedDish, normalizeDishNames } from "./menu";
type ExploreDish = (typeof menu)[number];
const exploreMenuKinds = (dishes: ExploreDish[]) =>
  [...new Set(dishes.map((d) => d.kind))].join(" + ");
const exploreTypeLabel = (dish: ExploreDish) =>
  [dish.kind, dish.vegan && "Vegan", dish.jain && "Jain-friendly"].filter(Boolean).join(" · ");
const exploreOutline =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-bold transition hover:border-orange";
const exploreAction =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orange px-5 text-sm font-bold text-night transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:bg-line disabled:text-muted";
const exploreImage = (dish: ExploreDish) => food(dish.image);
const exploreAllergens = (dish: ExploreDish) =>
  dish.allergens === null
    ? "Allergen information missing"
    : dish.allergens.length
      ? "Contains " + dish.allergens.join(", ").toLowerCase()
      : "No allergens listed";

function ExploreIcon({
  name,
}: {
  name: "arrow" | "clock" | "search" | "filter" | "close" | "back" | "bag";
}) {
  const marks = {
    arrow: "M4 12h16m-6-6 6 6-6 6",
    back: "M20 12H4m6-6-6 6 6 6",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
    filter: "M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z",
    close: "M6 6l12 12M6 18 18 6",
    bag: "M4 8h16v13H4zM8 9V6a4 4 0 0 1 8 0v3",
  };
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={marks[name]} />
    </svg>
  );
}

function ExploreRating({ rating }: { rating: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#d7ff3f] px-2 py-1 text-xs font-bold text-[#101214]"
      aria-label={rating + " out of 5"}
    >
      ★ {rating.toFixed(1)}
    </span>
  );
}

function DishDetails({
  dish,
  onClose,
  onAdd,
  reason,
}: {
  dish: ExploreDish;
  onClose: () => void;
  onAdd: (dish: ExploreDish) => void;
  reason: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    const trigger = document.activeElement as HTMLElement | null;
    el?.showModal();
    return () => {
      el?.close();
      trigger?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dish-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto overscroll-contain rounded-3xl border border-line bg-panel text-cream backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div>
        <div className="relative">
          <img
            className="h-[clamp(125px,26dvh,230px)] w-full object-cover"
            src={exploreImage(dish)}
            alt=""
          />
          <button
            autoFocus
            className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-black/80 text-white hover:bg-black"
            onClick={onClose}
            aria-label="Close dish details"
          >
            <ExploreIcon name="close" />
          </button>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-muted">
              {dish.restaurant} <ExploreRating rating={dish.rating} />
            </div>
            <h2
              id="dish-title"
              className="font-display text-3xl leading-tight font-bold tracking-[-.05em]"
            >
              {dish.name}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{dish.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-line py-3 text-sm">
            <span className={dish.kind === "Veg" ? "font-bold text-lime" : "font-bold text-orange"}>
              {exploreTypeLabel(dish)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ExploreIcon name="clock" />
              {dish.open ? dish.eta : "Closed"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map((level) => (
                  <span
                    key={level}
                    className={
                      "h-3 w-1.5 rounded-full " + (level <= dish.spice ? "bg-orange" : "bg-line")
                    }
                  />
                ))}
              </span>
              Spice {dish.spice}/5
            </span>
          </div>
          <div>
            <p className="text-sm font-bold">{exploreAllergens(dish)}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Sample menu. Cross-contact information is unavailable.
            </p>
          </div>
          {reason && (
            <p
              role="status"
              className="rounded-xl border border-orange/40 bg-orange/10 p-3 text-sm"
            >
              {reason}
            </p>
          )}
          <button
            className={exploreAction + " w-full"}
            disabled={!!reason}
            onClick={() => {
              onAdd(dish);
              onClose();
            }}
          >
            {reason ? "Unavailable" : "Add to cart"} · ₹{dish.price}
          </button>
        </div>
      </div>
    </dialog>
  );
}

const exploreDefaults = { cuisine: "", price: "", rating: "", minutes: "", open: false, kind: "" };
const exploreChoices = [
  {
    key: "cuisine",
    label: "Cuisine",
    empty: "All cuisines",
    options: exploreKitchens.map((k) => k.cuisine),
    display: (v: string) => v,
  },
  {
    key: "price",
    label: "Dish price",
    empty: "Any price",
    options: ["100", "150", "200", "250", "300"],
    display: (v: string) => "Up to ₹" + v,
  },
  {
    key: "rating",
    label: "Rating",
    empty: "Any rating",
    options: ["4.0", "4.5", "4.7", "4.8"],
    display: (v: string) => v + " stars & up",
  },
  {
    key: "minutes",
    label: "Delivery",
    empty: "Any time",
    options: ["20", "25", "30", "35"],
    display: (v: string) => "In " + v + " min",
  },
] as const;

function Explore({
  onAdd,
  onCart,
  onChat,
  count,
  total,
  reason,
  initialDish,
}: {
  onAdd: (dish: ExploreDish) => void;
  onCart: () => void;
  onChat: () => void;
  count: number;
  total: number;
  reason: (dish: ExploreDish) => string;
  initialDish?: ExploreDish;
}) {
  const [restaurant, setRestaurant] = useState(initialDish?.restaurant);
  const [detail, setDetail] = useState(initialDish);
  const [term, setTerm] = useState("");
  const [filters, setFilters] = useState(exploreDefaults);
  const [filterPanel, setFilterPanel] = useState(false);
  const [sort, setSort] = useState("recommended");
  const [lastAdded, setLastAdded] = useState("");
  const [fullMenu, setFullMenu] = useState(!!initialDish);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousScroll = useRef(0);
  const selected = exploreKitchens.find((k) => k.restaurant === restaurant);
  const filterCount = Object.values(filters).filter(Boolean).length;
  const keywords = normalizeDishNames(term.trim()).split(/\s+/);
  const matches = menu.filter(
    (d) =>
      (!filters.cuisine || d.cuisine === filters.cuisine) &&
      (!filters.price || d.price <= Number(filters.price)) &&
      (!filters.minutes || d.minutes <= Number(filters.minutes)) &&
      d.rating >= Number(filters.rating) &&
      (!filters.open || d.open) &&
      (!filters.kind ||
        (filters.kind === "Jain"
          ? d.jain
          : filters.kind === "Vegan"
            ? d.vegan
            : d.kind === filters.kind)) &&
      keywords.every((word) => {
        if (word === "veg" || word === "vegetarian") return d.kind === "Veg";
        if (word === "non-veg" || word === "nonveg") return d.kind === "Non-veg";
        if (word === "jain") return d.jain;
        if (word === "vegan") return d.vegan;
        return [d.name, d.restaurant, d.category, d.cuisine, d.area, d.description]
          .join(" ")
          .toLowerCase()
          .includes(word);
      }),
  );
  const groups = exploreKitchens
    .map((k) => {
      const dishes = matches.filter((d) => d.restaurant === k.restaurant);
      return {
        ...k,
        dishes,
        cheapest: Math.min(...dishes.map((d) => d.price)),
        fastest: Math.min(...dishes.map((d) => d.minutes)),
      };
    })
    .filter((k) => k.dishes.length)
    .sort((a, b) => {
      if (a.open !== b.open) return a.open ? -1 : 1;
      if (sort === "rating") return b.rating - a.rating;
      if (sort === "speed") return a.fastest - b.fastest;
      if (sort === "price") return a.cheapest - b.cheapest;
      return 0;
    });
  const kitchenDishes = menu.filter((d) => d.restaurant === restaurant);
  const selection = kitchenDishes.filter((d) => matches.includes(d));
  const visible = fullMenu ? kitchenDishes : selection;

  function changeKitchen(name?: string) {
    if (name) previousScroll.current = window.scrollY;
    setRestaurant(name);
    setFullMenu(false);
    setLastAdded("");
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo(0, name ? 0 : previousScroll.current);
    });
  }
  function reset() {
    setTerm("");
    setFilters(exploreDefaults);
  }
  function add(d: ExploreDish) {
    if (reason(d)) return;
    onAdd(d);
    setLastAdded(d.name);
  }

  return (
    <main
      id="explore"
      className="mx-auto min-h-[80dvh] w-full max-w-[1360px] px-5 pt-6 pb-32 sm:px-9 sm:pt-9 lg:px-14"
    >
      {!selected ? (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-display text-xs font-bold tracking-[.14em] text-lime">
                BENGALURU · SAMPLE MENU
              </p>
              <h1
                ref={heading}
                data-page-title
                tabIndex={-1}
                className="mt-2 font-display text-4xl font-bold tracking-[-.065em] sm:text-5xl lg:text-6xl"
              >
                Find your next <span className="text-orange">bite.</span>
              </h1>
            </div>
            <button className={exploreOutline} onClick={onChat}>
              Ask Genie <ExploreIcon name="arrow" />
            </button>
          </div>
          <div className="mt-6 flex items-stretch gap-2 sm:gap-3">
            <label className="flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-line bg-panel px-3 text-muted focus-within:border-orange sm:px-5">
              <ExploreIcon name="search" />
              <input
                type="search"
                aria-label="Search restaurants, dishes or neighbourhoods"
                placeholder="Dishes or restaurants"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="h-12 min-w-0 flex-1 text-base text-cream outline-none placeholder:text-muted"
              />
            </label>
            <button
              className={exploreOutline + " bg-panel max-sm:px-3"}
              aria-expanded={filterPanel}
              aria-controls="explore-filters"
              onClick={() => setFilterPanel(!filterPanel)}
            >
              <ExploreIcon name="filter" /> Filters{" "}
              {filterCount > 0 && (
                <span className="grid size-5 place-items-center rounded-full bg-orange text-xs text-night">
                  {filterCount}
                </span>
              )}
            </button>
          </div>
          <div id="explore-filters" hidden={!filterPanel}>
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-panel p-4 md:grid-cols-4">
              {exploreChoices.map(({ key, label, empty, options, display }) => (
                <label key={key} className="grid min-w-0 gap-2 text-sm font-semibold">
                  {label}
                  <select
                    className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-night p-2 text-sm text-cream"
                    value={filters[key]}
                    onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                  >
                    <option value="">{empty}</option>
                    {options.map((opt) => (
                      <option key={opt} value={opt}>
                        {display(opt)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              className={
                exploreOutline + (filters.open ? " border-lime/60 bg-lime/10 text-lime" : "")
              }
              aria-pressed={filters.open}
              onClick={() => setFilters({ ...filters, open: !filters.open })}
            >
              {filters.open && "✓ "}Open now
            </button>
            {["Veg", "Vegan", "Jain", "Egg", "Non-veg"].map((kind) => (
              <button
                key={kind}
                className={
                  exploreOutline +
                  (filters.kind === kind ? " border-lime/60 bg-lime/10 text-lime" : "")
                }
                aria-pressed={filters.kind === kind}
                onClick={() => setFilters({ ...filters, kind: filters.kind === kind ? "" : kind })}
              >
                {filters.kind === kind && "✓ "}
                {kind === "Jain" ? "Jain options" : kind + " only"}
              </button>
            ))}
            {!filterPanel &&
              exploreChoices.map(
                ({ key, display }) =>
                  filters[key] && (
                    <button
                      key={key}
                      className={exploreOutline + " text-lime"}
                      aria-label={"Remove " + display(filters[key])}
                      onClick={() => setFilters({ ...filters, [key]: "" })}
                    >
                      {display(filters[key])} <ExploreIcon name="close" />
                    </button>
                  ),
              )}
            {(!!filterCount || !!term) && (
              <button
                onClick={reset}
                className="min-h-11 px-2 text-sm font-bold text-orange underline underline-offset-4"
              >
                Clear all
              </button>
            )}
          </div>
          <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <h2 className="font-display text-xl font-bold tracking-[-.04em]" role="status">
              {groups.length} {groups.length === 1 ? "restaurant" : "restaurants"}
            </h2>
            <select
              aria-label="Sort restaurants"
              className="min-h-11 rounded-lg bg-night px-1 text-sm font-bold text-muted"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recommended">Recommended</option>
              <option value="rating">Highest rated</option>
              <option value="speed">Fastest delivery</option>
              <option value="price">Lowest price</option>
            </select>
          </div>
          {groups.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map((k) => (
                <button
                  key={k.restaurant}
                  onClick={() => changeKitchen(k.restaurant)}
                  className="group flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-line bg-panel text-left transition duration-300 hover:border-orange/70 motion-safe:hover:-translate-y-1"
                >
                  <span className="relative block aspect-[2] w-full overflow-hidden bg-night">
                    <img
                      src={exploreImage(k.dishes[0])}
                      alt=""
                      className={
                        "size-full object-cover transition duration-500 motion-safe:group-hover:scale-105 " +
                        (k.open ? "" : "opacity-60 grayscale")
                      }
                    />
                    <span className="absolute top-3 left-3 rounded-lg bg-black/80 px-2.5 py-1 text-xs font-bold text-white">
                      {exploreMenuKinds(k.dishes)}
                    </span>
                    <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-linear-to-t from-black/90 to-transparent px-5 pt-9 pb-3 text-sm font-bold text-white">
                      <ExploreIcon name="clock" />
                      {k.open
                        ? k.dishes.find((d) => d.minutes === k.fastest)?.eta
                        : "Closed · View menu"}
                    </span>
                  </span>
                  <span className="flex w-full flex-1 flex-col p-4 sm:p-5">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-display text-xl leading-tight font-bold tracking-[-.045em]">
                        {k.restaurant}
                      </span>
                      <ExploreRating rating={k.rating} />
                    </span>
                    <span className="mt-1.5 text-sm text-muted">
                      {k.cuisine} · {k.area}
                    </span>
                    <span className="mt-auto flex items-center justify-between gap-2 pt-4 text-sm font-bold">
                      <span className="min-w-0 truncate">
                        {term.trim() || filterCount
                          ? k.dishes.length +
                            (k.dishes.length === 1 ? " match" : " matches") +
                            " · "
                          : ""}
                        From ₹{k.cheapest}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-orange">
                        Menu <ExploreIcon name="arrow" />
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <section className="rounded-3xl border border-dashed border-line px-5 py-12 text-center">
              <h3 className="font-display text-2xl font-bold">No dishes match yet.</h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                Try a different dish, price or delivery time. Your saved food preferences stay in
                place.
              </p>
              <button onClick={reset} className={exploreOutline + " mt-5"}>
                Reset search
              </button>
            </section>
          )}
        </>
      ) : (
        <>
          <button
            onClick={() => changeKitchen()}
            className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-muted hover:text-cream"
          >
            <ExploreIcon name="back" /> All restaurants
          </button>
          <header className="relative isolate overflow-hidden rounded-3xl bg-black p-6 text-white sm:p-10">
            <img
              src={exploreImage(kitchenDishes[0])}
              alt=""
              className="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover sm:w-3/5"
            />
            <div className="absolute inset-0 -z-10 bg-linear-to-r from-black via-black/85 to-black/20" />
            <p className="text-sm font-bold">
              {selected.cuisine} · {selected.area}
            </p>
            <h1
              ref={heading}
              data-page-title
              tabIndex={-1}
              className="my-3 max-w-md font-display text-4xl leading-[.98] font-bold tracking-[-.055em] sm:text-5xl"
            >
              {restaurant}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
              <ExploreRating rating={selected.rating} />
              {selected.open ? "Open now" : "Closed · Orders paused"}{" "}
              <span className="text-white/80">· {exploreMenuKinds(kitchenDishes)} menu</span>
            </div>
          </header>
          <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-[-.04em]">
              {!fullMenu && selection.length < kitchenDishes.length ? "Matching dishes" : "Menu"} ·{" "}
              {visible.length}
            </h2>
            {selection.length < kitchenDishes.length && (
              <button className={exploreOutline} onClick={() => setFullMenu(!fullMenu)}>
                {fullMenu ? "Matching dishes only" : "See full menu"}
              </button>
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {visible.map((d) => {
              const block = reason(d);
              return (
                <article
                  key={d.id}
                  className="flex min-w-0 flex-col gap-3 rounded-3xl border border-line bg-panel p-4 transition hover:border-muted/60"
                >
                  <button
                    className="flex min-w-0 flex-1 items-start gap-4 rounded-xl text-left"
                    onClick={() => setDetail(d)}
                    aria-label={"Details for " + d.name}
                  >
                    <img
                      src={exploreImage(d)}
                      alt=""
                      className="aspect-square w-[30%] max-w-32 shrink-0 rounded-2xl object-cover"
                    />
                    <span className="min-w-0">
                      <span
                        className={
                          d.kind === "Veg"
                            ? "text-xs font-bold text-lime"
                            : "text-xs font-bold text-orange"
                        }
                      >
                        {exploreTypeLabel(d)} · {d.spicy ? "Spicy" : "Mild"}
                      </span>
                      <span className="mt-1 block font-display text-lg leading-tight font-bold tracking-[-.035em] sm:text-xl">
                        {d.name}
                      </span>
                      <span className="mt-2 block text-sm text-muted">
                        {d.open ? d.eta + " · " : ""}
                        {exploreAllergens(d)}
                      </span>
                      <span className="mt-2 inline-block text-sm font-semibold text-orange underline underline-offset-4">
                        Dish details
                      </span>
                    </span>
                  </button>
                  {block && (
                    <p className="rounded-xl border border-orange/30 bg-orange/5 p-3 text-sm">
                      {block}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
                    <strong className="text-lg">₹{d.price}</strong>
                    <button
                      disabled={!!block}
                      className={exploreAction}
                      aria-label={"Add " + d.name + " to cart"}
                      onClick={() => add(d)}
                    >
                      {block ? "Unavailable" : "+ Add"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
      {detail && (
        <DishDetails
          dish={detail}
          reason={reason(detail)}
          onClose={() => setDetail(undefined)}
          onAdd={add}
        />
      )}
      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-xl px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button
            onClick={onCart}
            className="flex min-h-16 w-full items-center justify-between gap-4 rounded-2xl bg-orange px-5 py-3 text-left text-sm font-bold text-night shadow-[0_6px_32px_rgba(0,0,0,.35)] hover:brightness-110"
          >
            <span className="min-w-0">
              <span className="flex items-center gap-2">
                <ExploreIcon name="bag" />
                View cart · {count} {count === 1 ? "item" : "items"}
              </span>
              <span role="status" className="block truncate text-xs font-medium">
                {lastAdded && lastAdded + " added"}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              ₹{total.toLocaleString("en-IN")} <ExploreIcon name="arrow" />
            </span>
          </button>
        </div>
      )}
    </main>
  );
}

// Voice, group tables and meal suggestions
const extraButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-3 text-sm font-bold transition hover:border-orange focus-visible:outline-orange disabled:cursor-not-allowed disabled:opacity-50";
const extraPrimary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orange px-4 text-sm font-bold text-[#131416] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
const extraSymbols = {
  close: <path d="m6 6 12 12M18 6 6 18" />,
  mic: (
    <>
      <rect x="9" y="2" width="6" height="13" rx="3" />
      <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6" />
    </>
  ),
  speaker: <path d="M3 9h4l5-4v14l-5-4H3V9Zm13 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />,
  stop: <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" />,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  tune: <path d="M3 7h4m4 0h10M3 17h10m4 0h4M7 4v6m10 4v6" />,
  sun: (
    <>
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
      <circle cx="12" cy="12" r="4.5" />
    </>
  ),
  rain: <path d="M5 15a4 4 0 0 1 1-8 6 6 0 0 1 11 1 4 4 0 0 1 2 7m-9-2-2 5m7-5-3 8m6-4-1 3" />,
  moon: <path d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z" />,
  link: <path d="m8 16 8-8m-5-2 2.5-2.5a5 5 0 0 1 7 7L18 13m-5 5-2.5 2.5a5 5 0 0 1-7-7L6 11" />,
  plus: <path d="M4 12h16M12 4v16" />,
};
function ExtraIcon({ name, size = 19 }: { name: keyof typeof extraSymbols; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      className="shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth="1.8"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {extraSymbols[name]}
    </svg>
  );
}

function ExtraDialog({
  title,
  kicker,
  children,
  close,
}: {
  title: string;
  kicker: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const prior = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      prior?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto overscroll-contain rounded-[26px] border border-line bg-panel text-cream shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-panel px-5 py-4">
        <div>
          <p className="text-[11px] font-bold tracking-[.14em] text-orange uppercase">{kicker}</p>
          <h2 className="mt-1 font-display text-2xl leading-tight font-bold tracking-tight">
            {title}
          </h2>
        </div>
        <button
          type="button"
          autoFocus
          onClick={close}
          aria-label="Close dialog"
          className={extraButton + " shrink-0"}
        >
          <ExtraIcon name="close" />
        </button>
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </dialog>
  );
}

// Browser speech recognition is optional and may be denied in an embedded preview.
type GenieRecognition = {
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
};
type GenieRecognitionClass = new () => GenieRecognition;
type VoiceProps = { hinglish: boolean; onText: (text: string) => void; reply: string };

function Voice(props: VoiceProps) {
  const [open, setOpen] = useState(false);
  const label = props.hinglish ? "Genie se bolo" : "Talk to Genie";
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
        className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-orange transition hover:border-orange hover:bg-orange/10"
      >
        <ExtraIcon name="mic" size={21} />
      </button>
      {open && <VoiceSheet {...props} close={() => setOpen(false)} />}
    </>
  );
}

function VoiceSheet({ hinglish, onText, reply, close }: VoiceProps & { close: () => void }) {
  const api = window as Window & {
    SpeechRecognition?: GenieRecognitionClass;
    webkitSpeechRecognition?: GenieRecognitionClass;
  };
  const Recognizer = api.SpeechRecognition ?? api.webkitSpeechRecognition;
  const recognition = useRef<GenieRecognition | null>(null);
  const playing = useRef<SpeechSynthesisUtterance | null>(null);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [text, setText] = useState("");
  const [status, setStatus] = useState(
    Recognizer ? "" : "Voice input is unavailable here. Try the sample or type your own request.",
  );
  const sample = hinglish ? "₹300 ke andar veg biryani dikhao" : "Vegetarian biryani under ₹300";
  const lang = hinglish ? "hi-IN" : "en-IN";
  useEffect(
    () => () => {
      const active = recognition.current;
      recognition.current = null;
      active?.abort();
      if (playing.current) {
        playing.current = null;
        window.speechSynthesis.cancel();
      }
    },
    [],
  );

  function listen() {
    if (!Recognizer) return;
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    try {
      const active = new Recognizer();
      recognition.current = active;
      active.lang = lang;
      active.interimResults = true;
      active.onresult = (e) => {
        if (recognition.current === active)
          setText(Array.from(e.results, (r) => r[0].transcript).join(" "));
      };
      active.onend = () => {
        if (recognition.current !== active) return;
        recognition.current = null;
        setRecording(false);
      };
      active.onerror = (e) => {
        if (recognition.current !== active) return;
        setStatus(
          e.error === "not-allowed"
            ? "Microphone access is off. Type your request or use the sample."
            : "I couldn’t catch that. Try again, type your request or use the sample.",
        );
        active.onend();
      };
      setStatus("");
      setRecording(true);
      active.start();
    } catch {
      recognition.current = null;
      setRecording(false);
      setStatus("The microphone is unavailable in this preview. Try the sample or type below.");
    }
  }

  function read() {
    if (playing.current) {
      playing.current = null;
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    try {
      const audio = new SpeechSynthesisUtterance(reply.trim() || text.trim() || sample);
      audio.lang = lang;
      audio.onend = () => {
        if (playing.current === audio) {
          playing.current = null;
          setSpeaking(false);
        }
      };
      audio.onerror = () => {
        if (playing.current !== audio) return;
        playing.current = null;
        setSpeaking(false);
        setStatus("Voice playback is unavailable here.");
      };
      playing.current = audio;
      setSpeaking(true);
      setStatus("");
      window.speechSynthesis.speak(audio);
    } catch {
      playing.current = null;
      setSpeaking(false);
      setStatus("Voice playback is unavailable in this browser.");
    }
  }
  return (
    <ExtraDialog
      kicker={hinglish ? "Hinglish · Voice" : "English · Voice"}
      title={hinglish ? "Kya khana hai?" : "Talk to Genie"}
      close={close}
    >
      <div className="rounded-[20px] border border-line bg-night p-4 text-center">
        <style>
          {"@keyframes genieVoice {from{transform:scaleY(.18)}to{transform:scaleY(1)}}"}
        </style>
        <div
          className="mb-2 flex h-16 items-center justify-center gap-1 overflow-hidden"
          aria-hidden="true"
        >
          {Array.from({ length: 35 }, (_, i) => (
            <span
              key={i}
              className={
                "w-1 shrink-0 rounded-full " +
                (speaking ? "bg-lime" : "bg-orange") +
                (recording || speaking
                  ? " motion-safe:animate-[genieVoice_.42s_infinite_alternate]"
                  : " opacity-70")
              }
              style={{
                height:
                  4 +
                  Math.round(
                    52 * Math.sin((Math.PI * i) / 34) ** 2 * (0.3 + 0.7 * Math.cos(i * 1.6) ** 2),
                  ),
                animationDelay: -(i * 0.177) + "s",
              }}
            />
          ))}
        </div>
        <button
          type="button"
          className={extraPrimary}
          onClick={listen}
          disabled={!Recognizer || speaking}
        >
          <ExtraIcon name={recording ? "stop" : "mic"} />
          {recording ? "Stop listening" : hinglish ? "Bolna shuru karo" : "Start listening"}
        </button>
        <p role="status" className="mt-3 text-xs leading-relaxed text-muted">
          {recording
            ? "Listening…"
            : speaking
              ? "Playing audio…"
              : status || "Uses your browser’s speech service. Review your words before sending."}
        </p>
      </div>
      <div>
        <label className="block text-sm font-bold">
          Your request
          <textarea
            value={text}
            rows={2}
            maxLength={400}
            readOnly={recording}
            onChange={(e) => setText(e.target.value)}
            placeholder={sample}
            className="mt-2 w-full resize-y rounded-xl border border-line bg-night p-3 text-base font-normal text-cream placeholder:text-muted"
          />
        </label>
        <button
          type="button"
          className="min-h-11 text-sm font-bold text-orange underline underline-offset-4"
          disabled={recording || speaking}
          onClick={() => {
            setText(sample);
            setStatus("Sample request loaded. Edit it before sending if you like.");
          }}
        >
          Use sample request
        </button>
      </div>
      {reply.trim() && (
        <p className="max-h-24 overflow-auto text-sm text-muted">
          <strong className="text-cream">Genie · </strong>
          {reply}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={recording}
          className={extraButton + " flex-1"}
          onClick={read}
        >
          <ExtraIcon name={speaking ? "stop" : "speaker"} />
          {speaking
            ? "Stop audio"
            : reply.trim()
              ? "Hear Genie"
              : text.trim()
                ? "Hear request"
                : "Hear sample"}
        </button>
        <button
          type="button"
          className={extraPrimary + " flex-1"}
          disabled={!text.trim() || recording}
          onClick={() => {
            onText(text.trim());
            close();
          }}
        >
          {hinglish ? "Bhejo" : "Send to chat"}
          <ExtraIcon name="arrow" />
        </button>
      </div>
    </ExtraDialog>
  );
}

type GroupDish = { id: string; name: string; price: number; restaurant: string };
type GroupProps = {
  cart: Record<string, number>;
  menu: GroupDish[];
  onAdd: (id: string) => void;
  reason: (id: string) => string;
  onClose: () => void;
};
const guestNames = ["You", "Mira", "Kabir", "Host"];
const guestColors = ["#d7ff3f", "#ff9869", "#c9b1ff", "#b1ddfa"];
const guestTotals = new WeakMap<GroupProps["cart"], Record<string, number[]>>();
const extraPrice = (value: number) => "₹" + value.toLocaleString("en-IN");
function GuestBadge({ guest }: { guest: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold text-[#151719]"
      style={{ backgroundColor: guestColors[guest] }}
    >
      {guestNames[guest][0]}
    </span>
  );
}

// Only public menu IDs and counts are part of the invitation, never profile data.
function readInvite(menu: GroupDish[]) {
  const invite = new Map<string, number>();
  if (!location.hash.startsWith("#group?")) return invite;
  const items = new URLSearchParams(location.hash.slice(7)).get("items") ?? "";
  for (const item of items.split(",").slice(0, menu.length)) {
    const [id, count] = item.split(":");
    if (menu.some((d) => d.id === id) && /^[1-9]\d{0,2}$/.test(count))
      invite.set(id, Number(count));
  }
  return invite;
}

function Group({ cart, menu, onAdd, reason, onClose }: GroupProps) {
  const [invite] = useState(() => readInvite(menu));
  const [guest, setGuest] = useState(() => (location.hash.includes("table=") ? 1 : 0));
  const [selected, setSelected] = useState(
    () => menu.find((d) => !reason(d.id))?.id ?? menu[0]?.id ?? "",
  );
  const [message, setMessage] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const [showLink, setShowLink] = useState(false);
  const [credits, setCredits] = useState<Record<string, number[]>>(
    () => guestTotals.get(cart) ?? {},
  );

  const [table] = useState(
    () => new URLSearchParams(location.hash.split("?")[1] || "").get("table") || "",
  );
  const remote = /^[a-z0-9-]{10,60}$/.test(table);
  const [key] = useState(() =>
    remote ? table : (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now()),
  );
  const [live, enable] = useState(remote);
  const [connected, mark] = useState(false);
  const [shared, receive] = useState<Cart>({});
  const [peers, setPeers] = useState<Record<string, number[]>>({});
  const link = useRef<BroadcastChannel | null>(null);
  const last = useRef({ cart, credits, add, reason });
  last.current = { cart, credits, add, reason };
  useEffect(() => {
    if (!live || typeof BroadcastChannel === "undefined") return;
    let ch: BroadcastChannel;
    try {
      ch = new BroadcastChannel("twiggy-table-" + key);
    } catch {
      setMessage("Tab sharing unavailable. Use the participant buttons here.");
      return;
    }
    link.current = ch;
    ch.onmessage = ({ data }) => {
      if (!data || typeof data !== "object") return;
      if (!remote && data.type === "join") {
        mark(true);
        ch.postMessage({ type: "table", items: last.current.cart, guests: last.current.credits });
      }
      if (remote && data.type === "table") {
        const basket: Cart = {},
          tags: Record<string, number[]> = {};
        for (const d of menu) {
          const n = data.items?.[d.id];
          if (!Number.isSafeInteger(n) || n < 1 || n > 10000) continue;
          basket[d.id] = n;
          const list = data.guests?.[d.id];
          if (Array.isArray(list))
            tags[d.id] = list.slice(0, n).map((i) => ([0, 1, 2, 3].includes(i) ? i : 0));
        }
        receive(basket);
        setPeers(tags);
        mark(true);
        setMessage("Group cart updated.");
      }
      if (!remote && data.type === "add") {
        const item = menu.find((a) => a.id === data.id);
        if (!item) return;
        if (last.current.reason(data.id)) {
          ch.postMessage({ type: "blocked" });
          return;
        }
        last.current.add(item, data.by === 2 ? 2 : 1);
      }
      if (remote && data.type === "blocked")
        setMessage("The host’s restrictions or budget prevent this addition.");
      if (remote && data.type === "end") {
        mark(false);
        setMessage("The host closed this table.");
      }
    };
    if (remote) ch.postMessage({ type: "join" });
    return () => {
      if (!remote) ch.postMessage({ type: "end" });
      ch.close();
      link.current = null;
    };
  }, [live, key, remote]);
  useEffect(() => {
    if (live && !remote) link.current?.postMessage({ type: "table", items: cart, guests: credits });
  }, [cart, credits, live, remote]);
  const basket = remote ? shared : cart;
  const allocations = remote ? peers : credits;
  const inviteURL = new URL(location.href);
  inviteURL.hash = "group?table=" + key;
  const newGuest = () => {
    enable(true);
    window.open(inviteURL.href, "_blank", "noopener");
  };

  const cartDishes = menu.filter((d) => basket[d.id] > 0);
  const total = cartDishes.reduce((sum, d) => sum + basket[d.id] * d.price, 0);
  const share = new URL(location.href);
  share.search = "";
  const entries = cartDishes.map((d) => d.id + ":" + basket[d.id]).join(",");
  share.hash = entries ? "group?items=" + encodeURIComponent(entries) : "group";
  const inviteDishes = menu.filter((d) => invite.has(d.id));
  const dish = menu.find((d) => d.id === selected);
  const problem = dish ? reason(dish.id) : "No dishes available";
  const members = guestNames.map((name, i) => {
    const items = cartDishes
      .map((d) => {
        const attribution = (allocations[d.id] ?? []).slice(0, basket[d.id]);
        const quantity =
          attribution.filter((g) => g === i).length +
          (i === 0 ? basket[d.id] - attribution.length : 0);
        return { ...d, quantity };
      })
      .filter((d) => d.quantity);
    return {
      name: remote && i === 0 ? "Host" : name,
      items,
      amount: items.reduce((sum, d) => sum + d.quantity * d.price, 0),
    };
  });
  useEffect(() => {
    guestTotals.set(cart, credits);
  }, [cart, credits]);
  function add(item: GroupDish, by: number) {
    if (remote) {
      if (connected) {
        link.current?.postMessage({ type: "add", id: item.id, by });
        setMessage("Addition requested. The host’s filters apply.");
      } else setMessage("Waiting for host.");
      return;
    }
    const blocked = reason(item.id);
    if (blocked) {
      setMessage(blocked);
      return;
    }
    const current = Array.from(
      { length: cart[item.id] ?? 0 },
      (_, i) => credits[item.id]?.[i] ?? 0,
    );
    setCredits({ ...credits, [item.id]: [...current, by] });
    setCopyState("idle");
    setMessage(item.name + " added for " + (by ? guestNames[by] : "you") + ".");
    onAdd(item.id);
  }
  async function copyInvite() {
    setShowLink(true);
    try {
      await navigator.clipboard.writeText(share.href);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
    }
  }
  return (
    <ExtraDialog title="Order together" kicker="Shared cart · Demo" close={onClose}>
      <div className="rounded-[18px] border border-line bg-night p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-1.5" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <GuestBadge key={i} guest={i} />
              ))}
            </div>
            <strong className="font-display text-lg">Your table</strong>
          </div>
          {!remote && (
            <button type="button" className={extraButton} onClick={copyInvite}>
              <ExtraIcon name="link" size={16} />
              {copyState === "copied" ? "Copied" : "Copy invite"}
            </button>
          )}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          {remote
            ? "Guest view · The host reviews and confirms the shared cart. Leave this tab open to sync."
            : "Open a guest tab in this browser to add to the same cart. Keep this table open. Copied invites are separate snapshots."}
        </p>
        {typeof BroadcastChannel !== "undefined" && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!remote && (
              <button type="button" className={extraButton} onClick={newGuest}>
                Open guest tab ↗
              </button>
            )}
            {live && (
              <span role="status" className="text-sm text-orange">
                {connected ? "● Table linked" : "Waiting for a connection…"}
              </span>
            )}
          </div>
        )}
        {showLink && (
          <div className="mt-3">
            <input
              aria-label="Invitation link"
              className="min-h-11 w-full rounded-lg border border-line bg-panel px-3 text-sm"
              value={share.href}
              onFocus={(e) => e.target.select()}
              readOnly
            />
            <p role="status" className="mt-1 text-xs text-muted">
              {copyState === "manual"
                ? "Select the link and copy it manually."
                : copyState === "copied"
                  ? "Link copied. Only dishes and quantities are included."
                  : "Your cart changed. Copy a fresh link."}
            </p>
          </div>
        )}
      </div>
      {inviteDishes.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-orange/40 p-3">
          <h3 className="font-display text-lg font-bold">From your invite</h3>
          <p className="text-sm text-muted">Choose which servings to include in your copy.</p>
          {inviteDishes.map((item) => {
            const left =
              (invite.get(item.id) ?? 0) - (credits[item.id] ?? []).filter((n) => n === 3).length;
            const issue = reason(item.id);
            return (
              <div key={item.id} className="border-t border-line pt-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span>
                    {invite.get(item.id)} × {item.name} · {extraPrice(item.price)} each
                  </span>
                  <button
                    type="button"
                    disabled={!!issue || left <= 0}
                    className={extraButton + " shrink-0"}
                    onClick={() => add(item, 3)}
                  >
                    {left <= 0 ? "Included" : "Add one"}
                  </button>
                </div>
                {left > 0 && issue && <p className="mt-1 text-xs text-orange">{issue}</p>}
              </div>
            );
          })}
        </section>
      )}
      <section>
        <h3 className="text-sm font-bold">Who’s choosing?</h3>
        <div
          role="group"
          aria-label="Choose a demo participant"
          className="mt-2 flex flex-wrap gap-2"
        >
          {guestNames.slice(0, 3).map((name, i) =>
            remote && i === 0 ? null : (
              <button
                key={name}
                type="button"
                aria-pressed={guest === i}
                onClick={() => {
                  setGuest(i);
                  setMessage("");
                }}
                className={
                  extraButton + " grow !px-2 aria-pressed:border-orange aria-pressed:bg-orange/10"
                }
              >
                <GuestBadge guest={i} />
                {name}
              </button>
            ),
          )}
        </div>
        <label className="mt-4 block text-sm font-bold">
          Add for {guest === 0 ? "yourself" : guestNames[guest]}
          <select
            className="mt-2 h-12 w-full rounded-xl border border-line bg-night px-2 text-base font-normal"
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              setMessage("");
            }}
          >
            {menu.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {extraPrice(d.price)}
              </option>
            ))}
          </select>
        </label>
        {dish && <p className="mt-1.5 text-xs text-muted">{dish.restaurant}</p>}
        <button
          type="button"
          className={extraPrimary + " mt-3 w-full"}
          onClick={() => dish && add(dish, guest)}
          disabled={!!problem}
        >
          <ExtraIcon name="plus" />
          Add to group cart
        </button>
        <div role="status" className="mt-2 space-y-1 text-sm">
          {message && <p>{message}</p>}
          {problem && <p className="text-orange">{problem}</p>}
        </div>
      </section>
      <section className="space-y-3 border-t border-line pt-4">
        <div className="flex justify-between gap-3 font-display text-xl font-bold">
          <h3>Group total</h3>
          <span>{extraPrice(total)}</span>
        </div>
        {!cartDishes.length && (
          <p className="text-sm text-muted">Pick the first dish to start your table.</p>
        )}
        {members.map(
          ({ name, items, amount }, i) =>
            items.length > 0 && (
              <div key={name} className="flex items-start gap-2 text-sm">
                <GuestBadge guest={i} />
                <div className="flex-1">
                  <p className="font-bold">{name}</p>
                  {items.map((item) => (
                    <p key={item.id} className="text-muted">
                      {item.quantity} × {item.name}
                    </p>
                  ))}
                </div>
                <p className="font-semibold">{extraPrice(amount)}</p>
              </div>
            ),
        )}
      </section>
      <button type="button" className={extraButton + " w-full"} onClick={onClose}>
        Back to order
        <ExtraIcon name="arrow" size={17} />
      </button>
    </ExtraDialog>
  );
}

const extraMeals = [
  {
    category: "Healthy",
    image: "salad",
    title: "Something cool and crunchy",
    hi: "Kuch thanda aur crunchy",
  },
  {
    category: "Biryani",
    image: "biryani",
    title: "A bowl of fragrant biryani",
    hi: "Garam garam biryani",
  },
  {
    category: "Street Food",
    image: "samosa",
    title: "Crispy street snacks",
    hi: "Chatpate street snacks",
  },
  {
    category: "Tandoori",
    image: "tikka",
    title: "Smoky tandoori bites",
    hi: "Tandoor se garam tikka",
  },
  { category: "Desserts", image: "dessert", title: "A little mithai", hi: "Kuch meetha ho jaaye" },
];
const extraPeriods = ["Morning", "Lunch", "Evening", "Dinner", "Late night"];
const extraWeather = ["Clear", "Rainy", "Hot", "Cool"];
const extraPicks = [
  [0, 1, 2, 3, 4],
  [2, 3, 2, 1, 3],
  [0, 0, 4, 0, 4],
  [3, 1, 2, 1, 1],
];
function localMealPeriod() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );
  return hour < 5 || hour >= 22 ? 4 : hour < 11 ? 0 : hour < 15 ? 1 : hour < 19 ? 2 : 3;
}
function ContextPicks({
  hinglish,
  onSearch,
}: {
  hinglish: boolean;
  onSearch: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState(localMealPeriod);
  const [weather, setWeather] = useState(0);
  const pick = extraMeals[extraPicks[weather][period]];
  return (
    <section
      aria-label="Time and weather suggestions"
      className="my-3 rounded-[18px] border border-line bg-panel"
    >
      <div className="flex items-center gap-1 p-2">
        <button
          type="button"
          className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
          onClick={() =>
            onSearch(
              hinglish ? pick.category + " dikhao" : "Show me " + pick.category.toLowerCase(),
            )
          }
        >
          <img
            alt=""
            src={food(pick.image)}
            className="size-12 shrink-0 rounded-xl object-cover sm:size-14"
          />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1 text-xs font-semibold text-muted">
              <ExtraIcon size={15} name={weather === 1 ? "rain" : period > 2 ? "moon" : "sun"} />
              {extraPeriods[period]} · {extraWeather[weather]} (demo)
            </span>
            <span
              className="mt-1 block font-display text-base leading-tight font-bold group-hover:text-orange"
              aria-live="polite"
            >
              {hinglish ? pick.hi : pick.title}
            </span>
          </span>
          <span className="hidden text-orange sm:inline-flex">
            <ExtraIcon name="arrow" />
          </span>
        </button>
        <button
          type="button"
          className={extraButton}
          aria-expanded={open}
          aria-label="Change time and weather"
          title="Change time and weather"
          onClick={() => setOpen(!open)}
        >
          <ExtraIcon name="tune" />
        </button>
      </div>
      {open && (
        <div className="border-t border-line p-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-bold text-muted">
              Time of day
              <select
                className="mt-1 block h-11 w-full rounded-xl border border-line bg-night px-2 text-sm text-cream"
                value={period}
                onChange={(e) => setPeriod(Number(e.target.value))}
              >
                {extraPeriods.map((p, i) => (
                  <option key={p} value={i}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-muted">
              Weather
              <select
                className="mt-1 block h-11 w-full rounded-xl border border-line bg-night px-2 text-sm text-cream"
                value={weather}
                onChange={(e) => setWeather(Number(e.target.value))}
              >
                {extraWeather.map((w, i) => (
                  <option key={w} value={i}>
                    {w}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 text-xs">
            <span className="text-muted">Uses India time and sample weather.</span>
            <button
              type="button"
              className="min-h-11 font-bold text-orange underline underline-offset-4"
              onClick={() => {
                setPeriod(localMealPeriod());
                setWeather(0);
              }}
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

import { GenieScene } from "./Scenes";

// Ordering experience
import {
  diets,
  commonAllergens,
  emptyProfile,
  money,
  dishList,
  cartTotal,
  menuPrompt,
  parse,
  mergeSearch,
  resetSearch,
  restrictions,
  dishIssues,
  canAdd,
  menuSearch,
  cartCommand,
  alternatives,
  intent,
  type Search,
  type Diet,
  type Dish,
  type Issue,
  type Rules,
  type Cart,
  type Profile,
  type Turn,
} from "./genie";
export type { Cart, Dish, Profile, Rules, Search, Turn } from "./genie";
const example = "Something spicy and vegetarian under ₹300 in 30 minutes, no peanuts.";
const surface = "rounded-[22px] border border-line bg-panel";
const solid =
  "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-orange px-5 py-2.5 text-sm font-bold text-night transition hover:bg-[#ff895e] disabled:cursor-not-allowed disabled:bg-[#35363a] disabled:text-muted";
const ghost =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 py-2 text-sm font-semibold transition enabled:hover:border-muted disabled:cursor-not-allowed disabled:text-muted";
const shell = "mx-auto w-full max-w-[1360px] px-5 sm:px-9 lg:px-14";
const field =
  "min-h-11 w-full rounded-xl border border-line bg-night px-3 py-2 text-base text-cream placeholder:text-muted aria-invalid:border-orange";
const chip = "rounded-full border border-lime/30 bg-lime/10 px-3 py-1 text-xs font-bold text-lime";
const stages = ["Placed", "Accepted", "Preparing", "Out for delivery", "Delivered"];
const stageCopy = [
  "Your demo order was confirmed.",
  "The sample restaurant accepted your order.",
  "The sample kitchen is preparing your items.",
  "Your demo order is on its way.",
  "The delivery simulation is complete.",
];
export type Order = {
  id: string;
  date: number;
  stage: number;
  updated: number;
  cancelled: boolean;
  cart: Cart;
  profile: Profile;
  rules: Rules;
};
const restaurantNames = (cart: Cart) =>
  [...new Set(dishList(cart).map((d) => d.restaurant))].join(" · ");
const lastEta = (d: Dish) => Number(d.eta.split("–")[1]?.split(" ")[0]);
const orderEta = (cart: Cart) =>
  [...dishList(cart)].sort((a, b) => lastEta(b) - lastEta(a))[0]?.eta ?? "—";
const statusOf = (order: Order) => (order.cancelled ? "Cancelled" : stages[order.stage]);

function FoodImage({ id, label, className }: { id: string; label: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <div
      role="img"
      aria-label={label}
      className={`grid place-items-center bg-[#25211e] text-orange ${className ?? ""}`}
    >
      <Icon name={id === "genie" ? "sparkle" : "bag"} size={36} />
    </div>
  ) : (
    <img
      src={food(menu.find((d) => d.id === id)?.image ?? id)}
      alt={label}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function Logo({ onClick }: { onClick: () => void }) {
  return (
    <a
      href="#"
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className="inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg font-display text-[23px] font-bold leading-none tracking-[-.065em]"
    >
      <span className="grid size-9 place-items-center rounded-[11px] bg-orange text-night">
        <Icon size={22} name="sparkle" />
      </span>
      <span>
        Twiggy<span className="text-orange"> Genie</span>
      </span>
    </a>
  );
}

function Header({ home }: { home: () => void }) {
  return (
    <header className="border-b border-line bg-night pt-[env(safe-area-inset-top)]">
      <div className={`${shell} flex min-h-14 items-center justify-between gap-3 sm:min-h-[72px]`}>
        <Logo onClick={home} />
        <div className="flex items-center gap-2 sm:gap-4">
          <ThemeSwitch />
          <span className="hidden items-center gap-1.5 whitespace-nowrap text-sm text-muted min-[1300px]:flex">
            <Icon name="pin" size={17} className="text-orange" /> Bengaluru, IN
          </span>
          <span className="rounded-full border border-line px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-lime">
            Demo
          </span>
        </div>
      </div>
    </header>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="font-display text-xs font-bold tracking-[.16em] text-lime">{children}</p>;
}

function Modal({
  title,
  children,
  onClose,
  drawer = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const active = document.activeElement as HTMLElement | null;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      active?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={title}
      className={`fixed max-h-[90dvh] overflow-auto border border-line bg-panel text-cream backdrop:bg-black/70 ${drawer ? "inset-x-0 top-auto bottom-0 m-0 w-full max-w-none rounded-t-[24px]" : "inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-[24px]"}`}
    >
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">{title}</h2>
          <button
            autoFocus
            className={`${ghost} size-11 p-0`}
            aria-label="Close dialog"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function DishCard({ dish, add, details }: { dish: Dish; add: () => void; details: () => void }) {
  return (
    <article className={surface + " dish flex min-w-0 overflow-hidden min-[460px]:flex-col"}>
      <button
        className="relative w-[34%] shrink-0 min-[460px]:w-full"
        onClick={details}
        aria-label={"View " + dish.name}
      >
        <FoodImage
          id={dish.id}
          label=""
          className="h-full w-full object-cover min-[460px]:aspect-[1.75] min-[460px]:h-auto"
        />
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-night px-2 py-1 text-xs font-bold">
          {dish.kind === "Veg" ? (
            <span className="inline-flex items-center gap-1 text-lime">
              <Icon name="leaf" size={14} />
              Veg
            </span>
          ) : (
            <span className="text-orange">{dish.kind}</span>
          )}
        </span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col p-3">
        <button
          className="text-left font-display text-lg leading-tight font-bold hover:underline"
          onClick={details}
        >
          {dish.name}
        </button>
        <p className="mt-1 text-sm text-muted">{dish.restaurant}</p>
        <p className="mt-2 text-xs font-semibold">
          {dish.eta} · {dish.spicy ? "Spicy" : "Mild"} {dish.jain && "· Jain"}
        </p>
        <p className="mt-1 text-xs text-muted">
          {dish.allergens?.length ? "Contains " + dish.allergens.join(", ") : "No allergens listed"}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <span className="font-bold">{money(dish.price)}</span>
          <button
            className={ghost + " text-orange"}
            aria-label={"Add " + dish.name + " to cart"}
            onClick={add}
          >
            <Icon name="plus" size={16} /> Add
          </button>
        </div>
      </div>
    </article>
  );
}

function ThemeSwitch() {
  const [day, setDay] = useState(() => document.documentElement.dataset.twTheme === "day");
  useEffect(() => {
    document.documentElement.dataset.twTheme = day ? "day" : "night";
  }, [day]);
  return (
    <button
      type="button"
      aria-label={day ? "Use dark theme" : "Use light theme"}
      title={day ? "Dark theme" : "Light theme"}
      className="grid size-11 shrink-0 place-items-center rounded-full border border-line hover:border-orange"
      onClick={() => setDay(!day)}
    >
      <svg
        viewBox="0 0 24 24"
        width="19"
        height="19"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {day ? (
          <path d="M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" />
          </>
        )}
      </svg>
    </button>
  );
}

function DesignStyles() {
  return (
    <style>{`
    :root {color-scheme:dark}
    :root[data-tw-theme=day] {
      color-scheme:light;--color-night:#fff8ed;--color-panel:#fffefd;
      --color-cream:#261e18;--color-line:#ded5c8;--color-muted:#665b50;
      --color-orange:#ba390b;--color-lime:#476210;
    }
    [data-tw-theme=day] :is([class*="bg-[#202417]"],[class*="bg-[#222619]"],[class*="bg-[#2c301e]"]){background:#edf4d5;border-color:#c5d4a1}
    [data-tw-theme=day] :is([class*="bg-[#2e211b]"],[class*="bg-[#302319]"]){background:#ffe8d4;border-color:#e8c1a6}
    [data-tw-theme=day] [class*="bg-[#151719]"]{background:#f6eddc}
    [data-tw-theme=day] button.bg-orange:enabled:hover{background:#9c2f07;color:white}
    [data-tw-theme=day] button:disabled{color:#736457;background:#eae2d8}
    [data-tw-theme=day] #explore .group{--color-cream:#fff5e7;--color-lime:#d7ff3f;--color-orange:#ff895e}
    [data-tw-theme=day] .bg-orange{color:white}
    body,header,article{transition:background-color .22s,color .22s}
    dialog {color:var(--color-cream)}
    button, a {touch-action:manipulation}
    button:enabled,a{transition:transform .16s,background-color .16s,border-color .16s}
    button:enabled:active{transform:scale(.98)}
    main,dialog[open],.enter-tw {animation:twIn .32s ease-out both}
    @keyframes twIn {from{opacity:.12;translate:0 8px}to{opacity:1;translate:none}}
    @keyframes twShine {to{background-position:-200% center}}
    .loading-tw {background:linear-gradient(105deg,var(--color-panel) 34%,var(--color-line) 48%,var(--color-panel) 66%);background-size:200% 100%;animation:twShine 1.4s linear infinite}
    .dish {transition:transform .25s,border-color .25s}
    .dish img{transition:transform .45s}
    .dish>button{overflow:hidden}
    @media(hover:hover){.dish:hover{transform:translateY(-3px);border-color:var(--color-orange)}.dish:hover img{transform:scale(1.06)}}
    @media(prefers-reduced-motion:no-preference) {
      html {scroll-behavior:smooth}
      @supports(animation-timeline:view()) {
        #explore .group,main>section[id] h2 {animation:twIn linear both;animation-timeline:view();animation-range:entry 0% entry 70%}
      }
    }
    @media(max-width:560px){
      header>div {padding-inline:14px!important;gap:4px!important}
      header>div>a{font-size:19px!important;gap:6px!important}
      header>div>div{gap:4px!important}
      header>div>div>span.uppercase{display:none}
      nav[aria-label="Demo workspace"]>div{display:flex;overflow:auto;padding-inline:8px;scrollbar-width:none}
      nav[aria-label="Demo workspace"] a{flex:none;justify-content:center;font-size:13px;padding-inline:9px}
    }
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}
  `}</style>
  );
}

function OrderToast({ order, track, page }: { order?: Order; track: () => void; page: Page }) {
  const [message, setMessage] = useState("");
  const status = order ? statusOf(order) : "";
  useEffect(() => {
    if (!order || page === "home" || page === "tracking") return;
    setMessage(order.id + " · " + status);
    const timer = window.setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [order?.id, status]);
  if (!message || page === "home" || page === "tracking" || page === "group") return null;
  return (
    <div
      role="status"
      className="fixed top-3 left-1/2 z-40 flex w-max max-w-[95vw] -translate-x-1/2 items-center rounded-2xl border border-line bg-panel px-3 shadow-xl"
    >
      <button className="flex min-h-12 items-center gap-3 text-sm font-bold" onClick={track}>
        <Icon name="bag" className="text-orange" />
        {message}
        <span className="text-lime">Track</span>
      </button>
      <button
        className="ml-2 grid size-11 place-items-center"
        onClick={() => setMessage("")}
        aria-label="Dismiss notification"
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
function StreamText({ text }: { text: string }) {
  const [length, setLength] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLength(text.length);
      return;
    }
    let i = 0;
    const id = window.setInterval(() => {
      i += 3;
      setLength(i);
      if (i >= text.length) clearInterval(id);
    }, 23);
    return () => clearInterval(id);
  }, [text]);
  return (
    <>
      <span aria-hidden="true">{text.slice(0, length)}</span>
      <span className="sr-only">{text}</span>
    </>
  );
}

export type KitchenTools = {
  memory: boolean;
  remember: (on: boolean) => void;
  storageNotice: string;
  stock: string[];
  toggleStock: (id: string) => void;
  issue: (d: Dish) => string;
  choices: (d: Dish) => Dish[];
  swap: (d: Dish, a: Dish) => void;
  removeAll: (d: Dish) => void;
  details: (d: Dish) => void;
  voice: (callback: (s: string) => void) => void;
  language: () => void;
  hinglish: boolean;
  resume: () => void;
  clear: () => void;
  reset: () => void;
  history: () => void;
  ask: (text: string, choice?: Dish, shown?: Dish[]) => Turn;
  reason: (d: Dish) => string;
  past?: Dish;
  restore: () => void;
};
function MemoryControl({ tools }: { tools: KitchenTools }) {
  return (
    <div className="my-4">
      <Check checked={tools.memory} set={tools.remember}>
        Remember my demo profile, address, filters and recent chats on this device
      </Check>
      <p className="mt-2 text-xs text-muted">
        Optional. Use fictional details. Turning this off erases the saved copy. Cart and orders
        reset on reload.
      </p>
      <p role="status" className="text-sm text-orange">
        {tools.storageNotice}
      </p>
    </div>
  );
}
function Ordering({
  tools,
  thread,
  setThread,
  toggle,
  hinglish,
  orders,
  openCart,
  clearOpen,
  query,
  setQuery,
  profile,
  rules,
  cart,
  setCart,
  order,
  go,
  expired,
  setExpired,
}: {
  tools: KitchenTools;
  thread: Turn[];
  setThread: (t: Turn[]) => void;
  toggle: () => void;
  hinglish: boolean;
  orders: Order[];
  openCart: boolean;
  clearOpen: () => void;
  query: Search;
  setQuery: (query: Search) => void;
  profile: Profile | null;
  rules: Rules;
  cart: Cart;
  setCart: (cart: Cart) => void;
  order?: Order;
  go: (page: Page) => void;
  expired: boolean;
  setExpired: (expired: boolean) => void;
}) {
  const [feedback, showFeedback] = useState("");
  const [details, setDetails] = useState<Dish>();
  const [more, setMore] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pending, setPending] = useState<Search>();
  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (feedback && feedbackRef.current) {
      const r = feedbackRef.current.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight - 150)
        feedbackRef.current.scrollIntoView({ block: "center" });
    }
  }, [feedback]);
  const [question, setQuestion] = useState("");
  const [lastCommand, setCommand] = useState("");
  const logRef = useRef("");
  const resultRef = useRef<HTMLDivElement>(null);
  function setFeedback(message: string) {
    showFeedback(message);
    if (message) {
      const request = logRef.current || "Cart";
      setCommand(request);
      setThread([...thread, { request, answer: message }].slice(-30));
    }
    logRef.current = "";
  }
  const [choose, setChoose] = useState<Turn>();
  const [confirmReset, setConfirmReset] = useState(false);
  const [draft, setDraft] = useState("");
  const [overlay, setOverlay] = useState<"cart" | "filters" | null>(openCart ? "cart" : null);
  useEffect(() => {
    if (openCart) clearOpen();
  }, [openCart]);

  const [searchState, setSearchState] = useState<"idle" | "loading" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const items = dishList(cart);
  const total = cartTotal(cart);
  const count = items.reduce((sum, d) => sum + cart[d.id], 0);
  const { candidates, results } = menuSearch(query, rules);
  const blocked = candidates.flatMap((d) => dishIssues(d, rules));
  const issues = [...new Map(blocked.map((issue) => [issue.title, issue])).values()];
  const chips = [
    ...rules.diets,
    ...rules.unknown.map((u) => "Unverified · " + u),
    ...rules.allergens.map((a) => `Avoid ${a.toLowerCase()}`),
    query.budget === undefined ? "" : `${money(query.budget)} order limit`,
    query.minutes === undefined ? "" : `Within ${query.minutes} min`,
    query.spicy ? "Spicy" : "",
    query.category ?? "",
  ].filter(Boolean);
  const suggestions = hinglish
    ? ["₹250 ke andar biryani", "Jain khana", "Kuch teekha"]
    : ["Biryani under ₹250", "Jain food", "Something spicy"];
  const visits = orders.filter((o) => !o.cancelled).flatMap((o) => dishList(o.cart));
  const usual = visits
    .filter(
      (d) =>
        !dishIssues(d, rules).length &&
        (query.budget === undefined || d.price + total <= query.budget) &&
        (query.minutes === undefined || lastEta(d) <= query.minutes),
    )
    .sort((a, b) => visits.filter((d) => d === b).length - visits.filter((d) => d === a).length)[0];
  const response = rules.unsupported
    ? "I cannot verify " +
      rules.unknown.join(", ") +
      " on this demo menu. Review your restrictions."
    : hinglish
      ? results.length
        ? results.length + " options mile. Details dekhne ke liye dish chuno."
        : "Koi match nahi mila. Budget ya time badal ke dekhein?"
      : results.length
        ? "I found " +
          results.length +
          (results.length === 1 ? " dish" : " dishes") +
          ". Tap a dish for ingredients and spice level."
        : "No match yet. Would you like to change the budget or delivery time?";
  const activity = [
    [
      "search_restaurants",
      "Searched " + new Set(menu.map((d) => d.restaurant)).size + " Bengaluru kitchens",
    ],
    ["get_menu", candidates.length + " dishes considered · " + results.length + " match"],
    ["Preferences", chips.join(" · ") || "No filters"],
    ...(issues.length ? [["Excluded", issues.map((i) => i.title).join(" · ")]] : []),
    ...(count
      ? [
          [
            "add_to_cart",
            dishList(cart)
              .map((d) => cart[d.id] + " × " + d.name)
              .join(" · "),
          ],
          ["view_cart", count + " items · " + money(total)],
        ]
      : []),
    ...(order
      ? [
          ["preview_order", "Reviewed " + order.id],
          ["place_order", "Confirmed · " + money(cartTotal(order.cart))],
          [order.cancelled ? "cancel_order" : "track_order", statusOf(order)],
        ]
      : []),
  ];
  function search(next: Search, fail = false, editLimits = false) {
    next = editLimits
      ? { ...mergeSearch(query, next), budget: next.budget, minutes: next.minutes }
      : mergeSearch(query, next);
    if (!fail) setQuery(next);
    if (!pending && !fail)
      setThread(
        [...thread, { request: next.text, answer: "Demo search updated.", snapshot: next }].slice(
          -30,
        ),
      );
    setPending(next);
    setQuestion("");
    setMore(false);
    setFeedback("");
    resultRef.current?.scrollIntoView({ block: "start" });
    setChoose(undefined);
    window.clearTimeout(timer.current);
    setSearchState("loading");
    timer.current = window.setTimeout(() => {
      if (!fail) {
        setPending(undefined);
      }
      setSearchState(fail ? "failed" : "idle");
    }, 850);
  }
  function followUp(text: string, choice?: Dish) {
    if (expired || searchState === "loading") return;
    const action = intent(text);
    if (action === "cart") {
      setOverlay("cart");
      return;
    }
    if (action === "review") {
      if (!count) {
        showFeedback("Add a dish first.");
        return;
      }
      go("review");
      return;
    }
    const response = tools.ask(text, choice);
    setQuestion(action === "clarify" ? text : "");
    setChoose(response.clarify?.length ? response : undefined);
    setCommand(text);
    setHistoryOpen(false);
    setMore(false);
    if (response.edit || action === "clarify" || action === "reset") {
      showFeedback(response.answer);
      return;
    }
    showFeedback("");
    setPending(response.snapshot);
    setSearchState("loading");
    resultRef.current?.scrollIntoView({ block: "start" });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        setPending(undefined);
        setSearchState("idle");
      },
      matchMedia("(prefers-reduced-motion:reduce)").matches ? 20 : 430,
    );
  }
  function tooMuch(next: Cart) {
    const cost = cartTotal(next);
    if (query.budget === undefined || cost <= query.budget) return false;
    if (hinglish)
      setFeedback(
        "Total " +
          money(cost) +
          " hoga, budget se " +
          money(cost - query.budget) +
          " zyada. Cart wahi hai.",
      );
    else
      setFeedback(
        "That would cost " +
          money(cost) +
          ", " +
          money(cost - query.budget) +
          " over your order limit. Your cart hasn’t changed.",
      );
    return true;
  }
  function update(d: Dish, delta: number) {
    if (!logRef.current) logRef.current = (delta < 0 ? "Remove " : "Add ") + d.name;
    if (delta > 0 && tools.reason(d)) return setFeedback(tools.reason(d) + ". Cart unchanged.");
    const next = { ...cart, [d.id]: Math.max(0, (cart[d.id] ?? 0) + delta) };
    setChoose(undefined);
    if (delta > 0 && tooMuch(next)) return;
    setQuestion("");
    setCart(next);
    setFeedback(
      (next[d.id] ? next[d.id] + " × " + d.name : d.name + " removed") +
        (hinglish ? " · Ab total " : " · Cart total ") +
        money(cartTotal(next)),
    );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.trim() || expired || searchState === "loading") return;
    followUp(draft.trim());
    setDraft("");
  }
  const limit = query.budget ?? (profile?.budget ? Number(profile.budget) : undefined);
  const reply = feedback && (
    <div
      className="my-3 rounded-2xl border border-orange/30 bg-[#2e211b] p-3 text-sm leading-relaxed"
      role="status"
    >
      <p className="mb-1 flex items-center gap-2 font-bold text-orange">
        <Icon name="sparkle" size={16} /> Genie
      </p>
      {lastCommand && lastCommand !== "Cart" && (
        <p className="mb-2 text-xs text-muted">{lastCommand}</p>
      )}
      <StreamText key={feedback} text={feedback} />
      {question && (
        <div className="mt-3 flex flex-wrap gap-2">
          {["Biryani", "Healthy", "Tandoori"].map((s) => (
            <button className={ghost} key={s} onClick={() => followUp(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {choose && (
        <div className="mt-2 flex flex-wrap gap-2">
          {menu
            .filter((d) => choose.clarify?.includes(d.id))
            .map((d) => (
              <button key={d.id} className={ghost} onClick={() => followUp(choose.request, d)}>
                {d.name}
              </button>
            ))}
        </div>
      )}
      {(feedback.includes("over your order limit") || feedback.includes("budget se")) && (
        <button
          className="mt-2 block min-h-11 font-bold underline"
          onClick={() => setOverlay("filters")}
        >
          Edit order limit
        </button>
      )}
    </div>
  );
  const cartBody = (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-xs text-muted">Demo · No payment</p>
        <button
          className="min-h-11 text-sm font-bold text-orange"
          onClick={() => {
            setOverlay(null);
            go("group");
          }}
        >
          Group order ↗
        </button>
      </div>
      {limit !== undefined && (
        <div className="mb-4 rounded-xl border border-line bg-night p-3">
          <div className="flex justify-between text-xs font-semibold text-muted">
            <span>{query.budget === undefined ? "Default budget" : "Order limit"}</span>
            <span>{money(limit)}</span>
          </div>
          <div className="my-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className={total > limit ? "h-full bg-orange" : "h-full bg-lime"}
              style={{ width: Math.min(100, (total / Math.max(1, limit)) * 100) + "%" }}
            />
          </div>
          <div className="flex items-center justify-between gap-1">
            <strong className={total > limit ? "text-orange" : "text-lime"}>
              {money(Math.abs(limit - total))} {total > limit ? "over" : "left"}
            </strong>
            <button className="min-h-11 text-sm underline" onClick={() => setOverlay("filters")}>
              Edit limit
            </button>
          </div>
        </div>
      )}
      {overlay === "cart" && reply}
      {!count && (
        <div className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
          Your cart is empty. Add a dish to start your demo order.
        </div>
      )}
      <div className="space-y-4">
        {items.map((d) => (
          <div key={d.id} className="border-b border-line pb-3">
            <div className="flex items-center gap-2.5">
              <FoodImage id={d.id} label="" className="size-10 shrink-0 rounded-lg object-cover" />
              <p className="text-sm font-bold">{d.name}</p>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center rounded-xl border border-line">
                <button
                  className="grid size-11 place-items-center rounded-xl hover:bg-white/10"
                  aria-label={`Remove one ${d.name}`}
                  onClick={() => update(d, -1)}
                >
                  <Icon name="minus" size={16} />
                </button>
                <span className="min-w-4 text-center text-sm">{cart[d.id]}</span>
                <button
                  disabled={!!tools.reason(d)}
                  className="grid size-11 place-items-center rounded-xl hover:bg-white/10 disabled:opacity-50"
                  aria-label={`Add one ${d.name}`}
                  onClick={() => update(d, 1)}
                >
                  <Icon name="plus" size={16} />
                </button>
              </div>
              <span className="text-sm font-bold">{money(cart[d.id] * d.price)}</span>
            </div>
          </div>
        ))}
      </div>
      {items.map(
        (d) =>
          tools.issue(d) && (
            <div key={d.id} className="my-3">
              <Alert title={tools.issue(d)} message={d.name}>
                <button className={ghost} onClick={() => tools.removeAll(d)}>
                  Remove
                </button>
                {tools
                  .choices(d)
                  .slice(0, 2)
                  .map((a) => (
                    <button key={a.id} className={ghost} onClick={() => tools.swap(d, a)}>
                      Swap for {a.name}
                    </button>
                  ))}
              </Alert>
            </div>
          ),
      )}
      {count > 0 && (
        <p className="mt-3 text-xs text-muted">
          {orderEta(cart)} · {profile?.city || "Bengaluru"}
        </p>
      )}
      <div className="mt-5 flex justify-between font-bold">
        <span>Total</span>
        <span>{money(total)}</span>
      </div>
      {!!profile?.budget && total > Number(profile.budget) && (
        <div className="mt-3">
          <Alert
            title="Budget exceeded"
            message={`Your total is above your ${money(Number(profile.budget))} default budget.`}
          />
        </div>
      )}
      <button
        disabled={
          !count ||
          expired ||
          items.some((d) => !!tools.issue(d)) ||
          searchState === "loading" ||
          (query.budget !== undefined && total > query.budget)
        }
        onClick={() => go("review")}
        className={`${solid} mt-4 w-full`}
      >
        {hinglish ? "Order dekho" : "Review order"} <Icon name="arrow" size={17} />
      </button>
    </>
  );

  return (
    <main
      className={`${shell} grid items-start gap-4 py-6 pb-24 lg:grid-cols-[180px_minmax(0,1fr)_262px] lg:pb-10 xl:grid-cols-[205px_minmax(0,1fr)_290px]`}
    >
      <aside className={`${surface} hidden p-3 lg:block`} aria-label="Ordering sidebar">
        <Eyebrow>THE FOOD LAB</Eyebrow>
        <nav aria-label="Ordering navigation" className="mt-4 grid gap-2">
          <button
            onClick={() => {
              search(parse(example));
              setDraft("");
            }}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-orange/40 bg-orange/10 px-2.5 text-left text-sm font-bold text-orange"
          >
            <Icon name="chat" size={17} /> Sample chat
          </button>
          <button
            onClick={() => setOverlay("filters")}
            className="flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-left text-sm font-bold text-muted hover:bg-white/5"
          >
            <Icon name="sliders" size={17} /> Search limits
          </button>
          <button
            onClick={() => go("profile")}
            className="flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-left text-sm font-bold text-muted hover:bg-white/5"
          >
            <Icon name="leaf" size={17} /> Food profile
          </button>
          <button className={ghost} onClick={() => go("discover")}>
            Browse kitchens
          </button>
          <button className={ghost} onClick={() => go("group")}>
            Group order
          </button>
        </nav>
        <div className="mt-5 border-t border-line pt-4">
          <Eyebrow>Recent requests</Eyebrow>
          {thread
            .filter((t) => t.snapshot)
            .slice(-4)
            .reverse()
            .map((t, i) => (
              <button
                key={i}
                className="block min-h-11 w-full truncate text-left text-sm text-muted hover:text-orange"
                onClick={() => followUp(t.request)}
              >
                {t.request}
              </button>
            ))}
          {!thread.length && (
            <p className="mt-2 text-sm text-muted">Your searches will appear here.</p>
          )}
        </div>
      </aside>
      <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
          <div>
            <Eyebrow>ORDER DEMO</Eyebrow>
            <h1
              data-page-title
              tabIndex={-1}
              className="mt-1 font-display text-3xl font-bold tracking-[-.055em] sm:text-4xl"
            >
              {hinglish ? "Genie se baat karo" : "Chat with Genie"}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className={ghost}
              aria-label="Switch chat language"
              aria-pressed={hinglish}
              onClick={toggle}
            >
              <span className={hinglish ? "text-muted" : "text-orange"}>EN</span> /{" "}
              <span className={hinglish ? "text-orange" : "text-muted"}>Hinglish</span>
            </button>
            <button
              className={ghost}
              aria-label="Conversation history"
              onClick={() => setHistoryOpen(true)}
            >
              <Icon name="clock" size={17} />
              {thread.length || ""}
            </button>
            <button
              onClick={() => setOverlay("filters")}
              className={ghost + " lg:!hidden"}
              aria-label="Search limits"
            >
              <Icon name="sliders" size={17} />
            </button>
          </div>
        </div>
        {order && !order.cancelled && order.stage < 4 && (
          <div className="mt-4">
            <ChatUpdates order={order} action={() => go("tracking")} />
          </div>
        )}
        <div ref={resultRef} className="scroll-mt-6" />
        <div className="mt-5 flex justify-end">
          <p className="max-w-[90%] rounded-2xl rounded-tr-sm border border-[#67412e] bg-[#2e211b] p-3 text-sm break-words sm:p-4">
            {pending?.text ?? query.text}
          </p>
        </div>
        {!!chips.length && (
          <ul aria-label="Active preferences" className="mt-3 flex flex-wrap justify-end gap-1.5">
            {chips.map((chip) => (
              <li
                key={chip}
                className="rounded-full border border-[#454d2a] bg-[#222619] px-2.5 py-1 text-xs font-bold text-lime"
              >
                {chip}
              </li>
            ))}
          </ul>
        )}
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2 justify-end mt-3">
            <button
              className={ghost}
              onClick={() => followUp("Reset search")}
              disabled={searchState === "loading"}
            >
              Reset search limits
            </button>
            <button
              className={ghost}
              onClick={() => setConfirmReset(true)}
              disabled={searchState === "loading"}
            >
              Review restrictions
            </button>
          </div>
        )}
        {confirmReset && (
          <Modal title="Review restrictions" onClose={() => setConfirmReset(false)}>
            <p>
              Clearing this request removes its diet, allergen and search filters. Saved profile
              rules still apply.
            </p>
            <p className="my-3 text-muted">
              Request ·{" "}
              {[...query.carried, query.diet, ...query.allergens, ...query.unknown]
                .filter(Boolean)
                .join(", ") || "No dietary filters"}
            </p>
            <p className="my-3 text-muted">
              Profile ·{" "}
              {[profile?.diet, ...(profile?.allergens || [])].filter(Boolean).join(", ") ||
                "No saved rules"}
            </p>
            <button
              className={solid}
              onClick={() => {
                tools.clear();
                setConfirmReset(false);
                showFeedback("");
                setChoose(undefined);
              }}
            >
              Clear request restrictions
            </button>
            <button className={ghost} onClick={() => setConfirmReset(false)}>
              Keep restrictions
            </button>
          </Modal>
        )}
        {expired ? (
          <div className="mt-4">
            <Alert
              title="Demo session expired"
              message="Your cart and preferences are still here. Resume the demo to continue; no sign-in is needed."
            >
              <button className={ghost} onClick={() => setExpired(false)}>
                Resume demo session
              </button>
            </Alert>
          </div>
        ) : searchState === "loading" ? (
          <div role="status" className="mt-5">
            <Loading label={hinglish ? "Dhoondh raha hoon…" : "Checking menus and preferences…"} />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="loading-tw h-48 rounded-2xl" />
              <div className="loading-tw h-48 rounded-2xl" />
            </div>
          </div>
        ) : searchState === "failed" ? (
          <div className="mt-4">
            <Alert
              title="Genie couldn’t load results"
              message="This is a simulated network or AI failure. Your restrictions and cart have not changed."
            >
              <button className={ghost} onClick={() => search(pending ?? query)}>
                Retry search
              </button>
            </Alert>
          </div>
        ) : (
          <>
            <div className="mt-5 flex items-start gap-3" role="status">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-orange text-night">
                <Icon name="sparkle" size={21} />
              </span>
              <div>
                <strong>Genie</strong>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  <StreamText key={query.text + response} text={response} />
                </p>
              </div>
            </div>
            <details className={surface + " mt-4 text-sm"}>
              <summary className="min-h-11 rounded-xl px-4 py-3 font-bold">
                Genie activity · simulated
              </summary>
              <ol className="mx-5 mb-4 border-l border-line">
                {activity.map(([label, body]) => (
                  <li key={label} className="relative pl-4 pb-3">
                    <span className="absolute top-1 -left-1 size-2 rounded-full bg-lime" />
                    <strong>{label}</strong>
                    <p className="mt-1 text-muted">{body}</p>
                  </li>
                ))}
              </ol>
              <p className="border-t border-line p-3 text-xs text-muted">
                Sample ingredients only. Cross-contact is unknown.
              </p>
            </details>
            {results.length > 0 ? (
              <div
                className={
                  results.length === 1
                    ? "mt-4 grid max-w-sm"
                    : "mt-4 grid grid-cols-1 gap-3 min-[460px]:grid-cols-2"
                }
              >
                {results.slice(0, more ? results.length : 4).map((d) => (
                  <DishCard
                    key={d.id}
                    dish={d}
                    details={() => setDetails(d)}
                    add={() => update(d, 1)}
                  />
                ))}
                {results.length > 4 && (
                  <button className={ghost + " col-span-full"} onClick={() => setMore(!more)}>
                    {more ? "Show fewer" : "See all " + results.length + " dishes"}
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-4">
                <Alert
                  title="No matching food"
                  message="Adjust price or delivery time to search again. Your diet and allergen restrictions will stay in place."
                >
                  <button className={ghost} onClick={() => setOverlay("filters")}>
                    Adjust search limits
                  </button>
                </Alert>
              </div>
            )}
            {!!issues.length &&
              (results.length ? (
                <details className={`${surface} mt-4 text-sm`}>
                  <summary className="min-h-11 rounded-xl px-4 py-3 font-bold">
                    Why some dishes were excluded
                  </summary>
                  <div className="grid gap-2 p-3 pt-0">
                    {issues.map((i) => (
                      <Alert key={i.title} {...i} />
                    ))}
                  </div>
                </details>
              ) : (
                <div className="mt-3 grid gap-2">
                  {issues.map((i) => (
                    <Alert key={i.title} {...i} />
                  ))}
                </div>
              ))}
          </>
        )}
        <div className="mt-4">
          <ContextPicks hinglish={hinglish} onSearch={followUp} />
        </div>
        {usual && (
          <button
            className={
              surface + " mt-3 flex w-full items-center gap-3 p-3 text-left hover:border-orange"
            }
            onClick={() => setDetails(usual)}
          >
            <FoodImage id={usual.id} label="" className="size-12 rounded-xl object-cover" />
            <span className="flex-1">
              <span className="block text-xs font-bold text-lime">
                {hinglish ? "Phir se?" : "From your orders"} ·{" "}
                {visits.filter((d) => d.id === usual.id).length}×
              </span>
              {usual.name}
            </span>
            <span>{money(usual.price)}</span>
            <Icon name="arrow" />
          </button>
        )}
        {overlay !== "cart" && <div ref={feedbackRef}>{reply}</div>}
        {details && (
          <DishDetails
            dish={details}
            onClose={() => setDetails(undefined)}
            onAdd={(d) => update(d, 1)}
            reason={tools.reason(details)}
          />
        )}
        {historyOpen && (
          <Modal title="Conversation history" onClose={() => setHistoryOpen(false)}>
            <p className="text-sm text-muted">
              Tap a past search to run it again with your current preferences.
            </p>
            <ol className="my-4 space-y-3">
              {[...thread].reverse().map((t, i) => (
                <li className="rounded-xl border border-line p-3 text-sm" key={i}>
                  {t.snapshot && !t.edit ? (
                    <button
                      className="min-h-11 text-left font-bold text-orange"
                      onClick={() => {
                        setHistoryOpen(false);
                        followUp(t.request);
                      }}
                    >
                      {t.request} ↗
                    </button>
                  ) : (
                    <strong>{t.request}</strong>
                  )}
                  <p className="mt-1 text-muted">{t.answer}</p>
                </li>
              ))}
            </ol>
            <button
              className={ghost}
              onClick={() => {
                setThread([]);
                setHistoryOpen(false);
              }}
            >
              Clear past turns
            </button>
            <MemoryControl tools={tools} />
          </Modal>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          {(count
            ? hinglish
              ? ["Do kar do", "Kam teekha"]
              : ["Make it two", "Swap for something less spicy"]
            : suggestions
          ).map((s) => (
            <button
              disabled={expired || searchState === "loading"}
              key={s}
              className={ghost}
              onClick={() => followUp(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <div
          className={
            surface +
            " sticky bottom-[77px] z-[5] mt-4 flex items-center gap-1 p-2 shadow-lg lg:bottom-4"
          }
        >
          {!expired && <Voice hinglish={hinglish} onText={followUp} reply={feedback || response} />}
          <form className="flex min-w-0 flex-1 items-center gap-2" onSubmit={submit}>
            <input
              aria-label="Message Genie"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-h-11 min-w-0 flex-1 rounded-lg px-2 text-base placeholder:text-muted"
              placeholder={hinglish ? "Kya khaoge?" : "Ask Genie…"}
            />
            <button
              className={`${solid} min-h-11 min-w-11 px-3`}
              disabled={!draft.trim() || expired || searchState === "loading"}
              aria-label="Send message"
            >
              <Icon name="arrow" size={20} />
            </button>
          </form>
        </div>
        <p className="mt-2 text-xs text-muted">
          {hinglish
            ? "“₹300 ke andar kuch teekha” ya “Do kar do” try karo."
            : "Try “Something”, “Make it two” or “Biryani under ₹300”."}{" "}
          · Preset demo replies
        </p>
        <details className={`${surface} mt-5 text-sm`}>
          <summary className="min-h-11 rounded-xl px-4 py-3 font-bold">Try an error state</summary>
          <div className="flex flex-wrap gap-2 p-3 pt-0">
            {[
              ...(items.length
                ? [["Sell out first cart item", () => tools.toggleStock(items[0].id)]]
                : []),
              ...(tools.stock.length ? [["Restore all items", tools.restore]] : []),
              ["No results", () => search({ ...query, budget: 10 })],
              [
                "Allergen conflict",
                () => search({ ...parse("Samosas, no peanuts."), dish: "samosa" }),
              ],
              [
                "Diet conflict",
                () => search({ ...parse("Jain fiery paneer biryani."), dish: "biryani" }),
              ],
              [
                "Missing allergen info",
                () => search({ ...parse("Show me warm gulab jamun."), dish: "dessert" }),
              ],
              [
                "Restaurant closed",
                () => search({ ...parse("Show me smoky butter paneer."), dish: "curry" }),
              ],
              ["Network failure", () => search(query, true)],
              ["Expired session", () => setExpired(true)],
            ].map(([label, action]) => (
              <button
                className={ghost}
                key={String(label)}
                disabled={expired}
                onClick={action as () => void}
              >
                {label as string}
              </button>
            ))}
          </div>
        </details>
      </section>
      <aside
        aria-label="Live demo cart"
        className={`${surface} sticky top-3 hidden max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-4 lg:block`}
      >
        <h2 className="mb-2 flex items-center gap-2 font-display text-xl font-bold">
          <Icon name="bag" className="text-orange" /> Your cart{" "}
          <span className="ml-auto rounded-full bg-[#2c301e] px-2 py-1 text-xs text-lime">
            {count}
          </span>
        </h2>
        {cartBody}
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-night p-3 lg:hidden">
        <button className={`${solid} w-full !justify-between`} onClick={() => setOverlay("cart")}>
          <span className="flex items-center gap-2">
            <Icon name="bag" size={18} /> View cart · {count} {count === 1 ? "item" : "items"}
          </span>
          <span>{money(total)}</span>
        </button>
      </div>

      {overlay === "cart" && (
        <Modal title={`Your cart (${count})`} drawer onClose={() => setOverlay(null)}>
          {cartBody}
        </Modal>
      )}
      {overlay === "filters" && (
        <Modal title="Adjust search limits" onClose={() => setOverlay(null)}>
          <p className="mb-4 text-sm text-muted">
            Change price or delivery time for this search. Your diet and allergen restrictions won’t
            change.
          </p>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const amount = data.get("budget");
              const speed = data.get("minutes");
              search(
                {
                  ...query,
                  budget: amount ? Number(amount) : undefined,
                  minutes: speed ? Number(speed) : undefined,
                },
                false,
                true,
              );
              setOverlay(null);
            }}
          >
            <label className="grid gap-2 text-sm">
              Maximum order total (₹)
              <input
                name="budget"
                type="number"
                min="0"
                max="100000"
                step="1"
                defaultValue={query.budget}
                placeholder="No limit"
                className={field}
              />
            </label>
            <label className="grid gap-2 text-sm">
              Maximum delivery time (minutes)
              <input
                name="minutes"
                type="number"
                min="1"
                max="180"
                step="1"
                defaultValue={query.minutes}
                placeholder="No limit"
                className={field}
              />
            </label>
            <button className={`${solid} mt-2`} disabled={expired}>
              Search again
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}

const pages = [
  "home",
  "discover",
  "profile",
  "order",
  "review",
  "tracking",
  "history",
  "group",
] as const;
export type Page = (typeof pages)[number];
const getPage = (): Page => pages.find((p) => "#" + p === location.hash.split("?")[0]) ?? "home";

function Alert({ title, message, children }: Issue & { children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-orange/35 bg-orange/10 p-3">
      <Icon name="shield" size={19} className="mt-0.5 shrink-0 text-orange" />
      <div className="min-w-0">
        <p className="text-sm font-bold">{title}</p>
        <p className="mt-1 text-sm leading-relaxed wrap-break-word text-muted">{message}</p>
        {children && <div className="mt-3">{children}</div>}
      </div>
    </div>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div className={`${surface} flex items-center gap-3 p-4 text-sm`} role="status">
      <span className="size-4 rounded-full border-2 border-line border-t-lime motion-safe:animate-spin" />
      {label}
    </div>
  );
}

function PageIntro({ label, title, copy }: { label: string; title: string; copy: string }) {
  return (
    <div className="mb-6">
      <Eyebrow>{label}</Eyebrow>
      <h1
        data-page-title
        tabIndex={-1}
        className="mt-2 font-display text-4xl font-bold leading-none tracking-[-.06em] sm:text-6xl"
      >
        {title}
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">{copy}</p>
    </div>
  );
}

function ProfilePage({
  tools,
  saved,
  save,
  next,
  returning,
}: {
  tools: KitchenTools;
  saved: Profile | null;
  save: (profile: Profile) => void;
  next: () => void;
  returning: boolean;
}) {
  const [form, setForm] = useState<Profile>(saved ?? emptyProfile);
  const [custom, setCustom] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof Profile, string>>>({});
  const [state, setState] = useState<"idle" | "saving" | "saved">(saved ? "saved" : "idle");
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function change<K extends keyof Profile>(key: K, value: Profile[K]) {
    setForm((p) => ({ ...p, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setState("idle");
  }
  function addAllergen() {
    const value = custom.trim();
    if (!value) return;
    if (!form.allergens.some((a) => a.toLowerCase() === value.toLowerCase()))
      change("allergens", [...form.allergens, value]);
    setCustom("");
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const invalid: typeof errors = {};
    if (!form.name.trim()) invalid.name = "Enter a name for the demo.";
    if (!form.address.trim()) invalid.address = "Enter a sample delivery address.";
    if (!form.city.trim()) invalid.city = "Enter a city.";
    if (!form.diet) invalid.diet = "Choose one diet option.";
    if (
      form.budget &&
      (!/^\d+$/.test(form.budget) || Number(form.budget) < 1 || Number(form.budget) > 100000)
    )
      invalid.budget = "Enter a whole amount between ₹1 and ₹1,00,000, or leave it blank.";
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      const key = Object.keys(invalid)[0];
      formRef.current?.querySelector<HTMLElement>(`[name="${key}"]`)?.focus();
      return;
    }
    const item = custom.trim();
    const nextProfile = {
      ...form,
      name: form.name.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      allergens:
        item && !form.allergens.some((a) => a.toLowerCase() === item.toLowerCase())
          ? [...form.allergens, item]
          : form.allergens,
    };
    setState("saving");
    timer.current = window.setTimeout(() => {
      save(nextProfile);
      setForm(nextProfile);
      setCustom("");
      setState("saved");
    }, 500);
  }
  const error = (key: keyof Profile) =>
    errors[key] && (
      <span id={`${key}-error`} className="text-sm font-medium text-orange">
        {errors[key]}
      </span>
    );
  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <PageIntro
        label="01 / FOOD PROFILE"
        title="Make it yours."
        copy="Give Genie the details that matter, from the sample delivery address to what you want left off the menu."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <form
          ref={formRef}
          noValidate
          onSubmit={submit}
          className={`${surface} p-4 sm:p-6`}
          aria-busy={state === "saving"}
        >
          <fieldset disabled={state === "saving"} className="min-w-0">
            <legend className="sr-only">Profile setup</legend>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">Your details</h2>
              <button
                type="button"
                className={ghost}
                onClick={() => {
                  setForm((p) => ({
                    ...p,
                    name: p.name || "Aarav",
                    address: p.address || "12 Sample Lane, Indiranagar",
                    city: p.city || "Bengaluru",
                    diet: p.diet || "Vegetarian",
                    budget: p.budget || "600",
                  }));
                  setErrors({});
                  setState("idle");
                }}
              >
                Fill sample details
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ["name", "Name", "e.g. Aarav"],
                ["city", "City", "e.g. Bengaluru"],
              ].map(([key, label, placeholder]) => {
                const k = key as "name" | "city";
                return (
                  <label key={key} className="grid gap-2 text-sm font-semibold">
                    {label}
                    <input
                      name={key}
                      className={field}
                      required
                      maxLength={80}
                      value={form[k]}
                      onChange={(e) => change(k, e.target.value)}
                      aria-invalid={!!errors[k]}
                      aria-describedby={errors[k] ? `${key}-error` : undefined}
                      placeholder={placeholder}
                    />
                    {error(k)}
                  </label>
                );
              })}
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">
                Delivery address
                <textarea
                  name="address"
                  className={`${field} min-h-20 resize-y`}
                  required
                  maxLength={260}
                  value={form.address}
                  onChange={(e) => change("address", e.target.value)}
                  aria-invalid={!!errors.address}
                  aria-describedby={errors.address ? "address-error" : undefined}
                  placeholder="Flat or house number, street, neighbourhood"
                />
                {error("address")}
              </label>
            </div>
            <fieldset
              className="mt-6 min-w-0"
              aria-describedby={errors.diet ? "diet-error" : undefined}
            >
              <legend className="mb-2 font-display text-xl font-bold">Diet</legend>
              <div className="grid grid-cols-2 gap-2">
                {diets.map((diet) => (
                  <label
                    key={diet}
                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-2.5 text-sm font-semibold ${form.diet === diet ? "border-lime/50 bg-lime/10 text-lime" : "border-line"}`}
                  >
                    <input
                      name="diet"
                      type="radio"
                      required
                      className="size-4 shrink-0 accent-lime"
                      checked={form.diet === diet}
                      onChange={() => change("diet", diet)}
                    />
                    {diet}
                  </label>
                ))}
              </div>
              {error("diet")}
            </fieldset>
            <div className="mt-6">
              <h2 className="font-display text-xl font-bold">Allergens to avoid</h2>
              <p className="mt-1 text-sm text-muted">
                These selections filter fictional ingredient data. They never verify allergy safety.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  ...commonAllergens,
                  ...form.allergens.filter(
                    (a) => !commonAllergens.some((b) => b.toLowerCase() === a.toLowerCase()),
                  ),
                ].map((a) => {
                  const selected = form.allergens.some((b) => a.toLowerCase() === b.toLowerCase());
                  return (
                    <button
                      type="button"
                      key={a}
                      aria-pressed={selected}
                      onClick={() =>
                        change(
                          "allergens",
                          selected
                            ? form.allergens.filter((b) => b.toLowerCase() !== a.toLowerCase())
                            : [...form.allergens, a],
                        )
                      }
                      className={`${ghost} rounded-full ${selected ? "border-lime/50 bg-lime/10 text-lime" : ""}`}
                    >
                      <Icon name={selected ? "check" : "plus"} size={16} />
                      {a}
                    </button>
                  );
                })}
              </div>
              <label htmlFor="custom-allergen" className="mt-4 block text-sm font-semibold">
                Custom allergen
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="custom-allergen"
                  maxLength={60}
                  className={`${field} min-w-0`}
                  placeholder="e.g. mustard"
                  value={custom}
                  onChange={(e) => {
                    setCustom(e.target.value);
                    setState("idle");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addAllergen();
                    }
                  }}
                />
                <button
                  type="button"
                  className={ghost}
                  disabled={!custom.trim()}
                  onClick={addAllergen}
                >
                  Add
                </button>
              </div>
            </div>
            <div className="mt-6 grid gap-2 text-sm">
              <label htmlFor="default-budget" className="font-semibold">
                Default order budget (₹)
              </label>
              <input
                id="default-budget"
                name="budget"
                inputMode="numeric"
                maxLength={6}
                className={field}
                value={form.budget}
                onChange={(e) => change("budget", e.target.value)}
                aria-invalid={!!errors.budget}
                aria-describedby={errors.budget ? "budget-error" : "budget-help"}
                placeholder="Optional, e.g. 600"
              />
              {error("budget")}
              <span id="budget-help" className="text-muted">
                Genie will flag totals over this amount before confirmation.
              </span>
            </div>
          </fieldset>
          {Object.keys(errors).some((k) => errors[k as keyof Profile]) && (
            <p role="alert" className="mt-4 text-sm font-bold text-orange">
              Check the highlighted fields before saving.
            </p>
          )}
          {state === "saving" && (
            <div className="mt-4">
              <Loading label="Saving demo profile…" />
            </div>
          )}
          {state === "saved" && (
            <p role="status" className="mt-4 flex items-center gap-2 text-sm font-bold text-lime">
              <Icon name="check" size={18} /> Profile saved for this session.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button className={solid} disabled={state === "saving"}>
              {state === "saving" ? "Saving…" : "Save profile"}
            </button>
            {state === "saved" && (
              <button type="button" onClick={next} className={ghost}>
                {returning ? "Return to review" : "Continue to Genie"}{" "}
                <Icon name="arrow" size={18} />
              </button>
            )}
          </div>
        </form>
        <aside className={`${surface} overflow-hidden`}>
          <FoodImage
            id="genie"
            label="The orange Genie with a bowl of biryani"
            className="aspect-video w-full border-b border-line object-cover object-center"
          />
          <div className="p-5">
            <Eyebrow>PROFILE PREVIEW</Eyebrow>
            <h2 className="mt-2 font-display text-2xl font-bold wrap-break-word">
              {form.name.trim() || "No name yet"}
            </h2>
            <dl className="mt-4 space-y-4 text-sm">
              {[
                [
                  "pin",
                  "Delivery",
                  form.address || form.city
                    ? [form.address, form.city].filter(Boolean).join(", ")
                    : "No address added",
                ],
                ["leaf", "Diet", form.diet || "No diet selected"],
                ["shield", "Allergens", form.allergens.join(", ") || "None listed"],
                [
                  "wallet",
                  "Default budget",
                  /^\d+$/.test(form.budget) ? money(Number(form.budget)) : "No budget set",
                ],
              ].map(([icon, label, value]) => (
                <div className="flex items-start gap-3" key={label}>
                  <Icon name={icon} size={18} className="mt-0.5 shrink-0 text-orange" />
                  <div className="min-w-0">
                    <dt className="font-bold">{label}</dt>
                    <dd className="mt-0.5 wrap-break-word text-muted">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
            <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
              Use fictional details. Choose whether this profile stays on this device.
            </p>
            <MemoryControl tools={tools} />
          </div>
        </aside>
      </div>
    </main>
  );
}

function OrderItems({ cart }: { cart: Cart }) {
  return (
    <ul className="divide-y divide-line">
      {dishList(cart).map((d) => (
        <li className="flex items-center gap-3 py-3" key={d.id}>
          <FoodImage id={d.id} label="" className="size-12 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{d.name}</p>
            <p className="mt-0.5 text-sm text-muted">{d.restaurant}</p>
            <p className="mt-0.5 text-sm text-muted">
              {cart[d.id]} × {money(d.price)}
            </p>
          </div>
          <strong className="text-sm">{money(d.price * cart[d.id])}</strong>
        </li>
      ))}
    </ul>
  );
}

function Delivery({ profile, rules, cart }: { profile: Profile | null; rules: Rules; cart: Cart }) {
  return (
    <dl className="grid gap-4 text-sm">
      <div className="flex items-start gap-3">
        <Icon name="pin" size={18} className="mt-0.5 shrink-0 text-orange" />
        <div className="min-w-0">
          <dt className="font-bold">Delivery address</dt>
          <dd className="mt-1 wrap-break-word text-muted">
            {profile
              ? `${profile.name} · ${profile.address}, ${profile.city}`
              : "No sample address saved"}
          </dd>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <Icon name="clock" size={18} className="mt-0.5 shrink-0 text-orange" />
        <div>
          <dt className="font-bold">Estimated delivery</dt>
          <dd className="mt-1 text-muted">{orderEta(cart)} · mock estimate</dd>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <Icon name="leaf" size={18} className="mt-0.5 shrink-0 text-orange" />
        <div>
          <dt className="font-bold">Diet</dt>
          <dd className="mt-1 text-muted">{rules.diets.join(" · ") || "No diet requested"}</dd>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <Icon name="shield" size={18} className="mt-0.5 shrink-0 text-orange" />
        <div className="min-w-0">
          <dt className="font-bold">Allergens to avoid</dt>
          <dd className="mt-1 wrap-break-word text-muted">
            {rules.allergens.join(", ") || "None listed"}. Filters use sample menu tags only.
            Allergy safety is unverified.
          </dd>
        </div>
      </div>
    </dl>
  );
}

function ReviewPage({
  cart,
  profile,
  rules,
  expired,
  resume,
  edit,
  setup,
  place,
}: {
  cart: Cart;
  profile: Profile | null;
  rules: Rules;
  expired: boolean;
  resume: () => void;
  edit: () => void;
  setup: () => void;
  place: () => void;
}) {
  const [checked, setChecked] = useState(false);
  const [highChecked, setHighChecked] = useState(false);
  const [budgetChecked, setBudgetChecked] = useState(false);
  const total = cartTotal(cart);
  const overBudget = Boolean(profile?.budget && total > Number(profile.budget));
  const highValue = total > 2000;
  const issues = dishList(cart).flatMap((d) => dishIssues(d, rules));
  if (rules.limit !== undefined && total > rules.limit)
    issues.push({
      title: "Over your order limit",
      message:
        "Your limit is " + money(rules.limit) + ". Edit the cart or adjust your limit in Genie.",
    });
  const acknowledged = checked && (!overBudget || budgetChecked) && (!highValue || highChecked);
  const canPlace = !!profile && acknowledged && !issues.length && !expired && total > 0;
  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <PageIntro
        label="03 / CHECKOUT"
        title="Review your order."
        copy="Check the items, address and total before confirming. Changing the cart clears all confirmations."
      />
      {!total ? (
        <Alert title="Your cart is empty" message="Add a dish in Genie before reviewing an order.">
          <button className={ghost} onClick={edit}>
            Back to Genie
          </button>
        </Alert>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <section className={`${surface} p-4 sm:p-6`}>
            <Eyebrow>YOUR CART</Eyebrow>
            <h2 className="mt-2 font-display text-2xl font-bold">{restaurantNames(cart)}</h2>
            <div className="mt-3">
              <OrderItems cart={cart} />
            </div>
            <button onClick={edit} className={`${ghost} mt-4`}>
              Edit cart
            </button>
          </section>
          <section className={`${surface} p-4 sm:p-6`}>
            <Eyebrow>DELIVERY & TOTAL</Eyebrow>
            <div className="my-4">
              <Delivery profile={profile} rules={rules} cart={cart} />
            </div>
            {!profile && (
              <Alert
                title="Add a demo address"
                message="Save a profile with a fictional street address and city to continue."
              >
                <button onClick={setup} className={ghost}>
                  Set up profile
                </button>
              </Alert>
            )}
            <div className="grid gap-2">
              {issues.map((issue, i) => (
                <Alert key={`${issue.title}-${i}`} {...issue} />
              ))}
            </div>
            <div className="mt-4 space-y-2 border-y border-line py-4">
              <p className="flex justify-between text-sm text-muted">
                <span>Subtotal</span>
                <span>{money(total)}</span>
              </p>
              <p className="flex justify-between text-sm text-muted">
                <span>Demo delivery fee</span>
                <span>₹0</span>
              </p>
              <p className="flex justify-between font-display text-2xl font-bold">
                <span>Total</span>
                <span>{money(total)}</span>
              </p>
            </div>
            <div className="mt-4 grid gap-3">
              {expired && (
                <Alert
                  title="Demo session expired"
                  message="Resume the demo and review again. Your cart is unchanged."
                >
                  <button className={ghost} onClick={resume}>
                    Resume demo session
                  </button>
                </Alert>
              )}
              {overBudget && (
                <Alert
                  title="Budget exceeded"
                  message={`Your total exceeds your ${money(Number(profile?.budget))} default budget. Edit the cart or acknowledge the difference.`}
                >
                  <Check checked={budgetChecked} set={setBudgetChecked}>
                    Continue above my budget
                  </Check>
                </Alert>
              )}
              {highValue && (
                <Alert
                  title="Order above ₹2,000"
                  message={`This ${money(total)} demo total requires an extra confirmation.`}
                >
                  <Check checked={highChecked} set={setHighChecked}>
                    I confirm the higher demo total
                  </Check>
                </Alert>
              )}
              <Check checked={checked} set={setChecked}>
                I’ve reviewed this cart and understand no real order, payment, or delivery will
                occur.
              </Check>
              <button disabled={!canPlace} className={solid} onClick={place}>
                Yes, confirm order <Icon name="check" size={18} />
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function Check({
  checked,
  set,
  children,
}: {
  checked: boolean;
  set: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input
        className="size-5 shrink-0 accent-orange"
        type="checkbox"
        checked={checked}
        onChange={(e) => set(e.target.checked)}
      />
      {children}
    </label>
  );
}

function ChatUpdates({ order, action }: { order: Order; action?: () => void }) {
  const updates = stages
    .slice(0, order.stage + 1)
    .map((stage, i) => ({ title: stage, copy: stageCopy[i] }));
  if (order.cancelled)
    updates.push({
      title: "Cancelled",
      copy: "The simulation has stopped. No real order or payment was made.",
    });
  return (
    <section className={`${surface} p-4`} aria-label="Genie order updates">
      <div className="flex items-center gap-2 font-display text-lg font-bold">
        <Icon name="sparkle" size={19} className="text-orange" /> Genie updates
      </div>
      <p className="mt-1 text-sm text-muted">{order.id} · simulated chat messages</p>
      <ol
        role="log"
        aria-label="Simulated order messages"
        className="mt-3 grid max-h-52 gap-2 overflow-auto"
      >
        {[...updates].reverse().map((u) => (
          <li
            className="rounded-xl rounded-tl-sm border border-line bg-night p-3 text-sm"
            key={u.title}
          >
            <strong>{u.title}</strong>
            <p className="mt-0.5 text-muted">{u.copy}</p>
          </li>
        ))}
      </ol>
      {action && (
        <button className={`${ghost} mt-3`} onClick={action}>
          Track demo order <Icon name="arrow" size={16} />
        </button>
      )}
    </section>
  );
}

function Tracking({
  order,
  advance,
  cancel,
  go,
}: {
  order?: Order;
  advance: () => void;
  cancel: () => void;
  go: (page: Page) => void;
}) {
  const [ask, setAsk] = useState(false);
  const cancellable = !!order && !order.cancelled && order.stage < 2;
  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <PageIntro
        label="04 / ORDER TRACKING"
        title="Track your order."
        copy="Follow the simulated delivery from placement to doorstep. These updates are generated in the browser."
      />
      {!order ? (
        <Alert
          title="No order to track"
          message="Confirm a demo order first, or open an order from history."
        >
          <button className={ghost} onClick={() => go("order")}>
            Go to Genie
          </button>
        </Alert>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <section className={`${surface} p-4 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Eyebrow>{order.id}</Eyebrow>
              <span className={chip}>{statusOf(order)}</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold">{restaurantNames(order.cart)}</h2>
            {order.cancelled && (
              <div className="mt-4">
                <Alert
                  title="Demo order cancelled"
                  message="The timeline stopped at the last simulated status."
                />
              </div>
            )}
            {!order.cancelled && <Journey stage={order.stage} />}
            <ol aria-label="Delivery progress" className="mt-6">
              {stages.map((stage, i) => (
                <li
                  key={stage}
                  aria-current={i === order.stage && !order.cancelled ? "step" : undefined}
                  className="relative flex min-h-15 items-start gap-3 pb-4"
                >
                  {i < stages.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-9 bottom-0 left-[17px] w-px ${i < order.stage ? "bg-lime/50" : "bg-line"}`}
                    />
                  )}
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full border text-sm font-bold ${i < order.stage ? "border-lime/50 bg-lime/10 text-lime" : i === order.stage && !order.cancelled ? "border-orange bg-orange text-night" : "border-line bg-night text-muted"}`}
                  >
                    {i < order.stage ? <Icon name="check" size={16} /> : i + 1}
                  </span>
                  <div>
                    <p className={`text-sm font-bold ${i > order.stage ? "text-muted" : ""}`}>
                      {stage}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {i <= order.stage ? stageCopy[i] : "Pending"}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              {!order.cancelled && order.stage < stages.length - 1 && (
                <button className={ghost} onClick={advance}>
                  Advance demo status
                </button>
              )}
              {cancellable && (
                <button className={`${ghost} text-orange`} onClick={() => setAsk(true)}>
                  Cancel order
                </button>
              )}
              <button className={ghost} onClick={() => go("history")}>
                Order history <Icon name="arrow" size={16} />
              </button>
            </div>
          </section>
          <div className="grid gap-4">
            <ChatUpdates order={order} />
            <section className={`${surface} p-4 sm:p-5`}>
              <h2 className="font-display text-xl font-bold">Order summary</h2>
              <OrderItems cart={order.cart} />
              <p className="flex justify-between border-t border-line pt-3 font-bold">
                <span>Demo total</span>
                <span>{money(cartTotal(order.cart))}</span>
              </p>
            </section>
          </div>
        </div>
      )}
      {ask && (
        <Modal title="Cancel this demo order?" onClose={() => setAsk(false)}>
          <p className="text-sm text-muted">
            {cancellable
              ? "This stops the simulation and keeps a cancelled entry in order history."
              : "The order has already moved to preparation or later and can no longer be cancelled."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={ghost} onClick={() => setAsk(false)}>
              Close
            </button>
            {cancellable && (
              <button
                className={solid}
                onClick={() => {
                  cancel();
                  setAsk(false);
                }}
              >
                Cancel demo order
              </button>
            )}
          </div>
        </Modal>
      )}
    </main>
  );
}

function History({
  orders,
  view,
  reorder,
  go,
  conflict,
}: {
  conflict: (order: Order) => string;
  orders: Order[];
  view: (id: string) => void;
  reorder: (order: Order) => void;
  go: (page: Page) => void;
}) {
  return (
    <main className={`${shell} py-8 sm:py-12`}>
      <PageIntro
        label="05 / ORDER HISTORY"
        title="Past cravings."
        copy="See your demo orders from this session. Review the items and total again before confirming a repeat order."
      />
      {!orders.length ? (
        <div className={`${surface} grid justify-items-start gap-3 p-6 sm:p-8`}>
          <span className="grid size-12 place-items-center rounded-xl bg-orange/10 text-orange">
            <Icon name="bag" />
          </span>
          <h2 className="font-display text-2xl font-bold">No demo orders yet</h2>
          <p className="text-sm text-muted">Your first confirmed demo order will appear here.</p>
          <button className={solid} onClick={() => go("order")}>
            Explore the mock menu <Icon name="arrow" size={18} />
          </button>
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {orders.map((order) => (
            <article key={order.id} className={`${surface} p-4 sm:p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Eyebrow>{order.id}</Eyebrow>
                <span className={chip}>{statusOf(order)}</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold">
                {restaurantNames(order.cart)}
              </h2>
              <p className="mt-2 text-sm text-muted">
                <time dateTime={new Date(order.date).toISOString()}>
                  {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(order.date)}
                </time>{" "}
                · <strong className="text-cream">{money(cartTotal(order.cart))}</strong>
              </p>
              <details className="mt-3 border-y border-line">
                <summary className="min-h-11 py-3 text-sm font-bold">Order details</summary>
                <OrderItems cart={order.cart} />
                <div className="border-t border-line py-4">
                  <Delivery profile={order.profile} rules={order.rules} cart={order.cart} />
                </div>
              </details>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className={ghost} onClick={() => view(order.id)}>
                  View tracking
                </button>
                <button
                  className={solid}
                  disabled={!!conflict(order)}
                  onClick={() => reorder(order)}
                >
                  Order again <Icon name="arrow" size={16} />
                </button>
                {conflict(order) && <p className="w-full text-sm text-orange">{conflict(order)}</p>}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

const memoryKey = "twiggy.step2.remember.v1";
function loadMemory() {
  try {
    const m = JSON.parse(localStorage.getItem(memoryKey) ?? "null");
    if (
      !m ||
      location.hash.includes("table=") ||
      !Array.isArray(m.thread) ||
      !Array.isArray(m.query?.unknown) ||
      !Array.isArray(m.query?.allergens) ||
      !Array.isArray(m.query?.carried)
    )
      return null;
    return m as { profile: Profile | null; query: Search; thread: Turn[]; hinglish: boolean };
  } catch {
    return null;
  }
}
export default function App({ live }: { live?: import("./Tour").LiveTour } = {}) {
  const [page, setPage] = useState<Page>(getPage);
  const [saved] = useState(loadMemory);
  const [memory, setMemory] = useState(!!saved);
  const [storageNotice, notice] = useState("");
  const [stock, setStock] = useState<string[]>([]);
  const [detail, setDetail] = useState<Dish>();
  const [voice, setVoice] = useState(false);
  const callback = useRef<(q: string) => void>(() => {});
  const [profile, setProfile] = useState<Profile | null>(saved?.profile ?? null);
  const [cart, setCart] = useState<Cart>({});
  const [query, setQuery] = useState<Search>(() => saved?.query ?? parse(menuPrompt));
  const [orders, setOrders] = useState<Order[]>([]);
  const [active, setActive] = useState("");
  const [expired, setExpired] = useState(false);
  const [backToReview, setBackToReview] = useState(false);
  const order = orders.find((o) => o.id === active) ?? orders[0];
  const rules = restrictions(profile, query, stock);
  const quantity = dishList(cart).reduce((n, d) => n + cart[d.id], 0);
  const [openCart, setOpenCart] = useState(false);
  const [hinglish, setHinglish] = useState(!!saved?.hinglish);
  const [thread, setThread] = useState<Turn[]>(saved?.thread ?? []);
  function remember(on: boolean) {
    try {
      if (!on) localStorage.removeItem(memoryKey);
      setMemory(on);
      notice(on ? "Saved on this browser." : "Saved copy cleared.");
    } catch {
      notice("This browser does not allow local storage.");
    }
  }
  useEffect(() => {
    if (!memory) return;
    try {
      localStorage.setItem(
        memoryKey,
        JSON.stringify({ profile, query, thread: thread.slice(-30), hinglish }),
      );
    } catch {
      setMemory(false);
      notice("Could not save changes. Using this session only.");
    }
  }, [memory, profile, query, thread, hinglish]);
  function blockReason(d: Dish) {
    return expired ? "Resume the demo session in Genie." : canAdd(d, cart, rules);
  }
  function addOne(d: Dish) {
    if (!blockReason(d)) setCart((c) => ({ ...c, [d.id]: (c[d.id] ?? 0) + 1 }));
  }
  useEffect(() => {
    const sync = () => {
      setPage(getPage());
      if (getPage() !== "home") window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  useEffect(() => {
    if (page !== "home")
      document.querySelector<HTMLElement>("[data-page-title]")?.focus({ preventScroll: true });
  }, [page]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setOrders((previous) => {
        if (
          !previous.some(
            (o) => !o.cancelled && o.stage < stages.length - 1 && now - o.updated >= 9000,
          )
        )
          return previous;
        return previous.map((o) =>
          !o.cancelled && o.stage < stages.length - 1 && now - o.updated >= 9000
            ? { ...o, stage: o.stage + 1, updated: now }
            : o,
        );
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  function go(next: Page) {
    if (next !== "order") setOpenCart(false);
    if (next !== "profile") setBackToReview(false);
    const hash = `#${next}`;
    if (location.hash !== hash) history.pushState(null, "", hash);
    setPage(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function start(category?: string) {
    if (category)
      setQuery((previous) => ({
        ...mergeSearch(previous, parse("Show me " + category.toLowerCase() + ".", category)),
        allergens: previous.allergens,
        diet: previous.diet,
        budget: previous.budget,
        minutes: previous.minutes,
      }));
    go("order");
  }
  const checkoutIssue = expired
    ? "Demo session expired."
    : rules.limit !== undefined && cartTotal(cart) > rules.limit
      ? "Above your " + money(rules.limit) + " limit."
      : dishList(cart).flatMap((d) => dishIssues(d, rules))[0]?.title || "";
  function advance() {
    setOrders((list) =>
      list.map((o) =>
        o.id === order?.id && !o.cancelled && o.stage < stages.length - 1
          ? { ...o, stage: o.stage + 1, updated: Date.now() }
          : o,
      ),
    );
  }
  function cancelActive() {
    setOrders((list) =>
      list.map((o) =>
        o.id === order?.id && !o.cancelled && o.stage < 2 ? { ...o, cancelled: true } : o,
      ),
    );
  }
  function record(t: Turn) {
    setThread((prev) => [...prev, t].slice(-30));
    return t;
  }
  function askInTour(text: string, choice?: Dish, shown?: Dish[], target?: Dish): Turn {
    if (expired) return { request: text, answer: "Resume the demo session first." };
    const action = intent(text);
    if (action === "clarify")
      return record({
        request: text,
        answer: hinglish
          ? "Aaj kya khaoge?"
          : "What sounds good? Choose a dish or tell me your budget.",
        action,
      });
    if (action === "reset") {
      const q = resetSearch(query);
      setQuery(q);
      return record({
        request: text,
        answer: "Price, time and dish reset. Dietary rules stay active.",
        action,
      });
    }
    let updated = mergeSearch(query, parse(text));
    const activeRules = restrictions(profile, updated, stock);
    const cmd = cartCommand(
      text,
      cart,
      activeRules,
      choice,
      target,
      shown ?? menuSearch(query, rules).results,
    );
    if (cmd) {
      const selected = menu.find((d) => d.id === cmd.dishId);
      if (cmd.cart) setCart(cmd.cart);
      updated = {
        ...updated,
        dish: selected?.id ?? query.dish,
        category: selected?.category ?? query.category,
        spicy: false,
        mild: false,
      };
      if (cmd.cart && selected && !cmd.cart[selected.id])
        updated = { ...updated, dish: undefined, category: undefined };
      setQuery(updated);
      return record({
        request: text,
        answer: cmd.answer,
        edit: { status: cmd.cart ? "updated" : "blocked", dishId: cmd.dishId },
        clarify: cmd.choices?.map((d) => d.id),
      });
    }
    const { results, candidates } = menuSearch(updated, activeRules);
    const explanation =
      candidates.length === 1 ? dishIssues(candidates[0], activeRules)[0]?.message : "";
    const answer = activeRules.unsupported
      ? "I cannot verify " + activeRules.unknown.join(", ") + ". Review your dietary request."
      : results.length
        ? hinglish
          ? results.length + " options mile."
          : results.length === 1
            ? "One match · " + results[0].name
            : results.length + " dishes match your request."
        : explanation || "No matches. Adjust price, time or dish while keeping dietary rules.";
    setQuery(updated);
    return record({ request: text, answer, snapshot: updated });
  }
  const tools: KitchenTools = {
    memory,
    remember,
    storageNotice,
    stock,
    toggleStock: (id) =>
      setStock((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    restore: () => setStock([]),
    resume: () => setExpired(false),
    language: () => setHinglish((v) => !v),
    hinglish,
    clear: () => {
      setQuery(parse(menuPrompt));
      record({
        request: "Clear request",
        answer: "Request cleared. Saved profile rules still apply.",
      });
    },
    reset: () => setQuery(resetSearch),
    history: () => setThread([]),
    ask: askInTour,
    issue: (d) => dishIssues(d, rules)[0]?.title ?? "",
    choices: (d) => alternatives(d, cart, rules),
    swap: (d, a) => askInTour("Replace " + d.name + " with " + a.name, d, undefined, a),
    removeAll: (d) => setCart((prev) => ({ ...prev, [d.id]: 0 })),
    details: setDetail,
    reason: blockReason,
    past: orders
      .filter((o) => !o.cancelled)
      .flatMap((o) => dishList(o.cart))
      .find((d) => !blockReason(d)),
    voice: (fn) => {
      callback.current = fn;
      setVoice(true);
    },
  };

  function place(inTour = false) {
    if (checkoutIssue || !profile || !cartTotal(cart)) return false;
    const now = Date.now();
    const id = `TG-${String(orders.length + 1).padStart(4, "0")}`;
    setOrders((previous) => [
      { id, date: now, stage: 0, updated: now, cancelled: false, cart, profile, rules },
      ...previous,
    ]);
    setActive(id);
    setCart({});
    setQuery(resetSearch);
    if (!inTour) go("tracking");
    return true;
  }
  function conflict(previous: Order) {
    if (expired) return "Resume your demo session in Genie to order again.";
    for (const dish of dishList(previous.cart)) {
      const issue = dishIssues(dish, rules)[0];
      if ((cart[dish.id] || 0) + previous.cart[dish.id] > 99) return "Maximum 99 per dish.";
      if (issue)
        return (
          dish.name +
          " · " +
          issue.title +
          ". Check your current preferences before ordering again."
        );
    }
    if (rules.limit !== undefined && cartTotal(cart) + cartTotal(previous.cart) > rules.limit)
      return (
        "Adding this order would exceed your " +
        money(rules.limit) +
        " limit. Edit the cart or limit in Genie."
      );
    return "";
  }
  function reorder(previous: Order) {
    if (conflict(previous)) return;
    setCart((current) => {
      const combined = { ...current };
      for (const dish of dishList(previous.cart))
        combined[dish.id] = (combined[dish.id] ?? 0) + previous.cart[dish.id];
      return combined;
    });
    go("review");
  }
  return (
    <>
      <DesignStyles />
      {page === "home" && detail && (
        <DishDetails
          dish={detail}
          reason={blockReason(detail)}
          onClose={() => setDetail(undefined)}
          onAdd={addOne}
        />
      )}
      {page === "home" && voice && (
        <VoiceSheet
          hinglish={hinglish}
          onText={(q) => callback.current(q)}
          reply={thread.at(-1)?.answer || ""}
          close={() => setVoice(false)}
        />
      )}
      <OrderToast order={order} track={() => go("tracking")} page={page} />
      {page !== "home" && <Header home={() => go("home")} />}
      {page !== "home" && (
        <nav aria-label="Demo workspace" className="border-b border-line bg-panel">
          <div className={`${shell} flex items-center gap-x-1 overflow-x-auto py-1 sm:gap-x-3`}>
            {(
              [
                ["discover", "Explore", "search"],
                ["order", "Genie", "sparkle"],
                ["group", "Group", "chat"],
                ["profile", "Profile", "leaf"],
                ["review", "Review", "bag"],
                ["tracking", "Tracking", "pin"],
                ["history", "History", "clock"],
              ] as const
            ).map(([destination, label, icon]) => (
              <a
                key={destination}
                href={`#${destination}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  go(destination);
                }}
                aria-current={page === destination ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-bold sm:px-3 ${page === destination ? "bg-orange/10 text-orange" : "text-muted hover:text-cream"}`}
              >
                <Icon name={icon} size={16} className="hidden sm:block" />
                {label}
              </a>
            ))}
          </div>
        </nav>
      )}
      {page === "discover" && (
        <Explore
          count={quantity}
          total={cartTotal(cart)}
          reason={blockReason}
          onAdd={addOne}
          onCart={() => {
            setOpenCart(true);
            go("order");
          }}
          onChat={() => go("order")}
        />
      )}
      {page === "group" && (
        <Group
          cart={cart}
          menu={menu}
          onAdd={(id) => {
            const d = menu.find((item) => item.id === id);
            if (d) addOne(d);
          }}
          reason={(id) => {
            const d = menu.find((item) => item.id === id);
            return d ? blockReason(d) : "Unavailable";
          }}
          onClose={() => go("order")}
        />
      )}
      {page === "home" && (
        <Tour
          live={live}
          bowl={<GenieScene />}
          menu={menu}
          cart={cart}
          count={live?.count ?? quantity}
          total={live?.total ?? cartTotal(cart)}
          profile={profile}
          order={order}
          add={addOne}
          remove={(dish) => setCart((c) => ({ ...c, [dish.id]: Math.max(0, c[dish.id] - 1) }))}
          reason={blockReason}
          issue={checkoutIssue}
          go={live?.go ?? go}
          save={setProfile}
          place={() => place(true)}
          advance={advance}
          cancel={cancelActive}
          tools={tools}
          query={query}
          rules={rules}
          expired={expired}
          thread={thread}
          results={menuSearch(query, rules).results}
        />
      )}
      {page === "profile" && (
        <ProfilePage
          tools={tools}
          saved={profile}
          save={setProfile}
          returning={backToReview}
          next={() => {
            if (backToReview) go("review");
            else go("order");
          }}
        />
      )}
      {(page === "order" || page === "group") && (
        <Ordering
          tools={tools}
          thread={thread}
          setThread={setThread}
          hinglish={hinglish}
          toggle={() => setHinglish(!hinglish)}
          openCart={openCart}
          clearOpen={() => setOpenCart(false)}
          orders={orders}
          query={query}
          setQuery={setQuery}
          profile={profile}
          rules={rules}
          cart={cart}
          setCart={setCart}
          order={order}
          go={go}
          expired={expired}
          setExpired={setExpired}
        />
      )}
      {page === "review" && (
        <ReviewPage
          key={JSON.stringify([cart, profile, rules, expired])}
          cart={cart}
          profile={profile}
          rules={rules}
          expired={expired}
          resume={() => setExpired(false)}
          edit={() => go("order")}
          setup={() => {
            setBackToReview(true);
            go("profile");
          }}
          place={() => place()}
        />
      )}
      {page === "tracking" && (
        <Tracking key={order?.id} order={order} go={go} advance={advance} cancel={cancelActive} />
      )}
      {page === "history" && (
        <History
          orders={orders}
          conflict={conflict}
          view={(id) => {
            setActive(id);
            go("tracking");
          }}
          reorder={reorder}
          go={go}
        />
      )}
    </>
  );
}
