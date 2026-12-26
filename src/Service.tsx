import {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  type ReactNode,
  type CSSProperties,
} from "react";
import type { Dish, Profile } from "./App";
import type { Props } from "./Tour";
import { food, ease } from "./FoodMotion";
import { Journey } from "./Journey";
import { PlatedDish, hasSculpture } from "./Scenes";
import "./service.css";
import "./ordering.css";
import { commonAllergens, intent } from "./genie";

export const serviceIndex = {
  login: 17,
  signup: 18,
  chat: 19,
  cart: 20,
  review: 21,
  tracking: 22,
} as const;
const at = serviceIndex;
export const serviceChapters = [
  ["Log in", "Welcome", "Back", "macaroni"],
  ["Sign up", "Join the", "Kitchen", "sandwich"],
  ["Genie chat", "Ask", "Genie", "momos"],
  ["Cart", "Your", "Cart", "rolls"],
  ["Order review", "One last", "Look", "skewers"],
  ["Tracking", "Order", "Tracking", "waffle"],
];
const rupees = (p: number) => "₹" + p.toLocaleString("en-IN");
type Jump = (n: number) => void;
type FlowProps = {
  data: Props;
  i: number;
  p: number;
  jump: Jump;
  order: (d: Dish) => void;
  reduced: boolean;
};
type Flow = FlowProps & { cartChanged: boolean; fromReview: { current: boolean } };
const icons: Record<string, string> = {
  pulse: "M2 12h5l3-8 4 16 3-8h5",
  history: "M3 5v6h6M4 11a8.5 8.5 0 1 1 2 7M12 7v5l3 2",
  sliders: "M4 6h4m4 0h8M4 18h8m4 0h4M8 3v6m8 6v6",
  mic: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v4M9 21h6",
  mail: "M3 5h18v14H3ZM3 6l9 7 9-7",
  close: "M6 6l12 12M6 18 18 6",
  activity: "M2 12h5l3-8 4 16 3-8h5",
  down: "M6 9l6 6 6-6",
  login: "M10 4h9v16h-9M3 12h12m-4-4 4 4-4 4",
  signup: "M15 21v-1c0-3-2-5-6-5s-6 2-6 5v1M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm10 5v6m-3-3h6",
  chat: "M12 3a9 9 0 0 0-8 13l-1 5 5-1a9 9 0 1 0 4-17zM12 7q0 5-5 5 5 0 5 5 0-5 5-5-5 0-5-5Z",
  cart: "M4 7h16l1 14H3ZM8 10V6a4 4 0 1 1 8 0v4",
  review: "M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2zM9 9h6m-6 4h4",
  tracking: "M12 22S4 15 4 10a8 8 0 1 1 16 0c0 5-8 12-8 12Zm0-15a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z",
  right: "M4 12h16m-6-6 6 6-6 6",
  send: "M12 20V4m-7 7 7-7 7 7",
  user: "M4 21v-2a7 6 0 0 1 7-6h2a7 6 0 0 1 7 6v2M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z",
  lock: "M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  check: "M4 12l5 5 11-11",
  time: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18m0 5v5l4 2",
  leaf: "M20 4C13 4 4 6 4 13a7 7 0 0 0 7 7c7 0 9-8 9-16ZM4 20l11-10",
  edit: "M4 16 16 4l4 4L8 20H4ZM13 7l4 4",
};
const names = Object.keys(at);
function Icon({ id }: { id: string }) {
  return (
    <svg
      width="21"
      height="21"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[id]} />
    </svg>
  );
}
export function ServiceNav({ i, jump, live }: { i: number; jump: Jump; live?: boolean }) {
  return (
    <nav className="flow-nav" aria-label="Order chapters">
      {[
        live ? "City" : "Login",
        live ? "Profile" : "Sign up",
        "Genie",
        "Cart",
        "Review",
        "Track",
      ].map((label, j) => (
        <button
          key={j}
          onClick={() => jump(at.login + j)}
          aria-label={live && j < 2 ? label : serviceChapters[j][0]}
          aria-current={i === at.login + j ? "step" : undefined}
        >
          <span>
            <Icon id={names[j]} />
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
}
function PanelTitle({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flow-heading">
      <div>
        <Icon id={icon} />
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}
function Primary({
  children,
  onClick,
  disabled,
  submit,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  submit?: boolean;
}) {
  return (
    <button
      type={submit ? "submit" : "button"}
      className="buy flow-primary"
      onClick={onClick}
      disabled={disabled}
    >
      {children}
      <Icon id="right" />
    </button>
  );
}
function Demo() {
  return <span className="flow-demo">Demo</span>;
}
function FoodPic({ dish }: { dish: Dish }) {
  return (
    <div className={"flow-thumb flow-" + dish.image}>
      <img src={food(dish.image)} alt="" />
    </div>
  );
}
function Access({ flow, signup }: { flow: Flow; signup: boolean }) {
  const { data: x, jump } = flow;
  const user = x.profile;
  const [name, rename] = useState(user?.name || "");
  const [address, setAddress] = useState(user?.address || "12 Sample Lane, Indiranagar");
  const [diet, setDiet] = useState<Profile["diet"]>(user?.diet || "Vegetarian");
  const [email, setEmail] = useState(signup ? "" : "demo@twiggy.example");
  const [password, setPassword] = useState(signup ? "" : "Kitchen1");
  const [visible, show] = useState(false);

  const [error, warn] = useState("");
  const [city, town] = useState(user?.city || "Bengaluru");
  const [budget, limit] = useState(user?.budget || "");
  const [allergens, avoid] = useState(user?.allergens || []);
  const editing = signup && !!user && flow.fromReview.current;
  const enteredName = signup ? name.trim() : user?.name || "Aarav";
  return (
    <form
      className="flow-panel flow-auth flow-scroll"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!editing) {
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
            return warn("Enter a valid demo email.");
          if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
            return warn("Use 8+ characters including a letter and number.");
          if (!signup && (email.trim() !== "demo@twiggy.example" || password !== "Kitchen1"))
            return warn("Use the sample email and password below.");
        }
        if (!enteredName || !address.trim() || !city.trim())
          return warn("Enter a sample name, address and city.");
        if (budget && (!/^\d+$/.test(budget) || Number(budget) > 100000 || Number(budget) < 1))
          return warn("Enter a budget between ₹1 and ₹1,00,000.");
        x.save({
          name: enteredName,
          city,
          address: address.trim(),
          diet,
          allergens,
          budget,
        });
        jump(x.count && flow.fromReview.current ? at.review : at.chat);
        flow.fromReview.current = false;
      }}
    >
      <PanelTitle
        title={editing ? "Delivery details" : signup ? "Create an account" : "Log in"}
        icon={signup ? "signup" : "login"}
      >
        <Demo />
      </PanelTitle>
      <p className="flow-caption">
        {signup
          ? "Use fictional details for your demo profile."
          : "Your demo profile keeps your cart with you."}
      </p>
      {!editing && (
        <>
          <label className="flow-field">
            Demo email
            <span>
              <input
                type="email"
                autoComplete="off"
                placeholder="demo@twiggy.example"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </span>
          </label>
          <label className="flow-field">
            Demo password
            <span>
              <input
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="flow-text" onClick={() => show(!visible)}>
                {visible ? "Hide" : "Show"}
              </button>
            </span>
          </label>
          <small>
            {signup
              ? "Fictional credentials only · 8+ characters, letter and number. Passwords are discarded."
              : "Sample only · demo@twiggy.example / Kitchen1"}
          </small>
        </>
      )}
      {signup && (
        <label className="flow-field">
          Display name
          <span>
            <input
              aria-label="Display name"
              maxLength={32}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </span>
        </label>
      )}
      {signup ? (
        <>
          <label className="flow-field">
            Delivery address
            <span>
              <Icon id="tracking" />
              <input
                aria-label="Delivery address"
                autoComplete="off"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={86}
              />
            </span>
          </label>
          <label className="flow-field">
            Food preference
            <span>
              <Icon id="leaf" />
              <select value={diet} onChange={(e) => setDiet(e.target.value as Profile["diet"])}>
                {["Vegan", "Vegetarian", "Jain", "Eggetarian", "Non-vegetarian"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </span>
          </label>
          <details className="nk-profile">
            <summary>
              Allergens, city & budget{" "}
              {allergens.length ? "· " + allergens.length + " excluded" : ""}
            </summary>
            <label className="flow-field">
              City
              <span>
                <input
                  aria-label="City"
                  value={city}
                  onChange={(e) => town(e.target.value)}
                  maxLength={50}
                />
              </span>
            </label>
            <label className="flow-field">
              Budget (₹)
              <span>
                <input
                  aria-label="Budget"
                  placeholder="Optional"
                  inputMode="numeric"
                  value={budget}
                  onChange={(e) => limit(e.target.value)}
                  maxLength={6}
                />
              </span>
            </label>
            <fieldset>
              <legend>Avoid these allergens</legend>
              <div className="k-chips">
                {[...new Set([...commonAllergens, ...allergens])].map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={allergens.includes(a)}
                    onClick={() =>
                      avoid((v) => (v.includes(a) ? v.filter((b) => b !== a) : [...v, a]))
                    }
                  >
                    {allergens.includes(a) ? "✓ " : ""}
                    {a}
                  </button>
                ))}
              </div>
            </fieldset>
            <Memory x={x} />
          </details>
        </>
      ) : null}
      {error && (
        <p className="flow-warning" role="alert">
          {error}
        </p>
      )}
      <Primary submit>{editing ? "Save and review" : signup ? "Sign up" : "Log in"}</Primary>
      <div className="flow-auth-links">
        <button
          className="flow-text"
          type="button"
          onClick={() => jump(editing ? at.review : signup ? at.login : at.signup)}
        >
          {editing ? "Back to review" : signup ? "Already a member? Log in" : "New here? Sign up"}
        </button>
        <button
          type="button"
          className="flow-secondary"
          onClick={() => {
            flow.fromReview.current = false;
            jump(at.chat);
          }}
        >
          {user ? "Back to Genie" : "Continue as guest"}
        </button>
      </div>
    </form>
  );
}
function Qty({ flow, d }: { flow: Flow; d: Dish }) {
  const { data: x, order } = flow;
  const why = x.reason(d);
  return x.cart[d.id] ? (
    <div className="flow-qty">
      <button onClick={() => x.remove(d)} aria-label={"Remove one " + d.name}>
        −
      </button>
      <b aria-live="polite">{x.cart[d.id]}</b>
      <button
        onClick={() => order(d)}
        aria-label={"Add one " + d.name}
        disabled={!!why}
        title={why}
      >
        +
      </button>
    </div>
  ) : (
    <button
      disabled={!!why}
      title={why}
      className="flow-add"
      aria-label={"Add " + d.name + " to cart"}
      onClick={() => order(d)}
    >
      {why ? "Blocked" : "+ Add"}
    </button>
  );
}
function Row({ flow, d, cart = false }: { flow: Flow; d: Dish; cart?: boolean }) {
  const qty = flow.data.cart[d.id] || 0;
  return (
    <div className="flow-food-row">
      <FoodPic dish={d} />
      <div className="flow-food-name">
        <b>{d.name}</b>
        <small>
          <strong>{rupees(d.price * (cart ? qty : 1))}</strong>
          {cart ? (qty > 1 ? " · " + rupees(d.price) + " each" : " · " + d.kind) : " · " + d.eta}
        </small>
        {!cart && (
          <small>
            {d.restaurant} · Heat {d.spice}/5
            <br />
            Allergens · {d.allergens?.join(", ") || "None listed"}
            <br />
            {[
              ...flow.data.rules.diets,
              ...flow.data.rules.allergens.map((a) => "No " + a),
              flow.data.rules.limit ? "Within budget" : "",
              flow.data.query.minutes ? "Within ETA" : "",
            ]
              .filter(Boolean)
              .join(" · ") || d.kind + " · Open now"}
          </small>
        )}
      </div>
      <Qty flow={flow} d={d} />
    </div>
  );
}
function Overlay({
  title,
  children,
  close,
  drawer = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => {
      el.close();
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={"k-sheet" + (drawer ? " k-drawer" : "")}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button type="button" className="k-tool" onClick={close} aria-label="Close panel">
            <Icon id="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
function Memory({ x }: { x: Props }) {
  return (
    <div className="k-memory">
      <label className="flow-check">
        <input
          type="checkbox"
          checked={x.tools.memory}
          onChange={(e) => x.tools.remember(e.target.checked)}
        />
        Remember me on this browser
      </label>
      <p>
        Optional. Saves the demo profile, address, filters and recent chat locally. Use fictional
        details. Turning it off removes the saved copy.
      </p>
      <p role="status">{x.tools.storageNotice}</p>
    </div>
  );
}
function Answer({ text, reduced }: { text: string; reduced: boolean }) {
  const [n, show] = useState(reduced ? text.length : 3);
  useEffect(() => {
    if (reduced) {
      show(text.length);
      return;
    }
    const id = setInterval(
      () =>
        show((j) => {
          if (j + 4 >= text.length) clearInterval(id);
          return j + 4;
        }),
      19,
    );
    return () => clearInterval(id);
  }, [text, reduced]);
  return <span aria-label={text}>{text.slice(0, n)}</span>;
}
function ChatDish({ flow, dish: d, editing }: { flow: Flow; dish: Dish; editing: boolean }) {
  const x = flow.data;
  const qty = x.cart[d.id] || 0;
  const tags = [
    ...x.rules.diets,
    ...x.rules.allergens.map((a) => "No " + a),
    x.rules.limit !== undefined
      ? d.price === x.rules.limit
        ? "At budget"
        : rupees(x.rules.limit - d.price) + " below limit"
      : "",
    x.query.minutes ? "Within " + x.query.minutes + " min" : "",
  ].filter(Boolean);
  const fit = tags.join(" · ") || d.kind + (d.spicy ? " · Spicy" : " · Mild");
  return (
    <article className="flow-food-row chat-dish" aria-label={d.name}>
      <FoodPic dish={d} />
      <div className="chat-title">
        <button
          className="nk-dish"
          aria-label={"View " + d.name}
          onClick={() => x.tools.details(d)}
        >
          <b>{d.name}</b> <span aria-hidden>↗</span>
        </button>
        <span>
          {d.restaurant} · {d.eta}
        </span>
        <div className="chat-heat">
          <span aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => (
              <i key={n} className={n <= d.spice ? "hot" : ""} />
            ))}
          </span>
          Heat {d.spice}/5
        </div>
      </div>
      <div className="chat-ingredients">
        <p>
          <strong>Allergens</strong> · {d.allergens?.join(", ") || "None listed"}
        </p>
        {editing && x.issue ? (
          <p className="chat-conflict">Check cart · {x.issue}</p>
        ) : (
          <p>
            <Icon id="check" />
            {editing ? "In your cart" : fit}
            <button className="nk-why" onClick={() => x.tools.details(d)}>
              Details
            </button>
          </p>
        )}
      </div>
      <div className="chat-actions">
        <strong>
          {rupees(d.price * (qty || 1))}
          {qty > 1 && (
            <small>
              {qty} × {rupees(d.price)}
            </small>
          )}
        </strong>
        <Qty flow={flow} d={d} />
      </div>
    </article>
  );
}

function MiniChat({ flow, onFocusDish }: { flow: Flow; onFocusDish: (image?: string) => void }) {
  const { data: x, jump } = flow;
  const [draft, type] = useState("");
  const tk = x.tools,
    hi = tk.hinglish;
  const titles = {
    tools: "Chat settings",
    limits: "Your preferences",
    cart: "Your cart",
    clear: "Clear request filters?",
    history: "Conversation history",
    states: "Try the demo",
  };
  const [popup, open] = useState<keyof typeof titles>();
  const [day, setDay] = useState(() => document.documentElement.dataset.twTheme === "day");
  const [failure, setFailure] = useState(false);
  const openCart = () =>
    matchMedia("(max-width:760px)").matches && x.count ? open("cart") : jump(at.cart);

  const [busy, waiting] = useState(false);
  const [activity, showActivity] = useState(false);
  const [index, setIndex] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  const sample = x.query.text === "Show me the menu.";
  const last = x.thread.at(-1);
  const current =
    last &&
    (last.request === x.query.text ||
      last.action === "clarify" ||
      (sample && last.action === "reset"))
      ? last
      : undefined;
  const prompt =
    current?.request ?? (sample ? (hi ? "Aaj kya khaayein?" : "Any dinner ideas?") : x.query.text);
  const edit = current?.edit;
  const history = current ? x.thread.slice(0, -1) : x.thread;
  const matches = x.results.filter(
    (d) => !x.reason(d) || (x.cart[d.id] && x.reason(d).startsWith("Over")),
  );
  const priority = ["momos", "macaroni", "sandwich", "rolls", "skewers", "waffle"];
  const rank = (d: Dish) => (priority.includes(d.id) ? priority.indexOf(d.id) : priority.length);
  const inCart = sortedCart(x).sort(
    (a, b) => Number(b.id === edit?.dishId) - Number(a.id === edit?.dishId),
  );
  const picks = edit
    ? inCart
    : sample
      ? [...matches].sort((a, b) => rank(a) - rank(b)).slice(0, 2)
      : matches;
  const position = Math.min(index, Math.max(picks.length - 1, 0));
  const dish = picks[position];
  const filters = [
    ...x.rules.diets,
    ...x.rules.unknown.map((u) => "Unverified · " + u),
    ...x.rules.allergens.map((a) => "No " + a),
    x.rules.limit !== undefined ? rupees(x.rules.limit) + " max" : "",
    x.query.minutes ? x.query.minutes + " min" : "",
  ].filter(Boolean);
  const reply = () => {
    if (x.expired) return "Your session expired. Open full chat to resume.";
    if (x.rules.unsupported)
      return "I cannot verify " + x.rules.unknown.join(", ") + ". Ordering is paused.";
    if (current?.action === "clarify" || current?.action === "reset") return current.answer;
    if (hi && dish && !edit) return picks.length + " options mile. Details dekhein?";
    if (edit?.status === "blocked") return current?.answer;
    if (x.issue) return "Check your cart before ordering. " + x.issue;
    if (edit)
      return !x.count
        ? "Your cart is empty."
        : x.issue ||
            x.count + (x.count === 1 ? " item" : " items") + " in your cart · " + rupees(x.total);
    if (!dish)
      return (
        x.issue ||
        (x.results.length
          ? "Nothing else fits the remaining budget."
          : current?.answer || "No matches for this request.")
      );
    if (sample) return "How about " + (dish.spicy ? "something spicy?" : "a lighter bite?");
    return picks.length === 1 ? "Here’s a match." : picks.length + " dishes match your request.";
  };
  const search = (q: string, choice?: Dish) => {
    const text = q.trim();
    if (!text) return;
    type("");
    open(undefined);
    setFailure(false);
    if (intent(text) === "review") return jump(x.count ? at.review : at.cart);
    if (intent(text) === "cart") return openCart();
    setIndex(0);
    showActivity(false);
    const response = tk.ask(text, choice, picks);
    waiting((!flow.reduced && !response.edit && !response.action) || /slow search/i.test(text));
  };
  useEffect(() => {
    if (!busy) return;
    const id = setTimeout(() => waiting(false), /slow search/i.test(prompt) ? 3000 : 430);
    return () => clearTimeout(id);
  }, [busy, prompt, x.thread]);
  useLayoutEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.querySelector<HTMLElement>(".flow-user-bubble")?.offsetTop ?? 0;
  }, [busy, prompt, x.thread, activity]);
  useLayoutEffect(() => {
    onFocusDish(dish?.image ?? "genie");
  }, [dish?.image, onFocusDish]);
  return (
    <div className="flow-panel flow-chat">
      <PanelTitle icon="chat" title="Genie chat">
        <div className="chat-links">
          <button
            className="flow-text k-tool"
            aria-label="Chat settings"
            onClick={() => open("tools")}
          >
            <Icon id="sliders" />
          </button>
          <button className="flow-text" onClick={() => x.go("order")}>
            Full chat ↗
          </button>
        </div>
      </PanelTitle>
      {filters.length > 0 && (
        <div className="flow-tags">
          <span title={filters.join(" · ")}>{filters.join(" · ")}</span>
          {(x.query.budget !== undefined ||
            x.query.minutes !== undefined ||
            x.query.category ||
            x.query.dish ||
            x.query.spicy ||
            x.query.mild) && (
            <button onClick={() => search("Reset search")} className="flow-text">
              Reset search
            </button>
          )}
          <button className="flow-text" onClick={() => open("limits")}>
            Edit
          </button>
        </div>
      )}
      <div
        className="flow-scroll flow-dialogue"
        ref={log}
        role="log"
        aria-label="Genie conversation"
        tabIndex={0}
      >
        {history.map((t, i) => (
          <div key={i} className="flow-earlier">
            <p>{t.request}</p>
            <small>{t.answer}</small>
          </div>
        ))}
        <div className="chat-turn">
          <div className="flow-user-bubble">{prompt}</div>
          {x.order && (
            <button className="k-order" onClick={() => jump(at.tracking)}>
              {x.order.id} · {x.order.cancelled ? "Cancelled" : states[x.order.stage]} ↗
            </button>
          )}
          <div className="flow-reply">
            <span>
              <Icon id="chat" />
            </span>
            {busy ? (
              <span aria-label="Finding dishes" className="flow-typing">
                {/slow search/i.test(prompt) ? (
                  "Still searching…"
                ) : (
                  <>
                    <i />
                    <i />
                    <i />
                  </>
                )}
              </span>
            ) : (
              <Answer key={reply()} text={reply() || ""} reduced={flow.reduced || sample} />
            )}
          </div>
          {!busy && (
            <>
              {failure && (
                <div className="k-notice" role="alert">
                  Demo connection failed. Cart unchanged.{" "}
                  <button
                    className="flow-text"
                    onClick={() => {
                      setFailure(false);
                      search("Show alternatives");
                    }}
                  >
                    Retry search →
                  </button>
                </div>
              )}
              {x.expired && (
                <button className="flow-text" onClick={tk.resume}>
                  Resume demo
                </button>
              )}
              {current?.action === "clarify" && (
                <div className="k-chips">
                  {["Momos", "Noodles", "Dosa"].map((a) => (
                    <button key={a} onClick={() => search(a)}>
                      {a}
                    </button>
                  ))}
                </div>
              )}
              {current?.clarify?.length ? (
                <div className="k-chips">
                  {x.menu
                    .filter((d) => current.clarify?.includes(d.id))
                    .map((d) => (
                      <button key={d.id} onClick={() => search(current.request, d)}>
                        {d.name}
                      </button>
                    ))}
                </div>
              ) : null}
              <div className="chat-tools">
                <button
                  className="chat-activity"
                  onClick={() => showActivity(!activity)}
                  aria-expanded={activity}
                  aria-controls="genie-steps"
                >
                  <Icon id="activity" />
                  Genie activity
                  <Icon id="down" />
                </button>
                {!activity && picks.length > 1 && (
                  <div className="chat-pager">
                    <button
                      aria-label="Previous dish"
                      onClick={() => setIndex((position + picks.length - 1) % picks.length)}
                    >
                      <Icon id="right" />
                    </button>
                    <span>
                      {position + 1} / {picks.length}
                    </span>
                    <button
                      aria-label="Next dish"
                      onClick={() => setIndex((position + 1) % picks.length)}
                    >
                      <Icon id="right" />
                    </button>
                  </div>
                )}
              </div>
              <div id="genie-steps" hidden={!activity}>
                <ol>
                  <li>
                    <b>Search kitchens</b>
                    <span>
                      {new Set(x.menu.map((d) => d.restaurant)).size} demo kitchens ·{" "}
                      {x.menu.length} dishes
                    </span>
                  </li>
                  <li>
                    <b>Read preferences</b>
                    <span>{filters.join(" · ") || "No restrictions set"}</span>
                  </li>
                  <li>
                    <b>{edit ? "Check requested change" : "Search menu"}</b>
                    <span>
                      {edit
                        ? edit.status === "updated"
                          ? "Cart updated"
                          : "Change blocked"
                        : matches.length + " of " + x.menu.length + " dishes match"}
                    </span>
                  </li>
                  <li>
                    <b>Check cart</b>
                    <span>{x.issue || (x.count ? rupees(x.total) : "Empty")}</span>
                  </li>
                  {x.order && (
                    <li>
                      <b>{x.order.id}</b>
                      <span>{x.order.cancelled ? "Cancelled" : states[x.order.stage]}</span>
                    </li>
                  )}
                </ol>
                <small>Simulated activity. Ingredients and cross-contact are unverified.</small>
              </div>
              {!activity && (
                <div className="flow-match">
                  {dish && !failure && !x.rules.unsupported && (
                    <ChatDish flow={flow} dish={dish} editing={!!edit} />
                  )}
                  {sample && tk.past && (
                    <button className="flow-text" onClick={() => tk.details(tk.past!)}>
                      From your orders · {tk.past.name} ↗
                    </button>
                  )}
                  {!dish && !x.rules.unsupported && !x.expired && (
                    <button className="flow-text" onClick={() => search("Show alternatives")}>
                      {edit ? "Browse dishes" : "Find alternatives with these restrictions"}
                    </button>
                  )}
                  {x.rules.unsupported && (
                    <p className="flow-warning">
                      No matches until this is resolved.{" "}
                      <button className="flow-text" onClick={() => open("limits")}>
                        Review restrictions →
                      </button>
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <form
        className="flow-composer"
        onSubmit={(e) => {
          e.preventDefault();
          search(draft);
        }}
      >
        <input
          autoComplete="off"
          aria-label="Message Genie"
          maxLength={180}
          value={draft}
          placeholder={hi ? "Kya khaoge?" : x.count === 1 ? "Try “Make it two”" : "Ask Genie…"}
          onChange={(e) => type(e.target.value)}
        />
        <button type="submit" disabled={!draft.trim() || x.expired} aria-label="Send message">
          <Icon id="send" />
        </button>
        <button
          type="button"
          className="k-voice"
          aria-label="Voice ordering"
          onClick={() => tk.voice((q) => search(q))}
        >
          <Icon id="mic" />
        </button>
      </form>
      <Primary onClick={openCart}>
        {hi ? "Cart dekho" : "View cart"}
        {x.count
          ? " · " + x.count + (x.count === 1 ? " item" : " items") + " · " + rupees(x.total)
          : ""}
      </Primary>
      {popup && (
        <Overlay
          key={popup}
          title={titles[popup]}
          close={() => open(undefined)}
          drawer={popup === "cart"}
        >
          {popup === "cart" && (
            <>
              {inCart.map((d) => (
                <LineItem key={d.id} d={d} flow={flow} />
              ))}
              {!x.count && <p>Your cart is empty. Ask Genie to find a dish.</p>}
              {x.issue && <Problem flow={flow} />}
              <div className="flow-total">
                <b>Subtotal</b>
                <strong>{rupees(x.total)}</strong>
              </div>
              <p>Demo only. No order has been placed.</p>
              <Primary onClick={() => jump(at.cart)}>Open cart</Primary>
              <button className="flow-text" onClick={() => open(undefined)}>
                Continue chatting
              </button>
            </>
          )}
          {popup === "tools" && (
            <>
              <div className="k-menu">
                <button onClick={() => open("limits")}>
                  Diet, allergens & limits <Icon id="leaf" />
                </button>
                <button onClick={() => open("history")}>
                  Conversation history <Icon id="history" />
                </button>
                <button onClick={tk.language}>
                  Chat language <b>{hi ? "Hinglish → English" : "English → Hinglish"}</b>
                </button>
                <button
                  onClick={() => {
                    document.documentElement.dataset.twTheme = day ? "night" : "day";
                    setDay(!day);
                  }}
                >
                  Ordering theme <b>{day ? "Light → Dark" : "Dark → Light"}</b>
                </button>
                <button onClick={() => x.go("profile")}>Edit profile ↗</button>
                <button onClick={() => x.go("group")}>Group order ↗</button>
                <button onClick={() => x.go("discover")}>Explore restaurants ↗</button>
                <button onClick={() => open("states")}>Try demo states →</button>
                {tk.stock.length > 0 && <button onClick={tk.restore}>Restore inventory</button>}
                <button
                  onClick={() => {
                    tk.reset();
                    tk.history();
                    open(undefined);
                    setIndex(0);
                    showActivity(false);
                  }}
                >
                  New chat · keep dietary rules
                </button>
              </div>
              <Memory x={x} />
            </>
          )}
          {popup === "limits" && (
            <>
              <h3>Saved profile</h3>
              <p>
                {[
                  x.profile?.diet,
                  ...(x.profile?.allergens || []).map((a) => "No " + a),
                  x.profile?.budget && rupees(+x.profile.budget) + " budget",
                ]
                  .filter(Boolean)
                  .join(" · ") || "No profile restrictions."}
              </p>
              <button className="flow-text" onClick={() => x.go("profile")}>
                Edit profile ↗
              </button>
              <h3>This request</h3>
              <p>
                {[
                  ...new Set([
                    ...x.query.carried,
                    x.query.diet,
                    ...x.query.allergens.map((a) => "No " + a),
                    ...x.query.unknown.map((a) => "Unverified · " + a),
                    x.query.minutes !== undefined && x.query.minutes + " min",
                    x.query.budget !== undefined && rupees(x.query.budget) + " max",
                  ]),
                ]
                  .filter(Boolean)
                  .join(" · ") || "No temporary restrictions."}
              </p>
              <div className="k-chips">
                {[
                  "Vegetarian",
                  "Vegan",
                  "Jain",
                  "No peanuts",
                  "No milk",
                  "Under ₹300",
                  "Within 30 minutes",
                ].map((q) => (
                  <button key={q} onClick={() => search(q)}>
                    {q}
                  </button>
                ))}
              </div>
              <p>Sample menu. Ingredients and cross-contact are unverified.</p>
              <button className="flow-text" onClick={() => search("Reset search")}>
                Reset price, time & dish
              </button>
              <button className="flow-secondary" onClick={() => open("clear")}>
                Clear request restrictions…
              </button>
            </>
          )}
          {popup === "clear" && (
            <>
              <p>
                This removes the diet, allergen and search filters from this request. Your saved
                profile still applies.
              </p>
              <p className="k-notice">{filters.join(" · ") || "No active rules"}</p>
              <Primary
                onClick={() => {
                  tk.clear();
                  setIndex(0);
                  open(undefined);
                  showActivity(false);
                  setFailure(false);
                }}
              >
                Clear request restrictions
              </Primary>
              <button className="flow-text" onClick={() => open(undefined)}>
                Keep restrictions
              </button>
            </>
          )}
          {popup === "history" && (
            <>
              {x.thread.length ? (
                x.thread
                  .slice()
                  .reverse()
                  .map((t, i) => (
                    <div key={i} className="k-history">
                      <b>{t.request}</b>
                      <p>{t.answer}</p>
                    </div>
                  ))
              ) : (
                <p>Ask Genie for a dish to start a conversation.</p>
              )}
              <button
                className="flow-text"
                onClick={() => {
                  tk.history();
                  open(undefined);
                }}
              >
                Clear past turns
              </button>
              <Memory x={x} />
            </>
          )}
          {popup === "states" && (
            <div className="k-menu">
              <button onClick={() => search("Slow search")}>Slow search</button>
              <button
                onClick={() => {
                  setFailure(true);
                  open(undefined);
                  showActivity(false);
                }}
              >
                Connection failure
              </button>
              <button onClick={() => search("Smoky Butter Paneer")}>Closed kitchen</button>
              <button onClick={() => search("Warm Gulab Jamun")}>Missing ingredient tags</button>
              <button onClick={() => search("Chilli & Aloo Samosas, no peanuts")}>
                Peanut conflict
              </button>
              <button onClick={() => search("Food under ₹10")}>No results</button>
              <button onClick={() => jump(at.cart)}>Test availability in cart →</button>
            </div>
          )}
        </Overlay>
      )}
    </div>
  );
}

function LineItem({ d, flow }: { d: Dish; flow: Flow }) {
  const x = flow.data;
  const [choose, set] = useState(false);
  const why = x.tools.issue(d);
  const options = x.tools.choices(d).slice(0, 3);
  return (
    <div className="k-item">
      <Row d={d} flow={flow} cart />
      <div className="k-item-actions">
        <span>{why || d.restaurant}</span>
        <button className="flow-text" aria-expanded={choose} onClick={() => set(!choose)}>
          {choose ? "Close" : "Replace"}
        </button>
        <button className="flow-secondary" onClick={() => x.tools.removeAll(d)}>
          Remove
        </button>
      </div>
      {choose && (
        <div className="k-chips">
          {options.map((a) => (
            <button key={a.id} onClick={() => x.tools.swap(d, a)}>
              {a.name} · {rupees(a.price)}
            </button>
          ))}
          {!options.length && (
            <p className="k-foot">No alternatives fit. You can remove this dish.</p>
          )}
        </div>
      )}
    </div>
  );
}
function BillContext({ x }: { x: Props }) {
  const dishes = sortedCart(x);
  return (
    <div className="k-bill">
      <b>{kitchens(dishes)}</b>
      <p>Est. {eta(dishes)} · Demo delivery</p>
      <p>
        Diet · {x.rules.diets.join(", ") || "None selected"} &nbsp; / &nbsp; Avoid ·{" "}
        {x.rules.allergens.join(", ") || "None listed"}
      </p>
      <p>Sample ingredient tags only. Cross-contact unknown.</p>
    </div>
  );
}
const sortedCart = (x: Props) => x.menu.filter((d) => x.cart[d.id] > 0);
function suggestions(flow: Flow) {
  const x = flow.data;
  const priority = ["sandwich", "rolls", "momos", "macaroni", "skewers", "waffle"];
  return [
    ...priority.map((id) => x.menu.find((d) => d.id === id)!),
    ...x.menu.filter((d) => !priority.includes(d.id)),
  ].filter((d) => !["pizza", "burger", "dosa"].includes(d.image) && !x.cart[d.id] && !x.reason(d));
}
function Empty({ flow }: { flow: Flow }) {
  const list = suggestions(flow).slice(0, 2);
  return (
    <>
      <div className="flow-scroll">
        <p className="flow-caption">
          {list.length
            ? "Your cart is empty. Add a dish to get started."
            : "No dishes fit your current settings."}
        </p>
        {list.map((d) => (
          <Row key={d.id} flow={flow} d={d} />
        ))}
      </div>
      <Primary onClick={() => flow.jump(at.chat)}>Ask Genie</Primary>
    </>
  );
}
function Basket({ flow }: { flow: Flow }) {
  const { data: x, jump } = flow;
  const dishes = sortedCart(x);
  const extra = suggestions(flow)[0];
  const limit = x.rules.limit;
  const left = limit !== undefined ? limit - x.total : undefined;
  const budget = Number(x.profile?.budget);
  const over = budget > 0 && x.total > budget;
  const [test, toggle] = useState(false);
  const [changed, update] = useState(false);
  useEffect(() => {
    if (!changed) return;
    const id = setTimeout(() => update(false), 1800);
    return () => clearTimeout(id);
  }, [changed, x.total]);
  return (
    <div
      className="flow-panel flow-basket"
      onClickCapture={(e) => {
        if ((e.target as HTMLElement).closest(".flow-qty button,.flow-add")) update(true);
      }}
    >
      <PanelTitle title="Your cart" icon="cart">
        <span className="flow-demo">
          {x.count} {x.count === 1 ? "item" : "items"}
        </span>
      </PanelTitle>
      {x.count ? (
        <>
          <div className="flow-scroll">
            {dishes.map((d) => (
              <LineItem key={d.id} flow={flow} d={d} />
            ))}
            {x.issue && <Problem flow={flow} />}
            {extra && !x.issue ? (
              <div className="flow-extra">
                <small>Add to cart</small>
                <Row flow={flow} d={extra} />
              </div>
            ) : (
              left !== undefined &&
              left >= 0 && (
                <div className="flow-extra flow-balance">
                  <small>Genie budget</small>
                  <b>
                    {rupees(left)} left of {rupees(limit!)}
                  </b>
                  <div>
                    <i
                      style={{ width: Math.min(100, (x.total / Math.max(1, limit!)) * 100) + "%" }}
                    />
                  </div>
                </div>
              )
            )}
            {over && (
              <p className="flow-warning">
                Over your {rupees(budget)} budget by {rupees(x.total - budget)}.
              </p>
            )}
            <button className="flow-secondary k-test" onClick={() => toggle(true)}>
              Test availability
            </button>
            {test && (
              <Overlay title="Demo availability" close={() => toggle(false)}>
                <p>Simulate an item selling out before checkout. You can restore it here.</p>
                <div className="k-menu">
                  {x.menu
                    .filter((d) => x.cart[d.id] || x.tools.stock.includes(d.id))
                    .map((d) => (
                      <button
                        key={d.id}
                        onClick={() => {
                          x.tools.toggleStock(d.id);
                          toggle(false);
                        }}
                      >
                        {d.name} <b>{x.tools.stock.includes(d.id) ? "Restock" : "Mark sold out"}</b>
                      </button>
                    ))}
                </div>
              </Overlay>
            )}
          </div>
          <div className="flow-total">
            <b>Subtotal</b>
            <strong>{rupees(x.total)}</strong>
          </div>
          <Primary disabled={!!x.issue} onClick={() => jump(at.review)}>
            Review order
          </Primary>
          <button aria-live="polite" className="flow-text" onClick={() => jump(at.chat)}>
            {changed ? "Cart updated · " : ""}Find more with Genie
          </button>
        </>
      ) : (
        <>
          <Empty flow={flow} />
          {x.tools.stock.length > 0 && (
            <button
              className="flow-text"
              onClick={() => x.tools.stock.forEach(x.tools.toggleStock)}
            >
              Restore demo inventory
            </button>
          )}
        </>
      )}
    </div>
  );
}
function Problem({ flow }: { flow: Flow }) {
  return (
    <p role="alert" className="flow-warning">
      {flow.data.issue}{" "}
      <button className="flow-text" onClick={() => flow.data.go("order")}>
        Check with Genie
      </button>
    </p>
  );
}
function Review({ flow }: { flow: Flow }) {
  const { data: x, jump } = flow;
  const [extraStep, display] = useState(false);
  const [checked, check] = useState(false),
    [high, approve] = useState(false),
    [over, allow] = useState(false);
  const total = x.total,
    above = total > 2000,
    budget = Number(x.profile?.budget);
  const exceeded = budget > 0 && total > budget;
  const profile = x.profile;
  const ready = !!profile && !!total && checked && (!exceeded || over) && !x.issue;
  const dishes = sortedCart(x);
  return (
    <div className="flow-panel flow-review">
      <PanelTitle title="Review order" icon="review">
        <button className="flow-text" onClick={() => jump(at.cart)}>
          Edit cart
        </button>
      </PanelTitle>
      {!total ? (
        <Empty flow={flow} />
      ) : (
        <>
          <div className="flow-scroll">
            {flow.cartChanged && (
              <p className="k-notice" role="status">
                Cart changed. Check the new total to confirm again.
              </p>
            )}
            <div className="flow-address">
              <Icon id="tracking" />
              <div>
                {profile ? (
                  <>
                    <b>{profile.name}</b>
                    <p>
                      {profile.address}, {profile.city}
                    </p>
                  </>
                ) : (
                  <b>Add a demo address to continue</b>
                )}
              </div>
              <button
                className="flow-text"
                onClick={() => {
                  flow.fromReview.current = true;
                  jump(profile ? at.signup : at.login);
                }}
              >
                {profile ? "Edit" : "Log in"}
              </button>
            </div>
            <BillContext x={x} />
            <p className="k-foot">
              Listed allergens ·{" "}
              {Array.from(new Set(dishes.flatMap((d) => d.allergens || []))).join(", ") ||
                "None listed"}
            </p>
            {dishes.map((d) => (
              <div key={d.id} className="flow-detail">
                <span>
                  {x.cart[d.id]} × {d.name}
                </span>
                <b>{rupees(d.price * x.cart[d.id])}</b>
              </div>
            ))}
            <div className="flow-detail">
              <span>Delivery</span>
              <b>Free</b>
            </div>
            <div className="flow-total">
              <b>Total</b>
              <strong>{rupees(total)}</strong>
            </div>
            {x.issue && <Problem flow={flow} />}
            {exceeded && (
              <label className="flow-check flow-warning">
                <input type="checkbox" checked={over} onChange={(e) => allow(e.target.checked)} />
                Continue over my {rupees(budget)} budget
              </label>
            )}
            {above && <p className="flow-warning">Above ₹2,000 · a second approval is required.</p>}
            {profile && (
              <label className="flow-check">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => check(e.target.checked)}
                />
                I’ve checked my order. This is a simulation with no real payment or delivery.
              </label>
            )}
          </div>
          {extraStep && (
            <Overlay
              title="Confirm high total"
              close={() => {
                display(false);
                approve(false);
              }}
            >
              <p>This demo order exceeds ₹2,000. Check the amount before you continue.</p>
              <div className="flow-total">
                <b>Order total</b>
                <strong>{rupees(total)}</strong>
              </div>
              <label className="flow-check">
                <input type="checkbox" checked={high} onChange={(e) => approve(e.target.checked)} />
                I approve the higher total of {rupees(total)}.
              </label>
              <Primary
                disabled={!high || !ready}
                onClick={() => {
                  if (ready && high && x.place()) {
                    display(false);
                    jump(at.tracking);
                  }
                }}
              >
                Confirm order · {rupees(total)}
              </Primary>
              <button
                className="flow-text"
                onClick={() => {
                  display(false);
                  approve(false);
                }}
              >
                Back to review
              </button>
            </Overlay>
          )}
          {profile ? (
            <Primary
              disabled={!ready}
              onClick={() => {
                if (!ready) return;
                if (above) {
                  display(true);
                  return;
                }
                if (x.place()) jump(at.tracking);
              }}
            >
              {above ? "Review high total" : "Confirm order"} · {rupees(total)}
            </Primary>
          ) : (
            <Primary
              onClick={() => {
                flow.fromReview.current = true;
                jump(at.login);
              }}
            >
              Log in to continue
            </Primary>
          )}
        </>
      )}
    </div>
  );
}

const states = ["Confirmed", "Accepted", "Preparing", "On the way", "Delivered"];
const statusCopy = [
  "Your demo order is in. Waiting for the kitchen.",
  "The restaurant accepted your order.",
  "The kitchen is preparing your food.",
  "Your rider is heading to your door.",
  "Your simulated delivery is complete.",
];
function Tracking({ flow }: { flow: Flow }) {
  const { data: x, jump } = flow;
  const o = x.order;
  const [lost, disconnect] = useState(false);
  useEffect(() => {
    const offline = () => disconnect(true);
    window.addEventListener("offline", offline);
    return () => window.removeEventListener("offline", offline);
  }, []);
  const [cancel, ask] = useState(false);
  if (lost && o)
    return (
      <div className="flow-panel flow-track">
        <p role="alert">Tracking unavailable. Your order is still saved for this session.</p>
        <Primary onClick={() => disconnect(false)}>Retry tracking</Primary>
      </div>
    );
  const live = !!o && !o.cancelled;
  const stage = live ? o.stage : -1;
  const moving = stage >= 0 && stage < 4;
  const canCancel = stage >= 0 && stage < 2;
  const text = o?.cancelled ? "Order cancelled" : !o ? "Waiting for confirmation" : states[o.stage];
  return (
    <div className="flow-panel flow-track flow-scroll">
      <PanelTitle title="Track order" icon="tracking">
        <span className="flow-demo">{o?.id || "Demo"}</span>
      </PanelTitle>
      <div className="flow-status" role="status">
        <b>{text}</b>
        <p>
          {o?.cancelled
            ? "The simulation has stopped."
            : live
              ? statusCopy[stage]
              : "Confirm a demo order to start this journey."}
        </p>
      </div>
      <Journey stage={stage} night />
      {o && (
        <p className="k-foot">
          {kitchens(x.menu.filter((d) => o.cart[d.id] > 0))} ·{" "}
          {rupees(x.menu.reduce((t, d) => t + (o.cart[d.id] || 0) * d.price, 0))}
        </p>
      )}
      {moving && (
        <button className="flow-text" onClick={() => disconnect(true)}>
          Simulate tracking failure
        </button>
      )}
      <div className="flow-milestones" aria-label="Delivery progress">
        {states.map((v, i) => (
          <span
            className={i <= stage ? "lit" : ""}
            aria-current={i === stage ? "step" : undefined}
            key={v}
          >
            {v}
          </span>
        ))}
      </div>
      {live && (
        <div className="flow-address">
          <Icon id="tracking" />
          <div>
            <b>Deliver to {o.profile.name}</b>
            <p>
              {o.profile.address}, {o.profile.city}
            </p>
          </div>
        </div>
      )}
      {!live ? (
        <Primary onClick={() => jump(x.count ? at.review : at.cart)}>
          {x.count ? "Review order" : "Choose a dish"}
        </Primary>
      ) : moving ? (
        <>
          {cancel && canCancel ? (
            <div className="flow-auth-links">
              <button
                className="flow-text"
                onClick={() => {
                  x.cancel();
                  ask(false);
                }}
              >
                Yes, cancel order
              </button>
              <button className="flow-text" onClick={() => ask(false)}>
                Keep order
              </button>
            </div>
          ) : (
            <Primary onClick={x.advance}>Advance demo status</Primary>
          )}
        </>
      ) : (
        <Primary onClick={() => jump(0)}>Replay kitchen tour</Primary>
      )}
      <div className="flow-auth-links">
        {canCancel && !cancel ? (
          <button className="flow-secondary" onClick={() => ask(true)}>
            Cancel order
          </button>
        ) : (
          <span className="flow-caption">Simulated delivery</span>
        )}
        <button className="flow-text" onClick={() => (o ? x.go("history") : jump(at.chat))}>
          {o ? "My orders" : "Ask Genie"}
        </button>
      </div>
    </div>
  );
}
function Art({ idx, flow, preview }: { idx: number; flow: Flow; preview?: string }) {
  const [, script, title, src] =
    flow.data.live && idx < 2
      ? [
          ["City", "Choose", "City", "macaroni"],
          ["Profile", "Your", "Profile", "sandwich"],
        ][idx]
      : serviceChapters[idx];
  // Checkout artwork is editorial. Only Genie changes its hero with the recommendation.
  const focused = idx === 2 && preview;
  const art = focused ? preview : src;
  const label = flow.data.menu.find((d) => d.image === art)?.name || "Genie";
  return (
    <div className={"flow-art for-" + art}>
      <h1>
        <em>{script}</em> <span>{title}</span>
      </h1>
      {hasSculpture(art) ? (
        <PlatedDish id={art} name={label} progress={flow.p - flow.i} reduced={flow.reduced} />
      ) : (
        <div key={art} className="flow-plating" aria-hidden="true">
          <img className="flow-large" src={food(art === "biryani" ? "bowl" : art)} alt="" />
        </div>
      )}
    </div>
  );
}
export function Service(props: FlowProps) {
  const [preview, setPreview] = useState<string>();
  const fromReview = useRef(false);
  const { i, p, reduced } = props;
  // Keep the checked receipt visible during the short transition to the rider.
  const [receipt, setReceipt] = useState<Props>();
  const x = receipt && i === at.review ? receipt : props.data;
  const previousCart = useRef("");
  const currentCart = JSON.stringify(x.cart);
  const [cartChanged, flag] = useState(false);
  useLayoutEffect(() => {
    if (i === at.review && x.count) {
      flag(!!previousCart.current && previousCart.current !== currentCart);
      previousCart.current = currentCart;
    }
    if (!x.count) {
      previousCart.current = "";
      flag(false);
    }
  }, [i, currentCart]);
  const flow: Flow = {
    cartChanged,
    ...props,
    fromReview,
    data: {
      ...x,
      place: () => {
        if (receipt || !x.place()) return false;
        setReceipt(x);
        return true;
      },
    },
  };
  useLayoutEffect(() => {
    if (i !== at.review) setReceipt(undefined);
    if (i !== at.login && i !== at.signup) fromReview.current = false;
  }, [i]);

  // If a user reverses the transition immediately, release the frozen receipt too.
  useEffect(() => {
    if (!receipt) return;
    const unlock = window.setTimeout(() => setReceipt(undefined), 1000);
    return () => window.clearTimeout(unlock);
  }, [receipt]);
  const idx = i - at.login;
  const diff = i - p;
  const alpha = reduced ? 1 : 1 - ease((Math.abs(diff) - 0.08) / 0.42);

  const style = {
    opacity: alpha,
    transform: reduced ? "none" : `translate3d(0,${diff * 18}%,0) scale(${0.97 + 0.03 * alpha})`,
  } as CSSProperties;
  return (
    <section
      inert={!!receipt && i === at.review}
      className={"flow-body step-" + idx}
      style={style}
      aria-label={x.live && idx < 2 ? ["Delivery city", "Profile"][idx] : serviceChapters[idx][0]}
    >
      <Art flow={flow} idx={idx} preview={preview} />
      {x.live ? (
        x.live.panel(i, flow.jump)
      ) : i === at.login || i === at.signup ? (
        <Access key={i} flow={flow} signup={i === at.signup} />
      ) : i === at.chat ? (
        <MiniChat flow={flow} onFocusDish={setPreview} />
      ) : i === at.cart ? (
        <Basket flow={flow} />
      ) : i === at.review ? (
        <Review key={JSON.stringify([x.profile, x.cart, x.issue, x.rules])} flow={flow} />
      ) : (
        <Tracking flow={flow} />
      )}
    </section>
  );
}
const eta = (dishes: Dish[]) => [...dishes].sort((a, b) => b.minutes - a.minutes)[0]?.eta || "—";
const kitchens = (dishes: Dish[]) => [...new Set(dishes.map((d) => d.restaurant))].join(" · ");
