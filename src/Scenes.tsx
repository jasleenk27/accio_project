import { lazy, Suspense, useSyncExternalStore } from "react";
import { Slices } from "./Slices";
import { food } from "./FoodMotion";

const plates = ["macaroni", "sandwich", "momos", "rolls", "skewers", "waffle"];
export const hasSculpture = (id: string) => plates.includes(id);

export const saveData = Boolean(
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
);
const FlatPizza = ({ p }: { p: number }) => (
  <div className="pie" aria-hidden="true">
    <Slices p={p} />
  </div>
);
const FlatBowl = () => (
  <div className="relative aspect-[5/4] w-full tg-still">
    <img
      src={food("bowl")}
      alt="Saffron paneer biryani with fresh mint, grilled paneer and Genie"
      className="absolute inset-0 size-full object-contain"
    />
  </div>
);
type Plate = { id: string; name: string; progress: number; reduced: boolean };
const watchSize = (notify: () => void) => {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
};
const useLargePhoto = () =>
  useSyncExternalStore(
    watchSize,
    () =>
      !saveData && window.innerWidth * window.devicePixelRatio >= 3000 && window.innerWidth > 900,
  );
function FlatPlate({ id, name }: Plate) {
  const detail = "detail/" + id + ".webp";
  const assets = (window as Window & { twigAssets?: Record<string, string> }).twigAssets;
  const url = useLargePhoto() ? (assets?.[detail] ?? import.meta.env.BASE_URL + detail) : food(id);
  return (
    <div
      className="plate-stage"
      data-dish={id}
      data-live={false}
      role="img"
      aria-label={name + " · Featured dish"}
    >
      <img src={url} alt="" draggable="false" />
    </div>
  );
}

// Only load WebGL after the first scene. A slow or failed chunk must never
// interrupt scrolling, take away the dish photo or block checkout.
const Pizza3D = lazy(() => import("./Pizza").catch(() => ({ default: FlatPizza })));
const Bowl3D = lazy(() => import("./Biryani").catch(() => ({ default: FlatBowl })));
const Plate3D = lazy(() =>
  import("./PlatedDish")
    .then((module) => ({ default: module.PlatedDish }))
    .catch(() => ({ default: FlatPlate })),
);
export function Pizza({ p, reduced }: { p: number; reduced: boolean }) {
  const flat = <FlatPizza p={p} />;
  return reduced || saveData ? (
    flat
  ) : (
    <Suspense fallback={flat}>
      <Pizza3D p={p} />
    </Suspense>
  );
}
export function GenieScene() {
  const flat = <FlatBowl />;
  return saveData || matchMedia("(prefers-reduced-motion: reduce)").matches ? (
    flat
  ) : (
    <Suspense fallback={flat}>
      <Bowl3D />
    </Suspense>
  );
}
export function PlatedDish(props: Plate) {
  const flat = <FlatPlate {...props} />;
  return props.reduced || saveData ? (
    flat
  ) : (
    <Suspense fallback={flat}>
      <Plate3D {...props} />
    </Suspense>
  );
}
