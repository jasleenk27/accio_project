import { gsap } from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { Observer } from "gsap/Observer";
import {
  memo,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Burger, Dosa, ease, food } from "./FoodMotion";
import { Pizza, saveData } from "./Scenes";
import {notes} from "./Slices";
import type { Cart, Dish, Profile, Order, Page, Rules, Search, Turn } from "./App";
import "./tour.css";
import { Service, serviceChapters, ServiceNav, serviceIndex as scenes } from "./Service";

const money = (n: number) => "₹" + n.toLocaleString("en-IN");
const indexOf = (n: number) => String(n + 1).padStart(2, "0");
export type LiveTour = {
  openAccount: () => void;
  accountLabel: string;
  city: string;
  cityRestaurants: number;
  cityDishes: number;
  count: number;
  total: number;
  go: (page: Page) => void;
  panel: (scene: number, jump: (n: number) => void) => ReactNode;
};
export type Props = {
  live?: LiveTour;
  bowl: ReactNode;
  menu: Dish[];
  cart: Cart;
  count: number;
  total: number;
  profile: Profile | null;
  order?: Order;
  add: (d: Dish) => void;
  remove: (d: Dish) => void;
  reason: (d: Dish) => string;
  issue: string;
  go: (p: Page) => void;
  query: Search;
  rules: Rules;
  results: Dish[];
  thread: Turn[];
  expired: boolean;
  cancel: () => void;
  save: (p: Profile) => void;
  place: () => boolean;
  advance: () => void;
  tools: import("./App").KitchenTools;
};
function Arrow({ angle = 0 }: { angle?: number }) {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ rotate: angle + "deg" }}
    >
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  );
}
function Star() {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" width="26" height="26" fill="currentColor">
      <path d="M32 0Q36 27 64 32Q36 37 32 64Q27 37 0 32Q27 27 32 0" />
    </svg>
  );
}
function Logo() {
  return (
    <svg width="39" height="43" viewBox="0 0 48 54" fill="currentColor" aria-hidden="true">
      <path d="M29 1c6 12-2 14 5 22 1-1 3-4 3-8 13 13 12 34-11 36C4 53-4 32 12 16c-1 7 2 10 4 10C13 11 26 9 29 1Z" />
      <g fill="var(--paper)">
        <ellipse cx="17" cy="32" rx="3.1" ry="5.6" />
        <ellipse cx="30" cy="32" rx="3.1" ry="5.6" />
      </g>
      <path
        d="M20 41q4 4 8 0"
        stroke="var(--paper)"
        strokeWidth="2.8"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
const chapters = [
  [
    "Pizza",
    "Margherita",
    "Wood-fired crust, molten mozzarella, ripe tomatoes and a handful of fresh basil.",
  ],
  ...notes.map(([a, b, c]) => [a, b, c]),
  [
    "Noodles",
    "Chilli garlic",
    "Wok-tossed noodles, sweet peppers and spring onion, finished with chilli garlic oil.",
  ],
  [
    "Biryani",
    "Fiery paneer",
    "Saffron rice, seared paneer and caramelised onions, layered with dried red chillies.",
  ],
  [
    "Dosa",
    "The swirl",
    "A ladle of rice and urad dal batter spreads in a thin spiral over hot iron.",
  ],
  [
    "Dosa",
    "Golden edges",
    "Ghee crisps the edges. A strip of spiced potato and curry leaves lands in the centre.",
  ],
  ["Dosa", "The roll", "The crisp edge curls over the filling. Scroll back to see it unfold."],
  [
    "Dosa",
    "Masala",
    "A crisp, golden shell around soft potato masala, served with coconut chutney.",
  ],
  [
    "Burger",
    "Aloo tikki",
    "A crisp potato patty, toasted sesame bun and mint chutney. Scroll to pull them apart.",
  ],
  [
    "Burger",
    "Seven layers",
    "Lettuce, onion, tomato and cheddar sit on a crisp tikki between two halves of a sesame bun.",
  ],
  ["Burger", "Your way", "Choose one slice of cheddar or double it up. Watch the stack change."],
  [
    "Burger",
    "Stacked",
    "Toasted sesame, cool mint chutney and hot aloo tikki. Your burger is ready.",
  ],
  ...serviceChapters,
];
const stops = [0, 7, 8, 9, 13];
const dishes = ["pizza", "noodles", "biryani", "dosa", "burger"];
gsap.registerPlugin(Observer, MotionPathPlugin);
const last = chapters.length - 1;
const startScene = Number(new URLSearchParams(location.search).get("scene"));
let bookmark =
  Number.isInteger(startScene) && startScene >= 18 && startScene <= 23 ? startScene - 1 : 0;
let doubleCheese = false;
const clamp = (v: number) => Math.round(Math.min(last, Math.max(0, v)));
const media = matchMedia("(prefers-reduced-motion: reduce)");

// The native scroll track, wheel observer and buttons all select destinations.
// A single, reversible playhead owns every intermediate pose.
function useStory() {
  const [position, setPosition] = useState(bookmark);
  const [reduced, reduce] = useState(media.matches);
  const target = useRef(bookmark),
    host = useRef<HTMLElement>(null);
  const send = useRef<(v: number) => void>(() => {});
  const jump = (v: number) => send.current(clamp(v));
  const step = (delta: number) => jump(target.current + delta);
  useLayoutEffect(() => {
    const el = host.current!,
      stage = el.querySelector<HTMLElement>(".scene")!;
    const play = { p: target.current };
    let tween: gsap.core.Timeline | undefined;
    const distance = () => Math.max(1, (el.offsetHeight - innerHeight) / last);
    const sync = () => window.scrollTo({ top: target.current * distance(), behavior: "instant" });
    function move(dest: number) {
      if (dest === target.current) return;
      bookmark = target.current = dest;
      tween?.kill();
      const delta = Math.abs(play.p - dest);
      function paint() {
        setPosition(play.p);
      }
      if (media.matches) {
        play.p = dest;
        paint();
        gsap.set(stage, { opacity: 1, y: 0 });
        return;
      }
      tween = gsap.timeline();
      if (delta > 1.68) {
        // Direct menu jumps skip unrelated dishes, even when jumping backwards.
        tween
          .to(stage, { opacity: 0, y: -12, duration: 0.15, ease: "power1.in" })
          .call(() => {
            play.p = dest;
            paint();
          })
          .fromTo(
            stage,
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
          );
      } else {
        tween.to(stage, { opacity: 1, y: 0, duration: 0.15 }, 0).to(
          play,
          {
            p: dest,
            duration: Math.max(0.32, Math.min(0.94, 0.84 * Math.sqrt(delta))),
            ease: "power1.inOut",
            onUpdate: paint,
          },
          0,
        );
      }
    }
    send.current = (v) => {
      move(v);
      sync();
    };
    const native = () => move(clamp(window.scrollY / distance()));
    const prefer = () => {
      reduce(media.matches);
      if (media.matches) {
        tween?.kill();
        gsap.set(stage, { opacity: 1, y: 0 });
        play.p = target.current;
        setPosition(play.p);
      }
    };
    const busy = () => !!document.querySelector("dialog[open]");
    function key(e: KeyboardEvent) {
      if (
        busy() ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.defaultPrevented ||
        (e.target as HTMLElement)?.closest?.("input,textarea,select,canvas,[contenteditable]")
      )
        return;
      if ((e.target as HTMLElement).closest(".flow-dialogue")) return;
      if (e.key === " " && (e.target as HTMLElement).closest("button")) return;
      const command: Record<string, number> = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -1,
        ArrowDown: 1,
        PageUp: -1,
        PageDown: 1,
        " ": e.shiftKey ? -1 : 1,
        Home: -last,
        End: last,
      };
      if (typeof command[e.key] === "number") {
        e.preventDefault();
        if (!e.repeat) step(command[e.key]);
      }
    }
    let prev = 0,
      sign = 0,
      batched = 0,
      lastStep = -1e3;
    const wheel = Observer.create({
      target: window,
      type: "wheel",
      preventDefault: true,
      debounce: false,
      ignoreCheck(event) {
        const e = event as WheelEvent;
        const scroller = (e.target as HTMLElement)?.closest?.<HTMLElement>(
          ".flow-scroll, .flow-tags, .editorial",
        );
        if (scroller?.classList.contains("flow-dialogue")) return true;
        if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) {
          if (
            e.deltaY < 0
              ? scroller.scrollTop > 1
              : scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1
          )
            return true;
        }
        return (
          busy() || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)
        );
      },
      onWheel(self) {
        const d = self.deltaY,
          now = performance.now(),
          direction = Math.sign(d);
        if (!direction) return;
        const turn = direction !== sign;
        if (now - prev > 135 || turn) batched = 0;
        const fresh = now - prev > 85;
        prev = now;
        sign = direction;
        batched += Math.abs(d);
        if (batched < 24 || (!turn && (now - lastStep < 455 || (!fresh && Math.abs(d) < 36))))
          return;
        lastStep = now;
        batched = 0;
        step(direction);
      },
    });
    sync();
    window.addEventListener("keydown", key);
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", native, { passive: true });
    media.addEventListener("change", prefer);
    return () => {
      wheel.kill();
      tween?.kill();
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", native);
      media.removeEventListener("change", prefer);
    };
  }, []);
  return { host, position, jump, step, target, reduced };
}

