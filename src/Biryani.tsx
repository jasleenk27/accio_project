import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { food } from "./FoodMotion";

type Point = [number, number, number];
type Parent = T.Object3D;
const { sin, cos, PI, hypot, abs, max, min, pow } = Math;
const TAU = PI * 2;
function add(parent: Parent, shape: T.BufferGeometry, material: T.Material, at: Point = [0, 0, 0]) {
  const node = new T.Mesh(shape, material);
  node.position.set(...at);
  parent.add(node);
  return node;
}
function surface(color: number, shine = 12, gloss = 0x23201c) {
  return new T.MeshPhongMaterial({ color, shininess: shine, specular: gloss });
}
function group(p: Parent, x = 0, y = 0, z = 0) {
  const obj = new T.Group();
  obj.position.set(x, y, z);
  p.add(obj);
  return obj;
}
const v = (a: Point) => new T.Vector3(...a);
function oval(p: Parent, mat: T.Material, at: Point, r: Point, detail = 22) {
  const obj = add(p, new T.SphereGeometry(1, detail, Math.ceil(detail * 0.72)), mat, at);
  obj.scale.set(...r);
  return obj;
}
function curve(p: Parent, mat: T.Material, points: Point[], r: number) {
  return add(p, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)), 24, r, 8, false), mat);
}
function leaf(p: Parent, at: Point, width: number, length: number, a: Point) {
  const blade = new T.PlaneGeometry(1, 1, 12, 32);
  const pos = blade.attributes.position,
    col = [];
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2,
      t = pos.getY(i) + 0.5,
      arch = sin(PI * t);
    const vein = 0.77 + 0.2 * abs(cos(PI * (8 * t - abs(u) * 1.35))) + 0.16 * (u === 0 ? 1 : 0);
    pos.setXYZ(
      i,
      u * width * pow(arch, 0.76) * (1 + 0.046 * cos(t * 32 * PI)),
      length * t,
      width * (0.52 * arch - 0.39 * abs(u) + 0.06 * cos(t * 16 * PI)) * arch,
    );
    col.push(0.2 * vein, 0.43 * vein, 0.023 * vein);
  }
  blade.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  blade.computeVertexNormals();
  const mat = surface(0xffffff, 14, 0x171914);
  mat.side = T.DoubleSide;
  mat.vertexColors = true;
  const o = add(p, blade, mat, at);
  o.rotation.set(...a);
  return o;
}
// A hand-modelled flame with a swept crown and a curved, blinking face.
function companion(parent: Parent) {
  const pal = group(parent, 0.627, 0.135, -0.786);
  pal.rotation.set(-0.47, -0.22, -0.13);
  const skin = surface(0xff8b18, 31, 0xbda78b),
    dark = surface(0x331409, 20, 0x100807);
  const cap = new T.LatheGeometry(
    [
      [0, -0.191],
      [0.115, -0.188],
      [0.178, -0.164],
      [0.223, -0.117],
      [0.245, -0.05],
      [0.242, 0.011],
      [0.222, 0.071],
      [0.184, 0.125],
      [0.14, 0.17],
      [0.106, 0.213],
      [0.078, 0.257],
      [0.052, 0.299],
      [0.021, 0.326],
      [0.001, 0.339],
    ].map(([r, h]) => new T.Vector2(r, h)),
    60,
  );
  const pos = cap.attributes.position,
    tints = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i),
      k = max(0, y / 0.339);
    pos.setX(i, pos.getX(i) + 0.155 * k ** 3.8);
    pos.setZ(i, pos.getZ(i) * 0.88 - 0.07 * k * k);
    const key = min(1, max(0, (pos.getZ(i) - pos.getX(i) * 0.55 + 0.1 + y * 0.36) * 2.68));
    tints.push(
      0.56 + 0.4 * key + 0.18 * k,
      0.33 + 0.52 * key + 0.42 * k,
      0.5 + 0.42 * key + 0.46 * k,
    );
  }
  cap.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  skin.vertexColors = true;
  cap.computeVertexNormals();
  add(pal, cap, skin);
  leaf(pal, [-0.086, 0.153, 0.026], 0.045, 0.151, [-0.15, -0.12, 0.85]);
  leaf(pal, [0.141, 0.092, 0.071], 0.036, 0.153, [-0.2, 0.17, -1.14]);
  const white = new T.MeshBasicMaterial({ color: 0xfffbeb }),
    eyes = [];
  for (const s of [-1, 1]) {
    const eye = group(pal, s * 0.088, 0.016, 0.191);
    eye.rotation.y = s * 0.27;
    eyes.push(eye);
    oval(eye, dark, [0, 0, 0], [0.038, 0.049, 0.019]);
    oval(eye, white, [-0.009, 0.018, 0.017], [0.009, 0.011, 0.004], 12);
    oval(eye, white, [0.012, -0.016, 0.017], [0.004, 0.004, 0.003], 10);
    curve(
      pal,
      dark,
      [
        [0.057 * s, 0.088, 0.184],
        [0.085 * s, 0.101, 0.169],
        [0.115 * s, 0.09, 0.154],
      ],
      0.007,
    );
    oval(
      pal,
      surface(0xff5017, 8, 0x140800),
      [s * 0.139, -0.036, 0.181],
      [0.034, 0.013, 0.008],
    ).rotation.y = s * 0.59;
    oval(pal, surface(0xff810e, 35, 0x5c4225), [s * 0.145, -0.143, 0.164], [0.061, 0.058, 0.058]);
  }
  const smile = new T.Shape();
  smile.moveTo(-0.059, 0.01);
  smile.quadraticCurveTo(0, -0.008, 0.059, 0.01);
  smile.bezierCurveTo(0.055, -0.069, -0.054, -0.069, -0.059, 0.01);
  add(
    pal,
    new T.ShapeGeometry(smile),
    new T.MeshBasicMaterial({ color: 0x60150c }),
    [0, -0.052, 0.215],
  );
  oval(pal, surface(0xff5752), [0.002, -0.083, 0.217], [0.031, 0.013, 0.003], 16);
  return { pal, eyes };
}
function pepper(p: Parent) {
  const g = group(p);
  const path = new T.CatmullRomCurve3(
    [
      [-0.17, 0.08, 0],
      [-0.1, -0.018, 0],
      [0.035, -0.062, 0.02],
      [0.175, 0.012, 0.01],
    ].map((a) => v(a as Point)),
  );
  const tube = new T.TubeGeometry(path, 34, 1, 16, false),
    q = tube.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const t = tube.attributes.uv.getX(i),
      c = path.getPointAt(t);
    const r = 0.051 * pow(1 - t, 0.74) * min(1, 0.37 + t * 6);
    const point = new T.Vector3().fromBufferAttribute(q, i).sub(c).multiplyScalar(r).add(c);
    q.setXYZ(i, point.x, point.y, point.z);
  }
  tube.computeVertexNormals();
  add(g, tube, surface(0xd41606, 38, 0x694530));
  curve(
    g,
    surface(0x55730f),
    [
      [-0.168, 0.08, 0],
      [-0.18, 0.11, 0],
      [-0.171, 0.151, 0.005],
    ],
    0.011,
  );
  return g;
}
function model(scene: T.Scene, photo: HTMLImageElement, small: boolean) {
  let seed = 7291;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const texture = (img: HTMLImageElement | HTMLCanvasElement) => {
    const map = new T.Texture(img);
    map.needsUpdate = true;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  };
  const crop = (size: number) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c;
  };
  const all = group(scene),
    bowl = group(all);
  const charcoal = surface(0x39312d, 29, 0x29241f);
  const bronze = surface(0xdb8954, 65, 0xb68d62);
  const body = new T.LatheGeometry(
    [
      [0, -0.503],
      [0.47, -0.503],
      [0.52, -0.491],
      [0.59, -0.464],
      [0.711, -0.39],
      [0.823, -0.299],
      [0.93, -0.171],
      [0.982, -0.066],
      [1, -0.004],
      [0.995, 0.015],
      [0.97, 0.019],
      [0.93, -0.07],
      [0, -0.07],
    ].map(([r, h]) => new T.Vector2(r, h)),
    112,
  );
  const clay = crop(384),
    paint = clay.getContext("2d")!;
  paint.fillStyle = "#dad4ce";
  paint.fillRect(0, 0, 384, 384);
  for (let i = 0; i < 26000; i++) {
    paint.fillStyle = random() < 0.7 ? "#23171557" : "#ffffffa0";
    paint.fillRect(random() * 384, random() * 384, random() * 1.75, random() * 1.7);
  }
  const flecks = texture(clay);
  flecks.wrapS = T.RepeatWrapping;
  flecks.repeat.x = 5;
  charcoal.map = flecks;
  charcoal.bumpMap = flecks;
  charcoal.bumpScale = 0.003;
  add(bowl, body, charcoal);
  for (const [r, y, w] of [
    [0.988, 0.013, 0.011],
    [0.994, -0.035, 0.003],
    [0.564, -0.482, 0.006],
  ]) {
    add(bowl, new T.TorusGeometry(r, w, 10, 128), bronze, [0, y, 0]).rotation.x = PI / 2;
  }
  // A full dome of rice, lit from above. Vary the depth over individual grains
  // and bake soft local shadows under the paneer in the rotating coordinate frame.
  const cubes = [
    [-0.5, -0.24, 0.279, -0.33, 0.17],
    [0.083, -0.517, 0.26, 0.37, -0.13],
    [0.52, -0.076, 0.28, -0.47, 0.16],
    [-0.177, 0.446, 0.31, 0.4, -0.18],
    [0.443, 0.493, 0.213, 0.18, 0.19],
  ];
  const riceImg = crop(1254),
    rc = riceImg.getContext("2d")!;
  rc.drawImage(photo, 0, 0);
  // The corner of the source atlas stores a separate paneer surface.
  rc.save();
  rc.beginPath();
  rc.moveTo(0, 0);
  rc.lineTo(247, 0);
  rc.lineTo(245, 246);
  rc.lineTo(0, 247);
  rc.closePath();
  rc.clip();
  rc.drawImage(photo, 400, 729, 250, 250, 0, 0, 250, 250);
  rc.restore();
  const sample = crop(256),
    sc = sample.getContext("2d")!;
  sc.drawImage(riceImg, 0, 0, 256, 256);
  const px = sc.getImageData(0, 0, 256, 256).data;
  const height = (x: number, z: number) =>
    0.009 + 0.17 * (1 - x * x - z * z) + 0.012 * sin(12 * x + 14 * z) * sin(13 * x - 6 * z);
  const detail = small ? 100 : 172;
  const rice = new T.PlaneGeometry(2, 2, detail, detail);
  const rp = rice.attributes.position,
    colors = [];
  for (let i = 0; i < rp.count; i++) {
    const u = rp.getX(i),
      v = -rp.getY(i);
    const x = 0.974 * u * Math.sqrt(1 - 0.5 * v * v),
      z = 0.974 * v * Math.sqrt(1 - 0.5 * u * u);
    const s = 0.5 + 0.5 * x,
      t = 0.5 + 0.5 * z;
    const off = 4 * (Math.floor(s * 256) + 256 * Math.floor(t * 256));
    const l = ((px[off] + px[off + 1]) * 0.5) / 255;
    let shadow = 1 - 0.46 * pow(hypot(x, z), 12);
    for (const [cx, cz, w] of cubes) {
      shadow *= 1 - 0.79 * Math.exp(-pow(hypot(x - cx - 0.022, z - cz - 0.018) / (0.64 * w), 3.2));
    }
    const y = height(x, z) + 0.035 * (l - 0.52) + 0.004 * (random() - 0.5);
    rp.setXYZ(i, x, y, z);
    rice.attributes.uv.setXY(i, s, 1 - t);
    colors.push(shadow, shadow, shadow);
  }
  rice.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  rice.computeVertexNormals();
  const basmati = surface(0xffffff, 12, 0x080705);
  basmati.map = texture(riceImg);
  basmati.vertexColors = true;
  basmati.bumpMap = basmati.map;
  basmati.bumpScale = 0.003;
  add(bowl, rice, basmati);
  const paneerImg = crop(208),
    pc = paneerImg.getContext("2d")!;
  pc.drawImage(photo, 8, 5, 207, 199, 0, 0, 208, 208);
  const paneer = surface(0xffffff, 20, 0x23170c);
  paneer.map = texture(paneerImg);
  paneer.bumpMap = paneer.map;
  paneer.bumpScale = 0.003;
  const cube = (p: Parent, w: number, at: Point) => {
    const geo = new RoundedBoxGeometry(w, w * 0.87, w * 0.94, 4, w * 0.117);
    const uv = geo.attributes.uv;
    for (let face = 0; face < 6; face++) {
      const angle = (Math.floor(random() * 4) * PI) / 2;
      for (let i = (face * uv.count) / 6; i < ((face + 1) * uv.count) / 6; i++) {
        const x = uv.getX(i) - 0.5,
          y = uv.getY(i) - 0.5;
        uv.setXY(i, 0.5 + x * cos(angle) - y * sin(angle), 0.5 + x * sin(angle) + y * cos(angle));
      }
    }
    const obj = add(p, geo, paneer, at);
    return obj;
  };
  for (const [x, z, w, twist, tilt] of cubes) {
    const o = cube(bowl, w, [x, height(x, z) + w * 0.201, z]);
    o.rotation.set(tilt, twist, (random() - 0.5) * 0.36);
  }
  const peas = surface(0x75a024, 24, 0x383d17);
  for (const [x, z] of [
    [-0.68, 0.26],
    [0.335, 0.35],
    [0.32, -0.57],
    [0.074, 0.708],
    [-0.24, -0.29],
    [-0.711, -0.367],
  ]) {
    oval(bowl, peas, [x, height(x, z) + 0.014, z], [0.039, 0.036, 0.036], 14);
  }
  for (let j = 0; j < 4; j++) {
    const a = j * 1.61 + 0.4;
    leaf(bowl, [0, 0.199, -0.02], 0.052, 0.191, [1.1, a, 0.28]);
  }
  const onion = surface(0xffd0ce, 14, 0x171012),
    pink = surface(0xb64160);
  for (const [x, z, a] of [
    [-0.51, 0.2, -0.51],
    [0.48, 0.268, 0.55],
    [-0.24, -0.48, 0.26],
  ]) {
    const g = group(bowl, x, height(x, z) + 0.011, z);
    g.rotation.set(-1.02 + 0.34 * a, a, 0.14);
    for (const [r, w, offset, mat] of [
      [0.171, 0.012, 0, onion],
      [0.182, 0.004, 0, pink],
    ] as const) {
      add(g, new T.TorusGeometry(r, w, 8, 40, 2.52), mat, [0, offset, 0]).rotation.z = 0.28;
    }
  }
  const { pal, eyes } = companion(all);
  const piece = cube(all, 0.204, [-0.365, 0.506, -0.578]);
  const chili = pepper(all);
  chili.position.set(-0.755, 0.39, -0.446);
  chili.rotation.set(-0.48, 0.1, -0.35);
  const mint = group(all, -0.648, 0.542, -0.471);
  leaf(mint, [0, 0, 0], 0.042, 0.159, [-0.45, 0.3, 0.82]);
  leaf(mint, [0, 0, 0], 0.054, 0.205, [-0.67, -0.1, -0.27]);
  return { bowl, pal, eyes, piece, chili, mint, all };
}

