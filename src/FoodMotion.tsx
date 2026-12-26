import { useEffect, useRef, useState } from "react";

export const food = (id: string) => (window as Window & {twigAssets?:Record<string,string>}).twigAssets?.[id] ?? import.meta.env.BASE_URL + "food/" + id + ".webp";
export const unit = (v: number) => Math.max(0, Math.min(1, v));
export function ease(x: number) {
  const t = unit(x);
  return t * t * (3 - 2 * t);
}

// Orthographic roll. The flat part ends at the tangent to the growing cylinder.
// Project each arc onto the griddle and relight its surface using the local normal.
function drawTawa(
  c: CanvasRenderingContext2D,
  atlas: HTMLImageElement,
  p: number,
  iron: HTMLCanvasElement,
) {
  const size = 724,
    turn = 2 * Math.PI;
  const toast = ease((p - 1.09) / 0.74),
    roll = unit((p - 2.1) / 1.56);
  c.clearRect(0, 0, size, size);
  c.save();
  c.beginPath();
  c.arc(362, 362, 346, 0, turn);
  c.clip();
  c.drawImage(iron, 0, 0);
  c.save();
  if (p < 1) {
    c.beginPath();
    const spread = ease((p - 0.4) / 0.58);
    // Spiral front of the ladle, with a rounded leading edge.
    for (let a = 0; a < turn + 0.01; a += 0.02) {
      const d = (a - 4.2 * turn * spread) / turn;
      const distance = d - Math.floor(d);
      const r = 24 + 386 * spread - 55 * distance;
      c.lineTo(362 + Math.max(21, r) * Math.cos(a), 362 + Math.max(21, r) * Math.sin(a));
    }
    c.clip();
  }
  if (roll) {
    c.beginPath();
    c.rect(0, 0, 724, 662 - 459 * roll);
    c.clip();
  }
  c.drawImage(atlas, 0, 0, size, size, 0, 0, size, size);
  if (toast > 0) {
    c.globalAlpha = toast;
    c.drawImage(atlas, size, 0, size, size, 0, 0, size, size);
  }
  c.restore();
  if (roll > 0) {
    const r = 17 + 63 * Math.sqrt(roll),
      y = 662 - 459 * roll,
      half = Math.min(307, Math.sqrt(Math.max(0, 312 ** 2 - (y - 362) ** 2)) + 32);
    const radius = r * ease(roll * 9);
    c.save();
    c.translate(362, y);
    c.shadowColor = "#000a";
    c.shadowBlur = radius * 0.48;
    c.shadowOffsetY = radius * 0.22;
    c.fillStyle = "#7d3508";
    c.beginPath();
    c.roundRect(-half, -radius, 2 * half, 2 * radius, [radius * 0.26]);
    c.fill();
    c.restore();
    c.save();
    c.beginPath();
    c.roundRect(362 - half, y - radius, 2 * half, 2 * radius, [radius * 0.26]);
    c.clip();
    for (let i = -Math.floor(radius); i < radius; i++) {
      const z = i / radius,
        a = Math.asin(z),
        normal = Math.cos(a);
      const texY = 398 + Math.sin(a + 0.85 - 1.7 * roll) * 62;
      const shade = 0.87 * normal - 0.4 * z;
      c.drawImage(atlas, 1448 + 105, texY, 514, 1.6, 362 - half, y + i, half * 2, 1.6);
      c.fillStyle =
        shade < 0.72
          ? `rgba(76,21,0,${0.64 * (0.72 - shade)})`
          : `rgba(255,231,154,${0.55 * (shade - 0.72)})`;
      c.fillRect(362 - half, y + i, 2 * half, 1);
    }
    c.restore();
  }
  if (Math.abs(p - 3) < 0.32) {
    c.globalAlpha = ease(1 - Math.abs(p - 3.01) / 0.32);
    c.drawImage(atlas, 1448, 0, 724, 724, 0, 0, 724, 724);
  }
  c.restore();
}
function Tawa({ p }: { p: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [assets, load] = useState<{ atlas: HTMLImageElement; iron: HTMLCanvasElement }>();
  useEffect(() => {
    const atlas = new Image();
    atlas.onload = () => {
      const iron = document.createElement("canvas");
      iron.width = iron.height = 724;
      const ctx = iron.getContext("2d")!;
      // Preserve the rim, tile a patch of bare iron from the third griddle.
      ctx.drawImage(atlas, 1448, 0, 724, 724, 0, 0, 724, 724);
      const patch = document.createElement("canvas");
      patch.width = 144;
      patch.height = 86;
      patch.getContext("2d")!.drawImage(atlas, 1448 + 290, 488, 144, 86, 0, 0, 144, 86);
      ctx.beginPath();
      ctx.arc(362, 362, 321, 0, Math.PI * 2);
      ctx.clip();
      // A mirrored tile avoids visible lighting seams across the pan.
      const tile = document.createElement("canvas");
      tile.width = 288;
      tile.height = 172;
      const tx = tile.getContext("2d")!;
      tx.translate(144, 86);
      for (const x of [1, -1])
        for (const y of [1, -1]) {
          tx.save();
          tx.scale(x, y);
          tx.drawImage(patch, 0, 0);
          tx.restore();
        }
      ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
      ctx.fillRect(0, 0, 724, 724);
      const gradient = ctx.createRadialGradient(362, 362, 170, 362, 362, 325);
      gradient.addColorStop(0, "#36221d20");
      gradient.addColorStop(1, "#050302ba");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 724, 724);
      load({ atlas, iron });
    };
    atlas.src = food("tawa");
    return () => {
      atlas.onload = null;
    };
  }, []);
  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (c && assets) drawTawa(c, assets.atlas, p, assets.iron);
  }, [assets, p]);
  return (
    <canvas
      className="tg-tawa"
      aria-label="Masala dosa cooking on a cast-iron tawa"
      ref={ref}
      width={724}
      height={724}
      style={{
        transform: `rotate(${(p - 2) * 18 - 12}deg) scale(${0.87 + 0.13 * ease(p) + 0.06 * ease(p - 1)})`,
      }}
    />
  );
}
export function Dosa({ p }: { p: number }) {
  const finish = ease((p - 3.16) / 0.7);
  return (
    <div
      className="tg-food"
      role="img"
      aria-label="Dosa spreading, browning and rolling over the masala"
    >
      {finish < 1 && (
        <div
          className="tg-griddle"
          style={{
            opacity: 1 - finish,
            transform: `translateY(${finish * 19}%) scale(${1 - 0.28 * finish})`,
          }}
        >
          <Tawa p={p} />
        </div>
      )}
      {finish > 0 && (
        <div
          className="tg-plated"
          style={{
            opacity: finish,
            transform: `translateY(${(1 - finish) * -25}%) rotate(${(finish - 1) * 47 + 10 + (p - 4) * 18}deg) scale(${0.55 + 0.45 * finish})`,
          }}
        >
          <img src={food("ingredients")} alt="Crisp dosa with coconut chutney" />
        </div>
      )}
    </div>
  );
}