function Icon({ name, filled = false }: { name: string; filled?: boolean }) {
  const paths: Record<string, string> = {
    bag: "M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4",
    time: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l3 1.8",
    heart:
      "M12 20.5C10 19 2.3 13.8 2.3 8.5A5.2 5.2 0 0 1 12 5.9a5.2 5.2 0 0 1 9.7 2.6C21.7 13.8 14 19 12 20.5Z",
    menu: "M2 8H22M7 16H22",
    close: "M5 5l14 14M19 5 5 19",
    star: "M12 2l2.97 6.35L22 9.3l-5.1 4.99L18.2 21 12 17.7 5.8 21l1.29-6.71L2 9.3l7.03-.95Z",
    add: "M5 12h14M12 5v14",
    minus: "M5 12h14",
    book: "M5 3h14v18l-7-5-7 5z",
  };
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

const Atmosphere = memo(function Atmosphere({ reduced }: { reduced: boolean }) {
  return (
    <div className="atmos" aria-hidden>
      <img className="coal" alt="" src={food("back")} />
      {!reduced &&
        Array.from({ length: 38 }, (_, i) => (
          <i
            key={i}
            style={{
              left: 39 + ((i * 43) % 61) + "%",
              bottom: ((i * 37) % 85) + "%",
              animationDelay: -i * 0.91 + "s",
              animationDuration: 4 + (i % 6) + "s",
              width: (i % 4) + 1 + "px",
              height: 1 + (i % 2) + "px",
            }}
          />
        ))}
    </div>
  );
});
// Each garnish has its own depth, roll and distance from the lens.
const arrangements = [
  [0, 1, 3, 2, 0],
  [2, 6, 7, 5, 8],
  [7, 2, 7, 6, 2],
  [6, 1, 7, 2, 7],
  [8, 1, 3, 8, 0],
];
const Garnish = memo(function Garnish({ n }: { n: number }) {
  return (
    <div className="garden" key={n} aria-hidden>
      {arrangements[n].map((v, j) => (
        <div className={"floating g" + j} key={j}>
          <div>
            <img
              src={food("garnish")}
              alt=""
              style={{ left: -(v % 3) * 100 + "%", top: -Math.floor(v / 3) * 100 + "%" }}
            />
          </div>
        </div>
      ))}
    </div>
  );
});
const reel = stops.map((k, j) => ({ k, label: chapters[k][0], src: food(dishes[j]) }));
let favourites: string[] = [];
try {
  favourites = JSON.parse(localStorage.getItem("twiggy:saved") || "[]");
  if (!Array.isArray(favourites)) favourites = [];
} catch {}
type Sheet = "menu" | "favourites" | "bag";
export default function Tour(x: Props) {
  const { host, position: p, jump, step, target, reduced } = useStory();
  const i = Math.round(p),
    n = stops.filter((k) => k <= i).length - 1;
  // Prepare the first six meshes while the hero is idle, before a wheel gesture.
  const [warm, prepare] = useState(false);
  useEffect(() => {
    if (reduced || saveData || matchMedia("(max-width: 600px)").matches) return;
    let idle = 0;
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function")
        idle = window.requestIdleCallback(() => prepare(true), { timeout: 1100 });
      else prepare(true);
    }, 420);
    return () => {
      clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, [reduced]);
  const [extra, change] = useState(doubleCheese),
    [saved, save] = useState(favourites);
  const [sheet, setSheet] = useState<Sheet>("menu"),
    dialog = useRef<HTMLDialogElement>(null);
  const dock = useRef<HTMLButtonElement>(null);
  const [title, sub, copy] = chapters[i],
    info = i > 0 && i < 7;
  const service = i >= scenes.login;
  const item = x.menu.find((d) => d.id === (n === 4 && extra ? "double" : dishes[n]))!;
  const issue = x.reason(item),
    qty = x.cart[item.id] || 0;
  function visible(a: number, b: number) {
    const t = p - Math.max(a, Math.min(p, b));
    return {
      opacity: 1 - ease((Math.abs(t) - 0.19) / 0.58),
      transform: reduced
        ? "none"
        : `translate3d(${t * 6}%,${t * -28}%,0) scale(${1 - Math.abs(t) * 0.22}) rotate(${t * 15}deg)`,
    };
  }
  function next() {
    target.current === last ? jump(0) : step(1);
  }
  function open(name: Sheet) {
    setSheet(name);
    dialog.current?.showModal();
  }
  function mark(id: string) {
    favourites = saved.includes(id) ? saved.filter((f) => f !== id) : [...saved, id];
    save(favourites);
    try {
      localStorage.setItem("twiggy:saved", JSON.stringify(favourites));
    } catch {}
  }
  const flyer = useRef<HTMLImageElement>(null);
  const flight = useRef<gsap.core.Timeline | null>(null);
  useEffect(
    () => () => {
      flight.current?.kill();
    },
    [],
  );
  function order(d: Dish) {
    x.add(d);
    if (!dock.current || reduced || dialog.current?.open || !flyer.current) return;
    const trigger =
      host.current!.querySelector(".orderline") ??
      document.activeElement?.closest(".flow-food-row")?.querySelector(".flow-thumb") ??
      document.activeElement;
    if (!trigger) return;
    const source = trigger.getBoundingClientRect();
    const dest = dock.current.getBoundingClientRect();
    const x0 = source.left + Math.min(36, source.width / 2),
      y0 = source.top + source.height * 0.5,
      x1 = dest.left + dest.width * 0.65,
      y1 = dest.top + dest.height * 0.5;
    const icon = flyer.current;
    icon.src = food(d.image);
    flight.current?.kill();
    flight.current = gsap
      .timeline()
      .set(icon, { x: x0, y: y0, scale: 0.9, autoAlpha: 1, rotation: -18 })
      .to(icon, {
        duration: 0.67,
        motionPath: {
          path: [
            { x: x0, y: y0 },
            { x: x0 + (x1 - x0) * 0.33 + 35, y: y0 - (y0 - y1) * 0.81 },
            { x: x1, y: y1 },
          ],
          curviness: 1.25,
        },
        rotation: 40,
        scale: 0.44,
        ease: "power2.inOut",
      })
      .to(icon, { autoAlpha: 0, duration: 0.13 }, 0.56)
      .fromTo(
        dock.current,
        { scale: 0.88 },
        { scale: 1, duration: 0.46, ease: "back.out(3)" },
        0.58,
      );
  }
  function quantity(d: Dish) {
    return (
      <div className="amount">
        <button aria-label={"Remove one " + d.name} onClick={() => x.remove(d)}>
          <Icon name="minus" />
        </button>
        <strong aria-live="polite">{x.cart[d.id]}</strong>
        <button aria-label={"Add one " + d.name} onClick={() => order(d)} disabled={!!x.reason(d)}>
          <Icon name="add" />
        </button>
      </div>
    );
  }
  useEffect(() => {
    if (reduced || matchMedia("(pointer:coarse)").matches) return;
    const frame = host.current!.querySelector<HTMLElement>(".frame")!;
    const moveX = gsap.quickTo(frame, "--mx", { duration: 0.85, ease: "power2.out" });
    const moveY = gsap.quickTo(frame, "--my", { duration: 0.85, ease: "power2.out" });
    const tilt = (e: PointerEvent) => {
      moveX((e.clientX / innerWidth - 0.5) * 22);
      moveY((e.clientY / innerHeight - 0.5) * 19);
    };
    const reset = () => {
      moveX(0);
      moveY(0);
    };
    frame.addEventListener("pointermove", tilt);
    frame.addEventListener("pointerleave", reset);
    return () => {
      frame.removeEventListener("pointermove", tilt);
      frame.removeEventListener("pointerleave", reset);
      moveX.tween.kill();
      moveY.tween.kill();
    };
  }, [reduced]);
  const listed = x.menu.filter((d) => (sheet === "bag" ? x.cart[d.id] > 0 : saved.includes(d.id)));
  const prompt = [
    "Flip a slice",
    "Next slice",
    "Next slice",
    "Next slice",
    "Next slice",
    "Last slice",
    "Try noodles",
    "Next dish",
    "Try dosa",
    "Crisp it up",
    "Roll it up",
    "Plate it",
    "Try the burger",
    "Pull apart",
    "Customise",
    "Stack it",
    x.live ? "Delivery city" : "Continue to login",
    x.live ? "Preferences" : "Sign up",
    "Ask Genie",
    "View cart",
    "Review",
    "Tracking",
    "Replay",
  ];
  const names = { menu: "Kitchen menu", favourites: "Your favourites", bag: "Your cart" };
  return (
    <main className="kitchen" ref={host}>
      <div className="stop-track" aria-hidden>
        {chapters.map((_, j) => (
          <div key={j} />
        ))}
      </div>
      <div
        className={"frame course" + n + (service ? " in-service" : "")}
        style={{ "--mx": 0, "--my": 0 } as CSSProperties}
      >
        <Atmosphere reduced={reduced} />
        <img className="flyer" ref={flyer} alt="" aria-hidden />
        <div className="topline">
          <button className="brand" onClick={() => jump(0)} aria-label="Twiggy Genie home">
            <Logo />
            <span>
              Twiggy<b>Genie</b>
            </span>
          </button>
          <nav aria-label="Main navigation">
            <button aria-current={!service ? "page" : undefined} onClick={() => jump(0)}>
              Kitchen
            </button>
            <button onClick={() => x.go("discover")}>Full menu</button>
            <button
              aria-current={i === scenes.chat ? "page" : undefined}
              onClick={() => jump(scenes.chat)}
            >
              <Star />
              Ask Genie
            </button>
            <button onClick={() => x.go("history")}>My orders</button>
          </nav>
          <div className="tools">
            {x.live && (
              <button className="tour-login" onClick={x.live.openAccount}>
                {x.live.accountLabel}
              </button>
            )}
            <button
              className="bag"
              ref={dock}
              onClick={() => (service || x.live ? jump(scenes.cart) : open("bag"))}
              aria-label={"Cart, " + x.count + " items"}
            >
              <Icon name="bag" />
              <span>Cart</span>
              <b>{x.count}</b>
            </button>
            <button className="more" onClick={() => open("menu")} aria-label="Open menu">
              <Icon name="menu" />
            </button>
          </div>
        </div>
        <div
          className="scene"
          style={
            {
              "--spin": p,
              ...(i === 16 && !reduced && p > 16
                ? { transform: `translateY(-${(p - 16) * 28}%)`, opacity: 1 - ease((p - 16) * 2) }
                : {}),
            } as CSSProperties
          }
        >
          {!service && (
            <>
              <div className="art">
                <div className="warmth" />
                {p < 0.8 && (
                  <div
                    className="launch"
                    style={{
                      opacity: 1 - ease((p - 0.16) / 0.49),
                      transform: `translateY(${p * 6}%) rotate(${p * 19}deg) scale(${1 - p * 0.18})`,
                    }}
                  >
                    <img
                      src={food("hero")}
                      alt="A slice of Margherita pizza with strings of melted mozzarella"
                      fetchPriority="high"
                    />
                  </div>
                )}
                {(p > 0 || warm) && p < 6.81 && (
                  <div
                    className="subject pie-wrap"
                    style={{
                      ...visible(1, 6),
                      opacity: ease((p - 0.22) / 0.42) * (1 - ease((p - 6.19) / 0.58)),
                    }}
                  >
                    <Pizza p={Math.min(p, 6)} reduced={reduced} />
                  </div>
                )}
                {Math.abs(p - 7) < 0.82 && (
                  <div className="subject wok" style={visible(7, 7)}>
                    <img src={food("noodles")} alt="Chilli garlic noodles lifted with chopsticks" />
                    <div className="steam" aria-hidden>
                      <i />
                      <i />
                      <i />
                    </div>
                  </div>
                )}
                {Math.abs(p - 8) < 0.82 && (
                  <div className="subject rice" style={visible(8, 8)}>
                    {x.bowl}
                  </div>
                )}
                {p > 8.18 && p < 12.82 && (
                  <div className="subject" style={visible(9, 12)}>
                    <Dosa p={Math.max(1, Math.min(4, p - 8))} />
                  </div>
                )}
                {p > 12.18 && (
                  <div className="subject" style={visible(13, 16)}>
                    <Burger p={5 + (Math.max(0, p - 13) * 4) / 3} extra={extra} />
                  </div>
                )}
                <Garnish n={n} />
                {n !== 2 && <button className="tap-art" aria-label={prompt[i]} onClick={next} />}
                {i === 0 && (
                  <button className="scribble" onClick={next}>
                    Flip a slice
                    <svg
                      width="124"
                      height="56"
                      viewBox="0 0 124 56"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d="M120 2Q106 32 84 29C72 27 78 12 85 16C101 26 65 57 6 27M21 25 4 26 13 41" />
                    </svg>
                  </button>
                )}
              </div>
              <section className="editorial" aria-label="Featured dish">
                <div aria-live="polite" aria-atomic="true" className="readout">
                  <div key={i} className="story">
                    <h1 className={title.length > 7 ? "broad" : title.length > 5 ? "wide" : ""}>
                      <em>{sub}</em>
                      <span>{title}</span>
                    </h1>
                    <div className="facts">
                      {info ? (
                        <b className="slice">Slice {indexOf(i - 1)} / 06</b>
                      ) : (
                        <b className="vegetarian">
                          <i />
                          {x.live ? x.live.city : item.kind}
                        </b>
                      )}
                      <b>
                        <Icon name="star" filled />
                        {x.live ? x.live.cityRestaurants + " kitchens" : item.rating}
                      </b>
                      <b>
                        <Icon name="time" />
                        {x.live ? x.live.cityDishes + " dishes" : item.eta}
                      </b>
                    </div>
                    <p>{copy}</p>
                    {i === 0 && (
                      <div className="quick-start">
                        <button onClick={() => jump(scenes.chat)}>Start ordering →</button>
                        {x.live ? (
                          <details>
                            <summary>How to order</summary>
                            Pick a dish or ask Genie. Tap Add, open Cart, enter a sample address,
                            then review and confirm. Track your simulated delivery in My orders.
                            <div><button onClick={() => x.go("discover")}>Browse the menu →</button></div>
                          </details>
                        ) : (
                          <details>
                            <summary>How it works · Safety</summary>Tell Genie your budget and
                            restrictions. Check ingredients, edit your cart and approve the total.
                            Above ₹2,000 you must approve twice. Demo only. Allergen labels are
                            simulated. Use fictional details. Use Chat settings to save or clear
                            demo memory on this browser.
                            <button
                              onClick={() => {
                                x.tools.remember(false);
                                x.tools.history();
                                try {
                                  for (const k of ["profile", "thread", "query", "hinglish"])
                                    localStorage.removeItem("twiggy.demo." + k);
                                } catch {}
                                location.reload();
                              }}
                            >
                              Clear saved demo data
                            </button>
                          </details>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                {n === 4 && (
                  <button
                    className="cheese"
                    aria-pressed={extra}
                    onClick={() => {
                      doubleCheese = !extra;
                      change(!extra);
                    }}
                  >
                    {extra
                      ? "✓ Double cheese · remove"
                      : x.live
                        ? "Show extra cheese"
                        : "Extra cheese + ₹30"}
                  </button>
                )}
                <div className="orderline">
                  {x.live ? (
                    <>
                      <button className="buy" onClick={() => x.go("discover")}>
                        Browse {x.live.city} <Arrow />
                      </button>
                      <button
                        className="heart"
                        aria-label="Change delivery city"
                        onClick={() => x.go("profile")}
                      >
                        <Star />
                      </button>
                    </>
                  ) : qty ? (
                    <>
                      {quantity(item)}
                      <button className="buy" onClick={() => open("bag")}>
                        Cart · {money(x.total)}
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="buy" disabled={!!issue} onClick={() => order(item)}>
                        <Icon name="add" /> Add to cart <span>{money(item.price)}</span>
                      </button>
                      <button
                        aria-pressed={saved.includes(item.id)}
                        aria-label={
                          saved.includes(item.id) ? "Remove from favourites" : "Save to favourites"
                        }
                        onClick={() => mark(item.id)}
                        className="heart"
                      >
                        <Icon name="heart" filled={saved.includes(item.id)} />
                      </button>
                    </>
                  )}
                </div>
                {!x.live && issue && (
                  <button className="warn" onClick={() => x.go("order")}>
                    {issue} · Ask Genie
                  </button>
                )}
                <div className="details">
                  {x.live ? (
                    "Kitchen tour · See the menu for current availability"
                  ) : (
                    <>
                      {info ? "Whole Margherita · " : ""}Contains{" "}
                      {item.allergens?.join(", ").toLowerCase()}
                    </>
                  )}
                </div>
              </section>
            </>
          )}
          {service && <Service data={x} i={i} p={p} jump={jump} order={order} reduced={reduced} />}
        </div>
        <div className="bottomline">
          <button className="scroll-cue" onClick={next}>
            <i aria-hidden />
            {i === 0 ? "Scroll to explore" : prompt[i]}
          </button>
          {service ? (
            <ServiceNav i={i} jump={jump} live={!!x.live} />
          ) : (
            <nav className="reel" aria-label="Jump to a dish">
              {reel.map(({ k, label, src }, a) => (
                <button
                  key={k}
                  aria-current={n === a ? "page" : undefined}
                  aria-label={label}
                  onClick={() => jump(k)}
                >
                  <span>
                    <img src={src} alt="" />
                  </span>
                  <b>{label}</b>
                </button>
              ))}
            </nav>
          )}
          <div className="steps">
            <button
              className="turn"
              aria-label="Previous chapter"
              onClick={() => step(-1)}
              disabled={!i}
            >
              <Arrow angle={180} />
            </button>
            <button
              className="turn"
              aria-label={i === last ? "Replay tour" : "Next chapter"}
              onClick={next}
            >
              <Arrow />
            </button>
          </div>
        </div>
        <input
          className="chapter-track"
          type="range"
          aria-label="Chapter"
          aria-valuetext={service ? title : title + " " + sub}
          min="1"
          max={chapters.length}
          value={i + 1}
          onChange={(e) => jump(+e.target.value - 1)}
          style={{ "--progress": ((p + 1) / chapters.length) * 100 + "%" } as CSSProperties}
        />
        <dialog
          ref={dialog}
          className="tray"
          aria-label={names[sheet]}
          onClick={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close();
          }}
        >
          <div>
            <div className="tray-top">
              <h2>{names[sheet]}</h2>
              <button onClick={() => dialog.current?.close()} aria-label="Close">
                <Icon name="close" />
              </button>
            </div>
            {sheet === "menu" ? (
              <div className="shortcuts">
                {x.live && (
                  <button onClick={x.live.openAccount}>
                    {x.live.accountLabel}
                    <Arrow />
                  </button>
                )}
                {!x.live && (
                  <button onClick={() => setSheet("favourites")}>
                    <Icon name="heart" /> Favourites ({saved.length})
                  </button>
                )}
                {serviceChapters.map(([label], index) => (
                  <button
                    key={label}
                    onClick={() => {
                      dialog.current?.close();
                      jump(scenes.login + index);
                    }}
                  >
                    {x.live && index < 2 ? ["Delivery city", "Preferences"][index] : label}
                    <Arrow />
                  </button>
                ))}
                {[
                  ["Full menu", "discover"],
                  ["Full Genie chat", "order"],
                  [x.live ? "Delivery settings" : "Demo profile", "profile"],
                  ["My orders", "history"],
                  ...(!x.live ? [["Group order", "group"]] : []),
                ].map(([label, page]) => (
                  <button key={page} onClick={() => x.go(page as Page)}>
                    {label}
                    <Arrow />
                  </button>
                ))}
              </div>
            ) : (
              <>
                {!listed.length && (
                  <p>
                    {sheet === "bag"
                      ? "Your cart is empty. Pick a dish from the kitchen."
                      : "Tap the heart on a dish to save it here."}
                  </p>
                )}
                {listed.map((d) => (
                  <div className="entry" key={d.id}>
                    <img src={food(d.image)} alt="" />
                    <div>
                      <strong>{d.name}</strong>
                      <small>
                        {money(d.price)} · {d.kind}
                      </small>
                    </div>
                    {sheet === "bag" ? (
                      quantity(d)
                    ) : (
                      <button aria-label={"Unsave " + d.name} onClick={() => mark(d.id)}>
                        <Icon name="heart" filled />
                      </button>
                    )}
                    {sheet === "favourites" && (
                      <button
                        className="buy"
                        disabled={!!x.reason(d)}
                        onClick={() => {
                          order(d);
                          setSheet("bag");
                        }}
                      >
                        Add to cart
                      </button>
                    )}
                    {x.reason(d) && <small>{x.reason(d)}</small>}
                  </div>
                ))}
                {sheet === "bag" && x.count > 0 && (
                  <button
                    className="buy"
                    onClick={() => {
                      dialog.current?.close();
                      jump(scenes.cart);
                    }}
                  >
                    Review cart · {money(x.total)}
                  </button>
                )}
                <button className="back" onClick={() => dialog.current?.close()}>
                  Back to kitchen
                </button>
              </>
            )}
          </div>
        </dialog>
      </div>
    </main>
  );
}