// Keep the photo visible until the first complete GPU frame, and as a fallback.
export default function GenieScene() {
  const [quiet, setQuiet] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [photo, showPhoto] = useState(
    () => matchMedia("(max-width: 600px) and (pointer: coarse)").matches,
  );
  const [failed, fail] = useState(false),
    [ready, mark] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef({ yaw: 0, pitch: 0 });
  const live = !quiet && !photo && !failed;
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      mark(false);
      setQuiet(m.matches);
    };
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const el = canvas.current;
    if (!live || !el) return;
    let disposed = false,
      stop = () => {};
    const error = () => {
      if (!disposed) {
        mark(false);
        fail(true);
      }
    };
    el.addEventListener("webglcontextlost", error);
    const img = new Image();
    img.src = food("zarda");
    img
      .decode()
      .then(() => {
        if (disposed) return;
        const context = el.getContext("webgl2", {
          alpha: true,
          antialias: true,
          powerPreference: "low-power",
        });
        if (!context) {
          error();
          return;
        }
        const renderer = new T.WebGLRenderer({ canvas: el, context, alpha: true, antialias: true });
        const scene = new T.Scene();
        const light = new T.DirectionalLight(0xfff3e1, 2.1);
        light.position.set(-3, 5, 3);
        const rim = new T.DirectionalLight(0xffc388, 2.03);
        rim.position.set(2, 4, -4);
        scene.add(light, rim, new T.HemisphereLight(0xfff9ee, 0xffdfd0, 1.66));
        const camera = new T.OrthographicCamera(-1.095, 1.095, 0.876, -0.876, 0.1, 15);
        const { bowl, eyes, pal, piece, chili, mint, all } = model(
          scene,
          img,
          el.clientWidth < 480,
        );
        const pose = view.current;
        let down = false,
          px = 0,
          py = 0,
          last = 0,
          frame = 0,
          linger = 0;
        function resize() {
          const dpr = min(2, devicePixelRatio, 2260 / max(1, el!.clientWidth));
          renderer.setSize(
            max(1, Math.round(el!.clientWidth * dpr)),
            max(1, Math.round(el!.clientHeight * dpr)),
            false,
          );
        }
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(el);
        function start(e: PointerEvent) {
          if (e.button !== 0 || !e.isPrimary) return;
          down = true;
          px = e.clientX;
          py = e.clientY;
          el!.setPointerCapture(e.pointerId);
        }
        function move(e: PointerEvent) {
          if (!down || !e.isPrimary) return;
          pose.yaw += (TAU * (e.clientX - px)) / max(1, el!.clientWidth);
          pose.pitch = T.MathUtils.clamp(pose.pitch + (e.clientY - py) * 0.003, -0.16, 0.14);
          px = e.clientX;
          py = e.clientY;
        }
        function end() {
          down = false;
          linger = performance.now() + 1600;
        }
        function keys(e: KeyboardEvent) {
          switch (e.key) {
            case "ArrowLeft":
              pose.yaw -= 0.32;
              break;
            case "ArrowRight":
              pose.yaw += 0.32;
              break;
            case "ArrowUp":
              pose.pitch = min(0.14, pose.pitch + 0.04);
              break;
            case "ArrowDown":
              pose.pitch = max(-0.16, pose.pitch - 0.04);
              break;
            case "Home":
              pose.yaw = 0;
              pose.pitch = 0;
              break;
            default:
              return;
          }
          e.preventDefault();
          linger = performance.now() + 2200;
        }
        el.addEventListener("pointerdown", start);
        el.addEventListener("pointermove", move);
        el.addEventListener("lostpointercapture", end);
        el.addEventListener("keydown", keys);
        const t0 = performance.now();
        function draw(now: number) {
          if (disposed) return;
          frame = requestAnimationFrame(draw);
          if (
            document.hidden ||
            (last && now - last < (down ? 14 : el!.clientWidth < 480 ? 41 : 30))
          )
            return;
          const t = (now - t0) * 0.001;
          if (!down && now > linger && last) pose.yaw += min(0.052, (now - last) * 0.001) * 0.145;
          const tilt = 0.584 + pose.pitch;
          const fit = 1 - Math.abs(pose.pitch) * 0.47;
          all.scale.setScalar(fit);
          camera.position.set(0, 6 * sin(tilt) + 0.062, 6 * cos(tilt));
          camera.lookAt(0, 0.062, 0);
          bowl.rotation.y = pose.yaw;
          all.position.y = 0.009 * sin(t * 1.74);
          pal.position.y = 0.136 + 0.01 * sin(t * 2.2);
          pal.rotation.z = -0.15 + 0.042 * sin(t * 1.97);
          for (const eye of eyes) eye.scale.y = max(0.09, min(1, abs((t % 4.8) - 3.55) * 10));
          piece.rotation.set(0.36 + 0.11 * sin(t), 0.49 + t * 0.37, -0.37 + 0.07 * cos(t));
          piece.position.y = 0.5 + 0.024 * sin(t * 1.6);
          mint.rotation.z = 0.1 * cos(t * 1.3);
          mint.position.y = 0.532 + 0.018 * sin(t * 1.92);
          chili.rotation.z = -0.3 + 0.093 * sin(t);
          chili.position.y = 0.39 + 0.033 * sin(t * 1.25 + 1);
          renderer.render(scene, camera);
          if (!last) mark(true);
          last = now;
        }
        stop = () => {
          cancelAnimationFrame(frame);
          observer.disconnect();
          el.removeEventListener("pointerdown", start);
          el.removeEventListener("pointermove", move);
          el.removeEventListener("lostpointercapture", end);
          el.removeEventListener("keydown", keys);
          const mats = new Set<T.MeshPhongMaterial>();
          scene.traverse((o) => {
            if (o instanceof T.Mesh) {
              o.geometry.dispose();
              mats.add(o.material);
            }
          });
          mats.forEach((m) => {
            m.map?.dispose();
            m.dispose();
          });
          renderer.dispose();
        };
        draw(t0);
      })
      .catch(error);
    return () => {
      disposed = true;
      stop();
      el.removeEventListener("webglcontextlost", error);
    };
  }, [live]);
  return (
    <div className={"relative aspect-[5/4] w-full " + (!live ? "tg-still" : "")}>
      {(!live || !ready) && (
        <img
          src={food("bowl")}
          alt="Saffron paneer biryani with fresh mint, grilled paneer and Genie"
          className="absolute inset-0 size-full object-contain"
        />
      )}
      {live && (
        <canvas
          ref={canvas}
          tabIndex={0}
          className="absolute inset-0 size-full cursor-grab touch-pan-y rounded-2xl active:cursor-grabbing"
          aria-label="3D paneer biryani with Genie. Drag or use arrow keys to rotate. Home resets the view."
        />
      )}
      {!quiet && !failed && (
        <button
          type="button"
          className="tg-toggle"
          onClick={() => {
            mark(false);
            showPhoto(!photo);
          }}
          aria-label={photo ? "View in 3D" : "Show photo"}
        >
          <svg
            aria-hidden="true"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 15c1.2-1 2-2 2-3 0-3-4-5-10-5S2 9 2 12s4 5 10 5h3m-3-3 3 3-3 3" />
          </svg>
          {photo ? "View in 3D" : "Show photo"}
        </button>
      )}
    </div>
  );
}
