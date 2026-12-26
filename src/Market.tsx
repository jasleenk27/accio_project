import { RestaurantAdmin } from "./RestaurantAdmin";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Account, type Identity } from "./Account";
import { lazy } from "react";
import { dictate, speak } from "./voice";
const App = lazy(() => import("./App"));
import { food } from "./FoodMotion";
import { dishPhotoKey } from "./dishPhoto";
import "./tour.css";
import "./service.css";
import "./ordering.css";
import "./market.css";

type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  open_hours: string;
  is_open: boolean;
  price_band: number;
  rating: number;
  travel_minutes: number;
  distance_km: number;
  dish_count: number;
};
type Dish = {
  id: string;
  cuisine: string;
  restaurant_id: string;
  restaurant: string;
  name: string;
  price: number;
  veg_type: string;
  jain_friendly: boolean;
  allergens: string[];
  spice_level: number;
  rating: number;
  prep_minutes: number;
  eta_minutes: number;
  travel_minutes: number;
  blocked: string;
  quantity?: number;
};
type Profile = {
  city: string;
  diet: string;
  allergens: string[];
  address: string;
  recipient?: string;
  area?: string;
  pin?: string;
  coordinates: { lat: number; lng: number } | null;
  budget: number | null;
};
type Filters = {
  diet?: string;
  allergens: string[];
  unknown: string[];
  max_total?: number;
  max_minutes?: number;
  min_spice?: number;
  max_spice?: number;
};
type Basket = {
  items: Dish[];
  total: number;
  count: number;
  issue: string;
  eta_minutes: number;
  over_budget: boolean;
  requires_second: boolean;
};
type Order = {
  id: string;
  profile: Profile;
  created: number;
  cart: Basket;
  status: string;
  cancellable?: boolean;
};
type Review = {
  profile: Profile;
  cart: Basket;
  stage: number;
  confirmation_id: string;
  second_confirmation_id?: string;
  expires: number;
  message: string;
};
type State = Identity & {
  agent: string;
  cityRestaurants: number;
  cityDishes: number;
  cities: string[];
  cuisines: string[];
  allergens: string[];
  profile: Profile;
  cart: Basket;
  filters: Filters;
  orders: Order[];
  version: number;
};
type Turn = {
  engine?: string;
  kind: string;
  message: string;
  quantity: number;
  items: Dish[];
  review?: Review;
  replace_dish_id?: string;
  version?: number;
};
type Trace = { duration_ms?: number; ok: boolean; name: string; detail: string };
type KitchenMenu = { restaurant: Restaurant; dishes: Dish[] };
type ApiResult = Turn & Review & KitchenMenu & { restaurants: Restaurant[]; order?: Order };
type Packet = {
  thinking?: string;
  delta?: string;
  replace?: string;
  engine?: string;
  result: ApiResult;
  state: State;
  trace: Trace[];
  error?: string;
  tool?: Trace;
};
const money = (v: number) => "₹" + v.toLocaleString("en-IN");
const diets: Record<string, string> = {
  nonveg: "All diets",
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Vegetarian + egg",
};
const titles: Record<string, string> = {
  discover: "Full menu",
  dishes: "City dishes",
  order: "Ask Genie",
  profile: "Profile",
  account: "Account",
  restaurant: "Restaurant admin",
  address: "Delivery address",
  cart: "Cart",
  review: "Review",
  history: "My orders",
  tracking: "Tracking",
};
function takeInvite() {
  const code = location.hash.match(/^#join=([a-f0-9-]{36})$/)?.[1];
  if (code) window.history.replaceState(null, "", "#order");
  return code;
}
const initialInvite = takeInvite();
const readRoute = () =>
  Object.hasOwn(titles, location.hash.slice(1)) ? location.hash.slice(1) : "home";
const tags = (s: State) => {
  const { profile: p, filters: f } = s;
  return [
    ...new Set(
      [
        p.diet === "nonveg" ? "" : diets[p.diet === "egg" ? "eggetarian" : p.diet],
        f.diet ? diets[f.diet === "egg" ? "eggetarian" : f.diet] : "",
        ...[...p.allergens, ...f.allergens].map((a) => "No " + a.replace("_", " ")),
        ...f.unknown.map((a) => "Unverified " + a),
        f.max_total != null ? money(f.max_total) + " max" : "",
        f.max_minutes != null ? f.max_minutes + " min" : "",
        f.min_spice ? "Spicy" : "",
        f.max_spice ? "Mild" : "",
      ].filter(Boolean),
    ),
  ].join(" · ");
};
const pics: Record<string, string> = {
  "North Indian": "curry",
  "South Indian": "dosa",
  Biryani: "biryani",
  Healthy: "salad",
  Desserts: "dessert",
  Chinese: "noodles",
  "Street Food": "rolls",
  Seafood: "genie",
};
// The cookie is shared between tabs. Starting a guest session must be serialized
// so that two simultaneous page loads cannot invalidate one another's UI.
async function boot() {
  return navigator.locks
    ? navigator.locks.request("twiggy:bootstrap", openWorkspace)
    : openWorkspace();
}
async function openWorkspace() {
  // Both backends resume an existing browser workspace or open a guest in one trip.
  const r = await fetch("/api/session", {
    method: "POST",
    headers: { "x-twiggy-browser": "1", "content-type": "application/json" },
    body: "{}",
  });
  if (!r.ok) throw Error("Could not open the catalogue. Check the server and retry.");
  const { token: _, ...state } = await r.json();
  return state as State;
}
let firstLoad: Promise<State> | undefined;
function resetDelivery(p: Profile, city: string): Profile {
  return {
    ...p,
    city,
    address: "City centre",
    recipient: undefined,
    area: undefined,
    pin: undefined,
    coordinates: null,
  };
}
function destination(p: Profile) {
  return [
    p.recipient,
    p.address === "City centre"
      ? p.coordinates
        ? "Saved delivery point (demo)"
        : "City centre (demo)"
      : p.address,
    p.area,
    p.city,
    p.pin,
  ]
    .filter(Boolean)
    .join(", ");
}
function ProfileForm({
  s,
  save,
  busy,
  addressOnly = false,
}: {
  s: State;
  save: (v: Profile) => void;
  busy: boolean;
  addressOnly?: boolean;
}) {
  const [p, set] = useState(s.profile);
  const [lat, setLat] = useState(String(s.profile.coordinates?.lat ?? ""));
  const [lng, setLng] = useState(String(s.profile.coordinates?.lng ?? ""));
  function resetPoint(city: string) {
    set(resetDelivery(p, city));
    setLat("");
    setLng("");
  }
  const hasDetails = !!(p.recipient || p.area || p.pin || p.address !== "City centre");
  return (
    <form
      className="mk-form"
      onSubmit={(e) => {
        e.preventDefault();
        save({
          ...p,
          recipient: p.recipient?.trim() || undefined,
          area: p.area?.trim() || undefined,
          pin: p.pin || undefined,
          address: p.address.trim() || "City centre",
          coordinates: lat && lng ? { lat: Number(lat), lng: Number(lng) } : null,
        });
      }}
    >
      <h2>{addressOnly ? "Delivery address" : "Delivery & diet"}</h2>
      {addressOnly ? (
        <small>Delivering in {p.city} · Use sample details for this demo.</small>
      ) : (
        <>
          <div className="mk-fields">
            <label>
              City
              <select
                aria-label="Profile city"
                value={p.city}
                disabled={!!s.cart.count}
                onChange={(e) => {
                  resetPoint(e.target.value);
                }}
              >
                {s.cities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Diet
              <select
                aria-label="Diet"
                value={p.diet === "egg" ? "eggetarian" : p.diet}
                onChange={(e) => set({ ...p, diet: e.target.value })}
              >
                {Object.entries(diets).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!!s.cart.count && <small>Clear the cart to change cities.</small>}
          <fieldset>
            <legend>Allergens to avoid</legend>
            <div className="mk-wrap">
              {s.allergens.map((a) => (
                <label className="mk-opt" key={a}>
                  <input
                    type="checkbox"
                    checked={p.allergens.includes(a)}
                    onChange={(e) =>
                      set({
                        ...p,
                        allergens: e.target.checked
                          ? [...p.allergens, a]
                          : p.allergens.filter((b) => b !== a),
                      })
                    }
                  />
                  {a.replace("_", " ")}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            Usual budget · ₹ (optional)
            <input
              min="1"
              max="1000000"
              type="number"
              value={p.budget ?? ""}
              onChange={(e) => set({ ...p, budget: Number(e.target.value) || null })}
            />
          </label>
        </>
      )}
      <fieldset className="mk-form mk-address">
        {!addressOnly && <legend>Delivery address</legend>}
        <label>
          Recipient name
          <input
            required={addressOnly || hasDetails}
            autoComplete="name"
            maxLength={60}
            pattern=".*\S.*"
            placeholder="Aarav Singh"
            value={p.recipient ?? ""}
            onChange={(e) => set({ ...p, recipient: e.target.value })}
          />
        </label>
        <label>
          House or flat, building and street
          <input
            required={addressOnly || hasDetails}
            autoComplete="address-line1"
            maxLength={160}
            pattern=".*\S.*"
            placeholder="Flat 12, 4th Cross Road"
            value={p.address === "City centre" ? "" : p.address}
            onChange={(e) => set({ ...p, address: e.target.value || "City centre" })}
          />
        </label>
        <div className="mk-fields">
          <label>
            Area or landmark
            <input
              autoComplete="address-line2"
              maxLength={80}
              placeholder="Near the park"
              value={p.area ?? ""}
              onChange={(e) => set({ ...p, area: e.target.value })}
            />
          </label>
          <label>
            PIN code
            <input
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              pattern="[1-9][0-9]{5}"
              title="Enter a six-digit Indian PIN code"
              placeholder="6 digits"
              value={p.pin ?? ""}
              onChange={(e) => set({ ...p, pin: e.target.value })}
            />
          </label>
        </div>
        {addressOnly ? (
          <small>
            Travel time uses {p.coordinates ? "your saved delivery point" : "the city centre"}.
            Change the point in Profile. Street text alone does not change the estimate.
          </small>
        ) : (
          <>
            <small>
              Use fictional details. For travel time, enter both coordinates or leave both blank to
              use the city centre. Street text alone does not change the estimate.
            </small>
            <div className="mk-fields">
              <label>
                Latitude
                <input
                  type="number"
                  min="-90"
                  max="90"
                  step="any"
                  value={lat}
                  required={!!lng}
                  onChange={(e) => setLat(e.target.value)}
                />
              </label>
              <label>
                Longitude
                <input
                  type="number"
                  min="-180"
                  max="180"
                  step="any"
                  value={lng}
                  required={!!lat}
                  onChange={(e) => setLng(e.target.value)}
                />
              </label>
            </div>
          </>
        )}
        {!addressOnly && (hasDetails || lat || lng) && (
          <button type="button" onClick={() => resetPoint(p.city)}>
            Use demo address
          </button>
        )}
      </fieldset>
      <button className="mk-primary" disabled={busy}>
        {addressOnly ? "Save and return to cart" : "Save profile"}
      </button>
    </form>
  );
}
function Compose({ send, busy }: { send: (text: string) => void; busy: boolean }) {
  const [text, set] = useState("");
  const [voice, setVoice] = useState("");
  const stopVoice = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopVoice.current?.(), []);
  const listen = () => {
    if (busy) return;
    stopVoice.current?.();
    setVoice("Listening…");
    stopVoice.current = dictate(set, setVoice);
  };
  return (
    <form
      className="mk-compose flow-composer"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (text.trim() && !busy) {
          if (text.trim() === "/voice") {
            set("");
            listen();
            return;
          }
          stopVoice.current?.();
          setVoice("");
          send(text.trim());
          set("");
        }
      }}
    >
      <input
        type="text"
        aria-label="Message Genie"
        aria-keyshortcuts="Alt+V"
        title="Alt+V or /voice to dictate. Review the transcript before sending."
        onKeyDown={(e) => {
          if (e.altKey && e.key.toLowerCase() === "v") {
            e.preventDefault();
            listen();
          }
        }}
        value={text}
        maxLength={1200}
        onChange={(e) => set(e.target.value)}
        placeholder={voice || "Dish, budget, allergies…"}
        required
      />
      <button type="submit" disabled={busy || !text.trim()} aria-label="Send message">
        ↑
      </button>
    </form>
  );
}

export default function Market() {
  const [page, setRoute] = useState(readRoute);
  const cityWide = page === "dishes";
  const route = cityWide ? "discover" : page;
  const [s, setState] = useState<State>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, showError] = useState("");
  const [terms, search] = useState("");
  const [cuisine, filter] = useState("");
  const [openOnly, restrict] = useState(false);
  const [kitchens, setKitchens] = useState<Restaurant[]>([]);
  const [menu, view] = useState<KitchenMenu>();
  const [cityMenu, showCityMenu] = useState<Dish[]>();
  const [sort, orderBy] = useState("Menu order");
  const [limit, paginate] = useState(30);
  const [eligible, onlyEligible] = useState(false);
  const [review, setReview] = useState<Review>();
  const [voiceReplies, enableVoice] = useState(false);
  const [trackingMessage, setTrackingMessage] = useState("");
  const latest = s?.orders[0];
  const watchId = latest && !["Delivered", "Cancelled"].includes(latest.status) ? latest.id : "";
  useEffect(() => {
    if (!watchId || !window.EventSource) return;
    const source = new EventSource("/api/orders/" + watchId + "/events");
    source.onmessage = (event) => {
      const update = JSON.parse(event.data);
      if (update.order_id !== watchId) return;
      setState((old) =>
        old
          ? {
              ...old,
              orders: old.orders.map((o) =>
                o.id === watchId ? { ...o, status: update.status } : o,
              ),
            }
          : old,
      );
      setTrackingMessage("Your order · " + update.status);
      if (["CANCELLED", "DELIVERED"].includes(update.status_code)) source.close();
    };
    source.onerror = () => source.close();
    return () => source.close();
  }, [watchId]);
  useEffect(() => {
    if (latest) setTrackingMessage("Your order · " + latest.status);
    else setTrackingMessage("");
  }, [latest?.id, latest?.status]);
  useEffect(() => {
    if (!review) return;
    const timer = setTimeout(
      () => {
        setReview(undefined);
        tell("Preview expired. Review the cart again.");
      },
      Math.max(0, review.expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [review]);
  const [history, setHistory] = useState<{ text: string; turn: Turn }[]>([]);
  const [trace, log] = useState<Trace[]>([]);
  const [thinking, think] = useState("");
  const [pending, setPending] = useState("");
  const [partial, setPartial] = useState("");
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);
  const invite = useRef(initialInvite);
  const [notice, tell] = useState(
    initialInvite
      ? "Group invite ready. Set your delivery city and preferences, then type /group add D0001 using your chosen dish ID."
      : "",
  );
  const version = useRef(0);
  useEffect(() => {
    firstLoad ??= boot();
    let active = true;
    firstLoad
      .then((d) => {
        if (active) {
          setState(d);
          version.current = d.version;
        }
      })
      .catch((e) => showError(e.message));
    const navigate = () => {
      const joined = takeInvite();
      if (joined) {
        invite.current = joined;
        tell("Group invite ready. Type /group add followed by your dish ID.");
      }
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    const channel = "BroadcastChannel" in window ? new BroadcastChannel("twiggy:account") : null;
    if (channel) channel.onmessage = () => location.reload();
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    addEventListener("pageshow", restore);
    addEventListener("hashchange", navigate);
    return () => {
      active = false;
      channel?.close();
      removeEventListener("pageshow", restore);
      removeEventListener("hashchange", navigate);
    };
  }, []);
  function go(page: string) {
    location.hash = page;
    setRoute(page);
    log([]);
    window.scrollTo(0, 0);
    showError("");
    tell("");
  }
  function sync(d: State) {
    if (!d || (s && s.sessionId !== d.sessionId)) {
      location.reload();
      return;
    }
    if (s && s.profile.city !== d.profile.city && d.version >= version.current) {
      setKitchens([]);
      view(undefined);
      showCityMenu(undefined);
      setHistory([]);
    }
    if (d.version < version.current) return;
    if (d.version !== version.current) {
      setReview(undefined);
      version.current = d.version;
    }
    setState(d);
  }
  useEffect(() => {
    if (!s) return;
    let active = true;
    const refresh = async () => {
      if (lock.current || document.hidden) return;
      try {
        const r = await fetch("/api/state");
        if (r.status === 401 && active) {
          location.reload();
          return;
        }
        if (!r.ok) return;
        const d = await r.json();
        if (active && !lock.current) sync(d);
      } catch {
        /* Leave the last confirmed state visible while reconnecting. */
      }
    };
    const timer = setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [s?.sessionId, s?.profile.city]);
  async function dispatch(name: string, args: Record<string, unknown> = {}) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    tell("");
    showError("");
    log([]);
    try {
      const chat = name === "chat",
        profile = name === "profile";
      if (chat) {
        running.current = new AbortController();
        setPending(String(args.text));
        setPartial("");
        think("Checking your preferences");
      }
      const response = await fetch(profile ? "/api/profile" : chat ? "/api/chat" : "/api/action", {
        signal: chat ? running.current?.signal : undefined,
        method: profile ? "PUT" : "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/x-ndjson",
          "x-twiggy-session": s!.sessionId,
        },
        body: JSON.stringify(chat || profile ? args : { name, args }),
      });
      if (response.status === 401) {
        location.reload();
        return;
      }
      if (!response.ok)
        throw Error((await response.json()).error || "Could not complete this request.");
      if (profile) {
        const data = await response.json();
        sync(data);
        setHistory([]);
        view(undefined);
        showCityMenu(undefined);
        search("");
        filter("");
        setKitchens([]);
        return data as ApiResult;
      }
      const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "",
        draft = "";
      let packet: Packet | undefined;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          if (!line.trim()) continue;
          const msg = JSON.parse(line) as Packet;
          if (typeof msg.delta === "string" || typeof msg.replace === "string") {
            draft = msg.replace ?? draft + (msg.delta ?? "");
            setPartial(draft);
            // Give the browser a paint opportunity even if several real server
            // events arrive in one network read. Never synthesize missing words.
            if (
              msg.delta &&
              lines.length > 1 &&
              !document.hidden &&
              !matchMedia("(prefers-reduced-motion: reduce)").matches
            ) {
              await new Promise<void>((resolve) => {
                const timer = window.setTimeout(resolve, 100);
                requestAnimationFrame(() => {
                  window.clearTimeout(timer);
                  resolve();
                });
              });
              running.current?.signal.throwIfAborted();
            }
            if (msg.engine && msg.engine !== "Commerce") think(msg.engine + " · Replying");
            if (draft.length > 8000) throw Error("The response was too long.");
            continue;
          }
          if (msg.thinking) {
            think(msg.thinking);
            continue;
          }
          if (msg.tool) {
            think("");
            const entry = msg.tool;
            log((prev) => [...prev, entry]);
          } else packet = msg;
        }
      }
      if (!packet || buffer.trim())
        throw Error("Incomplete reply. Check the cart before retrying.");
      if (!packet.state) {
        location.reload();
        return;
      }
      sync(packet.state);
      if (draft && packet.result && packet.result.message !== draft)
        throw Error("Incomplete reply. Please ask again.");
      if (packet.error) throw Error(packet.error);
      log(packet.trace);
      return packet.result as ApiResult;
    } catch (e) {
      if (running.current?.signal.aborted) {
        tell("Reply stopped. Check your cart before retrying.");
        try {
          const res = await fetch("/api/state");
          if (res.ok) sync(await res.json());
        } catch {
          /* regular refresh will retry */
        }
      } else showError((e as Error).message);
    } finally {
      running.current = null;
      setPending("");
      setPartial("");
      lock.current = false;
      setBusy(false);
      think("");
    }
  }
  useEffect(() => {
    if (!s || route !== "discover") return;
    let active = true;
    async function load() {
      if (!active) return;
      if (lock.current) {
        setTimeout(load, 60);
        return;
      }
      if (cityWide) {
        view(undefined);
        const all = await dispatch("browse_dishes");
        if (active && all) showCityMenu(all.dishes);
      } else if (menu) {
        const next = await dispatch("get_menu", { restaurant_id: menu.restaurant.id });
        if (active && next) view(next);
      } else {
        showCityMenu(undefined);
        const found = await dispatch("search_restaurants");
        if (active && found) setKitchens(found.restaurants);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [route, cityWide, s?.profile.city]);
  if (!s)
    return (
      <main className="mk mk-loading">
        {error || "Opening Twiggy…"}
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </main>
    );
  const st = s;
  const { cart, profile: p, orders } = st;
  const city = p.city;
  const last = history.at(-1);
  const restrictions = tags(st);
  async function changeCity(city: string) {
    if (city === p.city) return;
    if (cart.count) {
      showError("Clear the cart before switching delivery cities.");
      return;
    }
    if (await dispatch("profile", resetDelivery(p, city))) tell("Now showing " + city + ".");
  }
  function citySelect() {
    return (
      <select
        value={city}
        aria-label="Delivery city"
        onChange={(e) => changeCity(e.target.value)}
        disabled={busy}
      >
        {st.cities.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    );
  }
  function feedback() {
    return (
      <>
        {error ? (
          <div className="mk-error" role="alert">
            {error}
          </div>
        ) : notice ? (
          <p className="mk-notice" style={{ overflowWrap: "anywhere" }} role="status">
            {notice}
          </p>
        ) : null}
        {trace.length > 0 && (
          <details className="mk-trace">
            <summary>
              {trace.length} tool {trace.length === 1 ? "call" : "calls"} · {trace.at(-1)?.name}
            </summary>
            {trace.map((v, i) => (
              <div key={i}>
                {v.name} · {v.detail}
                {v.duration_ms !== undefined ? " · " + v.duration_ms + " ms" : ""}
              </div>
            ))}
          </details>
        )}
      </>
    );
  }
  async function add(
    d: Dish,
    quantity: number,
    replace_dish_id?: string,
    expected_version?: number,
  ) {
    const r = await dispatch("add_to_cart", {
      dish_id: d.id,
      quantity,
      expected_version,
      ...(replace_dish_id ? { mode: "swap", replace_dish_id } : {}),
    });
    if (r) {
      tell((replace_dish_id ? "Swapped in " : "Added ") + quantity + " × " + d.name);
      if (route === "home") document.querySelector(".mk-mini .flow-scroll")?.scrollTo(0, 0);
    }
  }
  function dish(d: Dish, n = 1, offer?: Turn) {
    const replace = offer?.replace_dish_id;
    const prior = cart.items.find((item) => item.id === replace);
    const credit = prior ? prior.price * (prior.quantity ?? 1) : 0;
    const problem =
      d.blocked ||
      (cart.total - credit + d.price * n > (st.filters.max_total ?? Infinity) ? "Over budget" : "");
    return (
      <article className="mk-dish" data-dish={d.id} key={d.id}>
        <div className="mk-dish-summary">
          <div className="mk-dish-info">
            <small>
              {d.id} · {d.restaurant} · ★&nbsp;{d.rating}
            </small>
            <h3>{d.name}</h3>
            <div className="mk-caption">
              {d.veg_type === "nonveg" ? "Non-veg" : d.veg_type === "veg" ? "Veg" : "Egg"}
              {d.jain_friendly ? " · Jain" : ""} · Spice {d.spice_level}/5 · {d.eta_minutes}
              &nbsp;min
            </div>
            <small>
              Allergens · {d.allergens.map((x) => x.replace("_", " ")).join(", ") || "None listed"}
            </small>
          </div>
          <img
            className="mk-dish-photo"
            src={food(dishPhotoKey(d))}
            alt={d.name}
            width={320}
            height={320}
            loading="lazy"
            decoding="async"
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        </div>
        <div className="mk-row">
          <b>
            {money(d.price * n)}
            {n > 1 ? " for " + n : ""}
          </b>
          <button
            className="mk-add"
            disabled={!!problem || busy}
            onClick={() => add(d, n, replace, replace ? offer?.version : undefined)}
          >
            {problem || (replace ? "Swap × " + n : "Add " + n + " +")}
          </button>
        </div>
      </article>
    );
  }
  function discover() {
    const q = terms.toLowerCase().trim();
    const list = kitchens.filter(
      (r) =>
        (!openOnly || r.is_open) &&
        (!cuisine || r.cuisine === cuisine) &&
        [r.id, r.name, r.cuisine].join(" ").toLowerCase().includes(q),
    );
    const allDishes = cityWide ? cityMenu : menu?.dishes;
    const visible = (allDishes ?? []).filter(
      (d) =>
        (d.id + " " + d.name + " " + d.restaurant + " " + d.restaurant_id + " " + d.cuisine)
          .toLowerCase()
          .includes(q) &&
        (!eligible || (!d.blocked && cart.total + d.price <= (st.filters.max_total ?? Infinity))) &&
        (!cityWide || !cuisine || d.cuisine === cuisine),
    );
    if (sort === "Price") visible.sort((a, b) => a.price - b.price);
    if (sort === "ETA") visible.sort((a, b) => a.eta_minutes - b.eta_minutes);
    if (sort === "Rating") visible.sort((a, b) => b.rating - a.rating);
    const reset = () => {
      search("");
      filter("");
      orderBy("Menu order");
      paginate(30);
      onlyEligible(false);
    };
    const back = () => {
      reset();
      view(undefined);
      showCityMenu(undefined);
      if (cityWide) return go("discover");
      if (!kitchens.length)
        void dispatch("search_restaurants").then((v) => v && setKitchens(v.restaurants));
    };
    if (cityWide && !cityMenu)
      return (
        <>
          <button onClick={back}>← All restaurants</button>
          {error ? feedback() : <p role="status">Loading {city} dishes…</p>}
        </>
      );
    return (
      <>
        <div className="mk-row">
          {allDishes ? <button onClick={back}>← All restaurants</button> : <h2>{city}</h2>}
          <small>
            {allDishes
              ? visible.length + " / " + allDishes.length + " dishes"
              : list.length + " restaurants"}
          </small>
        </div>
        <details className="mk-guide">
          <summary>How to order</summary>
          <ol>
            <li>Pick a city, then select a restaurant or browse all dishes.</li>
            <li>
              Tap <b>Add</b> next to a dish. Open <b>Cart</b> to change quantities and add a
              delivery address.
            </li>
            <li>
              Choose <b>Review order</b>, check the total and tap <b>Confirm order</b>. Higher
              totals need a second confirmation.
            </li>
            <li>
              Follow your simulated delivery in <b>My orders</b>. No payment is taken.
            </li>
          </ol>
        </details>
        {!allDishes && (
          <button
            className="mk-browse"
            disabled={busy}
            onClick={() => {
              reset();
              go("dishes");
            }}
          >
            Browse all {st.cityDishes} dishes in {city} →
          </button>
        )}
        {cityWide && <h2>{city} dishes</h2>}
        {menu && (
          <>
            <h2>{menu.restaurant.name}</h2>
            <p>
              {menu.restaurant.id} · {menu.restaurant.cuisine} ·{" "}
              {menu.restaurant.is_open ? "Open" : "Closed"} · {menu.restaurant.open_hours} ·{" "}
              {menu.restaurant.distance_km} km
            </p>
            <small>ETA includes preparation and {menu.restaurant.travel_minutes} min travel.</small>
          </>
        )}
        <div className="mk-fields">
          <input
            type="search"
            value={terms}
            aria-label="Search menu"
            onChange={(e) => search(e.target.value)}
            placeholder={allDishes ? "Dish name or ID" : "Restaurant, cuisine or ID"}
          />
          {!menu && (
            <select aria-label="Cuisine" value={cuisine} onChange={(e) => filter(e.target.value)}>
              <option value="">All cuisines</option>
              {st.cuisines.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </div>
        {allDishes && (
          <div className="mk-row">
            <label className="mk-opt">
              <input
                type="checkbox"
                checked={eligible}
                onChange={(e) => onlyEligible(e.target.checked)}
              />{" "}
              Eligible only
            </label>
            <select value={sort} onChange={(e) => orderBy(e.target.value)} aria-label="Sort dishes">
              {["Menu order", "Price", "Rating", "ETA"].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </div>
        )}
        {!allDishes && (
          <label className="mk-opt">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => restrict(e.target.checked)}
            />{" "}
            Open now
          </label>
        )}
        {feedback()}
        <div className="mk-grid">
          {allDishes
            ? visible.slice(0, limit).map((d) => dish(d))
            : list.map((r) => (
                <button
                  className="mk-restaurant"
                  key={r.id}
                  data-restaurant={r.id}
                  disabled={busy}
                  onClick={async () => {
                    const m = await dispatch("get_menu", { restaurant_id: r.id });
                    if (m) {
                      view(m);
                      search("");
                      window.scrollTo(0, 0);
                    }
                  }}
                >
                  <img src={food(pics[r.cuisine] || "genie")} alt="" />
                  <span>
                    <small>
                      {r.id} · {r.cuisine}
                    </small>
                    <b>{r.name}</b>
                    <small>
                      {r.is_open ? "Open" : "Closed"} · ★ {r.rating} · {r.dish_count} dishes
                    </small>
                  </span>
                </button>
              ))}
        </div>
        {visible.length > limit && (
          <button onClick={() => paginate(limit + 30)}>
            Show more · {visible.length - limit} remaining
          </button>
        )}
        {!(allDishes ? visible : list).length && !busy && (
          <p>No matches. Try a different search or cuisine.</p>
        )}
      </>
    );
  }

  type Move = (tab: string) => void;
  async function ask(text: string, move: Move) {
    if (/^\/group\b/i.test(text)) {
      const command = text.toLowerCase().trim();
      const add = command.match(/^\/group add (d\d{4})(?: ([1-5]))?$/);
      if (!add && !["/group open", "/group close"].includes(command)) {
        tell("Use /group open, /group close or /group add D0001 2 with your chosen menu ID.");
        return;
      }
      if (add && !invite.current) {
        showError("Open a group invitation first.");
        return;
      }
      if (lock.current) return;
      lock.current = true;
      setBusy(true);
      showError("");
      tell("");
      try {
        const res = await fetch("/api/group", {
          method: "POST",
          headers: { "content-type": "application/json", "x-twiggy-session": st.sessionId },
          body: JSON.stringify(
            add
              ? {
                  action: "add",
                  dish_id: add[1].toUpperCase(),
                  quantity: Number(add[2] || 1),
                  invite: invite.current,
                }
              : { action: command.split(" ")[1] },
          ),
        });
        const data = await res.json();
        if (!res.ok) throw Error(data.error);
        if (data.invite) {
          setReview(undefined);
          tell(
            "Share privately for 15 minutes. Review closes the link. " +
              location.origin +
              location.pathname +
              "#join=" +
              data.invite,
          );
        } else if (data.closed) {
          setReview(undefined);
          tell("Group closed.");
        } else tell("Added " + data.added + " × " + data.dish_id + " to the host’s cart.");
      } catch (e) {
        showError(e instanceof Error ? e.message : "Group unavailable.");
      } finally {
        lock.current = false;
        setBusy(false);
      }
      return;
    }
    if (text === "/speak" || text === "/silent") {
      enableVoice(text === "/speak");
      if (text === "/silent") window.speechSynthesis?.cancel();
      tell(
        text === "/silent"
          ? "Spoken replies off."
          : window.speechSynthesis
            ? "Spoken replies on."
            : "Voice output unavailable.",
      );
      return;
    }
    const turn = (await dispatch("chat", { text })) as Turn | undefined;
    if (!turn) return;
    if (voiceReplies) speak(turn.message);
    turn.version = version.current;
    setHistory((h) => [...h.slice(-19), { text, turn }]);
    if (turn.kind === "reset") {
      view(undefined);
      showCityMenu(undefined);
    }
    if (turn.review) {
      setReview(turn.review);
    } else setReview(undefined);
    if (turn.kind === "history") move("history");
  }
  function chat(move: Move, small = false) {
    return (
      <>
        <div className="mk-row">
          <h2>Ask Genie</h2>
          {small ? citySelect() : <button onClick={() => go("discover")}>See menu →</button>}
        </div>
        {small && (
          <div className="mk-row">
            <button onClick={() => move("profile")}>Diet & delivery</button>
            <button onClick={() => go("order")}>Full chat ↗</button>
          </div>
        )}
        <small className="mk-engine" aria-live="polite" data-engine={last?.turn.engine || st.agent}>
          {thinking || (last ? "Reply by " + last.turn.engine : "Genie · " + st.agent)}
        </small>
        {st.agent === "Gemini" && !last && (
          <small>
            Gemini receives your request and menu options. Keep contact and payment details out of
            chat.
          </small>
        )}
        {restrictions && <p className="mk-tags">{restrictions}</p>}
        {history.length > 1 && (
          <details>
            <summary>Earlier messages ({history.length - 1})</summary>
            {history.slice(0, -1).map(({ text, turn }, i) => (
              <div className="mk-old" key={i}>
                <b>{text}</b>
                <p>{turn.message}</p>
              </div>
            ))}
          </details>
        )}
        {!last && !pending && (
          <>
            <p>
              What would you like from {city}? Tell me your budget, timing and food restrictions.
            </p>
            <div className="mk-wrap">
              {[
                "Spicy vegetarian under ₹300 in 30 minutes, no peanuts",
                "Light Jain lunch",
                "Chicken biryani for two",
              ].map((text) => (
                <button key={text} disabled={busy} onClick={() => ask(text, move)}>
                  {text}
                </button>
              ))}
            </div>
          </>
        )}
        {pending && (
          <div className="mk-stack" aria-busy="true" data-streaming>
            <p className="mk-user">{pending}</p>
            <div className="mk-stream" aria-live="off">
              {partial || thinking || "Reading the menu"}
              <span aria-hidden="true" />
            </div>
            <div className="mk-row">
              <small>{trace.length ? trace.at(-1)?.name : "Connecting to Genie"}</small>
              <button onClick={() => running.current?.abort()}>Stop reply</button>
            </div>
          </div>
        )}
        {last && !pending && (
          <>
            <p className="mk-user">{last.text}</p>
            <p className="mk-reply" data-kind={last.turn.kind} aria-live="polite">
              {last.turn.message}
            </p>
          </>
        )}
        {feedback()}
        {trackingMessage && <small role="status">{trackingMessage}</small>}
        <Compose busy={busy} send={(text) => ask(text, move)} />
        <div className="mk-row">
          {last ? (
            <button onClick={() => ask("Clear filters", move)} disabled={busy}>
              Clear request
            </button>
          ) : (
            <button onClick={() => go("discover")}>Browse kitchens</button>
          )}
          <button onClick={() => move("cart")}>
            Cart ({cart.count}) · {money(cart.total)}
          </button>
        </div>
        {last && !pending && (
          <div className="mk-grid">
            {last.turn.items.map((d) => dish(d, last.turn.quantity, last.turn))}
          </div>
        )}
      </>
    );
  }
  const edit = async (d: Dish, n: number) => {
    if (n) await dispatch("update_cart", { dish_id: d.id, quantity: n });
    else await dispatch("remove_from_cart", { dish_id: d.id });
  };
  function summary(b: Basket, editable = false, location = p) {
    return (
      <>
        {b.items.map((d) => (
          <div className="mk-line" key={d.id}>
            <div className="mk-row">
              <b>
                {d.quantity} × {d.name}
              </b>
              <b>{money(d.price * d.quantity!)}</b>
            </div>
            <small>
              {d.id} · {d.restaurant} · {d.eta_minutes} min ·{" "}
              {d.allergens.join(", ") || "No listed allergens"}
            </small>
            {editable && (
              <div className="mk-wrap">
                <button
                  aria-label={"Remove one " + d.name}
                  disabled={busy}
                  onClick={() => edit(d, d.quantity! - 1)}
                >
                  −
                </button>
                <button
                  aria-label={"Add one " + d.name}
                  disabled={busy || !!d.blocked}
                  onClick={() => edit(d, d.quantity! + 1)}
                >
                  +
                </button>
                <button disabled={busy} onClick={() => edit(d, 0)}>
                  Remove
                </button>
              </div>
            )}
          </div>
        ))}
        <div className="mk-row">
          <b>
            Total · {b.count} {b.count === 1 ? "item" : "items"}
          </b>
          <strong data-total={b.total}>{money(b.total)}</strong>
        </div>
        {!!b.count && (
          <small>
            Estimated delivery · {b.eta_minutes} min ·{" "}
            {location.coordinates ? "saved point" : "city centre"}
          </small>
        )}
        {b.issue && <p className="mk-error">{b.issue}</p>}
        {b.over_budget && (
          <p className="mk-warning">
            Above your usual budget. Check the total carefully before confirming.
          </p>
        )}
        {b.requires_second && (
          <p className="mk-warning">
            {b.total > 2000 ? "Above ₹2,000 · " : ""}Two approvals required.
          </p>
        )}
      </>
    );
  }
  function basket(move: Move) {
    return (
      <>
        <h2>Your cart</h2>
        {!cart.count && (
          <>
            <p>Choose a dish and tap Add to get started.</p>
            <button className="mk-primary" onClick={() => go("dishes")}>
              Browse dishes
            </button>
          </>
        )}
        {summary(cart, true)}
        {!!cart.count && (
          <div className="mk-line mk-delivery">
            <strong>Deliver to</strong>
            <span>{destination(p)}</span>
            <button disabled={busy} onClick={() => go("address")}>
              {p.address === "City centre" ? "Add delivery address" : "Edit delivery address"}
            </button>
          </div>
        )}
        {!!cart.count && (
          <>
            <button
              className="mk-primary"
              disabled={busy || !!cart.issue}
              onClick={async () => {
                const r = await dispatch("preview_order");
                if (r) {
                  setReview(r);
                  move("review");
                }
              }}
            >
              Review order
            </button>
            <button disabled={busy} onClick={() => dispatch("clear_cart")}>
              Clear cart
            </button>
          </>
        )}
        <button onClick={() => move("order")}>Ask Genie</button>
        <button onClick={() => go("discover")}>Full menu</button>
      </>
    );
  }
  function checkout(move: Move) {
    if (!review)
      return (
        <>
          <h2>Review order</h2>
          <p>Check your cart first. Any edit clears previous approvals.</p>
          <button className="mk-primary" onClick={() => move("cart")}>
            View cart
          </button>
        </>
      );
    const r = review;
    return (
      <>
        <h2>{r.stage === 2 ? "Confirm higher total" : "Review order"}</h2>
        <p>Deliver to {destination(r.profile)}</p>
        <button disabled={busy} onClick={() => go("address")}>
          Edit delivery address
        </button>
        {summary(r.cart, false, r.profile)}
        <p>
          {r.message} Valid until {new Date(r.expires).toLocaleTimeString()}.
        </p>
        <small>This is a simulation. No payment or delivery will take place.</small>
        <button
          className="mk-primary"
          data-confirm={r.stage}
          disabled={busy}
          onClick={async () => {
            const next = await dispatch("place_order", {
              confirmation_id: r.confirmation_id,
              second_confirmation_id: r.second_confirmation_id,
            });
            if (next?.order) {
              setReview(undefined);
              setHistory([]);
              move("tracking");
            } else if (next?.stage === 2) setReview(next);
            else setReview(undefined);
          }}
        >
          {r.stage === 2 ? "Confirm again" : "Confirm order"} · {money(r.cart.total)}
        </button>
        <button
          disabled={busy}
          onClick={async () => {
            await dispatch("dismiss_preview", { confirmation_id: r.confirmation_id });
            setReview(undefined);
            move("cart");
          }}
        >
          Back to cart
        </button>
      </>
    );
  }
  function tracking(move: Move, all: boolean) {
    return (
      <>
        <h2>{all ? "Order history" : "Track order"}</h2>
        {!orders.length && <p>There are no orders yet.</p>}
        {(all ? orders : orders.slice(0, 1)).map((o) => (
          <section className="mk-ticket" key={o.id}>
            <h3 data-status={o.status}>
              {o.status} · {o.profile.city}
            </h3>
            <small>{o.id}</small>
            <p>{destination(o.profile)}</p>
            {summary(o.cart, false, o.profile)}
            {["Placed", "Accepted"].includes(o.status) && o.cancellable !== false && (
              <button disabled={busy} onClick={() => dispatch("cancel_order", { order_id: o.id })}>
                Cancel order
              </button>
            )}
          </section>
        ))}
        <button onClick={() => move("order")}>Start a new request</button>
        {!all && <button onClick={() => go("history")}>All orders</button>}
      </>
    );
  }
  function content(tab: string, move: Move, small = false) {
    if (tab === "restaurant") return <RestaurantAdmin state={st} go={go} />;
    if (tab === "address")
      return (
        <>
          {feedback()}
          <ProfileForm
            s={st}
            addressOnly
            busy={busy}
            key={JSON.stringify(p)}
            save={async (profile) => {
              if (await dispatch("profile", profile)) go("cart");
            }}
          />
          <button onClick={() => go("cart")}>Back to cart</button>
        </>
      );
    if (tab === "account") return <Account state={st} go={go} />;
    if (tab === "order") return chat(move, small);
    if (tab === "discover") return discover();
    return (
      <>
        {feedback()}
        {tab === "profile" && (
          <div className="mk-row">
            <small>{st.account?.email || "Guest session"}</small>
            <button onClick={() => go("account")}>
              {st.account ? "Manage account" : "Sign in or sign up"}
            </button>
          </div>
        )}
        {tab === "profile" ? (
          <ProfileForm
            s={st}
            key={JSON.stringify(p)}
            busy={busy}
            save={async (profile) => {
              if (await dispatch("profile", profile)) move("order");
            }}
          />
        ) : tab === "cart" ? (
          basket(move)
        ) : tab === "review" ? (
          checkout(move)
        ) : (
          tracking(move, tab === "history")
        )}
      </>
    );
  }
  function panel(scene: number, jump: (scene: number) => void) {
    const tabs = ["city", "profile", "order", "cart", "review", "tracking"];
    const tab = tabs[scene - 17];
    const move = (screen: string) =>
      tabs.includes(screen) ? jump(tabs.indexOf(screen) + 17) : go(screen);
    return (
      <div className="flow-panel mk mk-mini" key={tab}>
        <div className="flow-scroll mk-stack">
          {tab === "city" ? (
            <>
              <h2>Delivery city</h2>
              <p>Explore all six cities. Each has 20 restaurants and 500 dishes.</p>
              {citySelect()}
              {feedback()}
              <button className="mk-primary" disabled={busy} onClick={() => move("profile")}>
                Delivery preferences
              </button>
              <button onClick={() => go("discover")}>Browse {city}</button>
            </>
          ) : (
            content(tab, move, true)
          )}
        </div>
      </div>
    );
  }
  if (route === "home")
    return (
      <App
        live={{
          city,
          accountLabel: st.account ? "Account" : "Sign in",
          openAccount: () => go("account"),
          cityRestaurants: st.cityRestaurants,
          cityDishes: st.cityDishes,
          count: cart.count,
          total: cart.total,
          go,
          panel,
        }}
      />
    );
  const side = ["order", "discover", "profile"].includes(route);
  return (
    <div className="mk mk-full">
      <header>
        <div className="mk-shell">
          <div className="mk-row">
            <button className="mk-logo" onClick={() => go("home")}>
              Twiggy<span>Genie</span>
            </button>
            <div className="mk-wrap mk-actions">
              {route !== "restaurant" && citySelect()}
              <button className="mk-account-link" onClick={() => go("account")}>
                {st.account ? "Account" : "Sign in"}
              </button>
            </div>
          </div>
          <nav>
            {["discover", "order", "profile", "cart", "history"].map((page) => (
              <button
                key={page}
                aria-current={route === page ? "page" : undefined}
                onClick={() => go(page)}
              >
                {titles[page]}
                {page === "cart" ? " (" + cart.count + ")" : ""}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className={"mk-shell mk-main " + (side ? "" : "mk-narrow")}>
        <div className="mk-stack" key={route}>
          {route !== "account" && route !== "restaurant" && route !== "order" && restrictions && (
            <div className="mk-tags">{restrictions}</div>
          )}
          {content(route, go)}
        </div>
        {side && (
          <aside className="mk-stack" aria-label="Live cart">
            {basket(go)}
          </aside>
        )}
      </main>
      {side && !!cart.count && (
        <button className="mk-dock" onClick={() => go("cart")}>
          View cart ({cart.count}) · {money(cart.total)}
        </button>
      )}
    </div>
  );
}