// One photographic atlas, with separate cut lines at the overlapping vegetables.
// Depth, spring delay and lighting differ by layer. The stack opens from the top.
const layers = [
  ["Chutney bun", "0 79%,100% 79%,100% 100%,0 100%", -25],
  [
    "Aloo tikki",
    "0 64%,13% 66%,21% 61.7%,28% 62%,35% 62%,40% 63%,48% 67%,50% 69%,55% 66%,62% 63%,72% 61.8%,84% 62%,91% 65%,100% 65%,100% 79%,0 79%",
    -15,
  ],
  [
    "Cheddar",
    "0 55%,32% 55%,52% 54.6%,74% 55%,100% 55%,100% 65%,91% 65%,84% 62%,72% 61.8%,62% 63%,55% 66%,50% 69%,48% 67%,40% 63%,35% 62%,28% 62%,21% 61.7%,13% 66%,0 65%",
    0,
  ],
  ["Tomato", "0 44%,100% 44%,100% 55%,74% 55%,52% 54.6%,32% 55%,0 55%", 18],
  ["Onions", "0 35%,35% 35%,48% 35.5%,58% 35%,100% 36%,100% 44%,0 44%", 30],
  ["Lettuce", "0 22.4%,100% 22.4%,100% 36%,58% 35%,48% 35.5%,35% 35%,0 35%", 41],
  ["Sesame bun", "0 0,100% 0,100% 22.4%,0 22.4%", 52],
] as const;
export function Burger({ p, extra }: { p: number; extra: boolean }) {
  const opening = unit((p - 5.04) / 0.92),
    closing = unit((p - 8.07) / 0.9);
  const open = Math.min(opening, 1 - closing),
    show = ease(open * 4);
  const focus = ease((p - 6) / 0.93) * (1 - ease((p - 7.05) / 0.86));
  const zoom = 1 + 0.065 * focus;
  const atlas = food("ingredients");
  return (
    <div
      className="tg-food tg-stack"
      role="img"
      aria-label={
        extra
          ? "Aloo tikki burger with extra cheese"
          : "Aloo tikki burger separating into seven layers"
      }
    >
      {show < 1 && (
        <div
          className="tg-whole"
          style={{
            opacity: 1 - show,
            transform: `translateY(${3 * Math.sin((p - 5) * 5)}%) rotate(${(p < 7 ? -1 : 1) * (6 - 12 * open)}deg) scale(${1 - 0.18 * show})`,
          }}
        >
          <img alt="" src={food("burger")} />
          {extra && <span>+ Extra cheese</span>}
        </div>
      )}
      <div
        className="tg-layers"
        style={{
          opacity: show,
          transform: `rotateY(${10 * Math.sin((p - 6) * 2)}deg) rotateZ(${6 * Math.sin((p - 5) * 2.2)}deg) scale(${zoom * (1.42 - 0.42 * ease(open))})`,
        }}
      >
        {layers.map(([name, clip, depth], i) => {
          const lift =
            ease(opening * 1.42 - (6 - i) * 0.07) * (1 - ease(closing * 1.42 - i * 0.07));
          const space = (i - 3) * (-2.3 * lift + 6 * (1 - lift));
          const offset =
            focus * (i === 1 ? -17 : 5) * lift + Math.sin(i * 5 + p * 2.4) * lift * 3.5;
          const height =
            space + (extra && i > 2 ? -4 * lift : 0) + focus * (i === 1 ? -2 : i === 0 ? 1 : -3);
          return (
            <div
              key={name}
              className="tg-layer"
              style={{
                transform: `translate3d(${offset}%,${height}%,${depth * lift}px) rotate(${lift * (2 * Math.sin(i * 4 + p * 3) + (i === 1 ? -7 * focus : 0))}deg)`,
              }}
            >
              {i === 1 && (
                <div className="tg-patty">
                  <img alt="" src={atlas} />
                </div>
              )}
              {extra && i === 2 && (
                <div
                  style={{
                    clipPath: `polygon(${clip})`,
                    transform: "translate(-2%,-3.9%) rotate(-4deg)",
                  }}
                >
                  <img alt="" src={atlas} />
                </div>
              )}
              <div style={{ clipPath: `polygon(${clip})` }}>
                <img alt="" src={atlas} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
